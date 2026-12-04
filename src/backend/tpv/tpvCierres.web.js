import { Permissions, webMethod } from "wix-web-module";
import { resolveTpvContext } from "backend/tpv/tpvContext";
import { enforceTpvRateLimit, getMyCajeroContext } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { SDK_CONFIG, TPV_COLLECTIONS, TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { appendTpvAudit, assertTpvLedgerTypeSupported, closeTpvCajaSessionProjection, getPendingTpvRefunds, insertTpvEvent, latestOpenTpvSession, latestTpvSession, queryTpvRecords, withTpvSessionLock } from "backend/tpv/tpvRepository";
import { assertNoPendingTpvSales, buildTpvSessionSummary } from "backend/tpv/tpvCierresCore";
import { fromMinorUnits, makeRequestFingerprint, normalizeClientIdempotencyKey, toMinorUnits } from "backend/tpv/tpvUtils";
import { wql } from "backend/dataAccess";

import { normalizeTpvError } from "backend/tpv/tpvError";

async function persistTpvSessionClose({
    sessionId,
    countedCashMinor,
    expectedCashMinor,
    differenceMinor,
    reason,
    operatorId,
    closedAt,
    traceId,
}) {
    const priorMovements = await queryTpvRecords(
        TPV_COLLECTIONS.MOVIMIENTOS_CAJA,
        wql.and(wql.eq("sessionId", sessionId), wql.eq("movementType", "CIERRE"))
    );
    if (priorMovements.length > 1) throw new Error("TPV_CLOSE_MOVEMENT_DUPLICATE");

    let movement = priorMovements[0] || null;
    if (movement) {
        const payload = movement.payload || {};
        if ((payload.countedCashMinor !== undefined && Number(payload.countedCashMinor) !== countedCashMinor) ||
            (payload.expectedCashMinor !== undefined && Number(payload.expectedCashMinor) !== expectedCashMinor) ||
            (payload.differenceMinor !== undefined && Number(payload.differenceMinor) !== differenceMinor)) {
            throw new Error("TPV_IDEMPOTENCY_CONFLICT");
        }
    } else {
        const result = await insertTpvEvent(
            TPV_COLLECTIONS.MOVIMIENTOS_CAJA,
            sessionId + "-CIERRE",
            {
                sessionId,
                movementType: "CIERRE",
                amountMinor: differenceMinor,
                paymentMethod: "EFECTIVO",
                reason,
                createdAt: closedAt,
                payload: {
                    traceId,
                    countedCashMinor,
                    expectedCashMinor,
                    differenceMinor,
                    observations: reason,
                    operatorId,
                },
            }
        );
        movement = result.item;
    }

    const projection = await closeTpvCajaSessionProjection({
        sessionId,
        countedCash: fromMinorUnits(countedCashMinor),
        expectedCash: fromMinorUnits(expectedCashMinor),
        difference: fromMinorUnits(differenceMinor),
        operatorId,
        closedAt,
    });
    return { movement, projection };
}

export const obtenerResumenCaja = webMethod(
    Permissions.SiteMember,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-session-summary");

        try {
            const operator = await getMyCajeroContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            const requestedSessionId = String(input.sessionId || "").trim();
            if (!requestedSessionId) throw new Error("TPV_SESSION_REQUIRED");
            const session = await latestOpenTpvSession();
            if (!session) {
                const latest = await latestTpvSession();
                throw new Error(latest?.status === "CERRADA" ? "TPV_SESSION_CLOSED" : "TPV_SESSION_NOT_OPEN");
            }
            if (requestedSessionId !== session.sessionId) throw new Error("TPV_SESSION_MISMATCH");
            const totals = await buildTpvSessionSummary(session);
            return {
                status: "SUCCESS",
                data: {
                    ...totals,
                    sessionId: session.sessionId,
                    operationalStatus: "ABIERTA",
                    integrationStatus: "NO_ENVIADO",
                    paymentStatus: "NOT_APPLICABLE",
                    now: new Date().toISOString(),
                    timeZone: SDK_CONFIG.TZ,
                    grossSales: fromMinorUnits(totals.grossSalesMinor),
                    netSales: fromMinorUnits(totals.netSalesMinor),
                    totalRefunds: fromMinorUnits(totals.totalRefundsMinor),
                    totalCollected: fromMinorUnits(totals.totalCollectedMinor),
                    expectedCash: fromMinorUnits(totals.expectedCashMinor),
                    breakdown: {
                        EFECTIVO: fromMinorUnits(totals.cashMinor),
                        TARJETA: fromMinorUnits(totals.cardMinor),
                        BIZUM: fromMinorUnits(totals.bizumMinor),
                        BONO: fromMinorUnits(totals.bonoMinor),
                        TARJETA_REGALO: fromMinorUnits(totals.giftCardMinor),
                        OTROS: fromMinorUnits(totals.otherMinor),
                    },
                },
                error: null,
                traceId,
            };
        } catch (error) {
            return { status: "ERROR", data: null, error: normalizeTpvError(error, "TPV_SUMMARY_FAILED"), traceId };
        }
    }
);

