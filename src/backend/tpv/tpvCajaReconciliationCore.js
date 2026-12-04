import { createHash } from "node:crypto";
import { TPV_RUNTIME_POLICY } from "backend/internalConfig";

function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function buildCanonicalPruebaCajaProjection(caja, {
    traceId,
    now,
} = {}) {
    const normalizedTraceId = String(traceId || "").trim();
    const timestamp = now instanceof Date ? now : new Date(now);
    if (!caja || typeof caja !== "object" || Array.isArray(caja) ||
        caja.recordNature !== "PRUEBA" ||
        caja.cashRegisterStatus !== "OPEN" ||
        caja.snapshotSource !== "ONLINE" ||
        !normalizedTraceId ||
        Number.isNaN(timestamp.getTime())) {
        throw new Error("TPV_CASH_REGISTER_RECONCILIATION_SCOPE_MISMATCH");
    }
    const runtime = caja.conceptOperations?.tpvRuntime;
    if (String(caja.sessionId || "").trim() || String(runtime?.sessionId || "").trim()) {
        throw new Error("TPV_CASH_REGISTER_CANONICAL_SESSION_EXISTS");
    }

    const {
        ownerToken,
        recordNature,
        sessionId,
        projectionStatus,
        canStartSession,
        ...cleanCaja
    } = caja;
    const previousConceptOperations = isRecord(caja.conceptOperations)
        ? caja.conceptOperations
        : {};
    const previousRuntime = isRecord(previousConceptOperations.tpvRuntime)
        ? previousConceptOperations.tpvRuntime
        : {};
    const ownerTokenValue = ownerToken === undefined || ownerToken === null
        ? ""
        : String(ownerToken);
    const legacyProjection = {
        ...(isRecord(previousRuntime.legacyProjection) ? previousRuntime.legacyProjection : {}),
        recordNature,
        ownerTokenPresent: ownerTokenValue.length > 0,
        ownerTokenFingerprint: ownerTokenValue
            ? createHash("sha256").update(ownerTokenValue, "utf8").digest("hex")
            : null,
        cashRegisterStatus: caja.cashRegisterStatus,
        snapshotSource: caja.snapshotSource,
        sessionId: sessionId ?? null,
        runtimeSessionId: runtime?.sessionId ?? null,
        previousTraceId: caja.traceId ?? null,
        reconciledAt: timestamp,
        reconciliationTraceId: normalizedTraceId,
    };

    return {
        ...cleanCaja,
        cashRegisterStatus: "CERRADA",
        snapshotSource: TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE,
        openingCashAmount: 0,
        openingCardAmount: 0,
        openingBizumAmount: 0,
        openingOtherAmount: 0,
        cashAmount: 0,
        cardAmount: 0,
        bizumAmount: 0,
        otherAmount: 0,
        expectedCash: 0,
        countedCash: 0,
        difference: 0,
        salesCount: 0,
        conceptOperations: {
            ...previousConceptOperations,
            tpvRuntime: {
                sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                siteId: TPV_RUNTIME_POLICY.SITE_ID,
                ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
                schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
                sessionId: null,
                legacyProjection,
            },
        },
        traceId: normalizedTraceId,
        recordTimestamp: timestamp,
        _updatedDate: timestamp,
    };
}
