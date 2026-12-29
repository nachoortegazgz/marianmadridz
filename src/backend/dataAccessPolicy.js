import { createActionableError } from "backend/errors/actionableError";
import { isValidNifOrEuVat } from "backend/validation";
import {
    DATA_ACCESS_BULK_PATCH_POLICY,
    DATA_ACCESS_WRITE_POLICY,
    BUSINESS_COLLECTIONS,
    CONTROL_TYPE,
    CONTROL_OPERATIVO_NON_CANONICAL_FIELDS,
    RECORD_TYPE,
    PROJECTION_STATUS,
} from "backend/internalConfig";
import {
    executionTraceId,
    validateExecutionCommitSha,
    validateExecutionEnvironment,
    validateExecutionEvidence,
    validateExecutionId,
    validateExecutionSourceMarker,
    validateExecutionStatus,
    validateExecutionTraceId,
    validateExecutionType,
    validateScenarioId,
} from "backend/executionTraceCore";

const APPEND_ONLY_COLLECTIONS = Object.freeze([
    BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
    BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE,
    BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF,
    BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z,
    BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION,
    "AeatFiscalLedger",
    "TrazabilidadEjecuciones",
]);

function _appendOnlyError(collection, operation) {
    return createActionableError({
        code: "LEDGER_APPEND_ONLY",
        userMessage: "Los registros append-only no se modifican. Registra un nuevo evento rectificativo y trazable.",
        technicalDetail: "CMS " + operation + " denied for append-only collection: " + collection,
        remediation: [
            "No intentar update/remove sobre ledgers append-only como MovimientosCaja, LibroAsientosContablesDetalle, RegistrosHorariosStaff ni HistoricoCierresZ.",
            "Registrar la corrección como un nuevo evento rectificativo trazable, referenciando el _id original y conforme al contrato aplicable.",
            "Si el asiento rectificativo falla, adjuntar el código y contexto técnico al administrador.",
        ],
        contextSnapshot: { collection, operation },
        retryable: false,
    });
}

function _policyError(code) {
    const error = new Error("DATA_ACCESS_ERROR");
    error.code = code;
    return error;
}

function _isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function _assertTpvFiscalOptionalFields(item) {
    if (item.confirmedAt !== undefined && item.confirmedAt !== null) {
        const date = item.confirmedAt instanceof Date ? item.confirmedAt : new Date(item.confirmedAt);
        if (Number.isNaN(date.getTime())) throw _policyError("TPV_CONFIRMED_AT_INVALID");
    }
    if (item.fiscalRecipient !== undefined && item.fiscalRecipient !== null) {
        const recipient = item.fiscalRecipient;
        if (!_isRecord(recipient) || typeof recipient.taxId !== "string" ||
            !recipient.taxId.trim() || typeof recipient.legalName !== "string" ||
            !recipient.legalName.trim() || !isValidNifOrEuVat(recipient.taxId.trim())) {
            throw _policyError("TPV_FISCAL_RECIPIENT_INVALID");
        }
    }
}


function _assertControlRecord(item, allowedTypes, errorCode, requireId = true) {
    if (
        !_isRecord(item) ||
        (requireId && !item._id) ||
        !allowedTypes.includes(item.controlType)
    ) {
        throw _policyError(errorCode);
    }

    if (CONTROL_OPERATIVO_NON_CANONICAL_FIELDS.some((field) =>
        Object.prototype.hasOwnProperty.call(item, field)
    )) {
        throw _policyError("CMS_WRITE_NON_CANONICAL_CONTROL_FIELD");
    }
}

