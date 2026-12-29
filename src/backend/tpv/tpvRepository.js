/*
P1/P3 OFFICIAL REFERENCES:
- Wix Studio Forum: "Handling concurrent requests…" — deterministic insert key and
  duplicate-key recovery; Wix Data conditional bulkPatch compare-and-set.
- Wix Payments API: "Processing Payments" — idempotent transaction identity
  (wixTransactionId / stable transaction key).
*/
import { createTpvRecordMetadata } from "backend/tpv/tpvRecordNature";
import { getPruebaMarker, hasPruebaMarker, isPruebaRecordMarker, resolveQaRecordMarker, withPruebaPrefix } from "backend/qaRecordMarker";
import { createHash } from "node:crypto";
import { parseFiniteNumber, toMinorUnitsExact } from "public/mmUtils";
import { readMovementField } from "backend/movimientosCajaFields";
import {
    CONSISTENCY,
    insertItem,
    getItem,
    updateItem,
    updateCajaActualIfUnchanged,
    bulkPatchItems,
    queryItems,
    wql,
} from "backend/dataAccess";
import { QA_RECORD_MARKERS_ENABLED, TPV_COLLECTIONS, TPV_EVENT_MOVEMENT_TYPES, TPV_LEDGER_SOURCE, TPV_PAYMENT_METHOD, TPV_RUNTIME_POLICY, CONTROL_TYPE, OPERATIONAL_COLLECTIONS, BUSINESS_COLLECTIONS, SINGLETONS, SDK_CONFIG } from "backend/internalConfig";
import { findPendingTpvRefunds } from "backend/tpv/tpvRefundCore";
import { logger } from "backend/logger";
import { createPersistedTpvProjectionError } from "backend/tpv/tpvMovementContracts";
import { assertTpvSessionLockOwnership, createTpvCajaProjectionLockReleaseError } from "backend/tpv/tpvLockCore";
import { buildCanonicalSyntheticLegacyCajaProjection, buildCanonicalUnverifiedCajaProjection, buildCanonicalTpvCajaBootstrap, isLegacyUnverifiedCajaActualReconciliable, isSyntheticLegacyCajaActualMigratable } from "backend/tpv/tpvCajaReconciliationCore";
import {

    addMinorUnitDelta,
    assertTpvCajaIntegrity,
    fromMinorUnits,
    getTpvRuntimeState,
    normalizeIdempotencyKey,
    stableSerialize,
    makeTpvRefundLockId,
    makeTpvSessionLockId,
    makeTpvPhysicalLedgerLockId,
    makeTpvTransactionId,
    toMinorUnits,
} from "backend/tpv/tpvUtils";
import {
    acquireFiscalLedgerLock,
    assertFiscalLedgerLock,
    releaseFiscalLedgerLock,
} from "backend/fiscalLedgerLock";

const ALLOWED_TPV_COLLECTIONS = new Set(Object.values(TPV_COLLECTIONS));
const REFUND_LOCK_TTL_MS = 300000;

function _readMoneyMinor(value, code) {
    const parsed = parseFiniteNumber(value);
    const minor = parsed === null ? null : toMinorUnitsExact(parsed, 2, true);
    if (minor === null) throw new Error(code);
    return minor;
}

/**
 * Validates the requested logical ledger type. This does not probe CMS
 * configuration, permissions, connectivity, or write availability.
 */
export function assertTpvLedgerTypeSupported(ledgerType = "fiscal") {
    const allowed = new Set(["physical", "commercial", "audit", "fiscal", "accounting"]);
    if (!allowed.has(ledgerType)) {
        const error = new Error("TPV_LEDGER_TYPE_INVALID");
        error.code = "TPV_LEDGER_TYPE_INVALID";
        throw error;
    }
    return true;
}

async function withCajaActualProjectionLock(traceId, operation) {
    const lock = await acquireFiscalLedgerLock(traceId || "TPV_CAJA_PROJECTION");
    let operationError = null;
    try {
        await assertFiscalLedgerLock(lock);
        return await operation(lock);
    } catch (error) {
        operationError = error;
        throw error;
    } finally {
        let releaseResult = null;
        let releaseError = null;
        try {
            releaseResult = await releaseFiscalLedgerLock(lock);
        } catch (error) {
            releaseError = error;
        }
        const lockReleaseError = createTpvCajaProjectionLockReleaseError({
            operationError,
            releaseResult,
            releaseError,
            traceId,
        });
        if (lockReleaseError) {
            logger.error("TPV_CASH_REGISTER_LOCK_RELEASE_FAILED", {
                traceId,
                reason: lockReleaseError.releaseError,
                operationFailed: Boolean(operationError),
                operationErrorCode: operationError?.code || null,
            });
            throw lockReleaseError;
        }
    }
}

function _isDuplicateTpvKeyError(error) {
    const code = String(
        error?.code ||
        error?.details?.applicationError?.code ||
        error?.details?.code ||
        ""
    ).toUpperCase();
    return code === "DUPLICATE_KEY" ||
        code === "WDE0023" ||
        /DUPLICATE[_ ]KEY|WDE0023|ALREADY EXISTS/i.test(String(error?.message || ""));
}

