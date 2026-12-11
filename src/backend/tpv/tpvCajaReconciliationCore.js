import { createHash } from "node:crypto";
import { TPV_RUNTIME_POLICY } from "backend/internalConfig";

function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

const ZERO_ACTIVITY_FIELDS = Object.freeze([
    "openingAmount",
    "openingCashAmount",
    "openingCardAmount",
    "openingBizumAmount",
    "openingOtherAmount",
    "cashAmount",
    "salesAmount",
    "cardAmount",
    "bizumAmount",
    "otherAmount",
    "expectedCash",
    "countedCash",
    "difference",
    "salesCount",
    "currentSequence",
    "lastOperationAmount",
    "amountReceived",
    "changeReturned",
    "posAmount",
    "netPrice",
    "discountAmount",
    "roundingAmount",
    "taxableBaseTotal",
    "appliedTax",
    "taxTotal",
    "ticketTotal",
]);

function isZeroOrAbsent(value) {
    if (value === undefined || value === null) return true;
    if (typeof value === "number") return Number.isFinite(value) && value === 0;
    if (typeof value !== "string" || !value.trim()) return false;
    const amount = Number(value.trim());
    return Number.isFinite(amount) && amount === 0;
}

function hasZeroLegacyActivity(caja) {
    return ZERO_ACTIVITY_FIELDS.every((field) => isZeroOrAbsent(caja[field]));
}

const SYNTHETIC_OPENING_FUND_FIELDS = new Set([
    "openingAmount",
    "openingCashAmount",
    "cashAmount",
    "expectedCash",
]);

function amountToMinor(value) {
    if (value === undefined || value === null || value === "") return null;
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0) return Number.NaN;
    const minor = Math.round((amount + Number.EPSILON) * 100);
    return Number.isSafeInteger(minor) && Math.abs(amount * 100 - minor) < 1e-7
        ? minor
        : Number.NaN;
}

/**
 * Narrow eligibility for the explicitly confirmed synthetic QA opening-fund
 * snapshot. The generic zero-activity reconciliation predicate is unchanged.
 */
export function isSyntheticLegacyCajaActualMigratable(caja, {
    singletonId,
    singletonKey,
    expectedOpeningCash,
} = {}) {
    if (!isRecord(caja) || !singletonId || !singletonKey) return false;
    const expectedMinor = amountToMinor(expectedOpeningCash);
    if (expectedMinor !== 30000 || Number(expectedOpeningCash) !== 300) return false;
    const runtime = isRecord(caja.conceptOperations) && isRecord(caja.conceptOperations.tpvRuntime)
        ? caja.conceptOperations.tpvRuntime
        : {};
    const requiredOpeningFundFields = ["openingCashAmount", "cashAmount", "expectedCash"];
    if (!requiredOpeningFundFields.every((field) => amountToMinor(caja[field]) === expectedMinor)) return false;
    const optionalOpeningAmount = amountToMinor(caja.openingAmount);
    if (optionalOpeningAmount !== null && optionalOpeningAmount !== expectedMinor) return false;
    const noOtherActivity = ZERO_ACTIVITY_FIELDS
        .filter((field) => !SYNTHETIC_OPENING_FUND_FIELDS.has(field))
        .every((field) => isZeroOrAbsent(caja[field]));
    const noRealReferences = ["orderId", "checkoutId", "paymentId", "transactionId", "bookingId"]
        .every((field) => {
            const value = String(caja[field] ?? "").trim().toUpperCase();
            return !value || ["NONE", "PENDIENTE", "SIN_OPERACION"].includes(value) || value.startsWith("PRUEBA-");
        });
    return String(caja._id || "") === String(singletonId) &&
        String(caja.singletonKey || "") === String(singletonKey) &&
        String(caja.recordNature || "").toUpperCase() === "PRUEBA" &&
        caja.cashRegisterStatus === "OPEN" &&
        caja.snapshotSource === "ONLINE" &&
        caja.lastOperationType === "INITIAL_STATE" &&
        !String(caja.sessionId || "").trim() &&
        !String(runtime.sessionId || "").trim() &&
        (caja.lastOperationId == null || ["SIN_OPERACION", "INITIAL_STATE"].includes(caja.lastOperationId)) &&
        (caja.cashMovementId == null || ["SIN_MOVIMIENTOS", "INITIAL_STATE"].includes(caja.cashMovementId)) &&
        noOtherActivity &&
        noRealReferences &&
        (caja.sequenceCounters == null || isRecord(caja.sequenceCounters));
}