export function assertBulkPatchAllowed(collection, modifications, conditionFilter) {
    if (collection === BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) {
        const id = conditionFilter?._id?.$eq;
        const pending = conditionFilter?.projectionStatus?.$eq;
        const fields = Object.keys(conditionFilter || {}).sort();
        if (fields.join(",") === "_id,projectionStatus" &&
            typeof id === "string" && id.trim() &&
            pending === PROJECTION_STATUS.PENDIENTE &&
            Array.isArray(modifications) && modifications.length === 1 &&
            modifications[0]?.fieldPath === "projectionStatus" &&
            modifications[0]?.action === "SET_FIELD" &&
            modifications[0]?.value === PROJECTION_STATUS.OK) {
            return true;
        }
    }
    const collectionPolicy = DATA_ACCESS_BULK_PATCH_POLICY[collection];
    if (!collectionPolicy) {
        throw _policyError("BULK_PATCH_POLICY_COLLECTION_DENIED");
    }

    if (!conditionFilter || typeof conditionFilter !== "object" || Array.isArray(conditionFilter)) {
        throw _policyError("BULK_PATCH_POLICY_CONDITION_REQUIRED");
    }

    const controlTypeClause = conditionFilter.controlType;
    if (
        !controlTypeClause ||
        typeof controlTypeClause !== "object" ||
        Array.isArray(controlTypeClause) ||
        Object.keys(controlTypeClause).length !== 1 ||
        !Object.prototype.hasOwnProperty.call(controlTypeClause, "$eq")
    ) {
        throw _policyError("BULK_PATCH_POLICY_TYPE_CONDITION_REQUIRED");
    }

    const controlType = String(controlTypeClause.$eq || "");
    const typePolicy = collectionPolicy[controlType];
    if (!typePolicy) {
        throw _policyError("BULK_PATCH_POLICY_TYPE_DENIED");
    }

    const conditionFields = Object.keys(conditionFilter);
    if (
        conditionFields.some((field) => !typePolicy.allowedConditionFields.includes(field)) ||
        typePolicy.requiredConditionFields.some((field) => !conditionFields.includes(field)) ||
        (typePolicy.anyConditionFields.length > 0 &&
            !typePolicy.anyConditionFields.some((field) => conditionFields.includes(field)))
    ) {
        throw _policyError("BULK_PATCH_POLICY_CAS_CONDITION_INVALID");
    }

    if (!Array.isArray(modifications) || modifications.length === 0) {
        throw _policyError("BULK_PATCH_POLICY_MODIFICATIONS_REQUIRED");
    }

    for (const modification of modifications) {
        const field = String(modification?.fieldPath || "").trim();
        const action = String(modification?.action || "");
        const allowedActions = typePolicy.fields[field];

        if (!allowedActions || !allowedActions.includes(action)) {
            throw _policyError("BULK_PATCH_POLICY_FIELD_OR_ACTION_DENIED");
        }
    }
}