async function withTpvScopedLock({
    lockId,
    controlType,
    dedupePrefix,
    scopeField,
    scopeId,
    traceId,
    operation,
    errorPrefix,
    allowLegacyProjection = false,
}) {

    const caja = await _getCajaActual();
    _assertTpvCajaLockable(caja, allowLegacyProjection);
    const cleanScopeId = String(scopeId || "").trim();
    if (!cleanScopeId || typeof operation !== "function") throw new Error(errorPrefix + "_INVALID");
    const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
    const now = Date.now();
    const expiresAt = new Date(now + REFUND_LOCK_TTL_MS);
    let record = await getItem(collection, lockId, CONSISTENCY.STRONG);
    let heldVersion = 0;

    if (!record) {
        const initial = {
            _id: lockId,
            controlType,
            dedupeKey: dedupePrefix + lockId.slice(4),
            traceId: String(traceId || ""),
            status: "ACTIVE",
            expiresAt,
            version: 0,
            payload: {
                [scopeField]: cleanScopeId,
                sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                siteId: TPV_RUNTIME_POLICY.SITE_ID,
                acquiredAt: new Date(now),
            },
        };
        try {
            await insertItem(collection, initial);
            heldVersion = 0;
        } catch (error) {
            if (!_isDuplicateTpvKeyError(error)) throw error;
            record = await getItem(collection, lockId, CONSISTENCY.STRONG);
            if (!record) throw error;
        }
    }

    if (record) {
        if (record.controlType !== controlType || record.payload?.[scopeField] !== cleanScopeId) {
            throw new Error(errorPrefix + "_ID_COLLISION");
        }
        const currentExpiry = record.expiresAt instanceof Date ? record.expiresAt : new Date(record.expiresAt || 0);
        if (record.status === "ACTIVE" && currentExpiry.getTime() > now) {
            throw new Error(errorPrefix + "_IN_PROGRESS");
        }
        if (!["ACTIVE", "RELEASED"].includes(record.status)) {
            throw new Error(errorPrefix + "_LOCK_INVALID_STATE");
        }
        const version = Number(record.version);
        if (!Number.isInteger(version) || version < 0) throw new Error(errorPrefix + "_LOCK_VERSION_INVALID");
        const condition = {
            controlType: { $eq: controlType },
            version: { $eq: version },
            status: { $eq: record.status },
        };
        if (record.status === "ACTIVE") condition.expiresAt = { $eq: currentExpiry };
        const patched = await bulkPatchItems(collection, [lockId], [[
            { fieldPath: "status", action: "SET_FIELD", value: "ACTIVE" },
            { fieldPath: "expiresAt", action: "SET_FIELD", value: expiresAt },
            { fieldPath: "traceId", action: "SET_FIELD", value: String(traceId || "") },
            {
                fieldPath: "payload",
                action: "SET_FIELD",
                value: {
                    [scopeField]: cleanScopeId,
                    sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                siteId: TPV_RUNTIME_POLICY.SITE_ID,
                    acquiredAt: new Date(now),
                },
            },
            { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
        ]], { condition: { filter: condition } });
        if (!Array.isArray(patched?.updatedItemIds) || !patched.updatedItemIds.includes(lockId)) {
            throw new Error(errorPrefix + "_IN_PROGRESS");
        }
        heldVersion = version + 1;
    }

    let result;
    let operationError = null;
    try {
        result = await operation();
    } catch (error) {
        operationError = error;
    }

    let releaseError = null;
    try {
        const latest = await getItem(collection, lockId, CONSISTENCY.STRONG);
        if (!latest || latest.controlType !== controlType ||
            latest.status !== "ACTIVE" || Number(latest.version) !== heldVersion) {
            throw new Error(errorPrefix + "_LOCK_LOST");
        }
        const released = await bulkPatchItems(collection, [lockId], [[
            { fieldPath: "status", action: "SET_FIELD", value: "RELEASED" },
            { fieldPath: "expiresAt", action: "SET_FIELD", value: new Date(0) },
            {
                fieldPath: "payload",
                action: "SET_FIELD",
                value: {
                    [scopeField]: cleanScopeId,
                    sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                siteId: TPV_RUNTIME_POLICY.SITE_ID,
                    releasedAt: new Date(),
                },
            },
            { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
        ]], {
            condition: {
                filter: {
                    controlType: { $eq: controlType },
                    status: { $eq: "ACTIVE" },
                    version: { $eq: heldVersion },
                },
            },
        });
        if (!Array.isArray(released?.updatedItemIds) || !released.updatedItemIds.includes(lockId)) {
            throw new Error(errorPrefix + "_LOCK_RELEASE_FAILED");
        }
    } catch (error) {
        releaseError = error;
    }

    if (operationError && releaseError) {
        const combined = new Error(errorPrefix + "_OPERATION_AND_LOCK_RELEASE_FAILED");
        combined.cause = operationError;
        combined.code = errorPrefix + "_OPERATION_AND_LOCK_RELEASE_FAILED";
        combined.releaseError = String(releaseError?.message || releaseError);
        throw combined;
    }
    if (operationError) throw operationError;
    if (releaseError) throw releaseError;
    return result;
}

export async function withTpvSaleLock(saleId, traceId, operation, sessionId = null) {
    const lockId = makeTpvRefundLockId(saleId);
    const executeSaleLock = () => withTpvScopedLock({
        lockId,
        controlType: CONTROL_TYPE.TPV_REFUND_LOCK,
        dedupePrefix: "TPV_REFUND:",
        scopeField: "saleId",
        scopeId: saleId,
        traceId,
        operation,
        errorPrefix: "TPV_REFUND",
    });
    return sessionId
        ? withTpvSessionLock(sessionId, traceId, executeSaleLock)
        : executeSaleLock();
}

export async function withTpvSessionLock(sessionId, traceId, operation, { allowLegacyProjection = false } = {}) {
    const caja = await _getCajaActual();
    _assertTpvCajaLockable(caja, allowLegacyProjection);
    const lockId = makeTpvSessionLockId(sessionId);
    return withTpvScopedLock({
        lockId,
        controlType: CONTROL_TYPE.TPV_SESSION_LOCK,
        dedupePrefix: "TPV_SESSION:",
        scopeField: "sessionId",
        scopeId: sessionId,
        traceId,
        operation,
        errorPrefix: "TPV_SESSION",
        allowLegacyProjection,
    });
}

const VOLATILE_FIELDS = new Set([
    "traceId", "createdAt", "openedAt", "closedAt", "occurredAt",
    "generatedAt", "confirmedAt", "recordTimestamp", "recordMarker",
]);

function stripVolatile(value) {
    if (Array.isArray(value)) return value.map(stripVolatile);
    if (!value || typeof value !== "object" || value instanceof Date) return value;
    const result = {};
    for (const [key, nested] of Object.entries(value)) {
        if (VOLATILE_FIELDS.has(key) || key === "requestFingerprint") continue;
        result[key] = stripVolatile(nested);
    }
    return result;
}

const TPV_GENESIS_HASH = "0".repeat(64);

const MAX_TPV_PROJECTION_EVENTS = 1000;

function _assertLogicalCollection(collection) {
    if (!ALLOWED_TPV_COLLECTIONS.has(collection)) throw new Error("TPV_COLLECTION_NOT_ALLOWED");
}

function _fingerprintOf(record) {
    const stable = {};
    for (const [key, value] of Object.entries(record || {})) {
        if (key === "idempotencyKey" || key === "payload" || VOLATILE_FIELDS.has(key)) continue;
        stable[key] = stripVolatile(value);
    }
    return stableSerialize({
        record: stable,
        payload: stripVolatile(record?.payload || {}),
    });
}

function _testTransactionId(collection, key) {
    return makeTpvTransactionId(collection, key);
}

function _eventAmount(record) {
    for (const key of ["totalMinor", "amountMinor", "paidMinor"]) {
        const value = Number(record?.[key]);
        if (Number.isSafeInteger(value)) return value / 100;
    }
    const gross = Number(record?.totals?.grossSalesMinor);
    return Number.isSafeInteger(gross) ? gross / 100 : 0;
}

function _isTpvLedgerItem(item) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const envelope = item.payloadFiscal && typeof item.payloadFiscal === "object" &&
        !Array.isArray(item.payloadFiscal) ? item.payloadFiscal : null;
    if (!envelope) return false;

    const logicalCollection = String(envelope.logicalCollection || "");
    const expectedMovementType = TPV_EVENT_MOVEMENT_TYPES[logicalCollection];
    const sequenceNumber = Number(item.sequenceNumber);
    const recordTimestamp = item.recordTimestamp instanceof Date
        ? item.recordTimestamp
        : new Date(item.recordTimestamp);
    const ledgerRecord = envelope.ledgerRecord && typeof envelope.ledgerRecord === "object" &&
        !Array.isArray(envelope.ledgerRecord);
    const legacyRecord = envelope.sandboxRecord && typeof envelope.sandboxRecord === "object" &&
        !Array.isArray(envelope.sandboxRecord);
    const previousHashValid = sequenceNumber === 0 ||
        /^[a-f0-9]{64}$/i.test(String(item.previousRecordHash || ""));

    return item.movementType === expectedMovementType &&
        String(item._id || "") === String(item.transactionId || "") &&
        Boolean(String(item.recordSource || "").trim()) &&
        Boolean(String(item.traceId || "").trim()) &&
        Number.isSafeInteger(sequenceNumber) && sequenceNumber >= 0 &&
        /^[a-f0-9]{64}$/i.test(String(item.hash || "")) &&
        previousHashValid &&
        Number.isFinite(recordTimestamp.getTime()) &&
        String(envelope.sourceType || "").trim().length > 0 &&
        envelope.siteId === TPV_RUNTIME_POLICY.SITE_ID &&
        String(envelope.ledgerVersion || "").trim().length > 0 &&
        Number.isSafeInteger(Number(envelope.schemaVersion)) &&
        Number(envelope.schemaVersion) >= 1 &&
        (sequenceNumber === 0 || /^[a-f0-9]{64}$/i.test(String(envelope.requestFingerprint || ""))) &&
        (logicalCollection === TPV_COLLECTIONS.AUDITORIA || Boolean(String(envelope.sessionId || "").trim())) &&
        (ledgerRecord || legacyRecord);
}

function _virtualRecord(item) {
    const payloadFiscal = readMovementField(item, "payloadFiscal");
    const envelope = payloadFiscal && typeof payloadFiscal === "object" ? payloadFiscal : {};
    const record = envelope.ledgerRecord && typeof envelope.ledgerRecord === "object"
        ? envelope.ledgerRecord
        : envelope.sandboxRecord && typeof envelope.sandboxRecord === "object"
            ? envelope.sandboxRecord
            : {};
    const taxValuesNotApplicable = record.taxValuesNotApplicable === true ||
        item.taxValuesNotApplicable === true;
    return {
        ...record,
        _id: item._id,
        _createdDate: item._createdDate,
        _updatedDate: item._updatedDate,
        idempotencyKey: envelope.idempotencyKey,
        payload: { ...(record.payload && typeof record.payload === "object" ? record.payload : {}), requestFingerprint: envelope.requestFingerprint },
        payloadFiscal: envelope,
        recordSource: readMovementField(item, "recordSource"),
        cmsMovementType: readMovementField(item, "movementType"),
        traceId: readMovementField(record, "traceId") || readMovementField(item, "traceId"),
        cmsTraceId: readMovementField(item, "traceId"),
        recordTimestamp: readMovementField(record, "recordTimestamp") ?? readMovementField(item, "recordTimestamp"),
        hash: readMovementField(record, "hash") ?? readMovementField(item, "hash"),
        nifEmisor: readMovementField(record, "nifEmisor") ?? readMovementField(item, "nifEmisor"),
        nifDestinatario: readMovementField(record, "nifDestinatario") ?? readMovementField(item, "nifDestinatario"),
        irpfWithholdingRate: taxValuesNotApplicable ? null :
            (readMovementField(record, "irpfWithholdingRate") ?? readMovementField(item, "irpfWithholdingRate")),
        irpfWithholdingAmount: taxValuesNotApplicable ? null :
            (readMovementField(record, "irpfWithholdingAmount") ?? readMovementField(item, "irpfWithholdingAmount")),
        persisted: true,
    };
}


export async function migrateSyntheticLegacyCajaActual(traceId, {
    actorId,
    expectedOpeningCash,
} = {}) {
    const normalizedTraceId = String(traceId || "").trim();
    const normalizedActorId = String(actorId || "").trim();
    if (!normalizedTraceId || !normalizedActorId) {
        throw new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_IDENTITY_REQUIRED");
    }
    return withCajaActualProjectionLock(normalizedTraceId, async (lock) => {
        await assertFiscalLedgerLock(lock);
        const caja = await _getCajaActual();
        if (!caja) throw new Error("TPV_CASH_REGISTER_NOT_PRESEEDED");
        if (
            String(caja._id || "") !== SINGLETONS.CAJA_ACTUAL_ITEM_ID ||
            caja.singletonKey !== SINGLETONS.CAJA_PRINCIPAL
        ) throw new Error("TPV_CASH_REGISTER_RECONCILIATION_SCOPE_MISMATCH");

        let legacySource;
        let saved;
        let replayed = false;
        const runtime = getTpvRuntimeState(caja);
        const existingMigration = runtime?.legacyProjection;
        if (
            caja.cashRegisterStatus === "CERRADA" &&
            caja.snapshotSource === TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE &&
            existingMigration?.migrationType === "SYNTHETIC_QA_OPENING_FUND" &&
            existingMigration?.legacySource
        ) {
            if (Number(existingMigration.expectedOpeningCash) !== Number(expectedOpeningCash)) {
                throw new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_REPLAY_CONFLICT");
            }
            saved = caja;
            legacySource = existingMigration.legacySource;
            replayed = true;
        } else {
            if (!isSyntheticLegacyCajaActualMigratable(caja, {
                singletonId: SINGLETONS.CAJA_ACTUAL_ITEM_ID,
                singletonKey: SINGLETONS.CAJA_PRINCIPAL,
                expectedOpeningCash,
            })) {
                throw new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_SCOPE_MISMATCH");
            }
            const [hasRealTransactions, hasRealMovements] = await Promise.all([
                _hasNonSyntheticLedgerRows(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV),
                _hasNonSyntheticLedgerRows(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA),
            ]);
            if (hasRealTransactions || hasRealMovements) {
                throw new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_REAL_LEDGER_PRESENT");
            }
            legacySource = JSON.parse(JSON.stringify(caja));
            const updated = buildCanonicalSyntheticLegacyCajaProjection(caja, {
                traceId: normalizedTraceId,
                actorId: normalizedActorId,
                expectedOpeningCash,
                now: new Date(),
            });
            await assertFiscalLedgerLock(lock);
            await updateItem(BUSINESS_COLLECTIONS.CAJA_ACTUAL, updated);
            saved = await _getCajaActual();
            if (!saved) throw new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_READBACK_MISSING");
            assertTpvCajaIntegrity(saved, { allowBootstrap: true });
            const runtimeAfterWrite = getTpvRuntimeState(saved);
            if (
                saved.cashRegisterStatus !== "CERRADA" ||
                saved.snapshotSource !== TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE ||
                runtimeAfterWrite?.legacyProjection?.migrationType !== "SYNTHETIC_QA_OPENING_FUND" ||
                runtimeAfterWrite?.legacyProjection?.legacySource?.cashAmount !== caja.cashAmount
            ) {
                throw new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_READBACK_INVALID");
            }
        }

        const storedMigration = getTpvRuntimeState(saved)?.legacyProjection || {};
        const auditActorId = String(storedMigration.migrationActorId || normalizedActorId);
        const legacyFingerprint = createHash("sha256")
            .update(stableSerialize(legacySource))
            .digest("hex");
        let audit;
        try {
            audit = await appendTpvAudit({
                idempotencyKey: "CAJA_SYNTH_MIG:" + legacyFingerprint,
                action: "CAJA_SYNTHETIC_LEGACY_MIGRATED",
                actorId: auditActorId,
                entityType: "CAJA_ACTUAL",
                entityId: SINGLETONS.CAJA_ACTUAL_ITEM_ID,
                traceId: normalizedTraceId,
                payload: {
                    classification: "SYNTHETIC_QA_OPENING_FUND",
                    expectedOpeningCash: Number(expectedOpeningCash),
                    legacySource,
                    destination: {
                        cashRegisterStatus: "CERRADA",
                        projectionStatus: "CANONICAL_BOOTSTRAP",
                        snapshotSource: TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE,
                        sessionId: null,
                    },
                    economicEntriesCreated: 0,
                    originalSnapshotPreserved: true,
                },
            });
        } catch (error) {
            error.persisted = !replayed;
            error.requiresReconciliation = true;
            error.code = error.code || "TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_AUDIT_PENDING";
            throw error;
        }
        if (!audit?.item?._id) {
            const error = new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_AUDIT_NOT_CONFIRMED");
            error.code = "TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_AUDIT_NOT_CONFIRMED";
            error.persisted = true;
            error.requiresReconciliation = true;
            throw error;
        }
        const snapshot = await readTpvCajaSnapshot();
        if (
            snapshot.projectionStatus !== "CANONICAL_BOOTSTRAP" ||
            snapshot.cashRegisterStatus !== "CERRADA" ||
            snapshot.canStartSession !== true
        ) throw new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_FINAL_STATE_INVALID");
        return {
            created: !replayed,
            replayed,
            auditPersisted: true,
            auditId: audit.item._id,
            snapshot,
            legacySource,
        };
    });
}

function _isSyntheticLedgerRow(item) {
    const schemaVersion = String(item?.schemaVersion || "").trim().toUpperCase();
    const recordType = String(item?.recordType || "").trim().toUpperCase();
    const recordNature = String(item?.recordNature || "").trim().toUpperCase();
    const sourceType = String(item?.sourceType || "").trim().toUpperCase();
    const status = String(item?.status || "").trim().toUpperCase();
    const legacySandboxSimulation = recordNature === "PRUEBA" &&
        sourceType === "SANDBOX" &&
        status === "SIMULATED";
    return hasPruebaMarker(item) ||
        schemaVersion.startsWith("SIMULACRO") ||
        ["SIMULACRO", "SIMULATED", "SYNTHETIC"].includes(recordType) ||
        legacySandboxSimulation;
}

async function _hasNonSyntheticLedgerRows(collection) {
    let page = await queryItems({
        dataCollectionId: collection,
        limit: 100,
        offset: 0,
        consistency: CONSISTENCY.STRONG,
    });
    while (page) {
        if (page.items.some((item) => !_isSyntheticLedgerRow(item))) return true;
        page = page.hasNext ? await page.next() : null;
    }
    return false;
}

export async function appendQaSyntheticCompensationDisposition(traceId, {
    actorId,
    compensationId,
    expectedOrderId,
    expectedOrderNumber,
    expectedAmountMinor,
    reason,
    confirmSyntheticQa,
} = {}) {
    const normalizedTraceId = String(traceId || "").trim();
    const normalizedActorId = String(actorId || "").trim();
    const id = String(compensationId || "").trim();
    const orderId = String(expectedOrderId || "").trim();
    const orderNumber = String(expectedOrderNumber || "").trim();
    const normalizedReason = String(reason || "").trim().slice(0, 500);
    if (!normalizedTraceId || !normalizedActorId || !id || !orderId ||
        !["#10032", "#10033"].includes(orderNumber) ||
        !Number.isSafeInteger(expectedAmountMinor) || expectedAmountMinor === 0 ||
        !normalizedReason || confirmSyntheticQa !== true) {
        throw new Error("TPV_QA_SYNTHETIC_DISPOSITION_INPUT_INVALID");
    }
    const compensation = await getItem(
        OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
        id,
        CONSISTENCY.STRONG
    );
    if (!compensation || compensation.controlType !== CONTROL_TYPE.COMPENSATION ||
        compensation.status !== "PENDING_RECOVERY") {
        throw new Error("TPV_QA_SYNTHETIC_DISPOSITION_COMPENSATION_NOT_PENDING");
    }
    const sourcePayload = compensation.payload && typeof compensation.payload === "object"
        ? compensation.payload
        : {};
    const actualOrderId = String(compensation.orderId || sourcePayload.orderId || sourcePayload.data?.orderId || "").trim();
    if (!actualOrderId || actualOrderId !== orderId) {
        throw new Error("TPV_QA_SYNTHETIC_DISPOSITION_ORDER_ID_MISMATCH");
    }
    const rawAmount = compensation.totalAmount ?? sourcePayload.totalAmount ??
        sourcePayload.amount ?? sourcePayload.data?.amount;
    const actualAmountMinor = toMinorUnitsExact(rawAmount, 2, true) ?? Number.NaN;
    if (!Number.isSafeInteger(actualAmountMinor) || actualAmountMinor !== expectedAmountMinor) {
        throw new Error("TPV_QA_SYNTHETIC_DISPOSITION_AMOUNT_MISMATCH");
    }
    const audit = await appendTpvAudit({
        idempotencyKey: "QA_SYNTHETIC_DISPOSITION:" + id,
        action: "QA_SYNTHETIC_DISPOSITION",
        eventType: "QA_SYNTHETIC_DISPOSITION",
        actorId: normalizedActorId,
        entityType: "COMPENSATION",
        entityId: id,
        traceId: normalizedTraceId,
        payload: {
            compensationId: id,
            orderId,
            orderNumber,
            amountMinor: actualAmountMinor,
            sourceStatus: compensation.status,
            sourceAttempts: Number(compensation.attempts || sourcePayload.attempts || 0),
            classification: "SYNTHETIC_QA_CONFIRMED_BY_ADMIN",
            disposition: "EXCLUDE_FROM_AUTOMATIC_REPLAY",
            reason: normalizedReason,
            originalRecordPreserved: true,
            sourcePayloadFingerprint: createHash("sha256").update(stableSerialize(sourcePayload)).digest("hex"),
        },
    });
    return {
        persisted: Boolean(audit?.item?._id),
        replayed: audit?.replayed === true,
        auditId: audit?.item?._id || null,
        compensationId: id,
        originalStatus: compensation.status,
        originalAttempts: Number(compensation.attempts || sourcePayload.attempts || 0),
    };
}

export async function reconcileUnverifiedCajaActual(traceId, { actorId } = {}) {
    const normalizedTraceId = String(traceId || "").trim();
    if (!normalizedTraceId) throw new Error("TPV_CASH_REGISTER_RECONCILIATION_TRACE_REQUIRED");

    return withCajaActualProjectionLock(normalizedTraceId, async (lock) => {
        await assertFiscalLedgerLock(lock);
        const caja = await _getCajaActual();
        if (!caja) throw new Error("TPV_CASH_REGISTER_NOT_PRESEEDED");
        if (
            String(caja._id || "") !== SINGLETONS.CAJA_ACTUAL_ITEM_ID ||
            caja.singletonKey !== SINGLETONS.CAJA_PRINCIPAL
        ) {
            throw new Error("TPV_CASH_REGISTER_RECONCILIATION_SCOPE_MISMATCH");
        }

        // Eligibility is structural and ledger-based.

        const runtime = getTpvRuntimeState(caja);
        const topLevelSessionId = String(caja.sessionId || "").trim();
        const runtimeSessionId = String(runtime.sessionId || "").trim();
        if (topLevelSessionId || runtimeSessionId) {
            throw new Error("TPV_CASH_REGISTER_CANONICAL_SESSION_EXISTS");
        }

        if (
            caja.cashRegisterStatus === "CERRADA" &&
            caja.snapshotSource === TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE &&
            runtime.sourceType === TPV_RUNTIME_POLICY.SOURCE_TYPE &&
            runtime.siteId === TPV_RUNTIME_POLICY.SITE_ID &&
            runtime.ledgerVersion === TPV_RUNTIME_POLICY.LEDGER_VERSION &&
            Number(runtime.schemaVersion) === TPV_RUNTIME_POLICY.SCHEMA_VERSION
        ) {
            assertTpvCajaIntegrity(caja, { allowBootstrap: true });
            let audit;
            try {
                audit = await ensureLegacyCajaReconciliationAudit(caja, normalizedTraceId);
            } catch (error) {
                error.persisted = true;
                error.requiresReconciliation = true;
                error.code = error.code || "TPV_CASH_REGISTER_RECONCILIATION_AUDIT_PENDING";
                throw error;
            }
            return {
                item: caja,
                created: false,
                replayed: true,
                auditPersisted: audit.persisted,
                auditId: audit.auditId || null,
                snapshot: await readTpvCajaSnapshot(),
            };
        }

        if (!isLegacyUnverifiedCajaActualReconciliable(caja, {
            singletonId: SINGLETONS.CAJA_ACTUAL_ITEM_ID,
            singletonKey: SINGLETONS.CAJA_PRINCIPAL,
        })) {
            throw new Error("TPV_CASH_REGISTER_RECONCILIATION_SCOPE_MISMATCH");
        }

        const hasUnmarkedTransactions = await _hasUnmarkedLedgerRows(
            BUSINESS_COLLECTIONS.TRANSACCIONES_TPV
        );
        const hasUnmarkedCashMovements = await _hasUnmarkedLedgerRows(
            BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA
        );
        if (hasUnmarkedTransactions || hasUnmarkedCashMovements) {
            throw new Error("TPV_CASH_REGISTER_RECONCILIATION_LEDGER_NOT_EMPTY");
        }

        const now = new Date();
        const updated = buildCanonicalUnverifiedCajaProjection(caja, {
            traceId: normalizedTraceId,
            actorId,
            now,
        });
        await assertFiscalLedgerLock(lock);
        try {
            await updateCajaActualIfUnchanged(updated, caja);
        } catch (error) {
            const latest = await _getCajaActual();
            const expectedUpdatedAt = new Date(caja._updatedDate).getTime();
            const latestUpdatedAt = latest?._updatedDate
                ? new Date(latest._updatedDate).getTime()
                : Number.NaN;
            if (
                !latest ||
                !Number.isFinite(expectedUpdatedAt) ||
                latestUpdatedAt !== expectedUpdatedAt ||
                !isLegacyUnverifiedCajaActualReconciliable(latest, {
                    singletonId: SINGLETONS.CAJA_ACTUAL_ITEM_ID,
                    singletonKey: SINGLETONS.CAJA_PRINCIPAL,
                })
            ) {
                const conflict = new Error("TPV_CASH_REGISTER_RECONCILIATION_CONFLICT");
                conflict.code = "TPV_CASH_REGISTER_RECONCILIATION_CONFLICT";
                conflict.retryable = false;
                throw conflict;
            }
            throw error;
        }

        const saved = await _getCajaActual();
        if (!saved) throw new Error("TPV_CASH_REGISTER_RECONCILIATION_READBACK_MISSING");
        if (
            saved.traceId !== normalizedTraceId ||
            saved.cashRegisterStatus !== "CERRADA" ||
            saved.snapshotSource !== TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE
        ) {
            const conflict = new Error("TPV_CASH_REGISTER_RECONCILIATION_CONFLICT");
            conflict.code = "TPV_CASH_REGISTER_RECONCILIATION_CONFLICT";
            conflict.retryable = false;
            throw conflict;
        }
        assertTpvCajaIntegrity(saved, { allowBootstrap: true });
        const snapshot = await readTpvCajaSnapshot();
        if (
            snapshot.projectionStatus !== "CANONICAL_BOOTSTRAP" ||
            snapshot.cashRegisterStatus !== "CERRADA" ||
            snapshot.canStartSession !== true
        ) {
            throw new Error("TPV_CASH_REGISTER_RECONCILIATION_READBACK_INVALID");
        }
        let audit;
        try {
            audit = await ensureLegacyCajaReconciliationAudit(saved, normalizedTraceId);
        } catch (error) {
            error.persisted = true;
            error.requiresReconciliation = true;
            error.code = error.code || "TPV_CASH_REGISTER_RECONCILIATION_AUDIT_PENDING";
            throw error;
        }
        if (!audit.persisted) {
            const error = new Error("TPV_CASH_REGISTER_RECONCILIATION_AUDIT_NOT_CONFIRMED");
            error.code = "TPV_CASH_REGISTER_RECONCILIATION_AUDIT_NOT_CONFIRMED";
            error.persisted = true;
            error.requiresReconciliation = true;
            throw error;
        }
        return {
            item: saved,
            created: true,
            replayed: false,
            auditPersisted: true,
            auditId: audit.auditId,
            snapshot,
        };
    });
}

async function _hasUnmarkedLedgerRows(collection) {
    let page = await queryItems({
        dataCollectionId: collection,
        limit: 100,
        offset: 0,
        consistency: CONSISTENCY.STRONG,
    });
    while (page) {
        if (page.items.some((item) => !_isSyntheticLedgerRow(item))) return true;
        page = page.hasNext ? await page.next() : null;
    }
    return false;
}

export async function initializeTpvCaja(traceId = null) {
    const bootstrapTraceId = String(traceId || "TPV_CASH_REGISTER_BOOTSTRAP").trim();
    return withCajaActualProjectionLock(bootstrapTraceId, async () => {
        const existing = await _getCajaActual();
        if (existing) {
            assertTpvCajaIntegrity(existing, { allowBootstrap: true });
            return { item: existing, created: false };
        }

        const now = new Date();
        const bootstrap = buildCanonicalTpvCajaBootstrap({
            _id: SINGLETONS.CAJA_ACTUAL_ITEM_ID,
            singletonKey: SINGLETONS.CAJA_PRINCIPAL,
            traceId: bootstrapTraceId,
            now,
        });

        let insertError = null;
        try {
            await insertItem(BUSINESS_COLLECTIONS.CAJA_ACTUAL, bootstrap);
        } catch (error) {
            insertError = error;
        }

        // Resolve an uncertain insert by reading the fixed singleton ID/key.
        // Never replace an existing singleton or report success without read-back.
        const saved = await _getCajaActual();
        if (!saved) {
            if (insertError) throw insertError;
            throw new Error("TPV_CASH_REGISTER_BOOTSTRAP_READBACK_MISSING");
        }
        if (String(saved._id || "") !== SINGLETONS.CAJA_ACTUAL_ITEM_ID) {
            throw new Error("TPV_CASH_REGISTER_SINGLETON_ID_MISMATCH");
        }
        assertTpvCajaIntegrity(saved, { allowBootstrap: true });
        return { item: saved, created: !insertError, recovered: Boolean(insertError) };
    });
}

export async function readTpvCajaSnapshot() {
    const caja = await _getCajaActual();
    if (!caja) throw new Error("TPV_CASH_REGISTER_NOT_PRESEEDED");
    const session = _sessionFromCaja(caja);
    const runtime = getTpvRuntimeState(caja);
    const canonicalBootstrap =
        caja.snapshotSource === TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE &&
        caja.cashRegisterStatus === "CERRADA" &&
        runtime.sourceType === TPV_RUNTIME_POLICY.SOURCE_TYPE &&
        runtime.siteId === TPV_RUNTIME_POLICY.SITE_ID &&
        runtime.ledgerVersion === TPV_RUNTIME_POLICY.LEDGER_VERSION &&
        Number(runtime.schemaVersion) === TPV_RUNTIME_POLICY.SCHEMA_VERSION &&
        !String(runtime.sessionId || "").trim();
    const legacyOpenable = _isLegacyUnverifiedProjection(caja);
    const legacyUnverifiedCandidate = isLegacyUnverifiedCajaActualReconciliable(caja, {
        singletonId: SINGLETONS.CAJA_ACTUAL_ITEM_ID,
        singletonKey: SINGLETONS.CAJA_PRINCIPAL,
    });
    return {
        projectionStatus: session ? "CANONICAL" : (canonicalBootstrap ? "CANONICAL_BOOTSTRAP" : "LEGACY_UNVERIFIED"),
        canStartSession: !session?.closePending && (canonicalBootstrap || legacyOpenable || legacyUnverifiedCandidate),
        canReconcile: legacyUnverifiedCandidate,
        requiresAdministrativeMigration: !session && !canonicalBootstrap && !legacyUnverifiedCandidate,
        closePending: session?.closePending === true,
        cashRegisterStatus: caja.cashRegisterStatus || "DESCONOCIDO",
        snapshotSource: caja.snapshotSource || null,
        sessionId: session?.sessionId || null,
        openedAt: session?.openedAt || null,
        openedBy: session?.operatorDisplayName || session?.operatorId || null,
        fundCash: getTpvRuntimeState(caja).fundCashMinor !== undefined &&
            getTpvRuntimeState(caja).fundCashMinor !== null &&
            Number.isSafeInteger(Number(getTpvRuntimeState(caja).fundCashMinor))
            ? fromMinorUnits(Number(getTpvRuntimeState(caja).fundCashMinor))
            : null,
        cashAmount: caja.cashAmount ?? null,
        expectedCash: caja.expectedCash ?? null,
        cardAmount: caja.cardAmount ?? null,
        bizumAmount: caja.bizumAmount ?? null,
        otherAmount: caja.otherAmount ?? null,
        salesCount: caja.salesCount ?? null,
    };
}

async function _getCajaActual() {
    const result = await queryItems({
        dataCollectionId: BUSINESS_COLLECTIONS.CAJA_ACTUAL,
        filter: wql.eq("singletonKey", SINGLETONS.CAJA_PRINCIPAL),
        limit: 2,
        consistency: CONSISTENCY.STRONG,
    });
    if (result.items.length > 1) throw new Error("TPV_CASH_REGISTER_SINGLETON_DUPLICATE");
    return result.items[0] || null;
}

export async function markTpvSessionClosePending({
    sessionId, operatorId, attemptId, traceId,
}) {
    const normalizedSessionId = String(sessionId || "").trim();
    const normalizedAttemptId = String(attemptId || "").trim();
    if (!normalizedSessionId || !normalizedAttemptId) {
        throw new Error("TPV_CLOSE_PENDING_INPUT_INVALID");
    }
    return withCajaActualProjectionLock("TPV_CLOSE_PENDING:" + normalizedSessionId, async (lock) => {
        const caja = await _getCajaActual();
        if (!caja) throw new Error("CERRAR_SESSION_NOT_FOUND");
        assertTpvCajaIntegrity(caja);
        const state = getTpvRuntimeState(caja);
        if (String(state?.sessionId || "") !== normalizedSessionId) {
            throw new Error("TPV_SESSION_MISMATCH");
        }
        if (caja.cashRegisterStatus !== "ABIERTA") {
            throw new Error("TPV_SESSION_NOT_OPEN");
        }
        if (state.closePending === true) {
            if (String(state.closePendingAttemptId || "") !== normalizedAttemptId) {
                throw new Error("TPV_SESSION_CLOSE_ALREADY_PENDING");
            }
            return { item: caja, replayed: true };
        }
        const timestamp = new Date();
        const runtime = {
            ...state,
            closePending: true,
            closePendingAt: timestamp,
            closePendingBy: String(operatorId || ""),
            closePendingAttemptId: normalizedAttemptId,
            closePendingTraceId: String(traceId || ""),
        };
        const updated = {
            ...caja,
            conceptOperations: {
                ...(caja.conceptOperations && typeof caja.conceptOperations === "object" ? caja.conceptOperations : {}),
                tpvRuntime: runtime,
            },
            lastOperationId: "TPV_CLOSE_PENDING:" + normalizedSessionId,
            lastOperationType: "TPV_CLOSE_PENDING",
            lastOperationAt: timestamp,
            lastOperationStatus: "RECUENTO_REQUERIDO",
            _updatedDate: timestamp,
        };
        await assertFiscalLedgerLock(lock);
        const item = await updateItem(BUSINESS_COLLECTIONS.CAJA_ACTUAL, updated);
        return { item, replayed: false };
    });
}


export async function repairTpvSessionCloseFromTicketZ(sessionId, traceId) {
    const normalizedSessionId = String(sessionId || "").trim();
    if (!normalizedSessionId) throw new Error("TPV_SESSION_REQUIRED");
    return withTpvSessionLock(normalizedSessionId, traceId, async () => {
        const closures = await queryTpvRecords(
            TPV_COLLECTIONS.TICKET_Z,
            wql.eq("sessionId", normalizedSessionId)
        );
        const closedRecords = closures.filter((record) => record.closed === true);
        if (closures.length === 0) return { closure: null, legacy: true, repaired: false };
        if (closedRecords.length !== 1) {
            throw new Error(closedRecords.length > 1
                ? "TPV_CLOSE_RECORD_DUPLICATE"
                : "TPV_LAST_CLOSE_RECORD_MISSING");
        }
        const closure = closedRecords[0];
        const totals = closure.totals || {};
        const methods = ["EFECTIVO", "TARJETA", "BIZUM", "BONO", "TARJETA_REGALO", "OTROS"];
        const counted = totals.countedByPaymentMethodMinor;
        const expected = totals.expectedByPaymentMethodMinor;
        const differences = totals.differenceByPaymentMethodMinor;
        const fundCashMinor = Number(totals.fundCashMinor);
        const cashWithdrawnMinor = Number(totals.cashWithdrawnMinor);
        const legacyFormat = !counted && !expected && !differences &&
            totals.fundCashMinor === undefined && totals.cashWithdrawnMinor === undefined;
        if (legacyFormat) return { closure, legacy: true, repaired: false };
        if (!counted || !expected || !differences ||
            !Number.isSafeInteger(fundCashMinor) || fundCashMinor < 0 ||
            !Number.isSafeInteger(cashWithdrawnMinor) || cashWithdrawnMinor < 0) {
            throw new Error("TPV_CLOSE_RECORD_TOTALS_INVALID");
        }
        const settledNonCash = totals.settledNonCashByPaymentMethodMinor;
        if (!settledNonCash || typeof settledNonCash !== "object" || Array.isArray(settledNonCash)) {
            throw new Error("TPV_CLOSE_RECORD_TOTALS_INVALID");
        }
        const expectedMethods = [...methods].sort();
        for (const methodMap of [counted, expected, differences, settledNonCash]) {
            const suppliedMethods = Object.keys(methodMap).sort();
            if (suppliedMethods.length !== expectedMethods.length ||
                suppliedMethods.some((method, index) => method !== expectedMethods[index])) {
                throw new Error("TPV_CLOSE_RECORD_TOTALS_INVALID");
            }
        }
        for (const method of methods) {
            if (counted[method] === undefined || counted[method] === null ||
                expected[method] === undefined || expected[method] === null ||
                differences[method] === undefined || differences[method] === null ||
                !Number.isSafeInteger(Number(counted[method])) ||
                Number(counted[method]) < 0 ||
                !Number.isSafeInteger(Number(expected[method])) ||
                !Number.isSafeInteger(Number(differences[method])) ||
                Number(settledNonCash[method]) !== (method === "EFECTIVO" ? 0 : Number(counted[method]))) {
                throw new Error("TPV_CLOSE_RECORD_TOTALS_INVALID");
            }
        }
        const countedCashMinor = Number(counted.EFECTIVO);
        const expectedCashMinor = Number(expected.EFECTIVO);
        const differenceMinor = Number(differences.EFECTIVO);
        if (!Number.isSafeInteger(Number(totals.countedCashMinor)) ||
            !Number.isSafeInteger(Number(totals.expectedCashMinor)) ||
            !Number.isSafeInteger(Number(totals.differenceMinor)) ||
            Number(totals.countedCashMinor) !== countedCashMinor ||
            Number(totals.expectedCashMinor) !== expectedCashMinor ||
            Number(totals.differenceMinor) !== differenceMinor ||
            countedCashMinor - cashWithdrawnMinor !== fundCashMinor ||
            countedCashMinor - expectedCashMinor !== differenceMinor) {
            throw new Error("TPV_CLOSE_RECORD_TOTALS_INVALID");
        }
        const closeMovementPayload = {
            countedByPaymentMethodMinor: counted,
            expectedByPaymentMethodMinor: expected,
            differenceByPaymentMethodMinor: differences,
            cashWithdrawnMinor,
            fundCashMinor,
            countedCashMinor,
            expectedCashMinor,
            differenceMinor,
        };
        const priorMovements = await queryTpvRecords(
            TPV_COLLECTIONS.MOVIMIENTOS_CAJA,
            wql.and(
                wql.eq("sessionId", normalizedSessionId),
                wql.eq("movementType", "CIERRE")
            )
        );
        if (priorMovements.length > 1) throw new Error("TPV_CLOSE_MOVEMENT_DUPLICATE");
        let movement = priorMovements[0] || null;
        if (movement) {
            const payload = movement.payload || {};
            const priorFingerprint = stableSerialize({
                ...closeMovementPayload,
                countedByPaymentMethodMinor: payload.countedByPaymentMethodMinor,
                expectedByPaymentMethodMinor: payload.expectedByPaymentMethodMinor,
                differenceByPaymentMethodMinor: payload.differenceByPaymentMethodMinor,
                cashWithdrawnMinor: Number(payload.cashWithdrawnMinor),
                fundCashMinor: Number(payload.fundCashMinor),
                countedCashMinor: Number(payload.countedCashMinor),
                expectedCashMinor: Number(payload.expectedCashMinor),
                differenceMinor: Number(payload.differenceMinor),
            });
            if (Number(movement.amountMinor) !== cashWithdrawnMinor ||
                movement.paymentMethod !== "EFECTIVO" ||
                movement.reason !== "RETIRADA_CIERRE_Z" ||
                priorFingerprint !== stableSerialize(closeMovementPayload)) {
                throw new Error("TPV_IDEMPOTENCY_CONFLICT");
            }
        } else {
            const result = await insertTpvEvent(
                TPV_COLLECTIONS.MOVIMIENTOS_CAJA,
                normalizedSessionId + "-CIERRE",
                {
                    sessionId: normalizedSessionId,
                    movementType: "CIERRE",
                    amountMinor: cashWithdrawnMinor,
                    paymentMethod: "EFECTIVO",
                    reason: "RETIRADA_CIERRE_Z",
                    createdAt: closure.generatedAt || closure._createdDate || new Date(),
                    operatorId: String(totals.operatorId || closure.closedByMemberId || ""),
                    payload: {
                        traceId,
                        ...closeMovementPayload,
                        observations: String(totals.differenceReason || ""),
                        operatorId: String(totals.operatorId || closure.closedByMemberId || ""),
                    },
                }
            );
            movement = result.item;
        }
        const projection = await closeTpvCajaSessionProjection({
            sessionId: normalizedSessionId,
            countedCash: fromMinorUnits(countedCashMinor),
            expectedCash: fromMinorUnits(expectedCashMinor),
            difference: fromMinorUnits(differenceMinor),
            countedByPaymentMethod: Object.fromEntries(methods.map((method) => [method, fromMinorUnits(Number(counted[method]))])),
            expectedByPaymentMethod: Object.fromEntries(methods.map((method) => [method, fromMinorUnits(Number(expected[method]))])),
            differenceByPaymentMethod: Object.fromEntries(methods.map((method) => [method, fromMinorUnits(Number(differences[method]))])),
            cashWithdrawn: fromMinorUnits(cashWithdrawnMinor),
            fundCash: fromMinorUnits(fundCashMinor),
            operatorId: String(totals.operatorId || closure.closedByMemberId || ""),
            closedAt: closure.generatedAt || closure._createdDate || new Date(),
        });
        await appendTpvAudit({
            idempotencyKey: "TICKET_Z:" + TPV_RUNTIME_POLICY.SITE_ID + ":" + normalizedSessionId + ":OPEN_REPAIR_AUDIT",
            action: "TICKET_Z_CLOSE_RECONCILED_BEFORE_OPEN",
            actorId: String(totals.operatorId || closure.closedByMemberId || "SYSTEM"),
            entityType: "TICKET_Z",
            entityId: closure.reportId,
            traceId,
            payload: {
                sessionId: normalizedSessionId,
                reportId: closure.reportId,
                fundCashMinor,
                closeMovementId: movement?._id || null,
            },
        });
        return { closure, movement, projection, legacy: false, repaired: true };
    });
}

export async function closeTpvCajaSessionProjection({
    sessionId,
    countedCash,
    expectedCash,
    difference,
    countedByPaymentMethod = {},
    expectedByPaymentMethod = {},
    differenceByPaymentMethod = {},
    cashWithdrawn = 0,
    fundCash = 0,
    operatorId,
    closedAt = new Date(),
}) {
    return withCajaActualProjectionLock("TPV_SESSION_CLOSE:" + sessionId, async (lock) => {
        const caja = await _getCajaActual();
        if (!caja) throw new Error("CERRAR_SESSION_NOT_FOUND");
        assertTpvCajaIntegrity(caja);
        const state = getTpvRuntimeState(caja);
        if (String(state?.sessionId || "") !== String(sessionId || "")) {
            throw new Error("TPV_SESSION_MISMATCH");
        }
        if (caja.cashRegisterStatus !== "ABIERTA" && caja.cashRegisterStatus !== "CERRADA") {
            throw new Error("TPV_SESSION_NOT_OPEN");
        }
        const timestamp = closedAt instanceof Date ? closedAt : new Date(closedAt);
        if (Number.isNaN(timestamp.getTime())) throw new Error("TPV_CLOSE_TIMESTAMP_INVALID");
        const closedBy = String(operatorId || "");
        const countedByPaymentMethodMinor = Object.fromEntries(
            Object.entries(countedByPaymentMethod).map(([method, amount]) => [
                method,
                _readMoneyMinor(amount, "TPV_COUNTED_PAYMENT_AMOUNT_INVALID"),
            ])
        );
        const expectedByPaymentMethodMinor = Object.fromEntries(
            Object.entries(expectedByPaymentMethod).map(([method, amount]) => [
                method,
                _readMoneyMinor(amount, "TPV_EXPECTED_PAYMENT_AMOUNT_INVALID"),
            ])
        );
        const differenceByPaymentMethodMinor = Object.fromEntries(
            Object.entries(differenceByPaymentMethod).map(([method, amount]) => [
                method,
                _readMoneyMinor(amount, "TPV_DIFFERENCE_PAYMENT_AMOUNT_INVALID"),
            ])
        );
        const cashWithdrawnMinor = _readMoneyMinor(cashWithdrawn, "TPV_CASH_WITHDRAWN_INVALID");
        const fundCashMinor = _readMoneyMinor(fundCash, "TPV_FUND_CASH_INVALID");
        const countedCashMinor = _readMoneyMinor(countedCash, "TPV_COUNTED_CASH_INVALID");
        const expectedCashMinor = _readMoneyMinor(expectedCash, "TPV_EXPECTED_CASH_INVALID");
        const differenceMinor = _readMoneyMinor(difference, "TPV_CASH_DIFFERENCE_INVALID");
        const runtime = {
            ...state,
            closePending: false,
            closePendingAt: null,
            closePendingBy: null,
            closePendingAttemptId: null,
            closePendingTraceId: null,
            closedAt: timestamp,
            closedBy,
            countedByPaymentMethodMinor,
            expectedByPaymentMethodMinor,
            differenceByPaymentMethodMinor,
            cashWithdrawnMinor,
            fundCashMinor,
        };
        const updated = {
            ...caja,
            cashRegisterStatus: "CERRADA",
            closedAt: timestamp,
            closedBy,
            countedCash: countedCashMinor / 100,
            expectedCash: expectedCashMinor / 100,
            difference: differenceMinor / 100,
            cashAmount: fundCashMinor / 100,
            lastOperationId: "TPV_SESSION_CLOSE:" + sessionId,
            lastOperationType: "TPV_SESSION_CLOSE",
            lastOperationAt: timestamp,
            lastOperationStatus: "REGISTRADO",
            conceptOperations: {
                ...(caja.conceptOperations && typeof caja.conceptOperations === "object" ? caja.conceptOperations : {}),
                tpvRuntime: runtime,
            },
            _updatedDate: timestamp,
        };
        const alreadyClosed = caja.cashRegisterStatus === "CERRADA" && caja.closedAt;
        const projectionMatches = alreadyClosed &&
            Number(state.fundCashMinor) === fundCashMinor &&
            Number(state.cashWithdrawnMinor) === cashWithdrawnMinor &&
            stableSerialize(state.countedByPaymentMethodMinor || {}) === stableSerialize(countedByPaymentMethodMinor) &&
            stableSerialize(state.expectedByPaymentMethodMinor || {}) === stableSerialize(expectedByPaymentMethodMinor) &&
            stableSerialize(state.differenceByPaymentMethodMinor || {}) === stableSerialize(differenceByPaymentMethodMinor) &&
            parseFiniteNumber(caja.cashAmount) === fundCashMinor / 100 &&
            parseFiniteNumber(caja.countedCash) === countedCashMinor / 100 &&
            parseFiniteNumber(caja.expectedCash) === expectedCashMinor / 100 &&
            parseFiniteNumber(caja.difference) === differenceMinor / 100;
        if (projectionMatches && state.closePending !== true) {
            return { item: caja, replayed: true };
        }
        await assertFiscalLedgerLock(lock);
        const item = await updateItem(BUSINESS_COLLECTIONS.CAJA_ACTUAL, updated);
        return { item, replayed: alreadyClosed };
    });
}

function _assertTpvCajaLockable(caja, allowLegacyProjection = false) {
    if (!caja) throw new Error("TPV_CASH_REGISTER_NOT_PRESEEDED");
    const session = _sessionFromCaja(caja);
    if (session) {
        assertTpvCajaIntegrity(caja);
        return true;
    }
    if (allowLegacyProjection && _isLegacyUnverifiedProjection(caja)) return true;
    assertTpvCajaIntegrity(caja, { allowBootstrap: true });
    return true;
}

function _isLegacyUnverifiedProjection(caja) {
    const state = getTpvRuntimeState(caja);
    return caja?.cashRegisterStatus === "ABIERTA" &&
        caja?.snapshotSource === "MOVIMIENTOS_CAJA_RECONCILIADOS" &&
        String(caja?.traceId || "") === "0" &&
        !String(state?.sessionId || "").trim();
}

function _sessionFromCaja(caja) {
    const state = getTpvRuntimeState(caja);
    const sessionId = String(state?.sessionId || "").trim();
    const valid = ["ABIERTA", "CERRADA"].includes(caja?.cashRegisterStatus) &&
        caja?.snapshotSource === TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE &&
        state?.sourceType === TPV_RUNTIME_POLICY.SOURCE_TYPE &&
        state?.siteId === TPV_RUNTIME_POLICY.SITE_ID &&
        state?.ledgerVersion === TPV_RUNTIME_POLICY.LEDGER_VERSION &&
        Number(state?.schemaVersion) === TPV_RUNTIME_POLICY.SCHEMA_VERSION &&
        Boolean(sessionId) &&
        /^[a-f0-9]{64}$/i.test(String(state?.eventHash || ""));
    if (!valid) return null;
    const openedAt = caja.openedAt instanceof Date ? caja.openedAt : new Date(caja.openedAt || 0);
    const closedAt = caja.closedAt ? (caja.closedAt instanceof Date ? caja.closedAt : new Date(caja.closedAt)) : null;
    return {
        _id: caja._id,
        sessionId,
        status: closedAt ? "CERRADA" : "ABIERTA",
        openedAt,
        closedAt,
        openingCashMinor: Math.round(Number(caja.openingCashAmount || 0) * 100),
        closePending: state.closePending === true,
        cashierMemberId: caja.openedBy || null,
        operatorId: state.operatorId || caja.openedBy || null,
        actorId: state.actorId || caja.openedBy || null,
        operatorDisplayName: String(state.operatorDisplayName || "").trim() || null,
        operatorResourceId: String(state.operatorResourceId || "").trim() || null,
        recordMarker: String(state.recordMarker || "").trim() || null,
        payload: {
            sessionId,
            sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
            siteId: TPV_RUNTIME_POLICY.SITE_ID,
            ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
            schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
        },
        payloadFiscal: { requestFingerprint: state.requestFingerprint || null },
        traceId: caja.traceId || null,
        _createdDate: caja._createdDate,
        _updatedDate: caja._updatedDate,
        persisted: true,
    };
}

async function _writeCajaProjection(collection, record, eventId, eventHash) {
    return withCajaActualProjectionLock(
        String(record?.traceId || eventId || "TPV_CAJA_PROJECTION"),
        async (lock) => {
            const caja = await _getCajaActual();
            if (!caja) throw new Error("TPV_CASH_REGISTER_NOT_FOUND");
            assertTpvCajaIntegrity(caja);
            const preflightRuntimeState = getTpvRuntimeState(caja);
            const canonicalRuntime = caja.snapshotSource === TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE &&
                preflightRuntimeState.sourceType === TPV_RUNTIME_POLICY.SOURCE_TYPE &&
                preflightRuntimeState.siteId === TPV_RUNTIME_POLICY.SITE_ID &&
                preflightRuntimeState.ledgerVersion === TPV_RUNTIME_POLICY.LEDGER_VERSION &&
                Number(preflightRuntimeState.schemaVersion) === TPV_RUNTIME_POLICY.SCHEMA_VERSION &&
                /^[a-f0-9]{64}$/i.test(String(preflightRuntimeState.eventHash || "")) &&
                Boolean(String(preflightRuntimeState.sessionId || "").trim());
            if (!canonicalRuntime) throw new Error("TPV_CASH_REGISTER_INTEGRITY_FAILED");
            const conceptOperations = caja.conceptOperations && typeof caja.conceptOperations === "object"
                ? { ...caja.conceptOperations }
                : {};
            const sourceState = { ...getTpvRuntimeState({ conceptOperations }) };
            const isCloseMovement = collection === TPV_COLLECTIONS.MOVIMIENTOS_CAJA &&
                String(record.movementType || "").toUpperCase() === "CIERRE";
            if (sourceState.closePending === true &&
                collection !== TPV_COLLECTIONS.TICKET_Z && !isCloseMovement) {
                throw new Error("TPV_SESSION_CLOSE_PENDING");
            }
            const appliedIds = Array.isArray(sourceState.appliedMovementIds) ? sourceState.appliedMovementIds : [];
            if (eventId && appliedIds.includes(eventId)) return caja;
            if (eventId && appliedIds.length >= MAX_TPV_PROJECTION_EVENTS) {
                throw new Error("TPV_PROJECTION_IDEMPOTENCY_LIMIT");
            }
            const now = new Date();
            const next = { ...caja, _updatedDate: now };
            next.lastOperationId = eventId || caja.lastOperationId;
            next.lastOperationAt = now;
            next.lastOperationStatus = "REGISTRADO";
            next.traceId = String(record.traceId || caja.traceId || "");
            next.snapshotSource = TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE;
            next.cashRegisterStatus = collection === TPV_COLLECTIONS.TICKET_Z && record.closed === true
                ? "CERRADA"
                : (isCloseMovement ? caja.cashRegisterStatus : "ABIERTA");

            if (collection === TPV_COLLECTIONS.VENTAS && record.status === "CONFIRMADA") {
                next.salesCount = Number(caja.salesCount || 0) + 1;
            }
            if (collection === TPV_COLLECTIONS.PAGOS) {
                const method = String(record.paymentMethod || "").toUpperCase();
                const amountMinor = Number(record.amountMinor ?? 0);
                if (!Number.isSafeInteger(amountMinor)) throw new Error("TPV_PROJECTION_MINOR_UNITS_INVALID");
                // A refund is a negative tender event, not a new sale.
                if (record.status !== "REEMBOLSO_CONFIRMADO") {
                    if (typeof record.saleCompleted !== "boolean") {
                        throw new Error("TPV_PAYMENT_COMPLETION_FLAG_INVALID");
                    }
                    if (record.saleCompleted) {
                        next.salesCount = Number(caja.salesCount || 0) + 1;
                    }
                }
                if (method === "EFECTIVO") next.cashAmount = addMinorUnitDelta(caja.cashAmount || 0, amountMinor, "CASH_AMOUNT");
                else if (method === "TARJETA") next.cardAmount = addMinorUnitDelta(caja.cardAmount || 0, amountMinor, "CARD_AMOUNT");
                else if (method === "BIZUM") next.bizumAmount = addMinorUnitDelta(caja.bizumAmount || 0, amountMinor, "BIZUM_AMOUNT");
                else next.otherAmount = addMinorUnitDelta(caja.otherAmount || 0, amountMinor, "OTHER_AMOUNT");
                next.expectedCash = next.cashAmount;
            }
            if (collection === TPV_COLLECTIONS.MOVIMIENTOS_CAJA) {
                const type = String(record.movementType || "").toUpperCase();
                const amountMinor = Number(record.amountMinor ?? 0);
                if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
                    throw new Error("TPV_PROJECTION_MINOR_UNITS_INVALID");
                }
                if (type === "APERTURA" || type === "ENTRADA") {
                    next.cashAmount = addMinorUnitDelta(caja.cashAmount || 0, amountMinor, "CASH_AMOUNT");
                }
                if (type === "SALIDA" || type === "RETIRADA") {
                    next.cashAmount = addMinorUnitDelta(caja.cashAmount || 0, -amountMinor, "CASH_AMOUNT");
                }
                if (type === "APERTURA") {
                    next.lastOperationType = "TPV_SESSION_OPEN";
                    next.lastOperationAmount = fromMinorUnits(amountMinor);
                    next.lastOperationPaymentMethod = "EFECTIVO";
                }
                next.expectedCash = next.cashAmount;
            }
            if (collection === TPV_COLLECTIONS.TICKET_Z && record.closed === true) {
                next.closedAt = record.generatedAt || now;
                next.closedBy = record.operatorId || record.actorId || null;
                next.countedCash = fromMinorUnits(Number(record.totals?.countedCashMinor || 0));
                next.expectedCash = fromMinorUnits(Number(record.totals?.expectedCashMinor || 0));
                next.difference = fromMinorUnits(Number(record.totals?.differenceMinor || 0));
                next.differenceReason = String(record.totals?.differenceReason || "");
                next.cashAmount = fromMinorUnits(Number(record.totals?.fundCashMinor || 0));
                sourceState.countedByPaymentMethodMinor = { ...(record.totals?.countedByPaymentMethodMinor || {}) };
                sourceState.expectedByPaymentMethodMinor = { ...(record.totals?.expectedByPaymentMethodMinor || {}) };
                sourceState.differenceByPaymentMethodMinor = { ...(record.totals?.differenceByPaymentMethodMinor || {}) };
                sourceState.cashWithdrawnMinor = Number(record.totals?.cashWithdrawnMinor || 0);
                sourceState.fundCashMinor = Number(record.totals?.fundCashMinor || 0);
                sourceState.closePending = false;
                sourceState.closePendingAt = null;
                sourceState.closePendingBy = null;
                sourceState.closePendingAttemptId = null;
                sourceState.closePendingTraceId = null;
                sourceState.closedAt = next.closedAt;
                sourceState.closedBy = String(next.closedBy || "");
                sourceState.fundCashMinor = Number(record.totals?.fundCashMinor || 0);
                next.lastOperationType = "TPV_SESSION_CLOSE";
            } else if (
                collection === TPV_COLLECTIONS.MOVIMIENTOS_CAJA &&
                String(record.movementType || "").toUpperCase() === "APERTURA"
            ) {
                next.lastOperationType = "TPV_SESSION_OPEN";
            } else if (collection === TPV_COLLECTIONS.PAGOS && record.status === "REEMBOLSO_CONFIRMADO") {
                next.lastOperationType = "TPV_REFUND_PAYMENT";
            } else {
                next.lastOperationType = "TPV_" + String(collection).replace(/^TPV_LOGICAL_/, "");
            }
            sourceState.sourceType = TPV_RUNTIME_POLICY.SOURCE_TYPE;
            sourceState.siteId = TPV_RUNTIME_POLICY.SITE_ID;
            sourceState.ledgerVersion = TPV_RUNTIME_POLICY.LEDGER_VERSION;
            sourceState.schemaVersion = TPV_RUNTIME_POLICY.SCHEMA_VERSION;
            sourceState.eventHash = String(eventHash || sourceState.eventHash || "");
            sourceState.sessionId = String(sourceState.sessionId || record.sessionId || record.payload?.sessionId || "");
            sourceState.appliedMovementIds = eventId ? [...appliedIds, eventId] : appliedIds;
            sourceState.lastProjectedAt = now;
            conceptOperations.tpvRuntime = sourceState;
            next.conceptOperations = conceptOperations;
            await assertFiscalLedgerLock(lock);
            await updateItem(BUSINESS_COLLECTIONS.CAJA_ACTUAL, next);
            return next;
        }
    );
}

