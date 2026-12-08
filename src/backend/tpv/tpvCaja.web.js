import { Permissions, webMethod } from "wix-web-module";
import { resolveTpvContext } from "backend/tpv/tpvContext";
import { getMyCajeroContext } from "backend/security";
import { enforceTpvRateLimit } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { SDK_CONFIG, TPV_COLLECTIONS } from "backend/internalConfig";
import { appendTpvAudit, appendQaSyntheticCompensationDisposition, assertTpvLedgerTypeSupported, initializeTpvCaja, readTpvCajaSnapshot, insertTpvEvent, latestOpenTpvSession, latestTpvSession, queryTpvRecords, reconcileUnverifiedCajaActual, migrateSyntheticLegacyCajaActual, repairTpvSessionCloseFromTicketZ, withTpvSessionLock } from "backend/tpv/tpvRepository";
import { buildTpvSessionSummary } from "backend/tpv/tpvCierresCore";
import { wql } from "backend/dataAccess";
import { fromMinorUnits, makeTpvPayload, toMinorUnits } from "backend/tpv/tpvUtils";
import { normalizeTpvError } from "backend/tpv/tpvError";

function errorResult(error, fallbackCode = "TPV_OPERATION_FAILED", traceId = null, extra = {}) {
    return {
        status: "ERROR",
        data: null,
        error: normalizeTpvError(error, fallbackCode),
        ...(traceId ? { traceId } : {}),
        persisted: false,
        ...extra,
    };
}

const OPERATIONAL_CASH_STATUS = Object.freeze({
    OPEN: "ABIERTA",
    CLOSED: "CERRADA",
    NONE: "SIN_SESION",
});

function operationalStatus(value) {
    const status = String(value || "").toUpperCase();
    if (status === OPERATIONAL_CASH_STATUS.OPEN) return OPERATIONAL_CASH_STATUS.OPEN;
    if (status === OPERATIONAL_CASH_STATUS.CLOSED) return OPERATIONAL_CASH_STATUS.CLOSED;
    return OPERATIONAL_CASH_STATUS.NONE;
}


async function resolveNextOpeningFund(session) {
    if (!session) {
        return { openingCashMinor: null, openingCashSource: "INITIAL_DECLARATION" };
    }
    if (session.status !== OPERATIONAL_CASH_STATUS.CLOSED) {
        return { openingCashMinor: null, openingCashSource: null };
    }
    const closures = await queryTpvRecords(
        TPV_COLLECTIONS.TICKET_Z,
        wql.eq("sessionId", session.sessionId)
    );
    const closedRecords = closures.filter((record) => record.closed === true);
    if (closures.length === 0) {
        return { openingCashMinor: null, openingCashSource: "LEGACY_CLOSE_REQUIRES_DECLARATION" };
    }
    if (closedRecords.length !== 1) {
        throw new Error(closedRecords.length > 1
            ? "TPV_LAST_CLOSE_RECORD_DUPLICATE"
            : "TPV_LAST_CLOSE_RECORD_MISSING");
    }
    const totals = closedRecords[0].totals || {};
    const fundValue = totals.fundCashMinor;
    if (fundValue === undefined || fundValue === null) {
        const isNewFormat = Boolean(
            totals.countedByPaymentMethodMinor ||
            totals.expectedByPaymentMethodMinor ||
            totals.differenceByPaymentMethodMinor ||
            totals.cashWithdrawnMinor !== undefined
        );
        if (isNewFormat) throw new Error("TPV_LAST_CLOSE_FUND_INVALID");
        return { openingCashMinor: null, openingCashSource: "LEGACY_CLOSE_REQUIRES_DECLARATION" };
    }
    const openingCashMinor = Number(fundValue);
    const countedCashMinor = Number(totals.countedCashMinor);
    const cashWithdrawnMinor = Number(totals.cashWithdrawnMinor);
    if (!Number.isSafeInteger(openingCashMinor) || openingCashMinor < 0 ||
        !Number.isSafeInteger(countedCashMinor) || countedCashMinor < 0 ||
        !Number.isSafeInteger(cashWithdrawnMinor) || cashWithdrawnMinor < 0 ||
        countedCashMinor - cashWithdrawnMinor !== openingCashMinor) {
        throw new Error("TPV_LAST_CLOSE_FUND_INVALID");
    }
    return { openingCashMinor, openingCashSource: "LAST_CIERRE_Z" };
}