const AEAT_LEDGER_COLLECTION="AeatFiscalLedger", AEAT_OUTBOX_COLLECTION="AeatFiscalOutbox", AEAT_HASH_64=/^[A-Fa-f0-9]{64}$/;
const AEAT_DELIVERY_TRANSITIONS={PENDING:["PENDING","SENDING","RETRYABLE_ERROR","TERMINAL_ERROR"],SENDING:["SENDING","DELIVERED","RETRYABLE_ERROR","TERMINAL_ERROR"],RETRYABLE_ERROR:["RETRYABLE_ERROR","PENDING","SENDING","TERMINAL_ERROR","DELIVERED"],DELIVERED:["DELIVERED"],TERMINAL_ERROR:["TERMINAL_ERROR","DELIVERED"]};
const AEAT_CONSULTATION_TRANSITIONS={NOT_REQUESTED:["NOT_REQUESTED","PENDING"],PENDING:["PENDING","CONSULTED","ERROR"],ERROR:["ERROR","PENDING"],CONSULTED:["CONSULTED"]};
const AEAT_OUTBOX_MUTABLE_FIELDS=new Set(["deliveryStatus","deliveryAttempts","retryCount","nextAttemptAt","lastAttemptAt","consultationStatus","lastErrorCode","_updatedDate"]);
export function assertAeatFiscalLedgerRecord(i){if(!_isRecord(i)||i.environment!=="TEST_EXTERNAL"||!["ALTA","ANULACION"].includes(i.recordType)||!Number.isSafeInteger(i.sequenceNumber)||i.sequenceNumber<1||!["transactionId","numSerie","ledgerRecordId","recordHash","snapshotHash","payloadHash","payloadXml"].every(k=>typeof i[k]==="string"&&i[k].trim())||!AEAT_HASH_64.test(i.recordHash)||!AEAT_HASH_64.test(i.snapshotHash)||!AEAT_HASH_64.test(i.payloadHash)||!(i.previousRecordHash===""||AEAT_HASH_64.test(i.previousRecordHash))||(i.sequenceNumber===1?i.previousRecordHash!=="":!AEAT_HASH_64.test(i.previousRecordHash))||!_isRecord(i.snapshot)||!_isRecord(i.aeatHashFields)||!(i.generatedAt instanceof Date)||!Number.isFinite(i.generatedAt.getTime())||typeof i._id!=="string"||!i._id.trim())throw _policyError("AEAT_FISCAL_LEDGER_RECORD_INVALID");return i;}
export function assertAeatFiscalOutboxInsert(i){if(!_isRecord(i)||i.environment!=="TEST_EXTERNAL"||i.deliveryStatus!=="PENDING"||!["transactionId","numSerie","ledgerRecordId"].every(k=>typeof i[k]==="string"&&i[k].trim())||!AEAT_HASH_64.test(String(i.payloadHash||""))||i.deliveryAttempts!==0||!Number.isSafeInteger(i.deliveryAttempts)||i.retryCount!==0||!Number.isSafeInteger(i.retryCount)||!["NOT_REQUESTED","PENDING"].includes(i.consultationStatus||"NOT_REQUESTED")||typeof i._id!=="string"||!i._id.trim())throw _policyError("AEAT_FISCAL_OUTBOX_INSERT_INVALID");return i;}
// The AEAT CSV is evidence that cannot be replaced or removed after first persistence.
export function assertAeatFiscalOutboxUpdate(a,b){if(!_isRecord(a)||!_isRecord(b)||!a._id||a._id!==b._id)throw _policyError("AEAT_FISCAL_OUTBOX_UPDATE_ID_INVALID");const previousCsv=a.aeatResponseSummary?.csv;if(previousCsv!=null&&b.aeatResponseSummary?.csv!==previousCsv)throw _policyError("AEAT_FISCAL_OUTBOX_CSV_IMMUTABLE");for(const k of ["transactionId","numSerie","ledgerRecordId","payloadHash","environment"])if(a[k]!==b[k])throw _policyError("AEAT_FISCAL_OUTBOX_IMMUTABLE_FIELD:"+k);for(const k of new Set([...Object.keys(a),...Object.keys(b)])){if(k==="_id"||k==="_createdDate"||AEAT_OUTBOX_MUTABLE_FIELDS.has(k)||/^aeatResponse[A-Za-z0-9_]*$/.test(k)||/^csv[A-Za-z0-9_]*$/.test(k))continue;if(JSON.stringify(a[k])!==JSON.stringify(b[k]))throw _policyError("AEAT_FISCAL_OUTBOX_FIELD_NOT_MUTABLE:"+k);}const d0=String(a.deliveryStatus||"").toUpperCase(),d1=String(b.deliveryStatus||"").toUpperCase(),c0=String(a.consultationStatus||"NOT_REQUESTED").toUpperCase(),c1=String(b.consultationStatus||"NOT_REQUESTED").toUpperCase();if(!AEAT_DELIVERY_TRANSITIONS[d0]?.includes(d1))throw _policyError("AEAT_FISCAL_OUTBOX_DELIVERY_TRANSITION_INVALID");if(d1==="DELIVERED"&&d0!=="DELIVERED"&&["RETRYABLE_ERROR","TERMINAL_ERROR"].includes(d0)&&c1!=="CONSULTED")throw _policyError("AEAT_FISCAL_OUTBOX_DELIVERY_RECONCILIATION_REQUIRED");if(!AEAT_CONSULTATION_TRANSITIONS[c0]?.includes(c1))throw _policyError("AEAT_FISCAL_OUTBOX_CONSULTATION_TRANSITION_INVALID");for(const k of ["deliveryAttempts","retryCount"])if(b[k]!==undefined&&(!Number.isSafeInteger(b[k])||b[k]<Number(a[k]||0)))throw _policyError("AEAT_FISCAL_OUTBOX_RETRY_COUNTER_INVALID:"+k);if(b.lastErrorCode!=null&&typeof b.lastErrorCode!=="string")throw _policyError("AEAT_FISCAL_OUTBOX_ERROR_CODE_INVALID");for(const k of Object.keys(b)){if(/^csv[A-Za-z0-9_]*$/.test(k)&&b[k]!=null&&typeof b[k]!=="string")throw _policyError("AEAT_FISCAL_OUTBOX_CSV_FIELD_INVALID:"+k);if(/^aeatResponse[A-Za-z0-9_]*$/.test(k)&&b[k]!==undefined){try{JSON.stringify(b[k]);}catch{throw _policyError("AEAT_FISCAL_OUTBOX_RESPONSE_FIELD_INVALID:"+k);}}}return b;}