function _shouldProject(collection, record) {
    if (collection === TPV_COLLECTIONS.MOVIMIENTOS_CAJA &&
        String(record?.movementType || "").toUpperCase() === "CIERRE") return false;
    return collection === TPV_COLLECTIONS.PAGOS ||
        collection === TPV_COLLECTIONS.MOVIMIENTOS_CAJA ||
        collection === TPV_COLLECTIONS.TICKET_Z;
}

async function _projectPersistedTpvEvent(collection, record, recordId, hash, idempotencyKey, replayed) {
    if (!_shouldProject(collection, record)) return;
    try {
        await _writeCajaProjection(collection, record, recordId, hash);
    } catch (cause) {
        throw createPersistedTpvProjectionError(cause, {
            recordId,
            idempotencyKey,
            replayed,
        });
    }
}

function _sessionCajaPatch(caja, record, eventHash) {
    const openedAt = record.openedAt instanceof Date ? record.openedAt : new Date(record.openedAt || Date.now());
    const openingCash = Number(record.openingCashMinor || 0) / 100;
    const previousRuntime = getTpvRuntimeState(caja);
    const existingSequenceCounters = caja.sequenceCounters == null ? {} : caja.sequenceCounters;
    if (!existingSequenceCounters || typeof existingSequenceCounters !== "object" ||
        Array.isArray(existingSequenceCounters)) {
        throw new Error("TPV_SHARED_SEQUENCE_COUNTERS_INVALID");
    }
    const legacyProjection = _isLegacyUnverifiedProjection(caja)
        ? {
            projectionStatus: "LEGACY_UNVERIFIED",
            snapshotSource: caja.snapshotSource || null,
            cashRegisterStatus: caja.cashRegisterStatus || null,
            openedAt: caja.openedAt || null,
            openedBy: caja.openedBy || null,
            openingCashAmount: caja.openingCashAmount ?? null,
            cashAmount: caja.cashAmount ?? null,
            cardAmount: caja.cardAmount ?? null,
            expectedCash: caja.expectedCash ?? null,
            salesCount: caja.salesCount ?? null,
            lastOperationType: caja.lastOperationType || null,
            lastOperationStatus: caja.lastOperationStatus || null,
            lastOperationAt: caja.lastOperationAt || null,
            traceId: caja.traceId || null,
            transactionId: caja.transactionId || null,
            paymentStatus: caja.paymentStatus || null,
            posPaymentStatus: caja.posPaymentStatus || null,
            posAmount: caja.posAmount ?? null,
            legacyPosReferences: {
                orderId: caja.posOrderId || null,
                transactionId: caja.posTransactionId || null,
                paymentId: caja.posPaymentId || null,
            },
            supersededAt: openedAt,
            supersededBy: String(record.operatorId || record.cashierMemberId || ""),
            monetarySnapshotReused: false,
        }
        : previousRuntime.legacyProjection || null;
    const {
        posOrderId: _legacyPosOrderId,
        posTransactionId: _legacyPosTransactionId,
        posPaymentId: _legacyPosPaymentId,
        ...baseCaja
    } = caja;
    return {
        ...baseCaja,
        cashRegisterStatus: "ABIERTA",
        recordTimestamp: record.recordTimestamp,
        operationDateHour: openedAt,
        openedAt,
        closedAt: null,
        openedBy: record.operatorId || record.cashierMemberId || null,
        closedBy: "",
        openingCashAmount: openingCash,
        openingCardAmount: 0,
        openingBizumAmount: 0,
        openingOtherAmount: 0,
        // The APERTURA movement projects the physical fund exactly once.
        cashAmount: 0,
        cardAmount: 0,
        bizumAmount: 0,
        otherAmount: 0,
        expectedCash: openingCash,
        countedCash: openingCash,
        difference: 0,
        differenceReason: "",
        salesCount: 0,
        cashMovementId: null,
        lastMovementAt: null,
        ticketSequence: 0,
        sequenceCounters: { ...existingSequenceCounters },
        snapshotSource: TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE,
        traceId: String(record.payload?.traceId || "TPV_SESSION:" + record.sessionId),
        lastOperationId: "TPV_SESSION_OPEN:" + record.sessionId,
        lastOperationType: "TPV_SESSION_OPEN",
        lastOperationAmount: openingCash,
        lastOperationPaymentMethod: null,
        lastOperationAt: openedAt,
        lastOperationStatus: "REGISTRADO",
        posIntegrationStatus: "NO_ENVIADO",
        ticketSyncStatus: "NO_ENVIADO",
        orderId: null,
        checkoutId: null,
        paymentId: null,
        transactionId: null,
        paymentReference: null,
        paymentStatus: null,
        paymentMethod: null,
        paymentBreakdown: {},
        amountReceived: null,
        changeReturned: null,
        posPaymentStatus: null,
        posPaymentMethod: null,
        posPaymentProvider: null,
        posAmount: null,
        posCurrency: null,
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
        netPrice: null,
        discountAmount: null,
        roundingAmount: null,
        taxableBaseTotal: null,
        appliedTax: null,
        taxTotal: null,
        fiscalText: null,
        verifactuReference: null,
        verificationQr: null,
        ticketXControlReference: null,
        ticketTotal: null,
        cierreZReference: null,
        snapshotUpdatedAt: [],
        contactId: null,
        catalogItemId: null,
        serviceId: null,
        bookingId: null,
        conceptOperations: {
            ...(caja.conceptOperations && typeof caja.conceptOperations === "object" ? caja.conceptOperations : {}),
            tpvRuntime: {
                sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                siteId: TPV_RUNTIME_POLICY.SITE_ID,
                ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
                schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
                eventHash: String(eventHash || ""),
                sessionId: record.sessionId,
                actorId: String(record.actorId || record.operatorId || record.cashierMemberId || "").trim() || null,
                operatorId: String(record.operatorId || record.cashierMemberId || "").trim() || null,
                operatorDisplayName: String(record.operatorDisplayName || "").trim() || null,
                operatorResourceId: String(record.operatorResourceId || "").trim() || null,
                recordMarker: String(record.recordMarker || "").trim() || null,
                requestFingerprint: String(record.requestFingerprint || eventHash || "") || null,
                openedAt,
                closePending: false,
                closePendingAt: null,
                closePendingBy: null,
                closePendingAttemptId: null,
                closePendingTraceId: null,
                countedByPaymentMethodMinor: null,
                expectedByPaymentMethodMinor: null,
                differenceByPaymentMethodMinor: null,
                cashWithdrawnMinor: null,
                fundCashMinor: Number(record.openingCashMinor || 0),
                legacyProjection,
                appliedMovementIds: [],
            },
        },
        _updatedDate: new Date(),
    };
}