function responseClock() {
    return { now: new Date().toISOString(), timeZone: SDK_CONFIG.TZ };
}

function madridDayKey(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: SDK_CONFIG.TZ, year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return values.year + values.month + values.day;
}


/**
 * Administrative-only migration for the explicitly confirmed synthetic QA
 * opening-fund singleton. It does not create sales, cash movements or sessions.
 */
export const migrateSyntheticLegacyCajaActualAdmin = webMethod(
    Permissions.Admin,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-admin-synthetic-caja-migration");
        try {
            if (input?.confirmSyntheticQa !== true || Number(input?.expectedOpeningCash) !== 500) {
                throw new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_CONFIRMATION_REQUIRED");
            }
            const operator = await getMyCajeroContext(traceId);
            const result = await migrateSyntheticLegacyCajaActual(traceId, {
                actorId: operator.actorId,
                expectedOpeningCash: 500,
            });
            return {
                status: "SUCCESS",
                data: {
                    created: result.created,
                    replayed: result.replayed,
                    auditPersisted: result.auditPersisted,
                    auditId: result.auditId,
                    snapshot: result.snapshot,
                    economicEntriesCreated: 0,
                },
                error: null,
                traceId,
                persisted: true,
            };
        } catch (error) {
            return errorResult(error, "TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_FAILED", traceId, {
                persisted: error?.persisted === true,
                recoverable: error?.requiresReconciliation === true,
            });
        }
    }
);

/**
 * Appends an immutable QA disposition. The original COMPENSATION row is never
 * updated; the cron consults the resulting event before automatic replay.
 */
export const registerQaSyntheticCompensationDispositionAdmin = webMethod(
    Permissions.Admin,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-admin-qa-compensation-disposition");
        try {
            const operator = await getMyCajeroContext(traceId);
            const result = await appendQaSyntheticCompensationDisposition(traceId, {
                actorId: operator.actorId,
                compensationId: input?.compensationId,
                expectedOrderId: input?.expectedOrderId,
                expectedOrderNumber: input?.expectedOrderNumber,
                expectedAmountMinor: Number(input?.expectedAmountMinor),
                reason: input?.reason,
                confirmSyntheticQa: input?.confirmSyntheticQa === true,
            });
            if (!result.persisted || !result.auditId) {
                throw new Error("TPV_QA_SYNTHETIC_DISPOSITION_AUDIT_NOT_CONFIRMED");
            }
            return { status: "SUCCESS", data: result, error: null, traceId, persisted: true };
        } catch (error) {
            return errorResult(error, "TPV_QA_SYNTHETIC_DISPOSITION_FAILED", traceId, {
                persisted: error?.persisted === true,
                recoverable: error?.requiresReconciliation === true,
            });
        }
    }
);