export function buildCanonicalSyntheticLegacyCajaProjection(caja, {
    traceId,
    actorId,
    expectedOpeningCash,
    now = new Date(),
} = {}) {
    const timestamp = now instanceof Date ? now : new Date(now);
    if (!isSyntheticLegacyCajaActualMigratable(caja, {
        singletonId: caja?._id,
        singletonKey: caja?.singletonKey,
        expectedOpeningCash,
    }) || !String(traceId || "").trim() || !String(actorId || "").trim() ||
        Number.isNaN(timestamp.getTime())) {
        throw new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_SCOPE_MISMATCH");
    }
    const legacyProjection = {
        migrationType: "SYNTHETIC_QA_OPENING_FUND",
        recordNature: "PRUEBA",
        expectedOpeningCash: Number(expectedOpeningCash),
        migratedAt: timestamp,
        migrationTraceId: String(traceId),
        migrationActorId: String(actorId),
        legacySource: JSON.parse(JSON.stringify(caja)),
    };
    return buildCanonicalTpvCajaBootstrap({
        _id: caja._id,
        singletonKey: caja.singletonKey,
        _owner: caja._owner,
        _createdDate: caja._createdDate,
        traceId,
        now: timestamp,
        sequenceCounters: caja.sequenceCounters || {},
        legacyProjection,
    });
}


/**
 * Read-only eligibility predicate for the exact unverified legacy CajaActual
 * singleton that SESSION_OPEN may reconcile. The writer rechecks this scope
 * and ledger emptiness under lock before changing the singleton.
 */
export function isLegacyUnverifiedCajaActualReconciliable(caja, {
    singletonId,
    singletonKey,
} = {}) {
    if (!isRecord(caja) || !singletonId || !singletonKey) return false;
    const runtime = isRecord(caja.conceptOperations) &&
        isRecord(caja.conceptOperations.tpvRuntime)
        ? caja.conceptOperations.tpvRuntime
        : {};
    const sequenceCounters = caja.sequenceCounters;
    return String(caja._id || "") === String(singletonId) &&
        String(caja.singletonKey || "") === String(singletonKey) &&
        caja.cashRegisterStatus === "OPEN" &&
        caja.snapshotSource === "ONLINE" &&
        !String(caja.sessionId || "").trim() &&
        !String(runtime.sessionId || "").trim() &&
        caja.lastOperationType === "INITIAL_STATE" &&
        (caja.lastOperationId == null || ["SIN_OPERACION", "INITIAL_STATE"].includes(caja.lastOperationId)) &&
        (caja.cashMovementId == null || ["SIN_MOVIMIENTOS", "INITIAL_STATE"].includes(caja.cashMovementId)) &&
        hasZeroLegacyActivity(caja) &&
        (sequenceCounters == null || isRecord(sequenceCounters));
}


/**
 * Read-only cashier readiness. A synthetic QA opening fund requires the
 * explicit Admin migration path; it must not be advertised as cashier-openable.
 */
export function deriveTpvCajaSessionReadiness(caja, {
    sessionExists = false,
    closePending = false,
    canonicalBootstrap = false,
    legacyOpenable = false,
    singletonId,
    singletonKey,
    expectedOpeningCash = 300,
} = {}) {
    const syntheticMigrationRequired = isSyntheticLegacyCajaActualMigratable(caja, {
        singletonId,
        singletonKey,
        expectedOpeningCash,
    });
    const legacyUnverifiedCandidate = isLegacyUnverifiedCajaActualReconciliable(caja, {
        singletonId,
        singletonKey,
    });
    const canStartSession = !closePending &&
        !syntheticMigrationRequired &&
        (canonicalBootstrap || legacyOpenable || legacyUnverifiedCandidate);
    return {
        canStartSession,
        canReconcile: !syntheticMigrationRequired && legacyUnverifiedCandidate,
        requiresAdministrativeMigration: syntheticMigrationRequired ||
            (!sessionExists && !canonicalBootstrap && !legacyOpenable && !legacyUnverifiedCandidate),
        migrationReason: syntheticMigrationRequired ? "SYNTHETIC_QA_OPENING_FUND" : null,
        syntheticMigrationRequired,
        legacyUnverifiedCandidate,
    };
}