async function findByIdempotencyKey(collection, key) {
    _assertLogicalCollection(collection);
    if (collection === TPV_COLLECTIONS.SESIONES_CAJA) {
        const caja = await _getCajaActual();
        const session = _sessionFromCaja(caja);
        return session && session.sessionId ? session : null;
    }
    const movementType = TPV_EVENT_MOVEMENT_TYPES[collection];
    if (!movementType) throw new Error("TPV_COLLECTION_NOT_ALLOWED");
    const transactionId = _testTransactionId(collection, key);
    for (const currentTransactionId of [transactionId]) {
        const result = await queryItems({
            dataCollectionId: BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
            filter: wql.and(
                wql.eq("movementType", movementType),
                wql.eq("transactionId", currentTransactionId)
            ),
            limit: 2,
            consistency: CONSISTENCY.STRONG,
        });
        if (result.items.length > 1) throw new Error("TPV_IDEMPOTENCY_INDEX_VIOLATION");
        if (result.items[0] && _isTpvLedgerItem(result.items[0])) return _virtualRecord(result.items[0]);
    }
    return null;
}

function assertSameRequest(existing, fingerprint) {
    const existingFingerprint = existing?.payloadFiscal?.requestFingerprint ||
        existing?.payload?.requestFingerprint ||
        getTpvRuntimeState(existing).requestFingerprint;
    if (existingFingerprint !== fingerprint) throw new Error("TPV_IDEMPOTENCY_CONFLICT");
    return { item: existing, replayed: true };
}