export const generarTicketX = webMethod(
    Permissions.SiteMember,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-ticket-x");

        try {
            assertTpvLedgerTypeSupported("physical");
            const operator = await resolveTpvContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            const sessionId = String(input.sessionId || "").trim();
            if (!sessionId) throw new Error("TPV_SESSION_REQUIRED");
            const activeSession = await latestOpenTpvSession();
            if (!activeSession || activeSession.sessionId !== sessionId) {
                const latest = await latestTpvSession();
                throw new Error(latest?.status === "CERRADA" ? "TPV_SESSION_CLOSED" : "TPV_SESSION_NOT_OPEN");
            }
            const totals = await buildTpvSessionSummary(activeSession);
            // Ticket X remains read-only, but it must expose refund-ledger inconsistencies
            // instead of presenting a financially incomplete session as fully reconciled.
            const pendingRefunds = await getPendingTpvRefunds(sessionId);
            const reconciliationStatus = pendingRefunds.length > 0
                ? "PENDING_REFUNDS"
                : totals.reconciliationOk === true
                    ? "MATCHED"
                    : "MISMATCH";
            const integrityStatus = pendingRefunds.length > 0 ||
                totals.pendingSalesCount > 0 ||
                totals.reconciliationOk !== true
                ? "INCOMPLETE"
                : "NO_KNOWN_INCIDENTS";
            const operationCount = totals.ticketCount + totals.pendingSalesCount + totals.movementCount;
            const openedAt = activeSession.openedAt instanceof Date
                ? activeSession.openedAt
                : new Date(activeSession.openedAt);
            if (Number.isNaN(openedAt.getTime())) throw new Error("TPV_SESSION_OPENED_AT_INVALID");
            const issuedAt = new Date();
            const dateParts = new Intl.DateTimeFormat("en-CA", {
                timeZone: SDK_CONFIG.TZ,
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
            }).formatToParts(openedAt);
            const dateValues = Object.fromEntries(dateParts.map((part) => [part.type, part.value]));
            const sessionDate = dateValues.year + "-" + dateValues.month + "-" + dateValues.day;
            const ticketX = {
                ticketType: "TICKET_X",
                sessionId,
                sessionDate,
                timeZone: SDK_CONFIG.TZ,
                openedAt: openedAt.toISOString(),
                issuedAt: issuedAt.toISOString(),
                cashRegisterStatus: "ABIERTA",
                openedBy: activeSession.operatorDisplayName || activeSession.operatorId || null,
                issuedBy: operator.operatorDisplayName || operator.operatorId,
                issuedByMemberId: operator.operatorId,
                operatorResourceId: activeSession.operatorResourceId || null,
                openingCash: fromMinorUnits(Number(activeSession.openingCashMinor || 0)),
                expectedCash: fromMinorUnits(totals.expectedCashMinor),
                cashIn: fromMinorUnits(totals.cashInMinor),
                cashOut: fromMinorUnits(totals.cashOutMinor),
                totalCollected: fromMinorUnits(totals.totalCollectedMinor),
                totalRefunds: fromMinorUnits(totals.totalRefundsMinor),
                refundCount: totals.refundCount,
                pendingRefundsCount: pendingRefunds.length,
                pendingSalesCount: totals.pendingSalesCount,
                pendingSalesGross: fromMinorUnits(totals.pendingSalesGrossMinor),
                reconciliationOk: totals.reconciliationOk === true,
                reconciliationStatus,
                integrityStatus,
                incidences: [
                    ...(totals.reconciliationOk === true ? [] : ["RECONCILIATION_MISMATCH"]),
                    ...(totals.pendingSalesCount > 0 ? ["PENDING_SALES"] : []),
                    ...(pendingRefunds.length > 0 ? ["PENDING_REFUNDS"] : []),
                ],
                readOnly: true,
                closesSession: false,
                totales: {
                    totalVentas: fromMinorUnits(totals.grossSalesMinor),
                    totalEfectivo: fromMinorUnits(totals.cashMinor),
                    totalTarjeta: fromMinorUnits(totals.cardMinor),
                    totalOtros: fromMinorUnits(
                        totals.bizumMinor + totals.bonoMinor + totals.giftCardMinor + totals.otherMinor
                    ),
                },
                desglose: {
                    EFECTIVO: fromMinorUnits(totals.cashMinor),
                    TARJETA: fromMinorUnits(totals.cardMinor),
                    BIZUM: fromMinorUnits(totals.bizumMinor),
                    BONO: fromMinorUnits(totals.bonoMinor),
                    TARJETA_REGALO: fromMinorUnits(totals.giftCardMinor),
                    OTROS: fromMinorUnits(totals.otherMinor),
                },
                totalOperations: operationCount,
                // Repository readers exhaust every page and throw TPV_QUERY_LIMIT_EXCEEDED at the hard cap.
                // A successful Ticket X therefore proves no truncation for the queried collections.
                truncated: false,
                nOperaciones: operationCount,
            };
            // Ticket X is strictly read-only: no audit append, ledger write, projection update or session lock.
            const ticketXResult = { ...ticketX, timestamp: issuedAt };
            return {
                status: "SUCCESS",
                ticketX: ticketXResult,
                data: { ticketX: ticketXResult },
                error: null,
                replayed: false,
                traceId,
            };
        } catch (error) {
            return {
                status: "ERROR",
                ticketX: null,
                data: null,
                error: normalizeTpvError(error, "TPV_TICKET_X_FAILED"),
                traceId,
            };
        }
    }
);

