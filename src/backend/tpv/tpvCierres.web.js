import { Permissions, webMethod } from "wix-web-module";
import { resolveTpvContext } from "backend/tpv/tpvContext";
import { enforceTpvRateLimit, getTpvIdentityContext, requireTpvStaffCollaboratorAccess, requireTpvMarianManager } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { SDK_CONFIG, TPV_COLLECTIONS, TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { appendTpvAudit, assertTpvLedgerTypeSupported, closeTpvCajaSessionProjection, getPendingTpvRefunds, insertTpvEvent, latestOpenTpvSession, latestTpvSession, markTpvSessionClosePending, queryTpvRecords, withTpvSessionLock } from "backend/tpv/tpvRepository";
import { assertNoPendingTpvSales, buildTpvSessionSummary, calculateTpvZCountReconciliation, TPV_Z_PAYMENT_METHODS } from "backend/tpv/tpvCierresCore";
import { fromMinorUnits, makeRequestFingerprint, normalizeClientIdempotencyKey, toMinorUnits } from "backend/tpv/tpvUtils";
import { wql } from "backend/dataAccess";
import { createQaRecordMarker, ensureQaRecordMarker } from "backend/qaRecordMarker";

import { normalizeTpvError } from "backend/tpv/tpvError";
import { dispatchRawSourceBestEffort } from "backend/exports/rawSourceDispatch";
import { buildRawSourceEventKey } from "backend/rawSource/rawEnvelope";

function _madridDateKey(value) {
    const date = value instanceof Date ? value : new Date(value || "");
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString("sv-SE", { timeZone: SDK_CONFIG.TZ });
}

async function persistTpvSessionClose({
    sessionId,
    countedByPaymentMethodMinor,
    expectedByPaymentMethodMinor,
    differenceByPaymentMethodMinor,
    cashWithdrawnMinor,
    fundCashMinor,
    reason,
    operatorId,
    closedAt,
    traceId,
}) {
    const countedCashMinor = countedByPaymentMethodMinor.EFECTIVO;
    const expectedCashMinor = expectedByPaymentMethodMinor.EFECTIVO;
    const differenceMinor = differenceByPaymentMethodMinor.EFECTIVO;
    const closeMovementPayload = {
        countedByPaymentMethodMinor,
        expectedByPaymentMethodMinor,
        differenceByPaymentMethodMinor,
        cashWithdrawnMinor,
        fundCashMinor,
        countedCashMinor,
        expectedCashMinor,
        differenceMinor,
    };
    const priorMovements = await queryTpvRecords(
        TPV_COLLECTIONS.MOVIMIENTOS_CAJA,
        wql.and(wql.eq("sessionId", sessionId), wql.eq("movementType", "CIERRE"))
    );
    if (priorMovements.length > 1) throw new Error("TPV_CLOSE_MOVEMENT_DUPLICATE");

    let movement = priorMovements[0] ? { ...priorMovements[0], replayed: true } : null;
    if (movement) {
        const payload = movement.payload || {};
        if (Number(movement.amountMinor) !== cashWithdrawnMinor ||
            movement.paymentMethod !== "EFECTIVO" ||
            movement.reason !== "RETIRADA_CIERRE_Z" ||
            makeRequestFingerprint({
            countedByPaymentMethodMinor: payload.countedByPaymentMethodMinor,
            expectedByPaymentMethodMinor: payload.expectedByPaymentMethodMinor,
            differenceByPaymentMethodMinor: payload.differenceByPaymentMethodMinor,
            cashWithdrawnMinor: Number(payload.cashWithdrawnMinor),
            fundCashMinor: Number(payload.fundCashMinor),
            countedCashMinor: Number(payload.countedCashMinor),
            expectedCashMinor: Number(payload.expectedCashMinor),
            differenceMinor: Number(payload.differenceMinor),
        }) !== makeRequestFingerprint(closeMovementPayload)) {
            throw new Error("TPV_IDEMPOTENCY_CONFLICT");
        }
    } else {
        const result = await insertTpvEvent(
            TPV_COLLECTIONS.MOVIMIENTOS_CAJA,
            sessionId + "-CIERRE",
            {
                sessionId,
                movementType: "CIERRE",
                amountMinor: cashWithdrawnMinor,
                paymentMethod: "EFECTIVO",
                reason: "RETIRADA_CIERRE_Z",
                createdAt: closedAt,
                operatorId,
                payload: {
                    traceId,
                    ...closeMovementPayload,
                    observations: reason,
                    operatorId,
                },
            }
        );
        movement = { ...result.item, replayed: result.replayed === true };
    }

    const projection = await closeTpvCajaSessionProjection({
        sessionId,
        countedCash: fromMinorUnits(countedCashMinor),
        expectedCash: fromMinorUnits(expectedCashMinor),
        difference: fromMinorUnits(differenceMinor),
        countedByPaymentMethod: Object.fromEntries(TPV_Z_PAYMENT_METHODS.map((method) => [
            method,
            fromMinorUnits(countedByPaymentMethodMinor[method]),
        ])),
        expectedByPaymentMethod: Object.fromEntries(TPV_Z_PAYMENT_METHODS.map((method) => [
            method,
            fromMinorUnits(expectedByPaymentMethodMinor[method]),
        ])),
        differenceByPaymentMethod: Object.fromEntries(TPV_Z_PAYMENT_METHODS.map((method) => [
            method,
            fromMinorUnits(differenceByPaymentMethodMinor[method]),
        ])),
        cashWithdrawn: fromMinorUnits(cashWithdrawnMinor),
        fundCash: fromMinorUnits(fundCashMinor),
        operatorId,
        closedAt,
    });
    return { movement, projection };
}

function normalizeZCountAttempt(value) {
    const attempt = value === undefined || value === null || value === "" ? 1 : Number(value);
    if (!Number.isSafeInteger(attempt) || ![1, 2].includes(attempt)) {
        throw new Error("TPV_Z_COUNT_ATTEMPT_INVALID");
    }
    return attempt;
}

function normalizeCountedByPaymentMethod(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("TPV_Z_COUNT_METHODS_INVALID");
    }
    const supplied = Object.keys(value).sort();
    const expected = [...TPV_Z_PAYMENT_METHODS].sort();
    if (supplied.length !== expected.length ||
        supplied.some((method, index) => method !== expected[index])) {
        throw new Error("TPV_Z_COUNT_METHODS_INVALID");
    }
    return Object.fromEntries(TPV_Z_PAYMENT_METHODS.map((method) => [
        method,
        toMinorUnits(value[method], "COUNTED_" + method),
    ]));
}