function _buildTpvLedgerItem(collection, key, record, fingerprint) {
    const movementType = TPV_EVENT_MOVEMENT_TYPES[collection];
    if (!movementType) throw new Error("TPV_COLLECTION_NOT_ALLOWED");
    const now = record.recordTimestamp || record.createdAt || record.generatedAt || record.occurredAt || new Date();
    const timestamp = now instanceof Date ? now : new Date(now);
    if (Number.isNaN(timestamp.getTime())) throw new Error("TPV_RECORD_TIMESTAMP_INVALID");
    const periodParts = new Intl.DateTimeFormat("en", {
        timeZone: SDK_CONFIG.TZ,
        year: "numeric",
        month: "2-digit",
    }).formatToParts(timestamp);
    const periodYear = periodParts.find((part) => part.type === "year")?.value;
    const periodMonth = periodParts.find((part) => part.type === "month")?.value;
    if (!periodYear || !periodMonth) throw new Error("TPV_FISCAL_PERIOD_INVALID");
    const fiscalPeriod = periodYear + "-" + periodMonth;
    const transactionId = _testTransactionId(collection, key);
    const amount = _eventAmount(record);
    const sessionId = String(record.sessionId || record.payload?.sessionId || "").trim();
    if (!sessionId) throw new Error("TPV_SESSION_REQUIRED");
    const sequenceNumber = Number(record.sequenceNumber);
    const previousRecordHash = String(record.previousRecordHash || "");
    if (!Number.isSafeInteger(sequenceNumber) || sequenceNumber <= 0 ||
        !/^[a-f0-9]{64}$/i.test(previousRecordHash)) {
        throw new Error("TPV_LEDGER_SEQUENCE_OR_PREVIOUS_HASH_REQUIRED");
    }
    const traceId = String(record.traceId || "").trim() || "TPV:" + TPV_RUNTIME_POLICY.SITE_ID + ":" + sessionId;
    const envelope = {
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
        siteId: TPV_RUNTIME_POLICY.SITE_ID,
        ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
        schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
        sessionId,
        logicalCollection: collection,
        idempotencyKey: key,
        requestFingerprint: fingerprint,
        ledgerRecord: record,
    };
    const internalLedgerHashPayload = stableSerialize({
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
        siteId: TPV_RUNTIME_POLICY.SITE_ID,
        ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
        schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
        sessionId,
        logicalCollection: collection,
        transactionId,
        traceId,
        sequenceNumber,
        previousRecordHash,
        record,
    });
    // This is the TPV internal ledger-chain digest, not the AEAT Huella.
    const internalLedgerHash = createHash("sha256")
        .update(internalLedgerHashPayload)
        .digest("hex");
    return {
        _id: transactionId,
        hash: internalLedgerHash,
        sequenceNumber,
        transactionId,
        previousRecordHash,
        recordTimestamp: timestamp,
        fiscalPeriod,
        schemaVersion: String(TPV_RUNTIME_POLICY.SCHEMA_VERSION),
        traceId,
        movementType,
        totalAmount: amount,
        amount,
        taxBase: 0,
        taxAmount: 0,
        paymentMethod: String(record.paymentMethod || "OTROS").toUpperCase(),
        channelType: "PRESENCIAL",
        operationDescription: withPruebaPrefix(record.concept || record.description || "Operación TPV", record.recordMarker || "", "OPERACION TPV").slice(0, 180),
        staffResourceId: record.operatorResourceId || null,
        recordSource: TPV_LEDGER_SOURCE,
        payloadFiscal: envelope,
        lineItems: { ledgerRecord: record.lineItems || [] },
    };
}