export function assertInsertAllowed(collection, item) {
    if (!DATA_ACCESS_WRITE_POLICY.insertCollections.includes(collection) || !_isRecord(item)) {
        throw _policyError("CMS_INSERT_COLLECTION_DENIED");
    }

    if (collection === AEAT_LEDGER_COLLECTION) assertAeatFiscalLedgerRecord(item);
    if (collection === AEAT_OUTBOX_COLLECTION) assertAeatFiscalOutboxInsert(item);
    if (collection === BUSINESS_COLLECTIONS.TRANSACCIONES_TPV) _assertTpvFiscalOptionalFields(item);
    if (collection === "TrazabilidadEjecuciones") {
        try {
            const executionId = validateExecutionId(item.executionId);
            const executionType = validateExecutionType(item.executionType);
            const scenarioId = validateScenarioId(item.scenarioId);
            const status = validateExecutionStatus(item.status);
            validateExecutionEnvironment(item.environment);
            validateExecutionTraceId(item.traceId);
            validateExecutionSourceMarker(item.sourceMarker);
            validateExecutionEvidence(item.evidenceJson || {});
            if (item.recordNature !== "SYNTHETIC_TEST" && item.recordNature !== "OPERATIONAL_TRACE") {
                throw _policyError("EXECUTION_TRACE_RECORD_NATURE_INVALID");
            }
            if (item.schemaVersion !== "1" ||
                !(item.occurredAt instanceof Date) || !Number.isFinite(item.occurredAt.getTime()) ||
                typeof item._id !== "string" ||
                item._id !== executionTraceId(executionId, scenarioId, status) ||
                item.executionId !== executionId || item.executionType !== executionType ||
                item.scenarioId !== scenarioId || item.status !== status) {
                throw _policyError("EXECUTION_TRACE_RECORD_INVALID");
            }
            if (item.commitSha !== undefined) validateExecutionCommitSha(item.commitSha);
        } catch (error) {
            if (error?.code) throw error;
            throw _policyError("EXECUTION_TRACE_RECORD_INVALID");
        }
    }

    if (collection === BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) {
        _assertControlRecord(
            item,
            Object.values(CONTROL_TYPE),
            "CMS_INSERT_CONTROL_TYPE_INVALID",
            false
        );
    }

    if (collection === BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION) {
        const requiredStrings = [
            "eventId", "eventType", "sourceModule", "traceId",
            "correlationId", "idempotencyKey", "payloadHash",
        ];
        if (requiredStrings.some((field) => typeof item[field] !== "string" || !item[field].trim())) {
            throw _policyError("CMS_INSERT_INTEGRATION_EVENT_REQUIRED_FIELD");
        }
        if (!/^[a-f0-9]{64}$/.test(item.eventId) ||
            !/^[a-f0-9]{64}$/.test(item.payloadHash) ||
            !/^C3_[A-Z0-9_]{3,80}$/.test(item.eventType) ||
            typeof item.schemaVersion !== "string" || !/^[1-9]\d*$/.test(item.schemaVersion) ||
            !(item.occurredAt instanceof Date) || !Number.isFinite(item.occurredAt.getTime()) ||
            !Number.isSafeInteger(item.deliveryAttempts) || item.deliveryAttempts < 0 ||
            !["PREPARED", "PENDING", "DELIVERED", "VERIFIED", "RETRYABLE_ERROR", "TERMINAL_ERROR"].includes(item.deliveryStatus)) {
            throw _policyError("CMS_INSERT_INTEGRATION_EVENT_INVALID");
        }
        const payload = item.payload;
        const allowedPayloadKeys = new Set([
            "exportId", "artifactId", "fileName", "sharePointItemId", "webUrl",
            "contentChecksum", "responseStatus", "errorCode", "attemptNumber",
            "nextAttemptAt", "year", "quarter", "recordCount", "dataClassification",
            "artifactPurpose", "legalUseStatus", "reconciliationStatus",
        ]);
        if (!_isRecord(payload)) {
            throw _policyError("CMS_INSERT_INTEGRATION_EVENT_PAYLOAD_INVALID");
        }
        if (Object.keys(payload).some((key) => {
            const normalizedKey = String(key).toLowerCase();
            return normalizedKey === "name" ||
                /customer|email|phone|taxid|nif|address|card|iban|contact|member/i.test(normalizedKey);
        })) {
            throw _policyError("CMS_INSERT_INTEGRATION_EVENT_PII_PROHIBITED");
        }
        if (Object.keys(payload).some((key) => !allowedPayloadKeys.has(key))) {
            throw _policyError("CMS_INSERT_INTEGRATION_EVENT_PAYLOAD_INVALID");
        }
        if (typeof item._id !== "string" || !item._id.trim()) {
            throw _policyError("CMS_INSERT_INTEGRATION_EVENT_ID_REQUIRED");
        }
    }

    if (collection === BUSINESS_COLLECTIONS.CITAS_F2 && !item.bookingId) {
        throw _policyError("CMS_INSERT_BOOKING_ID_REQUIRED");
    }

    if (
        collection === BUSINESS_COLLECTIONS.MAPA_STAFF &&
        !Object.values(RECORD_TYPE).includes(item.recordType)
    ) {
        throw _policyError("CMS_INSERT_MAPA_STAFF_RECORD_TYPE_INVALID");
    }
}