function zCountAttemptKey(sessionId, attempt) {
    return "TICKET_Z_COUNT:" + TPV_RUNTIME_POLICY.SITE_ID + ":" + sessionId + ":" + attempt;
}

async function getZCountAttemptAudit(sessionId, attempt) {
    const dedupeKey = zCountAttemptKey(sessionId, attempt);
    const records = await queryTpvRecords(
        TPV_COLLECTIONS.AUDITORIA,
        wql.eq("dedupeKey", dedupeKey)
    );
    if (records.length > 1) throw new Error("TPV_Z_COUNT_AUDIT_DUPLICATE");
    return records[0] || null;
}

async function persistZCountAttemptAudit({
    sessionId,
    attempt,
    countedByPaymentMethodMinor,
    expectedByPaymentMethodMinor,
    differenceByPaymentMethodMinor,
    matched,
    cashWithdrawnMinor,
    operator,
    traceId,
    recordMarker,
}) {
    const key = zCountAttemptKey(sessionId, attempt);
    const payload = {
        sessionId,
        countAttempt: attempt,
        countedByPaymentMethodMinor,
        expectedByPaymentMethodMinor,
        differenceByPaymentMethodMinor,
        matched: matched === true,
        cashWithdrawnMinor,
        operatorId: operator.operatorId,
        ...(recordMarker ? { recordMarker } : {}),
    };
    const prior = await getZCountAttemptAudit(sessionId, attempt);
    if (prior) {
        if (makeRequestFingerprint(prior.payload?.countedByPaymentMethodMinor) !==
                makeRequestFingerprint(countedByPaymentMethodMinor) ||
            Number(prior.payload?.cashWithdrawnMinor) !== cashWithdrawnMinor) {
            throw new Error("TPV_IDEMPOTENCY_CONFLICT");
        }
        const stale = prior.payload?.matched !== (matched === true) ||
            makeRequestFingerprint(prior.payload?.expectedByPaymentMethodMinor) !==
                makeRequestFingerprint(expectedByPaymentMethodMinor) ||
            makeRequestFingerprint(prior.payload?.differenceByPaymentMethodMinor) !==
                makeRequestFingerprint(differenceByPaymentMethodMinor);
        return { item: prior, replayed: true, stale };
    }
    const appended = await appendTpvAudit({
        idempotencyKey: key,
        action: "TICKET_Z_COUNT_ATTEMPT_" + attempt,
        actorId: operator.operatorId,
        entityType: "TICKET_Z_COUNT",
        entityId: sessionId,
        traceId,
        payload,
    });
    return { ...appended, stale: false };
}