/**
 * Single canonical empty CajaActual shape shared by first bootstrap and
 * migration of the unverified legacy singleton.
 */
export function buildCanonicalTpvCajaBootstrap({
    _id,
    singletonKey,
    _owner,
    _createdDate,
    traceId,
    now = new Date(),
    sequenceCounters = {},
    legacyProjection = null,
} = {}) {
    const normalizedTraceId = String(traceId || "").trim();
    const timestamp = now instanceof Date ? now : new Date(now);
    if (!_id || !singletonKey || !normalizedTraceId || Number.isNaN(timestamp.getTime())) {
        throw new Error("TPV_CASH_REGISTER_BOOTSTRAP_INPUT_INVALID");
    }
    if (!isRecord(sequenceCounters)) {
        throw new Error("TPV_SHARED_SEQUENCE_COUNTERS_INVALID");
    }

    return {
        _id: String(_id),
        singletonKey: String(singletonKey),
        ...(_owner ? { _owner } : {}),
        ...(_createdDate ? { _createdDate } : {}),
        cashRegisterStatus: "CERRADA",
        openedAt: null,
        closedAt: null,
        closedBy: null,
        cierreZReference: null,
        openedBy: null,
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
        differenceReason: null,
        salesCount: 0,
        cashMovementId: null,
        lastMovementAt: null,
        lastOperationId: null,
        lastOperationType: null,
        lastOperationAmount: 0,
        lastOperationPaymentMethod: null,
        lastOperationAt: null,
        lastOperationStatus: null,
        operationDateHour: null,
        amountReceived: 0,
        changeReturned: 0,
        paymentStatus: "NOT_APPLICABLE",
        paymentMethod: null,
        paymentBreakdown: {},
        posIntegrationStatus: "NO_ENVIADO",
        ticketSyncStatus: "NO_ENVIADO",
        posPaymentStatus: "NOT_APPLICABLE",
        posPaymentMethod: null,
        posPaymentProvider: null,
        posAmount: 0,
        posCurrency: "EUR",
        posPaidAt: null,
        ticketNumber: null,
        ticketIssuedAt: null,
        ticketType: null,
        ticketSeries: null,
        lineItems: {},
        conceptQuantities: {},
        customerName: null,
        customerTaxId: null,
        customerAddress: null,
        netPrice: 0,
        discountAmount: 0,
        roundingAmount: 0,
        taxableBaseTotal: 0,
        appliedTax: 0,
        taxTotal: 0,
        ticketTotal: 0,
        fiscalText: null,
        verifactuReference: null,
        verificationQr: null,
        ticketXControlReference: null,
        orderId: null,
        checkoutId: null,
        paymentId: null,
        transactionId: null,
        paymentReference: null,
        contactId: null,
        catalogItemId: null,
        serviceId: null,
        bookingId: null,
        snapshotUpdatedAt: [],
        sequenceCounters: { ...sequenceCounters },
        ticketSequence: 0,
        snapshotSource: TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE,
        conceptOperations: {
            tpvRuntime: {
                sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                siteId: TPV_RUNTIME_POLICY.SITE_ID,
                ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
                schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
                sessionId: null,
                ...(isRecord(legacyProjection) ? { legacyProjection } : {}),
            },
        },
        traceId: normalizedTraceId,
        recordTimestamp: timestamp,
        _updatedDate: timestamp,
    };
}