function _matchesFilter(record, filter) {
    if (!filter || typeof filter !== "object") return true;
    if (Array.isArray(filter.$and)) return filter.$and.every((part) => _matchesFilter(record, part));
    if (Array.isArray(filter.$or)) return filter.$or.some((part) => _matchesFilter(record, part));
    return Object.entries(filter).every(([field, clause]) => {
        const value = field.split(".").reduce((current, key) => current?.[key], record);
        if (!clause || typeof clause !== "object" || Array.isArray(clause)) return value === clause;
        return Object.entries(clause).every(([operator, expected]) => {
            if (operator === "$eq") return value === expected;
            if (operator === "$ne") return value !== expected;
            if (operator === "$in") return Array.isArray(expected) && expected.includes(value);
            if (operator === "$gt") return value > expected;
            if (operator === "$gte") return value >= expected;
            if (operator === "$lt") return value < expected;
            if (operator === "$lte") return value <= expected;
            if (operator === "$startsWith") return String(value || "").startsWith(String(expected));
            if (operator === "$contains") return String(value || "").includes(String(expected));
            return false;
        });
    });
}

export async function insertTpvEvent(collection, idempotencyKey, data, { ledgerType } = {}) {
    // Derive the ledger from the destination collection; callers cannot downgrade a fiscal guard.
    const derivedLedgerType = collection === TPV_COLLECTIONS.AUDITORIA ? "audit" : "physical";
    if (ledgerType !== undefined && ledgerType !== derivedLedgerType) {
        throw new Error("TPV_LEDGER_TYPE_COLLECTION_MISMATCH");
    }
    assertTpvLedgerTypeSupported(derivedLedgerType);
    if (collection === TPV_COLLECTIONS.VENTAS) {
        throw new Error("TPV_COMMERCIAL_SALES_MUST_USE_TRANSACCIONES_TPV");
    }
    if (collection === TPV_COLLECTIONS.AUDITORIA) {
        return appendTpvAudit({
            idempotencyKey,
            action: data?.action,
            actorId: data?.actorId,
            entityType: data?.entityType,
            entityId: data?.entityId,
            traceId: data?.payload?.traceId || data?.traceId,
            payload: { ...(data?.payload || {}), ...(data?.recordMarker ? { recordMarker: data.recordMarker } : {}) },
        });
    }

    _assertLogicalCollection(collection);
    const key = normalizeIdempotencyKey(idempotencyKey);
    const record = { ...data };
    const sessionId = String(record.sessionId || record.payload?.sessionId || "").trim();
    const traceId = String(record.traceId || record.payload?.traceId || "").trim();
    const markerSource = record.recordMarker || record.concept || record.description || record.reason ||
        record.operationDescription || record.externalReference || record.paymentReference || record.reference ||
        record.payload?.recordMarker || record.payload?.openingReason || record.payload?.externalReference || record.payload?.paymentReference || "";
    const markerCandidate = record.recordMarker || getPruebaMarker(markerSource);
    const markerOptions = {
        idempotencyKey: key,
        sessionId,
        occurredAt: record.recordTimestamp || record.createdAt || record.openedAt || record.generatedAt,
    };
    const recordMarker = resolveQaRecordMarker(
        record.recordMarker || (isPruebaRecordMarker(markerCandidate) ? markerCandidate : undefined),
        { enabled: QA_RECORD_MARKERS_ENABLED, ...markerOptions }
    );
    if (recordMarker) record.recordMarker = recordMarker;
    else delete record.recordMarker;
    const fingerprint = _fingerprintOf(record);

    if (collection !== TPV_COLLECTIONS.SESIONES_CAJA) {
        const lockId = makeTpvSessionLockId(sessionId);
        const sessionLock = await getItem(
            OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
            lockId,
            CONSISTENCY.STRONG
        );
        assertTpvSessionLockOwnership(sessionLock, {
            sessionId,
            traceId,
            controlType: CONTROL_TYPE.TPV_SESSION_LOCK,
            now: Date.now(),
        });
    }

    if (collection === TPV_COLLECTIONS.SESIONES_CAJA) {
        return withCajaActualProjectionLock(
            "TPV_SESSION:" + key,
            async (lock) => {
                const caja = await _getCajaActual();
                if (!caja) throw new Error("TPV_CASH_REGISTER_NOT_PRESEEDED");
                const currentSession = _sessionFromCaja(caja);
                const legacyProjection = _isLegacyUnverifiedProjection(caja);
                if (currentSession) {
                    assertTpvCajaIntegrity(caja);
                } else if (!legacyProjection) {
                    assertTpvCajaIntegrity(caja, { allowBootstrap: true });
                }
                const existing = await findByIdempotencyKey(collection, key);
                if (existing?.sessionId === record.sessionId) {
                    return assertSameRequest(existing, fingerprint);
                }
                const recordMetadata = await createTpvRecordMetadata();
                Object.assign(record, recordMetadata);
                if (caja.closedAt == null && currentSession) {
                    throw new Error("TPV_PREVIOUS_SESSION_NOT_CLOSED");
                }
                const updated = _sessionCajaPatch(caja, record, fingerprint);
                await assertFiscalLedgerLock(lock);
                const saved = await updateItem(BUSINESS_COLLECTIONS.CAJA_ACTUAL, updated);
                return { item: _sessionFromCaja(saved), replayed: false };
            }
        );
    }

    return withTpvScopedLock({
        lockId: makeTpvPhysicalLedgerLockId(),
        controlType: CONTROL_TYPE.TPV_PHYSICAL_LEDGER_LOCK,
        dedupePrefix: "TPV_LEDGER:",
        scopeField: "ledger",
        scopeId: "PHYSICAL",
        traceId,
        operation: async () => {
            const caja = await _getCajaActual();
            assertTpvCajaIntegrity(caja);
            const existing = await findByIdempotencyKey(collection, key);
            if (existing) {
                const replay = assertSameRequest(existing, fingerprint);
                await _projectPersistedTpvEvent(
                    collection, existing, existing._id, existing.hash, key, true
                );
                return replay;
            }

            const latestPage = await queryItems({
                dataCollectionId: BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
                filter: wql.eq("recordSource", TPV_LEDGER_SOURCE),
                sort: ["sequenceNumber DESC"],
                limit: 1,
                consistency: CONSISTENCY.STRONG,
            });
            const latestPhysicalRecord = latestPage.items[0] || null;
            const previousSequence = latestPhysicalRecord ? Number(latestPhysicalRecord.sequenceNumber) : 0;
            const previousHash = latestPhysicalRecord ? String(latestPhysicalRecord.hash || "") : TPV_GENESIS_HASH;
            if (latestPhysicalRecord && (
                !Number.isSafeInteger(previousSequence) || previousSequence <= 0 ||
                !/^[a-f0-9]{64}$/i.test(previousHash)
            )) {
                throw new Error("TPV_PHYSICAL_LEDGER_CHAIN_BROKEN");
            }
            const recordMetadata = await createTpvRecordMetadata();
            Object.assign(record, recordMetadata);
            const physicalRecord = {
                ...record,
                sequenceNumber: previousSequence + 1,
                previousRecordHash: previousHash,
            };
            const ledgerItem = _buildTpvLedgerItem(collection, key, physicalRecord, fingerprint);
            let saved;
            try {
                saved = await insertItem(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, ledgerItem);
            } catch (error) {
                if (!_isDuplicateTpvKeyError(error)) throw error;
                const winner = await findByIdempotencyKey(collection, key);
                if (!winner) throw error;
                const replay = assertSameRequest(winner, fingerprint);
                await _projectPersistedTpvEvent(
                    collection, winner, winner._id, winner.hash, key, true
                );
                return replay;
            }

            const item = _virtualRecord({
                ...ledgerItem,
                _id: saved?._id || ledgerItem._id,
                _createdDate: saved?._createdDate || new Date(),
                _updatedDate: saved?._updatedDate || new Date(),
            });
            await _projectPersistedTpvEvent(
                collection, record, item._id, item.hash, key, false
            );
            return { item, replayed: false };
        },
        errorPrefix: "TPV_LEDGER_SEQUENCE",
    });
}

