import { Permissions, webMethod } from "wix-web-module";
import { resolveTpvContext } from "backend/tpv/tpvContext";
import { enforceTpvRateLimit, getMyCajeroContext } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { SDK_CONFIG, TPV_COLLECTIONS, TPV_LEDGER_SOURCE, TPV_PAYMENT_METHOD } from "backend/internalConfig";
import { wql } from "backend/dataAccess";
import { appendTpvAudit, assertTpvLedgerTypeSupported, insertTpvEvent, latestOpenTpvSession, latestTpvSession, queryTpvOperationalLedgerRecords, queryTpvRecords, withTpvSessionLock } from "backend/tpv/tpvRepository";
import { resolveAuthorizedProfessional } from "backend/tpv/tpvNativeDirectory";
import { fromMinorUnits, normalizeClientIdempotencyKey, toMinorUnits } from "backend/tpv/tpvUtils";
import { buildCashMovementFailure, buildCashMovementSuccessData, resolveCashSessionOperationalStatus } from "backend/tpv/tpvMovementContracts";
import { normalizeTpvError } from "backend/tpv/tpvError";

// APPEND_ONLY_COLLECTIONS and direct historical ledger writes must surface
// CMS_TPV_HISTORICAL_LEDGER_WRITE_DENIED at the CMS policy boundary.

const TPV_LEDGER_DISPLAY_TYPES = Object.freeze({
    TPV_SALE: "VENTA",
    TPV_PAYMENT: "COBRO",
    TPV_CASH_MOVEMENT: null,
    TPV_REFUND: "DEVOLUCION",
    TPV_TICKET_X: "CONTROL_X",
    TPV_TICKET_Z: "CIERRE_Z",
});

function sessionOf(record) {
    return String(record?.sessionId || record?.payload?.sessionId || "").trim();
}

function mapMovementRecord(record) {
    const sourceType = String(record?.cmsMovementType || "");
    if (!Object.prototype.hasOwnProperty.call(TPV_LEDGER_DISPLAY_TYPES, sourceType)) return null;
    if (sourceType === "TPV_SALE" && !["CONFIRMADA", "CONFIRMED"].includes(record.status)) return null;
    const amountMinor = Number.isSafeInteger(Number(record.amountMinor))
        ? Number(record.amountMinor)
        : Number.isSafeInteger(Number(record.totalMinor))
            ? Number(record.totalMinor)
            : null;
    return {
        movementId: record._id,
        transactionId: record.transactionId || null,
        sequenceNumber: Number.isSafeInteger(Number(record.sequenceNumber)) ? Number(record.sequenceNumber) : null,
        hash: String(record.hash || ""),
        previousRecordHash: String(record.previousRecordHash || ""),
        recordTimestamp: record.recordTimestamp || null,
        traceId: record.traceId || null,
        sessionId: sessionOf(record) || null,
        movementType: TPV_LEDGER_DISPLAY_TYPES[sourceType] || String(record.movementType || "MOVIMIENTO_CAJA"),
        sourceType: TPV_LEDGER_SOURCE,
        amount: amountMinor === null ? null : fromMinorUnits(amountMinor),
        paymentMethod: record.paymentMethod || null,
        reason: record.reason || record.totals?.differenceReason || "",
        reference: record.saleId || record.refundId || record.reportId || record._id,
        status: record.status || null,
        concept: String(record.operationDescription || record.reason || "Operación TPV histórica"),
        createdAt: record.createdAt || record.generatedAt || record._createdDate || null,
        totals: record.totals || null,
        currency: record.currency || "EUR",
        persisted: true,
    };
}

function sessionIdFromInput(input) {
    const sessionId = String(input?.sessionId || "").trim();
    if (!sessionId || sessionId.length > 128) throw new Error("TPV_SESSION_REQUIRED");
    return sessionId;
}