function zMinorMapToMoney(value) {
    return Object.fromEntries(TPV_Z_PAYMENT_METHODS.map((method) => [
        method,
        fromMinorUnits(Number(value?.[method] ?? 0)),
    ]));
}

function zCloseResponse(record, operator, traceId, replayed = false) {
    const totals = record.totals || {};
    const countedByPaymentMethodMinor = totals.countedByPaymentMethodMinor;
    const expectedByPaymentMethodMinor = totals.expectedByPaymentMethodMinor;
    const differenceByPaymentMethodMinor = totals.differenceByPaymentMethodMinor;
    if (!countedByPaymentMethodMinor || !expectedByPaymentMethodMinor || !differenceByPaymentMethodMinor) {
        throw new Error("TPV_CLOSE_RECORD_TOTALS_INVALID");
    }
    return {
        status: "SUCCESS",
        data: {
            reportId: record.reportId,
            sessionId: record.sessionId,
            expectedCash: fromMinorUnits(Number(totals.expectedCashMinor)),
            countedCash: fromMinorUnits(Number(totals.countedCashMinor)),
            difference: fromMinorUnits(Number(totals.differenceMinor)),
            expectedByPaymentMethod: zMinorMapToMoney(expectedByPaymentMethodMinor),
            countedByPaymentMethod: zMinorMapToMoney(countedByPaymentMethodMinor),
            firstCountedByPaymentMethod: zMinorMapToMoney(
                totals.firstCountedByPaymentMethodMinor || countedByPaymentMethodMinor
            ),
            secondCountedByPaymentMethod: totals.secondCountedByPaymentMethodMinor
                ? zMinorMapToMoney(totals.secondCountedByPaymentMethodMinor)
                : null,
            differenceByPaymentMethod: zMinorMapToMoney(differenceByPaymentMethodMinor),
            differenceReason: String(totals.differenceReason || ""),
            cashWithdrawn: fromMinorUnits(Number(totals.cashWithdrawnMinor)),
            fundCash: fromMinorUnits(Number(totals.fundCashMinor)),
            settledNonCashByPaymentMethod: zMinorMapToMoney(totals.settledNonCashByPaymentMethodMinor || {}),
            countAttempt: Number(totals.countAttempt || 1),
            countReconciliationStatus: String(totals.countReconciliationStatus || ""),
            pendingSalesCount: Number(totals.pendingSalesCount || 0),
            pendingSalesGross: fromMinorUnits(Number(totals.pendingSalesGrossMinor || 0)),
            closed: record.closed === true,
            operationalStatus: "CERRADA",
            operatorId: operator.operatorId,
            actorId: operator.actorId,
            integrationStatus: "NO_ENVIADO",
            paymentStatus: "NOT_APPLICABLE",
            now: new Date().toISOString(),
            timeZone: SDK_CONFIG.TZ,
            replayed,
            fiscalLedgerWritten: false,
        },
        error: null,
        traceId,
    };
}