export const obtenerEstadoCaja = webMethod(
    Permissions.Anyone,
    async () => {
        const traceId = makeTraceId("tpv-session-read");
        try {
            const operator = await resolveTpvContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            const session = await latestTpvSession();
            let cajaActual;
            try {
                cajaActual = await readTpvCajaSnapshot();
            } catch (error) {
                const code = String(error?.code || error?.message || "");
                if (code !== "TPV_CASH_REGISTER_NOT_PRESEEDED" || session) throw error;
                // Reads never create state. The first explicit SESSION_OPEN bootstraps
                // the singleton under the repository's projection lock.
                cajaActual = {
                    projectionStatus: "NOT_INITIALIZED",
                    canStartSession: true,
                    cashRegisterStatus: "CERRADA",
                    snapshotSource: null,
                    sessionId: null,
                    openedAt: null,
                    openedBy: null,
                };
            }
            const dayKey = madridDayKey();
            const nextOpeningFund = await resolveNextOpeningFund(session);
            const nextSessionPreview = {
                operationDate: dayKey.slice(0, 4) + "-" + dayKey.slice(4, 6) + "-" + dayKey.slice(6, 8),
                sessionId: "TPV-SESSION-" + dayKey,
                timeZone: SDK_CONFIG.TZ,
                openingCash: nextOpeningFund.openingCashMinor === null
                    ? null
                    : fromMinorUnits(nextOpeningFund.openingCashMinor),
                openingCashSource: nextOpeningFund.openingCashSource,
                preparedAt: new Date().toISOString(),
            };
            if (!session) {
                const canOpenSession = cajaActual.projectionStatus === "NOT_INITIALIZED" ||
                    cajaActual.cashRegisterStatus === OPERATIONAL_CASH_STATUS.CLOSED ||
                    cajaActual.canStartSession === true;
                return {
                    status: "SUCCESS",
                    data: {
                        status: OPERATIONAL_CASH_STATUS.NONE,
                        operationalStatus: OPERATIONAL_CASH_STATUS.NONE,
                        canOpenSession,
                        nextSessionPreview: canOpenSession ? nextSessionPreview : null,
                        cajaActual,
                        operationalWritesAvailable: false,
                        operationalWritesUnavailableReason: "TPV_SESSION_NOT_OPEN",
                        sessionId: null,
                        operatorId: null,
                        actorId: null,
                        operatorResourceId: null,
                        authenticatedOperatorId: operator.operatorId,
                        authenticatedActorId: operator.actorId,
                        authenticatedDisplayName: operator.operatorDisplayName,
                        integrationStatus: "NO_ENVIADO",
                        paymentStatus: "NOT_APPLICABLE",
                        ...responseClock(),
                    },
                    error: null,
                    traceId,
                };
            }
            const status = operationalStatus(session.status);
            const closePending = session.closePending === true;
            const sessionOperationalStatus = closePending ? "CIERRE_PENDIENTE" : status;
            const summary = status === OPERATIONAL_CASH_STATUS.OPEN
                ? await buildTpvSessionSummary(session)
                : null;
            const hasClosedZForPreviousSession = status === OPERATIONAL_CASH_STATUS.CLOSED &&
                Boolean(session.closureReportId);
            const canOpenSession = (
                cajaActual.projectionStatus === "NOT_INITIALIZED" ||
                cajaActual.cashRegisterStatus === OPERATIONAL_CASH_STATUS.CLOSED ||
                hasClosedZForPreviousSession
            ) && session.sessionId !== "TPV-SESSION-" + dayKey && !closePending;
            return {
                status: "SUCCESS",
                data: {
                    sessionId: session.sessionId,
                    status,
                    operationalStatus: sessionOperationalStatus,
                    closePending,
                    canOpenSession,
                    nextSessionPreview: canOpenSession ? nextSessionPreview : null,
                    cajaActual,
                    operationalWritesAvailable: status === OPERATIONAL_CASH_STATUS.OPEN && !closePending,
                    operationalWritesUnavailableReason: closePending
                        ? "TPV_SESSION_CLOSE_PENDING"
                        : (status === OPERATIONAL_CASH_STATUS.OPEN ? null : "TPV_SESSION_NOT_OPEN"),
                    operatorId: session.operatorId || session.cashierMemberId || null,
                    actorId: session.actorId || session.cashierMemberId || null,
                    operatorDisplayName: session.operatorDisplayName || null,
                    operatorResourceId: session.operatorResourceId || null,
                    authenticatedOperatorId: operator.operatorId,
                    authenticatedActorId: operator.actorId,
                    authenticatedDisplayName: operator.operatorDisplayName,
                    openingCash: fromMinorUnits(Number(session.openingCashMinor || 0)),
                    expectedCash: summary ? fromMinorUnits(summary.expectedCashMinor) : null,
                    cashAmount: summary ? fromMinorUnits(summary.cashMinor) : null,
                    cardAmount: summary ? fromMinorUnits(summary.cardMinor) : null,
                    bizumAmount: summary ? fromMinorUnits(summary.bizumMinor) : null,
                    otherAmount: summary ? fromMinorUnits(summary.otherMinor) : null,
                    totalOperations: summary?.ticketCount ?? null,
                    openedAt: session.openedAt,
                    closedAt: session.closedAt || null,
                    integrationStatus: "NO_ENVIADO",
                    paymentStatus: "NOT_APPLICABLE",
                    ...responseClock(),
                },
                error: null,
                traceId,
            };
        } catch (error) {
            return errorResult(error, "TPV_CASHIER_STATE_FAILED", traceId);
        }
    }
);
export const reconciliarCajaLegacy = webMethod(
    Permissions.Anyone,
    async () => {
        const traceId = makeTraceId("tpv-caja-legacy-reconcile");
        try {
            const operator = await resolveTpvContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId);
            const result = await reconcileUnverifiedCajaActual(traceId, { actorId: operator.actorId || operator.operatorId });
            if (result.auditPersisted !== true) {
                const error = new Error("TPV_CASH_REGISTER_RECONCILIATION_AUDIT_NOT_CONFIRMED");
                error.code = "TPV_CASH_REGISTER_RECONCILIATION_AUDIT_NOT_CONFIRMED";
                error.persisted = result.created === true;
                error.requiresReconciliation = true;
                throw error;
            }
            return {
                status: "SUCCESS",
                data: {
                    projectionStatus: result.snapshot.projectionStatus,
                    cashRegisterStatus: result.snapshot.cashRegisterStatus,
                    canStartSession: result.snapshot.canStartSession,
                    sessionId: result.snapshot.sessionId,
                    auditPersisted: true,
                    auditId: result.auditId,
                    replayed: result.replayed === true,
                },
                error: null,
                traceId,
                persisted: true,
            };
        } catch (error) {
            return errorResult(
                error,
                "TPV_CASH_REGISTER_RECONCILIATION_FAILED",
                traceId,
                {
                    persisted: error?.persisted === true,
                    recoverable: error?.requiresReconciliation === true,
                }
            );
        }
    }
);