export async function queryTpvRecords(collection, filter, options = {}) {

    _assertLogicalCollection(collection);
    if (collection === TPV_COLLECTIONS.VENTAS) {
        const pageSize = Math.min(1000, Math.max(1, Math.floor(Number(options.limit || 1000))));
        const maxRecords = Math.max(pageSize, Math.floor(Number(options.maxRecords || 10000)));
        let page = await queryItems({
            dataCollectionId: BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
            filter,
            sort: ["createdAt ASC"],
            limit: pageSize,
            consistency: CONSISTENCY.STRONG,
        });
        const records = [];
        const appendSalesPage = (current) => records.push(...current.items.map((item) => ({
            ...item,
            saleId: item._id,
            totalMinor: item.totalVentaMinor,
            amountMinor: item.totalVentaMinor,
            taxMinor: item.impuestosTotalMinor,
            discountMinor: 0,
            paymentMethod: item.medioPago,
            cmsMovementType: "TPV_SALE",
            operationDescription: "Venta TPV",
            createdAt: item.createdAt,
        })).filter((item) => _matchesFilter(item, filter)));
        appendSalesPage(page);
        while (page.hasNext && records.length < maxRecords) {
            page = await page.next();
            appendSalesPage(page);
        }
        if (page.hasNext && options.allowTruncated !== true) throw new Error("TPV_QUERY_LIMIT_EXCEEDED");
        const sortSpec = Array.isArray(options.sort) && options.sort.length ? options.sort : ["createdAt ASC"];
        const [field, direction = "ASC"] = String(sortSpec[0]).split(/\s+/);
        records.sort((a, b) => {
            const av = field.split(".").reduce((value, key) => value?.[key], a);
            const bv = field.split(".").reduce((value, key) => value?.[key], b);
            const comparison = av < bv ? -1 : av > bv ? 1 : 0;
            return direction.toUpperCase() === "DESC" ? -comparison : comparison;
        });
        return records.slice(0, maxRecords);
    }

    if (collection === TPV_COLLECTIONS.AUDITORIA) {
        const pageSize = Math.min(1000, Math.max(1, Math.floor(Number(options.limit || 1000))));
        const maxRecords = Math.max(pageSize, Math.floor(Number(options.maxRecords || 10000)));
        const auditFilter = filter
            ? wql.and(wql.eq("controlType", CONTROL_TYPE.TPV_AUDIT_EVENT), filter)
            : wql.eq("controlType", CONTROL_TYPE.TPV_AUDIT_EVENT);
        let page = await queryItems({
            dataCollectionId: OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
            filter: auditFilter,
            sort: ["processedAt DESC"],
            limit: pageSize,
            consistency: CONSISTENCY.STRONG,
        });
        const records = [];
        const appendAuditPage = (current) => records.push(...current.items.map((item) => ({
            ...item,
            action: item.payload?.action || "UNKNOWN",
            actorId: item.payload?.actorId || null,
            entityType: item.payload?.entityType || null,
            entityId: item.payload?.entityId || null,
            occurredAt: item.processedAt || null,
            source: item.payload?.source || "TPV_WEB_METHOD",
        })).filter((item) => _matchesFilter(item, filter)));
        appendAuditPage(page);
        while (page.hasNext && records.length < maxRecords) {
            page = await page.next();
            appendAuditPage(page);
        }
        if (page.hasNext && options.allowTruncated !== true) throw new Error("TPV_QUERY_LIMIT_EXCEEDED");
        return records.slice(0, maxRecords);
    }
    if (collection === TPV_COLLECTIONS.SESIONES_CAJA) {
        const session = _sessionFromCaja(await _getCajaActual());
        const sessions = session ? [session] : [];
        return sessions.filter((item) => _matchesFilter(item, filter));
    }
    const movementType = TPV_EVENT_MOVEMENT_TYPES[collection];
    const movementTypes = movementType ? [movementType] : [];
    if (!movementTypes.length) throw new Error("TPV_COLLECTION_NOT_ALLOWED");
    const pageSize = Math.min(1000, Math.max(1, Math.floor(Number(options.limit || 1000))));
    const maxRecords = Math.max(pageSize, Math.floor(Number(options.maxRecords || 10000)));
    const pages = await Promise.all(movementTypes.map((movementType) => queryItems({
        dataCollectionId: BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
        filter: wql.eq("movementType", movementType),
        sort: ["recordTimestamp ASC"],
        limit: pageSize,
        consistency: CONSISTENCY.STRONG,
    })));
    const records = [];
    const appendPage = (page) => records.push(...page.items
        .filter(_isTpvLedgerItem)
        .map(_virtualRecord)
        .filter((item) => _matchesFilter(item, filter)));
    pages.forEach(appendPage);
    if (options.allowTruncated !== true) {
        while (pages.some((page) => page.hasNext) && records.length < maxRecords) {
            for (let index = 0; index < pages.length; index += 1) {
                if (pages[index].hasNext && records.length < maxRecords) {
                    pages[index] = await pages[index].next();
                    appendPage(pages[index]);
                }
            }
        }
        if (pages.some((page) => page.hasNext)) throw new Error("TPV_QUERY_LIMIT_EXCEEDED");
    }
    const sortSpec = Array.isArray(options.sort) && options.sort.length
        ? options.sort
        : ["recordTimestamp ASC"];
    if (sortSpec.length) {
        const [field, direction = "ASC"] = String(sortSpec[0]).split(/\s+/);
        records.sort((a, b) => {
            const av = field.split(".").reduce((v, k) => v?.[k], a);
            const bv = field.split(".").reduce((v, k) => v?.[k], b);
            const cmp = av < bv ? -1 : av > bv ? 1 : 0;
            return direction.toUpperCase() === "DESC" ? -cmp : cmp;
        });
    }
    return records.slice(0, maxRecords);
}

export async function queryTpvExportRecordsPage(collection, sessionId, after = null, limit = 250) {
    _assertLogicalCollection(collection);
    const safeSessionId = String(sessionId || "").trim();
    const pageLimit = Number(limit);
    if (!safeSessionId || safeSessionId.length > 128) throw new Error("TPV_SESSION_REQUIRED");
    if (!Number.isSafeInteger(pageLimit) || pageLimit < 1 || pageLimit > 1000) {
        throw new Error("TPV_EXPORT_PAGE_SIZE_INVALID");
    }

    const isSaleCollection = collection === TPV_COLLECTIONS.VENTAS;
    const movementType = TPV_EVENT_MOVEMENT_TYPES[collection];
    if (!isSaleCollection && !movementType) throw new Error("TPV_EXPORT_COLLECTION_NOT_ALLOWED");
    const timestampField = isSaleCollection ? "createdAt" : "recordTimestamp";
    let afterFilter = null;
    if (after !== null) {
        const afterId = String(after?.id || "").trim();
        const afterTimestamp = new Date(after?.timestamp);
        if (!afterId || afterId.length > 160 || Number.isNaN(afterTimestamp.getTime())) {
            throw new Error("TPV_EXPORT_CURSOR_INVALID");
        }
        afterFilter = wql.or(
            wql.gt(timestampField, afterTimestamp),
            wql.and(
                wql.eq(timestampField, afterTimestamp),
                wql.gt("_id", afterId)
            )
        );
    }

    const sessionFilter = isSaleCollection
        ? wql.eq("sessionId", safeSessionId)
        : wql.eq("movementType", movementType);
    const page = await queryItems({
        dataCollectionId: isSaleCollection
            ? BUSINESS_COLLECTIONS.TRANSACCIONES_TPV
            : BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
        filter: afterFilter ? wql.and(sessionFilter, afterFilter) : sessionFilter,
        sort: [timestampField + " ASC", "_id ASC"],
        limit: pageLimit,
        consistency: CONSISTENCY.STRONG,
    });

    const records = isSaleCollection
        ? page.items.map((item) => ({
            ...item,
            saleId: item._id,
            totalMinor: item.totalVentaMinor,
            amountMinor: item.totalVentaMinor,
            taxMinor: item.impuestosTotalMinor,
            discountMinor: 0,
            paymentMethod: item.medioPago,
            cmsMovementType: "TPV_SALE",
            operationDescription: "Venta TPV",
            createdAt: item.createdAt,
        }))
        : page.items
            .filter(_isTpvLedgerItem)
            .map(_virtualRecord)
            .filter((record) =>
                String(record.payloadFiscal?.sessionId || record.sessionId || record.payload?.sessionId || "") === safeSessionId
            );
    const lastItem = page.items[page.items.length - 1];
    const lastTimestamp = lastItem?.[timestampField];
    const nextPosition = page.hasNext && lastItem?._id && lastTimestamp
        ? { timestamp: new Date(lastTimestamp).toISOString(), id: String(lastItem._id) }
        : null;
    if (page.hasNext && !nextPosition) throw new Error("TPV_EXPORT_CURSOR_RECORD_INVALID");

    return { records, nextPosition, hasNext: page.hasNext };
}

/**
 * Operational reader: returns only records written under the canonical TPV contract.
 * Historical rows are deliberately excluded from all normal business queries.
 */