async function finalizeTpvZClose({
    session,
    operator,
    clientIdempotencyKey,
    countAttempt,
    firstCountedByPaymentMethodMinor,
    countedByPaymentMethodMinor,
    reconciliation,
    cashWithdrawnMinor,
    reason,
    totals,
    traceId,
    recordMarker,
    onPersisted,
}) {
    const countedCashMinor = countedByPaymentMethodMinor.EFECTIVO;
    if (cashWithdrawnMinor > countedCashMinor) {
        throw new Error("TPV_CASH_WITHDRAWAL_EXCEEDS_COUNTED_CASH");
    }
    assertNoPendingTpvSales(totals);
    const fundCashMinor = countedCashMinor - cashWithdrawnMinor;
    const differenceReason = String(reason || "").trim();
    const requestFingerprint = makeRequestFingerprint({
        sessionId: session.sessionId,
        countAttempt,
        countedByPaymentMethodMinor,
        cashWithdrawnMinor,
        differenceReason,
    });
    const existing = await queryTpvRecords(
        TPV_COLLECTIONS.TICKET_Z,
        wql.eq("sessionId", session.sessionId)
    );
    if (existing.length > 1) throw new Error("TPV_CLOSE_RECORD_DUPLICATE");
    if (existing.length === 1) {
        const prior = existing[0];
        if (prior.closed !== true || prior.requestFingerprint !== requestFingerprint) {
            throw new Error("TPV_IDEMPOTENCY_CONFLICT");
        }
        const priorTotals = prior.totals || {};
        onPersisted?.();
        await persistTpvSessionClose({
            sessionId: prior.sessionId,
            countedByPaymentMethodMinor: priorTotals.countedByPaymentMethodMinor,
            expectedByPaymentMethodMinor: priorTotals.expectedByPaymentMethodMinor,
            differenceByPaymentMethodMinor: priorTotals.differenceByPaymentMethodMinor,
            cashWithdrawnMinor: priorTotals.cashWithdrawnMinor,
            fundCashMinor: priorTotals.fundCashMinor,
            reason: priorTotals.differenceReason || "",
            operatorId: String(priorTotals.operatorId || operator.operatorId),
            closedAt: prior.generatedAt,
            traceId,
        });
        onPersisted?.();
        return zCloseResponse(prior, operator, traceId, true);
    }

    const expectedByPaymentMethodMinor = reconciliation.expectedByPaymentMethodMinor;
    const differenceByPaymentMethodMinor = reconciliation.differenceByPaymentMethodMinor;
    const settledNonCashByPaymentMethodMinor = Object.fromEntries(
        TPV_Z_PAYMENT_METHODS.map((method) => [
            method,
            method === "EFECTIVO" ? 0 : countedByPaymentMethodMinor[method],
        ])
    );
    const countReconciliationStatus = countAttempt === 1
        ? "MATCHED_FIRST_COUNT"
        : (reconciliation.matched ? "MATCHED_SECOND_COUNT" : "MISMATCH_ACCEPTED_SECOND_COUNT");
    const idempotencyKey = "TICKET_Z:" + TPV_RUNTIME_POLICY.SITE_ID + ":" + session.sessionId;
    const reportId = "Z-" + session.sessionId;
    const closedAt = new Date();
    const totalsRecord = {
        ...totals,
        countedCashMinor,
        expectedCashMinor: expectedByPaymentMethodMinor.EFECTIVO,
        differenceMinor: differenceByPaymentMethodMinor.EFECTIVO,
        countedByPaymentMethodMinor,
        expectedByPaymentMethodMinor,
        differenceByPaymentMethodMinor,
        cashWithdrawnMinor,
        fundCashMinor,
        settledNonCashByPaymentMethodMinor,
        countAttempt,
        countReconciliationStatus,
        firstCountedByPaymentMethodMinor: firstCountedByPaymentMethodMinor || countedByPaymentMethodMinor,
        secondCountedByPaymentMethodMinor: countAttempt === 2 ? countedByPaymentMethodMinor : null,
        differenceReason,
        ...(recordMarker ? { recordMarker } : {}),
        closedByMemberId: operator.operatorId,
        actorId: operator.actorId,
        operatorId: operator.operatorId,
    };
    const { item, replayed } = await insertTpvEvent(TPV_COLLECTIONS.TICKET_Z, idempotencyKey, {
        sessionId: session.sessionId,
        reportId,
        operationDate: String(session.operationDate || _madridDateKey(session.openedAt) || _madridDateKey(closedAt)),
        openedAt: session.openedAt instanceof Date
            ? session.openedAt.toISOString()
            : new Date(session.openedAt).toISOString(),
        generatedAt: closedAt,
        status: "CERRADO",
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
        closed: true,
        clientIdempotencyKey,
        requestFingerprint,
        totals: totalsRecord,
        ...(recordMarker ? { recordMarker } : {}),
        payload: {
            traceId,
            sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
            siteId: operator.siteId,
            sessionId: session.sessionId,
            immutableAfterCreation: true,
        },
    });
    onPersisted?.();
    const persistedClose = await persistTpvSessionClose({
        sessionId: session.sessionId,
        countedByPaymentMethodMinor,
        expectedByPaymentMethodMinor,
        differenceByPaymentMethodMinor,
        cashWithdrawnMinor,
        fundCashMinor,
        reason: differenceReason,
        operatorId: operator.operatorId,
        closedAt,
        traceId,
    });
    if (!replayed && !persistedClose?.movement?.replayed) {
        const eventId = "CIERRE_Z:" + String(session.sessionId);
        const rawPayload = {
            cierreId: String(item.reportId || reportId),
            fechaCierre: closedAt.toISOString(),
            zNumber: String(item.reportId || reportId),
            expectedCashMinor: Number(expectedByPaymentMethodMinor.EFECTIVO),
            countedCashMinor: Number(countedByPaymentMethodMinor.EFECTIVO),
            countedCashConfirmMinor: Number(countedByPaymentMethodMinor.EFECTIVO),
            varianceMinor: Number(differenceByPaymentMethodMinor.EFECTIVO),
            salesCount: Number(totals?.salesCount || 0),
            totalSalesMinor: Number(totals?.totalSalesMinor || 0),
            status: "CERRADO",
            traceId: String(traceId || ""),
        };
        await dispatchRawSourceBestEffort({
            eventId,
            eventKey: buildRawSourceEventKey({
                sourceSystem: "MARIAN_CASH",
                sourceDomain: "cash",
                eventId,
                sourceRevision: "",
            }),
            eventType: "CIERRE_Z_COMPLETED",
            schemaVersion: "1.0.0",
            sourceSystem: "MARIAN_CASH",
            sourceDomain: "cash",
            sourceCollection: "HistoricoCierresZ",
            sourceRecordId: String(item.reportId || reportId),
            occurredAt: closedAt.toISOString(),
            correlationId: String(traceId || session.sessionId),
            traceId: String(traceId || ""),
            rawPayload,
        });
    }
    await appendTpvAudit({
        idempotencyKey: idempotencyKey + ":AUDIT",
        action: "TICKET_Z_CLOSED",
        actorId: operator.operatorId,
        entityType: "TICKET_Z",
        entityId: item.reportId,
        traceId,
        payload: {
            sessionId: session.sessionId,
            countedByPaymentMethodMinor,
            expectedByPaymentMethodMinor,
            differenceByPaymentMethodMinor,
            cashWithdrawnMinor,
            fundCashMinor,
            countAttempt,
            countReconciliationStatus,
            ...(recordMarker ? { recordMarker } : {}),
        },
    });
    return zCloseResponse(item, operator, traceId, replayed);
}