export const abrirSesionCaja = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        let persisted = false;
        const traceId = makeTraceId("tpv-session-open");

        try {
            assertTpvLedgerTypeSupported("physical");
            const operator = await resolveTpvContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId);
            const dayKey = madridDayKey();
            const sessionId = "TPV-SESSION-" + dayKey;
            const expectedSessionId = String(input.expectedSessionId || "").trim();
            if (!expectedSessionId) throw new Error("TPV_SESSION_PREVIEW_REQUIRED");
            if (expectedSessionId !== sessionId) {
                throw new Error("TPV_SESSION_PREVIEW_STALE");
            }
            // Reconcile the structurally unverified singleton only after operator
            // authorization and request validation, under the canonical projection lock.
            await reconcileUnverifiedCajaActual(traceId, { actorId: operator.actorId || operator.operatorId });
            // Bootstrap is an explicit side effect of the SESSION_OPEN command,
            // never a side effect of the read-only CASHIER_STATE query.
            await initializeTpvCaja(traceId);
            return await withTpvSessionLock(sessionId, traceId, async () => {
                const idempotencyKey = "SESSION_OPEN:" + dayKey;
                const previousSession = await latestTpvSession();
                if (previousSession?.status === OPERATIONAL_CASH_STATUS.OPEN &&
                    previousSession.closePending === true) {
                    throw new Error("TPV_SESSION_CLOSE_PENDING");
                }
                if (previousSession?.status === OPERATIONAL_CASH_STATUS.OPEN &&
                    previousSession.sessionId !== sessionId) {
                    throw new Error("TPV_PREVIOUS_SESSION_NOT_CLOSED");
                }
                let openingCashMinor;
                if (previousSession?.status === OPERATIONAL_CASH_STATUS.OPEN &&
                    previousSession.sessionId === sessionId) {
                    openingCashMinor = Number(previousSession.openingCashMinor);
                    if (input.openingCash !== undefined && input.openingCash !== null && input.openingCash !== "" &&
                        toMinorUnits(input.openingCash, "OPENING_CASH") !== openingCashMinor) {
                        throw new Error("TPV_OPENING_FUND_MISMATCH");
                    }
                } else if (previousSession?.status === OPERATIONAL_CASH_STATUS.CLOSED) {
                    if (previousSession.sessionId !== sessionId) {
                        await repairTpvSessionCloseFromTicketZ(previousSession.sessionId, traceId);
                    }
                    const previousClose = await resolveNextOpeningFund(previousSession);
                    openingCashMinor = previousClose.openingCashMinor === null
                        ? toMinorUnits(input.openingCash, "OPENING_CASH")
                        : previousClose.openingCashMinor;
                    if (previousClose.openingCashMinor !== null &&
                        input.openingCash !== undefined && input.openingCash !== null && input.openingCash !== "" &&
                        toMinorUnits(input.openingCash, "OPENING_CASH") !== openingCashMinor) {
                        throw new Error("TPV_OPENING_FUND_MISMATCH");
                    }
                } else {
                    openingCashMinor = toMinorUnits(input.openingCash, "OPENING_CASH");
                }
                if (!Number.isSafeInteger(openingCashMinor) || openingCashMinor < 0) {
                    throw new Error("TPV_OPENING_CASH_AMOUNT_INVALID");
                }
                const current = await latestOpenTpvSession();
                if (current && current.sessionId !== sessionId) return errorResult("TPV_PREVIOUS_SESSION_NOT_CLOSED", "TPV_PREVIOUS_SESSION_NOT_CLOSED", traceId);
                const alreadyClosed = await queryTpvRecords(TPV_COLLECTIONS.TICKET_Z, wql.eq("sessionId", sessionId));
                if (alreadyClosed.some((item) => item.closed === true)) return errorResult("TPV_SESSION_ALREADY_CLOSED_TODAY", "TPV_SESSION_ALREADY_CLOSED_TODAY", traceId);
                const { item, replayed } = await insertTpvEvent(
                    TPV_COLLECTIONS.SESIONES_CAJA,
                    idempotencyKey,
                    {
                        sessionId,
                        status: "ABIERTA",
                        openedAt: new Date(),
                        openingCashMinor,
                        expectedCashMinor: openingCashMinor,
                        cashierMemberId: operator.operatorId,
                        actorId: operator.actorId,
                        operatorId: operator.operatorId,
                        operatorDisplayName: operator.operatorDisplayName,
                        operatorResourceId: operator.operatorResourceId,
                        payload: makeTpvPayload({
                            dayKey,
                            openingReason: String(input.reason || "Apertura de TPV").slice(0, 200),
                            traceId,
                            terminalId: String(input.terminalId || "TPV").slice(0, 80),
                        }),
                    }
                );
                persisted = true;
                const openedAt = item.openedAt instanceof Date ? item.openedAt : new Date(item.openedAt);
                if (Number.isNaN(openedAt.getTime())) throw new Error("TPV_SESSION_OPENED_AT_INVALID");
                const openingMovement = await insertTpvEvent(
                    TPV_COLLECTIONS.MOVIMIENTOS_CAJA,
                    idempotencyKey + ":MOVEMENT",
                    {
                        sessionId,
                        movementType: "APERTURA",
                        amountMinor: openingCashMinor,
                        paymentMethod: "EFECTIVO",
                        reason: String(input.reason || "Apertura de caja").slice(0, 200),
                        status: "CONFIRMADO",
                        createdAt: openedAt,
                        operatorId: operator.operatorId,
                        actorId: operator.actorId,
                        operatorDisplayName: operator.operatorDisplayName,
                        operatorResourceId: operator.operatorResourceId,
                        traceId,
                        payload: makeTpvPayload({
                            dayKey,
                            openingCashMinor,
                            openingSessionId: sessionId,
                            operatorId: operator.operatorId,
                            operatorResourceId: operator.operatorResourceId,
                            traceId,
                        }),
                    }
                );
                await insertTpvEvent(TPV_COLLECTIONS.AUDITORIA, idempotencyKey + ":AUDIT", {
                    action: "APERTURA_CAJA",
                    actorId: operator.operatorId,
                    entityType: "SESION_CAJA",
                    entityId: sessionId,
                    occurredAt: openedAt,
                    source: "TPV_WEB_METHOD",
                    payload: makeTpvPayload({
                        traceId,
                        replayed,
                        sessionId,
                        movementId: openingMovement.item._id,
                        transactionId: openingMovement.item._id,
                    }),
                });

                // A successful insert response is not enough to confirm an opening.
                // Read back all three append-only records before reporting SUCCESS.
                const [sessionReadback, movementReadback, auditReadback, cashierSnapshot] = await Promise.all([
                    queryTpvRecords(TPV_COLLECTIONS.SESIONES_CAJA, wql.eq("sessionId", sessionId)),
                    queryTpvRecords(TPV_COLLECTIONS.MOVIMIENTOS_CAJA, wql.eq("sessionId", sessionId)),
                    queryTpvRecords(TPV_COLLECTIONS.AUDITORIA, wql.eq("entityId", sessionId)),
                    readTpvCajaSnapshot(),
                ]);
                // Sessions are a projection of the fixed cash-register singleton; their _id
                // is the singleton ID, not the SESSION_OPEN idempotency key.
                const persistedSession = sessionReadback.find((record) =>
                    record?.status === "ABIERTA" &&
                    record?.sessionId === sessionId &&
                    Number(record?.openingCashMinor) === openingCashMinor
                );
                // Physical ledger IDs are deterministic hashes. Match their exposed
                // logical idempotency key instead of comparing _id to the caller key.
                const persistedMovement = movementReadback.find((record) =>
                    record?.idempotencyKey === idempotencyKey + ":MOVEMENT" &&
                    record?.movementType === "APERTURA" &&
                    record?.sessionId === sessionId &&
                    Number(record?.amountMinor) === openingCashMinor &&
                    record?.paymentMethod === "EFECTIVO"
                );
                // Audit IDs are SHA-256-derived; dedupeKey is the logical key.
                const persistedAudit = auditReadback.find((record) =>
                    record?.dedupeKey === idempotencyKey + ":AUDIT" &&
                    record?.action === "APERTURA_CAJA" &&
                    record?.entityId === sessionId &&
                    record?.payload?.movementId === openingMovement.item._id
                );
                const persistedProjection = cashierSnapshot?.projectionStatus === "CANONICAL" &&
                    cashierSnapshot?.cashRegisterStatus === OPERATIONAL_CASH_STATUS.OPEN &&
                    cashierSnapshot?.sessionId === sessionId;
                if (!persistedSession || !persistedMovement || !persistedAudit || !persistedProjection) {
                    const readbackError = new Error("TPV_SESSION_OPEN_READBACK_INCOMPLETE");
                    readbackError.code = "TPV_SESSION_OPEN_READBACK_INCOMPLETE";
                    readbackError.outcomeUnknown = true;
                    readbackError.requiresReconciliation = true;
                    throw readbackError;
                }

                const openingAmount = fromMinorUnits(openingCashMinor);
                return {
                    status: "SUCCESS",
                    data: {
                        sessionId: item.sessionId,
                        status: item.status,
                        operationalStatus: OPERATIONAL_CASH_STATUS.OPEN,
                        canOpenSession: false,
                        operatorId: operator.operatorId,
                        actorId: operator.actorId,
                        operatorDisplayName: operator.operatorDisplayName,
                        operatorResourceId: operator.operatorResourceId,
                        openingCash: openingAmount,
                        openedAt,
                        openingMovementId: openingMovement.item._id,
                        openingTransactionId: openingMovement.item._id,
                        openingReceipt: {
                            ticketType: "APERTURA_CAJA",
                            sessionId,
                            operationDate: dayKey.slice(0, 4) + "-" + dayKey.slice(4, 6) + "-" + dayKey.slice(6, 8),
                            openedAt: openedAt.toISOString(),
                            timeZone: SDK_CONFIG.TZ,
                            professional: operator.operatorDisplayName || operator.operatorId,
                            professionalId: operator.operatorResourceId || null,
                            operatorId: operator.operatorId,
                            total: openingAmount,
                            breakdown: {
                                EFECTIVO: openingAmount,
                                TARJETA: 0,
                                BIZUM: 0,
                                BONO: 0,
                                TARJETA_REGALO: 0,
                                OTROS: 0,
                            },
                            movementId: openingMovement.item._id,
                            transactionId: openingMovement.item._id,
                        },
                        integrationStatus: "NO_ENVIADO",
                        paymentStatus: "NOT_APPLICABLE",
                        ...responseClock(),
                        replayed,
                        persisted: true,
                    },
                    error: null,
                    traceId,
                };
            }, { allowLegacyProjection: true });

        } catch (error) {
            return errorResult(error, "TPV_SESSION_OPEN_FAILED", traceId, { persisted, recoverable: persisted });
        }
    }
);