export function buildCanonicalUnverifiedCajaProjection(caja, {
    traceId,
    actorId,
    now,
} = {}) {
    const normalizedTraceId = String(traceId || "").trim();
    const timestamp = now instanceof Date ? now : new Date(now);
    if (!caja || typeof caja !== "object" || Array.isArray(caja) ||
        caja.cashRegisterStatus !== "OPEN" ||
        caja.snapshotSource !== "ONLINE" ||
        !normalizedTraceId ||
        caja.lastOperationType !== "INITIAL_STATE" ||
        !hasZeroLegacyActivity(caja) ||
        Number.isNaN(timestamp.getTime())) {
        throw new Error("TPV_CASH_REGISTER_RECONCILIATION_SCOPE_MISMATCH");
    }

    const runtime = caja.conceptOperations?.tpvRuntime;
    if (String(caja.sessionId || "").trim() || String(runtime?.sessionId || "").trim()) {
        throw new Error("TPV_CASH_REGISTER_CANONICAL_SESSION_EXISTS");
    }

    const ownerTokenValue = caja.ownerToken === undefined || caja.ownerToken === null
        ? ""
        : String(caja.ownerToken);
    const sequenceCounters = caja.sequenceCounters == null ? {} : caja.sequenceCounters;
    if (!isRecord(sequenceCounters)) {
        throw new Error("TPV_SHARED_SEQUENCE_COUNTERS_INVALID");
    }

    const previousConceptOperations = isRecord(caja.conceptOperations)
        ? caja.conceptOperations
        : {};
    const previousRuntime = isRecord(previousConceptOperations.tpvRuntime)
        ? previousConceptOperations.tpvRuntime
        : {};
    const legacyProjection = {
        ...(isRecord(previousRuntime.legacyProjection) ? previousRuntime.legacyProjection : {}),
        ownerTokenPresent: ownerTokenValue.length > 0,
        ownerTokenFingerprint: ownerTokenValue
            ? createHash("sha256").update(ownerTokenValue, "utf8").digest("hex")
            : null,
        cashRegisterStatus: caja.cashRegisterStatus,
        snapshotSource: caja.snapshotSource,
        openingCashAmount: caja.openingCashAmount ?? null,
        openingCardAmount: caja.openingCardAmount ?? null,
        openingBizumAmount: caja.openingBizumAmount ?? null,
        openingOtherAmount: caja.openingOtherAmount ?? null,
        cashAmount: caja.cashAmount ?? null,
        cardAmount: caja.cardAmount ?? null,
        bizumAmount: caja.bizumAmount ?? null,
        otherAmount: caja.otherAmount ?? null,
        expectedCash: caja.expectedCash ?? null,
        countedCash: caja.countedCash ?? null,
        difference: caja.difference ?? null,
        salesCount: caja.salesCount ?? null,
        sessionId: caja.sessionId ?? null,
        runtimeSessionId: runtime?.sessionId ?? null,
        previousTraceId: caja.traceId ?? null,
        openedAt: caja.openedAt ?? null,
        closedAt: caja.closedAt ?? null,
        openedBy: caja.openedBy ?? null,
        closedBy: caja.closedBy ?? null,
        cierreZReferencePresent: Boolean(caja.cierreZReference),
        ticketMarkersPresent: Boolean(
            caja.ticketNumber || caja.ticketXControlReference || caja.verifactuReference
        ),
        lastOperationId: caja.lastOperationId ?? null,
        lastOperationType: caja.lastOperationType ?? null,
        lastOperationAmount: caja.lastOperationAmount ?? null,
        lastOperationPaymentMethod: caja.lastOperationPaymentMethod ?? null,
        lastOperationAt: caja.lastOperationAt ?? null,
        lastOperationStatus: caja.lastOperationStatus ?? null,
        lastMovementAt: caja.lastMovementAt ?? null,
        cashMovementId: caja.cashMovementId ?? null,
        differenceReason: caja.differenceReason ?? null,
        reconciledAt: timestamp,
        reconciliationTraceId: normalizedTraceId,
        reconciliationActorId: String(actorId || "SYSTEM_RECONCILIATION").trim().slice(0, 100) || "SYSTEM_RECONCILIATION",
    };

    return buildCanonicalTpvCajaBootstrap({
        _id: caja._id,
        singletonKey: caja.singletonKey,
        _owner: caja._owner,
        _createdDate: caja._createdDate,
        traceId: normalizedTraceId,
        now: timestamp,
        sequenceCounters,
        legacyProjection,
    });
}