export function assertUpdateAllowed(collection, item) {
    if (!_isRecord(item)) {
        throw _policyError("CMS_UPDATE_COLLECTION_DENIED");
    }

    if (!DATA_ACCESS_WRITE_POLICY.updateCollections.includes(collection)) {
        if (APPEND_ONLY_COLLECTIONS.includes(collection)) {
            throw _appendOnlyError(collection, "UPDATE");
        }
        throw _policyError("CMS_UPDATE_COLLECTION_DENIED");
    }

    if (APPEND_ONLY_COLLECTIONS.includes(collection) || collection === AEAT_LEDGER_COLLECTION) throw _appendOnlyError(collection, "UPDATE");
    if (collection === AEAT_OUTBOX_COLLECTION) { if (!item._id) throw _policyError("AEAT_FISCAL_OUTBOX_UPDATE_ID_REQUIRED"); return; }

    if (collection === BUSINESS_COLLECTIONS.MAPA_STAFF) {
        if (item.recordType !== RECORD_TYPE.CONFIG_SISTEMA || item._id !== "CONFIG_SISTEMA_FISCAL") {
            throw _policyError("CMS_UPDATE_MAPA_STAFF_CONFIG_ONLY");
        }
        return;
    }

    if (collection === BUSINESS_COLLECTIONS.TRANSACCIONES_TPV) {
        if (!item._id) {
            throw _policyError("CMS_UPDATE_ID_REQUIRED");
        }
        _assertTpvFiscalOptionalFields(item);
    } else if (collection === BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) {
        if (!item._id) {
            throw _policyError("CMS_UPDATE_ID_REQUIRED");
        }

        if (item.controlType === CONTROL_TYPE.WEBHOOK_EVENT) {
            throw _policyError("CMS_UPDATE_CONTROL_TYPE_DENIED");
        }

        // Las actualizaciones directas no permiten los locks TPV.
        // TPV_REFUND_LOCK y TPV_SESSION_LOCK solo pueden cambiar mediante
        // assertBulkPatchAllowed con su condición compare-and-swap.
        _assertControlRecord(
            item,
            DATA_ACCESS_WRITE_POLICY.mutableControlTypes,
            "CMS_UPDATE_CONTROL_TYPE_DENIED",
            false
        );
    } else if (collection === BUSINESS_COLLECTIONS.CAJA_ACTUAL) {
        if (!item._id) {
            throw _policyError("CMS_UPDATE_ID_REQUIRED");
        }
    } else if (collection === BUSINESS_COLLECTIONS.CITAS_F2) {
        if (!item._id || !item.bookingId) {
            throw _policyError("CMS_UPDATE_BOOKING_ID_REQUIRED");
        }
    }
}