export const generarCierreZ = webMethod(
    Permissions.SiteMember,
    async (input = {}) => {
        let persisted = false;
        const traceId = makeTraceId("tpv-ticket-z");

        try {
            assertTpvLedgerTypeSupported("physical");
            const operator = await resolveTpvContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId);
            const clientIdempotencyKey = normalizeClientIdempotencyKey(input.idempotencyKey);
            const requestedSessionId = String(input.sessionId || "").trim();
            if (!requestedSessionId) throw new Error("TPV_SESSION_REQUIRED");
            const session = await latestOpenTpvSession();
            if (!session && requestedSessionId) {
                const priorClose = await queryTpvRecords(TPV_COLLECTIONS.TICKET_Z, wql.eq("sessionId", requestedSessionId));
                if (priorClose.length > 1) throw new Error("TPV_CLOSE_RECORD_DUPLICATE");
                if (priorClose.length === 1) {
                    return await withTpvSessionLock(priorClose[0].sessionId, traceId, async () => {
                        const lockedClose = await queryTpvRecords(
                            TPV_COLLECTIONS.TICKET_Z,
                            wql.eq("sessionId", requestedSessionId)
                        );
                        if (lockedClose.length !== 1) throw new Error("TPV_CLOSE_RECORD_DUPLICATE");
                        const prior = lockedClose[0];
                        const requestedCount = toMinorUnits(input.countedCash, "COUNTED_CASH");
                        const requestedReason = String(input.differenceReason || "").trim();
                        const requestFingerprint = makeRequestFingerprint({
                            sessionId: String(input.sessionId),
                            countedCashMinor: requestedCount,
                            differenceReason: requestedReason,
                        });
                        if (prior.requestFingerprint) {
                            if (prior.requestFingerprint !== requestFingerprint) throw new Error("TPV_IDEMPOTENCY_CONFLICT");
                        } else if (
                            requestedCount !== Number(prior.totals?.countedCashMinor) ||
                            requestedReason !== String(prior.totals?.differenceReason || "")
                        ) {
                            throw new Error("TPV_IDEMPOTENCY_CONFLICT");
                        }
                        const priorExpectedCashMinor = Number(prior.totals?.expectedCashMinor || 0);
                        const priorDifferenceMinor = Number(prior.totals?.differenceMinor ?? (requestedCount - priorExpectedCashMinor));
                        const priorClosedAt = prior.generatedAt instanceof Date
                            ? prior.generatedAt
                            : new Date(prior.generatedAt || prior._createdDate);
                        if (Number.isNaN(priorClosedAt.getTime())) throw new Error("TPV_CLOSE_TIMESTAMP_INVALID");
                        await persistTpvSessionClose({
                            sessionId: prior.sessionId,
                            countedCashMinor: requestedCount,
                            expectedCashMinor: priorExpectedCashMinor,
                            differenceMinor: priorDifferenceMinor,
                            reason: requestedReason,
                            operatorId: String(prior.totals?.operatorId || prior.totals?.closedByMemberId || operator.operatorId),
                            closedAt: priorClosedAt,
                            traceId,
                        });
                        await appendTpvAudit({
                            idempotencyKey: "TICKET_Z:" + TPV_RUNTIME_POLICY.SITE_ID + ":" + prior.sessionId + ":AUDIT",
                            action: "TICKET_Z_CLOSED",
                            actorId: operator.operatorId,
                            entityType: "TICKET_Z",
                            entityId: prior.reportId,
                            traceId,
                            payload: { sessionId: prior.sessionId, replayedClose: true },
                        });
                        return {
                            status: "SUCCESS",
                            data: {
                                reportId: prior.reportId,
                                sessionId: prior.sessionId,
                                expectedCash: fromMinorUnits(Number(prior.totals?.expectedCashMinor || 0)),
                                countedCash: fromMinorUnits(Number(prior.totals?.countedCashMinor || 0)),
                                difference: fromMinorUnits(Number(prior.totals?.differenceMinor || 0)),
                                pendingSalesCount: Number(prior.totals?.pendingSalesCount || 0),
                                pendingSalesGross: fromMinorUnits(Number(prior.totals?.pendingSalesGrossMinor || 0)),
                                closed: prior.closed === true,
                                operationalStatus: "CERRADA",
                                operatorId: operator.operatorId,
                                actorId: operator.actorId,
                                integrationStatus: "NO_ENVIADO",
                                paymentStatus: "NOT_APPLICABLE",
                                now: new Date().toISOString(),
                                timeZone: SDK_CONFIG.TZ,
                                replayed: true,
                                fiscalLedgerWritten: false,
                            },
                            error: null,
                            traceId,
                        };
                    });
                }
            }
            if (!session) throw new Error("TPV_SESSION_NOT_OPEN");
            return await withTpvSessionLock(session.sessionId, traceId, async () => {
                const activeSession = await latestOpenTpvSession();
                if (!activeSession || activeSession.sessionId !== session.sessionId) {
                    throw new Error("TPV_SESSION_CLOSED");
                }
            if (input.sessionId && input.sessionId !== session.sessionId) throw new Error("TPV_SESSION_MISMATCH");
            const pendingRefunds = await getPendingTpvRefunds(session.sessionId);
            if (pendingRefunds.length > 0) throw new Error("TPV_PENDING_REFUNDS_PREVENT_CLOSE");
            const countedMinor = toMinorUnits(input.countedCash, "COUNTED_CASH");
            const totals = await buildTpvSessionSummary(session);
            if (totals.reconciliationOk !== true) {
                throw new Error("TPV_RECONCILIATION_FAILED");
            }
            const differenceMinor = countedMinor - totals.expectedCashMinor;
            const reason = String(input.differenceReason || "").trim();
            if (differenceMinor !== 0 && reason.length < 3) throw new Error("TPV_COUNT_DIFFERENCE_REASON_REQUIRED");
            const requestFingerprint = makeRequestFingerprint({
                sessionId: session.sessionId,
                countedCashMinor: countedMinor,
                differenceReason: reason,
            });

            const existing = await queryTpvRecords(TPV_COLLECTIONS.TICKET_Z, wql.eq("sessionId", session.sessionId));
            if (existing.length) {
                const prior = existing[0];
                if (prior.closed !== true) throw new Error("TPV_Z_RECORD_INVALID");
                if (prior.requestFingerprint && prior.requestFingerprint !== requestFingerprint) {
                    throw new Error("TPV_IDEMPOTENCY_CONFLICT");
                }
                if (!prior.requestFingerprint && (
                    Number(prior.totals?.countedCashMinor) !== countedMinor ||
                    String(prior.totals?.differenceReason || "") !== reason
                )) throw new Error("TPV_IDEMPOTENCY_CONFLICT");

                // A durable Z record may outlive a failed projection update. Reconcile
                // CajaActual from the immutable close record before confirming replay.
                const priorCountedCashMinor = Number(prior.totals?.countedCashMinor ?? countedMinor);
                const priorExpectedCashMinor = Number(prior.totals?.expectedCashMinor ?? totals.expectedCashMinor);
                const priorDifferenceMinor = Number(
                    prior.totals?.differenceMinor ?? (priorCountedCashMinor - priorExpectedCashMinor)
                );
                if (![priorCountedCashMinor, priorExpectedCashMinor, priorDifferenceMinor]
                    .every(Number.isSafeInteger)) {
                    throw new Error("TPV_CLOSE_RECORD_TOTALS_INVALID");
                }
                const priorReason = String(prior.totals?.differenceReason || reason);
                const priorClosedAt = prior.generatedAt instanceof Date
                    ? prior.generatedAt
                    : new Date(prior.generatedAt || prior._createdDate);
                if (Number.isNaN(priorClosedAt.getTime())) throw new Error("TPV_CLOSE_TIMESTAMP_INVALID");

                await persistTpvSessionClose({
                    sessionId: prior.sessionId || session.sessionId,
                    countedCashMinor: priorCountedCashMinor,
                    expectedCashMinor: priorExpectedCashMinor,
                    differenceMinor: priorDifferenceMinor,
                    reason: priorReason,
                    operatorId: String(
                        prior.totals?.operatorId ||
                        prior.totals?.closedByMemberId ||
                        operator.operatorId
                    ),
                    closedAt: priorClosedAt,
                    traceId,
                });
                await appendTpvAudit({
                    idempotencyKey: "TICKET_Z:" + TPV_RUNTIME_POLICY.SITE_ID + ":" + session.sessionId + ":AUDIT",
                    action: "TICKET_Z_CLOSED",
                    actorId: operator.operatorId,
                    entityType: "TICKET_Z",
                    entityId: prior.reportId,
                    traceId,
                    payload: { sessionId: session.sessionId, replayedClose: true },
                });

                return {
                    status: "SUCCESS",
                    data: {
                        reportId: prior.reportId,
                        sessionId: prior.sessionId || session.sessionId,
                        expectedCash: fromMinorUnits(priorExpectedCashMinor),
                        countedCash: fromMinorUnits(priorCountedCashMinor),
                        difference: fromMinorUnits(priorDifferenceMinor),
                        pendingSalesCount: Number(prior.totals?.pendingSalesCount || 0),
                        pendingSalesGross: fromMinorUnits(Number(prior.totals?.pendingSalesGrossMinor || 0)),
                        closed: true,
                        operationalStatus: "CERRADA",
                        operatorId: operator.operatorId,
                        actorId: operator.actorId,
                        integrationStatus: "NO_ENVIADO",
                        paymentStatus: "NOT_APPLICABLE",
                        now: new Date().toISOString(),
                        timeZone: SDK_CONFIG.TZ,
                        replayed: true,
                        fiscalLedgerWritten: false,
                    },
                    error: null,
                    traceId,
                };
            }
            assertNoPendingTpvSales(totals);
            const idempotencyKey = "TICKET_Z:" + TPV_RUNTIME_POLICY.SITE_ID + ":" + session.sessionId;
            const reportId = "Z-" + session.sessionId;
            const closedAt = new Date();
            const { item, replayed } = await insertTpvEvent(TPV_COLLECTIONS.TICKET_Z, idempotencyKey, {
                sessionId: session.sessionId,
                reportId,
                generatedAt: closedAt,
                status: "CERRADO",
                sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                closed: true,
                clientIdempotencyKey,
                requestFingerprint,
                totals: {
                    ...totals,
                    countedCashMinor: countedMinor,
                    differenceMinor,
                    differenceReason: reason,
                    closedByMemberId: operator.operatorId,
                    actorId: operator.actorId,
                    operatorId: operator.operatorId,
                },
                payload: { traceId, sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE, siteId: operator.siteId, sessionId: session.sessionId, immutableAfterCreation: true },
            });
            persisted = true;
            await persistTpvSessionClose({
                sessionId: session.sessionId,
                countedCashMinor: countedMinor,
                expectedCashMinor: totals.expectedCashMinor,
                differenceMinor,
                reason,
                operatorId: operator.operatorId,
                closedAt,
                traceId,
            });
            await appendTpvAudit({
                idempotencyKey: idempotencyKey + ":AUDIT",
                action: "TICKET_Z_CLOSED",
                actorId: operator.operatorId,
                entityType: "TICKET_Z",
                entityId: reportId,
                traceId,
                payload: { sessionId: session.sessionId, differenceMinor },
            });
            return {
                status: "SUCCESS",
                data: {
                    reportId: item.reportId,
                    sessionId: session.sessionId,
                    expectedCash: fromMinorUnits(totals.expectedCashMinor),
                    countedCash: fromMinorUnits(countedMinor),
                    difference: fromMinorUnits(differenceMinor),
                    pendingSalesCount: Number(totals.pendingSalesCount || 0),
                    pendingSalesGross: fromMinorUnits(Number(totals.pendingSalesGrossMinor || 0)),
                    replayed,
                    closed: true,
                    operationalStatus: "CERRADA",
                    operatorId: operator.operatorId,
                    actorId: operator.actorId,
                    integrationStatus: "NO_ENVIADO",
                    paymentStatus: "NOT_APPLICABLE",
                    now: new Date().toISOString(),
                    timeZone: SDK_CONFIG.TZ,
                    fiscalLedgerWritten: false,
                },
                error: null,
                traceId,
            };
            });
        } catch (error) {
            return { status: "ERROR", data: null, error: normalizeTpvError(error, "TPV_TICKET_Z_FAILED"), persisted, recoverable: persisted, traceId };
        }
    }
);