export const obtenerResumenCaja = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-session-summary");

        try {
            await requireTpvStaffCollaboratorAccess(traceId);
            const operator = await getTpvIdentityContext(traceId);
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
    Permissions.Anyone,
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
    Permissions.Anyone,
    async (input = {}) => {
        let persisted = false;
        const traceId = makeTraceId("tpv-ticket-z");

        try {
            const operator = await resolveTpvContext(traceId);
            await requireTpvMarianManager(traceId);
            assertTpvLedgerTypeSupported("physical");
            await enforceTpvRateLimit(operator.operatorId, traceId);
            const clientIdempotencyKey = normalizeClientIdempotencyKey(input.idempotencyKey);
            const requestedSessionId = String(input.sessionId || "").trim();
            if (!requestedSessionId) throw new Error("TPV_SESSION_REQUIRED");
            const countAttempt = normalizeZCountAttempt(input.countAttempt);
            const countedByPaymentMethodMinor = normalizeCountedByPaymentMethod(input.countedByPaymentMethod);
            const cashWithdrawnMinor = toMinorUnits(input.cashWithdrawn, "CASH_WITHDRAWN");
            const reason = String(input.differenceReason || "").trim();
            const markerOptions = { idempotencyKey: clientIdempotencyKey, sessionId: requestedSessionId };
            const recordMarker = ensureQaRecordMarker(
                input.recordMarker || createQaRecordMarker(markerOptions),
                markerOptions
            );
            const requestFingerprint = makeRequestFingerprint({
                sessionId: requestedSessionId,
                countAttempt,
                countedByPaymentMethodMinor,
                cashWithdrawnMinor,
                differenceReason: reason,
            });

            const session = await latestTpvSession();
            if ((!session || session.status !== "ABIERTA") && requestedSessionId) {
                const priorClose = await queryTpvRecords(
                    TPV_COLLECTIONS.TICKET_Z,
                    wql.eq("sessionId", requestedSessionId)
                );
                if (priorClose.length > 1) throw new Error("TPV_CLOSE_RECORD_DUPLICATE");
                if (priorClose.length === 1) {
                    return await withTpvSessionLock(requestedSessionId, traceId, async () => {
                        const lockedClose = await queryTpvRecords(
                            TPV_COLLECTIONS.TICKET_Z,
                            wql.eq("sessionId", requestedSessionId)
                        );
                        if (lockedClose.length !== 1) throw new Error("TPV_CLOSE_RECORD_DUPLICATE");
                        const prior = lockedClose[0];
                        if (prior.closed !== true || prior.requestFingerprint !== requestFingerprint) {
                            throw new Error("TPV_IDEMPOTENCY_CONFLICT");
                        }
                        const priorTotals = prior.totals || {};
                        persisted = true;
                        await persistTpvSessionClose({
                            sessionId: prior.sessionId,
                            countedByPaymentMethodMinor: priorTotals.countedByPaymentMethodMinor,
                            expectedByPaymentMethodMinor: priorTotals.expectedByPaymentMethodMinor,
                            differenceByPaymentMethodMinor: priorTotals.differenceByPaymentMethodMinor,
                            cashWithdrawnMinor: priorTotals.cashWithdrawnMinor,
                            fundCashMinor: priorTotals.fundCashMinor,
                            reason: priorTotals.differenceReason || "",
                            operatorId: String(priorTotals.operatorId || operator.operatorId),
                            closedAt: prior.generatedAt,
                            traceId,
                        });
                        await appendTpvAudit({
                            idempotencyKey: "TICKET_Z:" + TPV_RUNTIME_POLICY.SITE_ID + ":" + prior.sessionId + ":AUDIT",
                            action: "TICKET_Z_CLOSED",
                            actorId: String(priorTotals.operatorId || operator.operatorId),
                            entityType: "TICKET_Z",
                            entityId: prior.reportId,
                            traceId,
                            payload: {
                                sessionId: prior.sessionId,
                                countedByPaymentMethodMinor: priorTotals.countedByPaymentMethodMinor,
                                expectedByPaymentMethodMinor: priorTotals.expectedByPaymentMethodMinor,
                                differenceByPaymentMethodMinor: priorTotals.differenceByPaymentMethodMinor,
                                cashWithdrawnMinor: priorTotals.cashWithdrawnMinor,
                                fundCashMinor: priorTotals.fundCashMinor,
                                countAttempt: priorTotals.countAttempt,
                                countReconciliationStatus: priorTotals.countReconciliationStatus,
                                ...(priorTotals.recordMarker ? { recordMarker: priorTotals.recordMarker } : {}),
                            },
                        });
                        return zCloseResponse(prior, operator, traceId, true);
                    });
                }
            }
            if (!session || session.sessionId !== requestedSessionId || session.status !== "ABIERTA") {
                throw new Error("TPV_SESSION_NOT_OPEN");
            }
            if (countAttempt === 1 && session.closePending === true) {
                const priorAttempt = await getZCountAttemptAudit(session.sessionId, 1);
                if (!priorAttempt ||
                    makeRequestFingerprint(priorAttempt.payload?.countedByPaymentMethodMinor) !==
                        makeRequestFingerprint(countedByPaymentMethodMinor) ||
                    Number(priorAttempt.payload?.cashWithdrawnMinor) !== cashWithdrawnMinor) {
                    throw new Error("TPV_IDEMPOTENCY_CONFLICT");
                }
                const pendingTotals = await buildTpvSessionSummary(session);
                const priorReconciliation = calculateTpvZCountReconciliation({
                    totals: pendingTotals,
                    countedByPaymentMethodMinor,
                });
                return {
                    status: "SUCCESS",
                    data: {
                        recountRequired: true,
                        countAttempt: 1,
                        expectedByPaymentMethod: zMinorMapToMoney(priorReconciliation.expectedByPaymentMethodMinor),
                        countedByPaymentMethod: zMinorMapToMoney(priorReconciliation.countedByPaymentMethodMinor),
                        differenceByPaymentMethod: zMinorMapToMoney(priorReconciliation.differenceByPaymentMethodMinor),
                        sessionId: session.sessionId,
                        closed: false,
                        operationalStatus: "CIERRE_PENDIENTE",
                        cashWithdrawn: fromMinorUnits(cashWithdrawnMinor),
                        differenceReason: reason,
                    },
                    error: null,
                    traceId,
                };
            }
            if (countAttempt === 2 && session.closePending !== true) {
                throw new Error("TPV_Z_FIRST_COUNT_REQUIRED");
            }
            return await withTpvSessionLock(session.sessionId, traceId, async () => {
                const activeSession = await latestTpvSession();
                if (!activeSession || activeSession.sessionId !== session.sessionId ||
                    activeSession.status !== "ABIERTA") {
                    throw new Error("TPV_SESSION_CLOSED");
                }
                if (countAttempt === 2 && activeSession.closePending !== true) {
                    throw new Error("TPV_Z_FIRST_COUNT_REQUIRED");
                }
                const pendingRefunds = await getPendingTpvRefunds(session.sessionId);
                if (pendingRefunds.length > 0) throw new Error("TPV_PENDING_REFUNDS_PREVENT_CLOSE");
                const totals = await buildTpvSessionSummary(activeSession);
                if (totals.reconciliationOk !== true) {
                    throw new Error("TPV_RECONCILIATION_FAILED");
                }
                assertNoPendingTpvSales(totals);
                const reconciliation = calculateTpvZCountReconciliation({
                    totals,
                    countedByPaymentMethodMinor,
                });
                if (countAttempt === 2 && !reconciliation.matched && !reason) {
                    throw new Error("TPV_COUNT_DIFFERENCE_REASON_REQUIRED");
                }

                if ((countAttempt === 2 || reconciliation.matched) &&
                    cashWithdrawnMinor > countedByPaymentMethodMinor.EFECTIVO) {
                    throw new Error("TPV_CASH_WITHDRAWAL_EXCEEDS_COUNTED_CASH");
                }

                if (countAttempt === 1) {
                    const attempt = await persistZCountAttemptAudit({
                        sessionId: session.sessionId,
                        attempt: 1,
                        countedByPaymentMethodMinor,
                        expectedByPaymentMethodMinor: reconciliation.expectedByPaymentMethodMinor,
                        differenceByPaymentMethodMinor: reconciliation.differenceByPaymentMethodMinor,
                        matched: reconciliation.matched,
                        cashWithdrawnMinor,
                        operator,
                        traceId,
                        recordMarker,
                    });
                    if (!reconciliation.matched || attempt.stale === true) {
                        await markTpvSessionClosePending({
                            sessionId: session.sessionId,
                            operatorId: operator.operatorId,
                            attemptId: zCountAttemptKey(session.sessionId, 1),
                            traceId,
                        });
                        const pendingReadback = await latestTpvSession();
                        if (!pendingReadback || pendingReadback.closePending !== true) {
                            throw new Error("TPV_CLOSE_PENDING_READBACK_FAILED");
                        }
                        return {
                            status: "SUCCESS",
                            data: {
                                recountRequired: true,
                                countAttempt: 1,
                                expectedByPaymentMethod: zMinorMapToMoney(reconciliation.expectedByPaymentMethodMinor),
                                countedByPaymentMethod: zMinorMapToMoney(reconciliation.countedByPaymentMethodMinor),
                                differenceByPaymentMethod: zMinorMapToMoney(reconciliation.differenceByPaymentMethodMinor),
                                sessionId: session.sessionId,
                                closed: false,
                                operationalStatus: "CIERRE_PENDIENTE",
                                cashWithdrawn: fromMinorUnits(cashWithdrawnMinor),
                                differenceReason: reason,
                                auditReplayed: attempt.replayed === true,
                            },
                            error: null,
                            traceId,
                        };
                    }
                } else {
                    const firstAttempt = await getZCountAttemptAudit(session.sessionId, 1);
                    if (!firstAttempt || firstAttempt.payload?.matched !== false) {
                        throw new Error("TPV_Z_FIRST_COUNT_REQUIRED");
                    }
                    await persistZCountAttemptAudit({
                        sessionId: session.sessionId,
                        attempt: 2,
                        countedByPaymentMethodMinor,
                        expectedByPaymentMethodMinor: reconciliation.expectedByPaymentMethodMinor,
                        differenceByPaymentMethodMinor: reconciliation.differenceByPaymentMethodMinor,
                        matched: reconciliation.matched,
                        cashWithdrawnMinor,
                        operator,
                        traceId,
                    });
                    const firstCountedByPaymentMethodMinor = firstAttempt.payload.countedByPaymentMethodMinor;
                    return await finalizeTpvZClose({
                        session: activeSession,
                        operator,
                        clientIdempotencyKey,
                        countAttempt: 2,
                        firstCountedByPaymentMethodMinor,
                        countedByPaymentMethodMinor,
                        reconciliation,
                        cashWithdrawnMinor,
                        reason,
                        totals,
                        traceId,
                        recordMarker,
                        onPersisted: () => { persisted = true; },
                    });
                }

                return await finalizeTpvZClose({
                    session: activeSession,
                    operator,
                    clientIdempotencyKey,
                    countAttempt: 1,
                    firstCountedByPaymentMethodMinor: countedByPaymentMethodMinor,
                    countedByPaymentMethodMinor,
                    reconciliation,
                    cashWithdrawnMinor,
                    reason,
                    totals,
                    traceId,
                    recordMarker,
                    onPersisted: () => { persisted = true; },
                });
            });
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: normalizeTpvError(error, "TPV_TICKET_Z_FAILED"),
                persisted,
                recoverable: persisted,
                traceId,
            };
        }
    }
);