export function assertSaveAllowed(collection, item) {
    if (!DATA_ACCESS_WRITE_POLICY.saveCollections.includes(collection) || !_isRecord(item)) {
        throw _policyError("CMS_SAVE_COLLECTION_DENIED");
    }

    if (collection === BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) {
        _assertControlRecord(
            item,
            [CONTROL_TYPE.DAYS_CACHE],
            "CMS_SAVE_CONTROL_TYPE_DENIED"
        );
    } else if (collection === BUSINESS_COLLECTIONS.CAJA_ACTUAL && !item._id) {
        throw _policyError("CMS_SAVE_ID_REQUIRED");
    }
}

export function assertControlOperativoPurgeAllowed(collection, id, existingItem, options = {}) {
    const allowedTypes = new Set([
        CONTROL_TYPE.SLOT_LOCK,
        CONTROL_TYPE.RATE_LIMIT,
        CONTROL_TYPE.DISPLAY_TOKEN,
        CONTROL_TYPE.DUAL_CACHE,
        CONTROL_TYPE.DAYS_CACHE,
        CONTROL_TYPE.ALERT,
    ]);
    const expectedType = String(options.expectedControlType || "");
    const cutoff = options.cutoff instanceof Date ? options.cutoff : new Date(options.cutoff);
    if (collection !== BUSINESS_COLLECTIONS.CONTROL_OPERATIVO ||
        typeof id !== "string" || !id.trim() ||
        !_isRecord(existingItem) || existingItem._id !== id ||
        existingItem.controlType !== expectedType || !allowedTypes.has(expectedType) ||
        Number.isNaN(cutoff.getTime())) {
        throw _policyError("CONTROL_OPERATIVO_PURGE_SCOPE_INVALID");
    }
    if (expectedType === CONTROL_TYPE.ALERT &&
        !["COMPLETED", "CLOSED", "RESOLVED"].includes(String(existingItem.status || "").toUpperCase())) {
        throw _policyError("CONTROL_OPERATIVO_PURGE_ALERT_NOT_TERMINAL");
    }
    const hasExpiry = existingItem.expiresAt !== undefined &&
        existingItem.expiresAt !== null && existingItem.expiresAt !== "";
    if (!hasExpiry) {
        if (expectedType !== CONTROL_TYPE.ALERT) {
            throw _policyError("CONTROL_OPERATIVO_PURGE_EXPIRY_INVALID");
        }
        const referenceAt = [existingItem._updatedDate, existingItem._createdDate]
            .map((value) => value instanceof Date ? value : new Date(value))
            .find((value) => Number.isFinite(value.getTime()));
        if (!referenceAt) {
            throw _policyError("CONTROL_OPERATIVO_PURGE_EXPIRY_INVALID");
        }
        if (referenceAt.getTime() >= cutoff.getTime()) {
            throw _policyError("CONTROL_OPERATIVO_PURGE_RETIREMENT_NOT_OLD_ENOUGH");
        }
        return true;
    }
    const expiresAt = existingItem.expiresAt instanceof Date
        ? existingItem.expiresAt
        : new Date(existingItem.expiresAt);
    if (!Number.isFinite(expiresAt.getTime())) {
        throw _policyError("CONTROL_OPERATIVO_PURGE_EXPIRY_INVALID");
    }
    const retiredAtEpoch = expiresAt.getTime() === 0;
    if (retiredAtEpoch) {
        const updatedAt = [existingItem._updatedDate, existingItem._createdDate]
            .map((value) => value instanceof Date ? value : new Date(value))
            .find((value) => Number.isFinite(value.getTime()));
        if (!updatedAt || updatedAt.getTime() >= cutoff.getTime()) {
            throw _policyError("CONTROL_OPERATIVO_PURGE_RETIREMENT_NOT_OLD_ENOUGH");
        }
    } else if (expiresAt.getTime() >= cutoff.getTime()) {
        throw _policyError("CONTROL_OPERATIVO_PURGE_NOT_EXPIRED");
    }
    return true;
}