export async function queryTpvOperationalLedgerRecords(options = {}) {
    const limit = Number(options.limit ?? 100);
    if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
        throw new Error("TPV_LEDGER_INVALID_LIMIT");
    }

    const sessionId = String(options.sessionId || "").trim();
    const allowedTypes = Array.isArray(options.movementTypes)
        ? new Set(options.movementTypes.map((value) => String(value)))
        : null;
    const confirmedSalesOnly = options.confirmedSalesOnly === true;
    const maxScanRecords = Number(options.maxScanRecords ?? 100000);
    if (!Number.isInteger(maxScanRecords) || maxScanRecords < 1) {
        throw new Error("TPV_LEDGER_INVALID_SCAN_LIMIT");
    }

    const records = [];
    let scanned = 0;
    let page = await queryItems({
        dataCollectionId: BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
        sort: ["recordTimestamp DESC"],
        limit: Math.min(1000, Math.max(100, limit + 1)),
        consistency: CONSISTENCY.STRONG,
    });

    while (true) {
        scanned += page.items.length;
        const matching = page.items
            .filter(_isTpvLedgerItem)
            .map(_virtualRecord)
            .filter((record) => !sessionId || String(record.sessionId || record.payload?.sessionId || "") === sessionId)
            .filter((record) => !allowedTypes || allowedTypes.has(String(record.cmsMovementType || "")))
            .filter((record) => !confirmedSalesOnly ||
                record.cmsMovementType !== "TPV_SALE" ||
                ["CONFIRMADA", "CONFIRMED"].includes(String(record.status || "").toUpperCase()));
        records.push(...matching);

        if (records.length > limit || !page.hasNext) break;
        if (scanned >= maxScanRecords) {
            throw new Error("TPV_LEDGER_SCAN_LIMIT_EXCEEDED");
        }
        page = await page.next();
    }

    records.sort((a, b) =>
        new Date(b.recordTimestamp || 0).getTime() - new Date(a.recordTimestamp || 0).getTime()
    );
    return {
        records: records.slice(0, limit),
        hasMore: records.length > limit,
        scanned,
        scanLimit: maxScanRecords,
    };
}


export async function appendTpvAudit({
    idempotencyKey,
    action,
    actorId,
    entityType,
    entityId,
    traceId,
    payload = {},
    eventType = "TPV_AUDIT",
}) {
    const key = normalizeIdempotencyKey(idempotencyKey);
    const eventId = "TPVAUDIT-" + createHash("sha256").update(key).digest("hex").slice(0, 32);
    const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
    const auditFingerprint = createHash("sha256").update(stableSerialize({ action, actorId, entityType, entityId, payload })).digest("hex");
    const existing = await getItem(collection, eventId, CONSISTENCY.STRONG);
    if (existing) {
        if (existing.payload?.auditFingerprint !== auditFingerprint) throw new Error("TPV_AUDIT_IDEMPOTENCY_CONFLICT");
        return { item: existing, replayed: true };
    }

    const markerCandidate = payload.recordMarker || getPruebaMarker(
        payload.operationDescription || payload.reason || payload.concept ||
        payload.externalReference || payload.reference || ""
    );
    const markerOptions = {
        idempotencyKey: key,
        sessionId: payload.sessionId,
        occurredAt: payload.occurredAt || payload.createdAt,
    };
    const recordMarker = resolveQaRecordMarker(
        payload.recordMarker || (isPruebaRecordMarker(markerCandidate) ? markerCandidate : undefined),
        { enabled: QA_RECORD_MARKERS_ENABLED, ...markerOptions }
    );
    const markedPayload = recordMarker ? { ...payload, recordMarker } : { ...payload };
    const recordMetadata = await createTpvRecordMetadata();
    const record = {
        ...recordMetadata,
        _id: eventId,
        controlType: CONTROL_TYPE.TPV_AUDIT_EVENT,
        dedupeKey: key,
        traceId: String(traceId || "TPV_AUDIT"),
        eventId,
        eventType: String(eventType || "TPV_AUDIT").slice(0, 80),
        processedAt: new Date(),
        status: "COMPLETED",
        operationDescription: withPruebaPrefix(String(action || "UNKNOWN").slice(0, 170), recordMarker, "UNKNOWN").slice(0, 180),
        payload: {
            ...markedPayload,
            action: String(action || "UNKNOWN").slice(0, 80),
            actorId: String(actorId || "UNKNOWN").slice(0, 100),
            entityType: String(entityType || "TPV").slice(0, 80),
            entityId: String(entityId || "").slice(0, 120),
            source: "TPV_WEB_METHOD",
            traceId: String(traceId || "TPV_AUDIT"),
            auditFingerprint,
        },
    };
    try {
        const item = await insertItem(collection, record);
        return { item, replayed: false };
    } catch (error) {
        const winner = await getItem(collection, eventId, CONSISTENCY.STRONG);
        if (!winner) throw error;
        if (winner.dedupeKey !== key || winner.payload?.auditFingerprint !== auditFingerprint) {
            throw new Error("TPV_AUDIT_IDEMPOTENCY_CONFLICT");
        }
        return { item: winner, replayed: true };
    }
}

async function ensureLegacyCajaReconciliationAudit(caja, traceId) {
    const runtime = getTpvRuntimeState(caja);
    const legacy = runtime?.legacyProjection;
    if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) {
        return { persisted: false, skipped: true };
    }

    const payload = {
        legacySource: {
            cashRegisterStatus: legacy.cashRegisterStatus ?? null,
            snapshotSource: legacy.snapshotSource ?? null,
            lastOperationType: legacy.lastOperationType ?? null,
            lastOperationId: legacy.lastOperationId ?? null,
            cashMovementId: legacy.cashMovementId ?? null,
            openingCashAmount: legacy.openingCashAmount ?? null,
            cashAmount: legacy.cashAmount ?? null,
            expectedCash: legacy.expectedCash ?? null,
            countedCash: legacy.countedCash ?? null,
            difference: legacy.difference ?? null,
            salesCount: legacy.salesCount ?? null,
            previousTraceId: legacy.previousTraceId ?? null,
            sourceUpdatedDate: legacy.sourceUpdatedDate ?? null,
        },
        destination: {
            cashRegisterStatus: "CERRADA",
            snapshotSource: TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE,
            projectionStatus: "CANONICAL_BOOTSTRAP",
            sessionId: null,
        },
        ledgerPrecondition: {
            unmarkedMovements: 0,
            unmarkedTransactions: 0,
        },
    };

    const audit = await appendTpvAudit({
        idempotencyKey: "TPV_CAJA_LEGACY_RECONCILIATION:" + SINGLETONS.CAJA_ACTUAL_ITEM_ID,
        action: "CAJA_LEGACY_PROJECTION_RECONCILED",
        actorId: String(legacy.reconciliationActorId || "SYSTEM_RECONCILIATION").slice(0, 100),
        entityType: "CAJA_ACTUAL",
        entityId: SINGLETONS.CAJA_ACTUAL_ITEM_ID,
        traceId,
        payload,
    });
    return {
        persisted: Boolean(audit?.item?._id),
        replayed: audit?.replayed === true,
        auditId: audit?.item?._id || null,
    };
}


export async function latestTpvSession() {
    const sessions = await queryTpvRecords(
        TPV_COLLECTIONS.SESIONES_CAJA,
        undefined,
        { sort: ["_createdDate DESC"], limit: 1000 }
    );
    const session = sessions[0] || null;
    if (!session) return null;

    const closures = await queryTpvRecords(
        TPV_COLLECTIONS.TICKET_Z,
        wql.eq("sessionId", session.sessionId)
    );
    const closure = closures.find((item) => item.closed === true);
    if (closure) {
        return {
            ...session,
            status: "CERRADA",
            closePending: false,
            closePendingAt: null,
            closePendingBy: null,
            closePendingAttemptId: null,
            closePendingTraceId: null,
            closedAt: session.closedAt || closure.generatedAt || closure._createdDate || null,
            closureReportId: closure.reportId || null,
        };
    }
    return session;
}

export async function latestOpenTpvSession() {
    const session = await latestTpvSession();
    return session?.status === "ABIERTA" && session.closePending !== true ? session : null;
}


async function queryCommercialTpvSales(sessionId) {
    const records = [];
    let page = await queryItems({
        dataCollectionId: BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
        filter: wql.eq("sessionId", sessionId),
        limit: 100,
        consistency: CONSISTENCY.STRONG,
    });
    records.push(...page.items);
    while (page.hasNext && typeof page.next === "function") {
        page = await page.next();
        records.push(...page.items);
    }
    return records;
}

function normalizeCommercialSale(item) {
    return {
        ...item,
        saleId: item._id,
        totalMinor: item.totalVentaMinor,
        amountMinor: item.totalVentaMinor,
        taxMinor: Number.isSafeInteger(Number(item.impuestosTotalMinor))
            ? Number(item.impuestosTotalMinor)
            : (Array.isArray(item.lineas) ? item.lineas.reduce(
                (sum, line) => sum + toMinorUnits(line.impuestosImporte || 0, "SALE_TAX"),
                0
            ) : 0),
        discountMinor: 0,
        paymentMethod: item.medioPago || null,
        cmsMovementType: "TPV_SALE",
        operationDescription: "Venta TPV",
    };
}

export async function getCommittedTpvSales(sessionId) {
    const records = await queryCommercialTpvSales(sessionId);
    return records
        .filter((item) => item.status === "CONFIRMADA" || item.status === "CONFIRMED")
        .map(normalizeCommercialSale);
}

async function queryTpvBookingBalanceAuditEvents(sessionId, eventType) {
    const records = [];
    let page = await queryItems({
        dataCollectionId: OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
        filter: wql.and(
            wql.eq("controlType", CONTROL_TYPE.TPV_AUDIT_EVENT),
            wql.eq("eventType", eventType),
            wql.eq("payload.sessionId", sessionId)
        ),
        limit: 100,
        consistency: CONSISTENCY.STRONG,
    });
    records.push(...(Array.isArray(page.items) ? page.items : []));
    let pages = 1;
    while (page.hasNext === true) {
        if (typeof page.next !== "function" || pages >= 10) {
            throw new Error("TPV_BOOKING_BALANCE_AUDIT_QUERY_INCOMPLETE");
        }
        page = await page.next();
        records.push(...(Array.isArray(page.items) ? page.items : []));
        pages += 1;
    }
    return records;
}

export async function getPendingTpvBookingBalanceIntents(sessionId) {
    const [intents, results] = await Promise.all([
        queryTpvBookingBalanceAuditEvents(sessionId, "TPV_BOOKING_BALANCE_INTENT"),
        queryTpvBookingBalanceAuditEvents(sessionId, "TPV_BOOKING_BALANCE_RESULT"),
    ]);
    const completed = new Set(results.map((item) => {
        const payload = item?.payload || {};
        return String(payload.bookingId || "") + ":" + String(payload.paymentIntentId || "");
    }));
    return intents
        .filter((item) => {
            const payload = item?.payload || {};
            const key = String(payload.bookingId || "") + ":" + String(payload.paymentIntentId || "");
            return !completed.has(key);
        })
        .map((item) => {
            const payload = item.payload || {};
            return {
                _id: item._id,
                dedupeKey: String(item.dedupeKey || ""),
                createdAt: item._createdDate || item.createdAt || null,
                saleId: String(payload.bookingId || ""),
                bookingId: String(payload.bookingId || ""),
                orderId: String(payload.orderId || ""),
                sessionId,
                paymentIntentId: String(payload.paymentIntentId || ""),
                actorId: String(payload.actorId || ""),
                amountMinor: Number(payload.amountMinor) || 0,
                totalMinor: Number(payload.amountMinor) || 0,
                method: String(payload.method || ""),
                externalReference: String(payload.externalReference || ""),
                cashReceivedConfirmed: payload.cashReceivedConfirmed === true,
                externalPaymentConfirmed: payload.externalPaymentConfirmed === true,
                status: "PENDING_PAYMENT",
                requiresReconciliation: true,
                sourceType: "BOOKING_BALANCE",
                operationDescription: "Cobro del saldo de reserva pendiente de conciliación",
            };
        });
}

export async function getPendingTpvSales(sessionId) {
    const [records, pendingBookingBalances] = await Promise.all([
        queryCommercialTpvSales(sessionId),
        getPendingTpvBookingBalanceIntents(sessionId),
    ]);
    const pendingSales = records
        .filter((item) => item.status === "PENDING_PAYMENT" || item.requiresReconciliation === true)
        .map(normalizeCommercialSale);
    return pendingSales.concat(pendingBookingBalances);
}

export async function getTpvPayments(sessionId) {
    const records = await queryTpvRecords(TPV_COLLECTIONS.PAGOS, undefined);
    return records.filter((item) =>
        item.sessionId === sessionId || item.payload?.sessionId === sessionId
    );
}

export async function getPendingTpvRefunds(sessionId) {
    const [refundRecords, payments, movements] = await Promise.all([
        queryTpvRecords(TPV_COLLECTIONS.REEMBOLSOS, undefined),
        getTpvPayments(sessionId),
        getTpvCashMovements(sessionId),
    ]);
    return findPendingTpvRefunds({
        refundRecords,
        payments,
        movements,
        sessionId,
    });
}

export async function getTpvRefunds(sessionId) {
    const records = await queryTpvRecords(TPV_COLLECTIONS.REEMBOLSOS, undefined);
    return records.filter((item) =>
        item.status === "CONFIRMADO" &&
        item.payload?.sessionId === sessionId
    );
}

export async function getTpvCashMovements(sessionId) {
    return queryTpvRecords(
        TPV_COLLECTIONS.MOVIMIENTOS_CAJA,
        wql.eq("sessionId", sessionId)
    );
}