export const registrarMovimientoCaja = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        let persisted = false;
        const traceId = makeTraceId("tpv-cash-movement");

        try {
            assertTpvLedgerTypeSupported("physical");
            const operator = await resolveTpvContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId);
            const movementType = String(input.movementType || "").trim().toUpperCase();
            if (!["ENTRADA", "SALIDA", "RETIRADA"].includes(movementType)) throw new Error("TPV_CASH_MOVEMENT_TYPE_INVALID");
            const paymentMethod = String(input.paymentMethod || TPV_PAYMENT_METHOD.EFECTIVO).trim().toUpperCase();
            if (paymentMethod !== TPV_PAYMENT_METHOD.EFECTIVO) throw new Error("TPV_CASH_MOVEMENT_REQUIRES_CASH");
            const requestedSessionId = sessionIdFromInput(input);
            const session = await latestOpenTpvSession();
            if (!session) {
                const latest = await latestTpvSession();
                throw new Error(latest?.status === "CERRADA" ? "TPV_SESSION_CLOSED" : "TPV_SESSION_NOT_OPEN");
            }
            const amountMinor = toMinorUnits(input.amount, "CASH_MOVEMENT");
            if (amountMinor <= 0) throw new Error("TPV_CASH_MOVEMENT_AMOUNT_INVALID");
            const reason = String(input.reason || "").trim();
            if (reason.length < 3 || reason.length > 500) throw new Error("TPV_REASON_REQUIRED");
            const key = normalizeClientIdempotencyKey(input.idempotencyKey);
            const requestedProfessionalId = String(input.profesionalId || "").trim();
            const profesionalId = requestedProfessionalId
                ? (await resolveAuthorizedProfessional(requestedProfessionalId)).resourceId
                : null;

            if (paymentMethod !== TPV_PAYMENT_METHOD.EFECTIVO) throw new Error("TPV_CASH_MOVEMENT_REQUIRES_CASH");
            const amountMinor = toMinorUnits(input.amount, "CASH_MOVEMENT");
            if (amountMinor <= 0) throw new Error("TPV_CASH_MOVEMENT_AMOUNT_INVALID");
            const reason = String(input.reason || "").trim();
            if (reason.length < 3 || reason.length > 500) throw new Error("TPV_REASON_REQUIRED");
            const key = normalizeClientIdempotencyKey(input.idempotencyKey);
            const requestedProfessionalId = String(input.profesionalId || "").trim();
            const profesionalId = requestedProfessionalId
                ? (await resolveAuthorizedProfessional(requestedProfessionalId)).resourceId
                : null;
            const requestedSessionId = sessionIdFromInput(input);
            const session = await latestOpenTpvSession();
            if (!session) {
                const latest = await latestTpvSession();
                throw new Error(latest?.status === "CERRADA" ? "TPV_SESSION_CLOSED" : "TPV_SESSION_NOT_OPEN");
            }
            if (requestedSessionId !== session.sessionId) throw new Error("TPV_SESSION_MISMATCH");

            return await withTpvSessionLock(session.sessionId, traceId, async () => {
                const activeSession = await latestOpenTpvSession();
                if (!activeSession || activeSession.sessionId !== session.sessionId) {
                    throw new Error("TPV_SESSION_CLOSED");
                }
            const { item, replayed } = await insertTpvEvent(TPV_COLLECTIONS.MOVIMIENTOS_CAJA, key, {
                sessionId: session.sessionId,
                movementType,
                amountMinor,
                paymentMethod,
                profesionalId: profesionalId || null,
                reason,
                status: "CONFIRMADO",
                createdAt: new Date(),
                payload: {
                    sessionId: session.sessionId,
                    actorId: operator.actorId,
                    operatorId: operator.operatorId,
                    profesionalId: profesionalId || null,
                    authorizedBy: movementType === "ENTRADA" ? null : operator.operatorId,
                    affectsPhysicalCash: true,
                    traceId,
                },
            });
            persisted = true;
            await appendTpvAudit({
                idempotencyKey: key + ":AUDIT",
                action: "MOVIMIENTO_CAJA_" + movementType,
                actorId: operator.operatorId,
                entityType: "MOVIMIENTO_CAJA",
                entityId: item._id || key,
                traceId,
                payload: { sessionId: session.sessionId, operatorId: operator.operatorId, amountMinor, reason },
            });
            return {
                status: "SUCCESS",
                data: buildCashMovementSuccessData({
                    item,
                    session: activeSession,
                    movementType,
                    amountMinor,
                    operator,
                    replayed,
                    timeZone: SDK_CONFIG.TZ,
                }),
                error: null,
                traceId,
            };
            });
        } catch (error) {
            return buildCashMovementFailure(error, persisted, traceId);
        }
    }
);


export const obtenerMovimientosCaja = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-cash-movements-read");

        try {
            const operator = await getMyCajeroContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            const limit = Number(input.limit ?? 50);
            if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
                throw new Error("TPV_INVALID_MOVEMENTS_LIMIT");
            }
            const sessionId = sessionIdFromInput(input);
            const latestSession = await latestTpvSession();
            const closures = await queryTpvRecords(TPV_COLLECTIONS.TICKET_Z, wql.eq("sessionId", sessionId));
            const operationalStatus = resolveCashSessionOperationalStatus(latestSession, closures, sessionId);
            const ledger = await queryTpvOperationalLedgerRecords({
                sessionId,
                limit,
                movementTypes: Object.keys(TPV_LEDGER_DISPLAY_TYPES),
                confirmedSalesOnly: true,
            });
            const items = ledger.records
                .map(mapMovementRecord)
                .filter(Boolean)
                .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
            return {
                status: "SUCCESS",
                data: {
                    items,
                    sessionId,
                    operationalStatus,
                    integrationStatus: "NO_ENVIADO",
                    paymentStatus: "NOT_APPLICABLE",
                    now: new Date().toISOString(),
                    timeZone: SDK_CONFIG.TZ,
                    truncated: ledger.hasMore,
                },
                error: null,
                traceId,
            };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: normalizeTpvError(error, "TPV_CASH_MOVEMENTS_READ_FAILED"),
                traceId,
            };
        }
    }
);