export function assertRemoveAllowed(collection, id, expectedControlType, existingItem) {
    if (!id) {
        throw _policyError("CMS_REMOVE_SCOPE_DENIED");
    }

    if ([BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, AEAT_LEDGER_COLLECTION, AEAT_OUTBOX_COLLECTION].includes(collection)) throw _policyError("CMS_DELETE_PROHIBITED");

    if (!DATA_ACCESS_WRITE_POLICY.removeCollections.includes(collection)) {
        if (APPEND_ONLY_COLLECTIONS.includes(collection)) {
            throw _appendOnlyError(collection, "REMOVE");
        }
        throw _policyError("CMS_DELETE_PROHIBITED");
    }

    if (collection === BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) {
        if (
            !DATA_ACCESS_WRITE_POLICY.removableControlTypes.includes(expectedControlType) ||
            expectedControlType === CONTROL_TYPE.WEBHOOK_EVENT
        ) {
            throw _policyError("CMS_DELETE_PROHIBITED");
        }

        if (
            existingItem &&
            existingItem.controlType !== expectedControlType
        ) {
            throw _policyError("CMS_REMOVE_CONTROL_TYPE_MISMATCH");
        }

        return;
    }

    if (APPEND_ONLY_COLLECTIONS.includes(collection)) {
        throw _appendOnlyError(collection, "REMOVE");
    }
}


/**
 * Narrow exception to the append-only collection: controlled synthetic Runtime
 * traces can be reset by a manager using both executionId and sourceMarker.
 * Operational and legacy rows remain immutable.
 */
export function assertSyntheticExecutionTraceRemovalAllowed(collection, id, existingItem, scope = {}) {
    if (collection !== "TrazabilidadEjecuciones" || typeof id !== "string" || !id.trim() ||
        !_isRecord(existingItem)) {
        throw _policyError("EXECUTION_TRACE_CLEANUP_SCOPE_INVALID");
    }
    const executionId = validateExecutionId(scope.executionId);
    const sourceMarker = validateExecutionSourceMarker(scope.sourceMarker);
    if (existingItem._id !== id || existingItem.executionId !== executionId ||
        existingItem.sourceMarker !== sourceMarker ||
        existingItem.recordNature !== "SYNTHETIC_TEST" ||
        existingItem.environment !== "RUNTIME") {
        throw _policyError("EXECUTION_TRACE_CLEANUP_SCOPE_MISMATCH");
    }
    const scenarioId = validateScenarioId(existingItem.scenarioId);
    const status = validateExecutionStatus(existingItem.status);
    if (id !== executionTraceId(executionId, scenarioId, status)) {
        throw _policyError("EXECUTION_TRACE_CLEANUP_ID_MISMATCH");
    }
    return true;
}

