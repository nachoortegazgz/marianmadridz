import { createActionableError } from "backend/errors/actionableError";
import {
    DATA_ACCESS_BULK_PATCH_POLICY,
    DATA_ACCESS_WRITE_POLICY,
    BUSINESS_COLLECTIONS,
    CONTROL_TYPE,
    CONTROL_OPERATIVO_NON_CANONICAL_FIELDS,
    RECORD_TYPE,
} from "backend/internalConfig";
import { assertSyntheticLifecycleMutationAllowed, assertRecordNatureUnchanged } from "backend/recordNature";

const APPEND_ONLY_COLLECTIONS = Object.freeze([
    BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
    BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE,
    BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF,
    BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z,
    BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION,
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

export function assertInsertAllowed(collection, item) {
    if (!DATA_ACCESS_WRITE_POLICY.insertCollections.includes(collection) || !_isRecord(item)) {
        throw _policyError("CMS_INSERT_COLLECTION_DENIED");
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
            !/^(?:C3|AEAT)_[A-Z0-9_]{3,80}$/.test(item.eventType) ||
            typeof item.schemaVersion !== "string" || !/^[1-9]\d*$/.test(item.schemaVersion) ||
            !(item.occurredAt instanceof Date) || !Number.isFinite(item.occurredAt.getTime()) ||
            !Number.isSafeInteger(item.deliveryAttempts) || item.deliveryAttempts < 0 ||
            ![
                "PREPARED", "PENDING", "DELIVERED", "VERIFIED", "VALIDATED",
                "SIGNING_REQUESTED", "SIGNED", "SUBMITTED", "ACCEPTED", "REJECTED",
                "RESPONSE_UNKNOWN", "RETRYABLE_ERROR", "TERMINAL_ERROR",
            ].includes(item.deliveryStatus)) {
            throw _policyError("CMS_INSERT_INTEGRATION_EVENT_INVALID");
        }
        const payload = item.payload;
        const c3PayloadKeys = new Set([
            "exportId", "artifactId", "fileName", "sharePointItemId", "webUrl",
            "contentChecksum", "responseStatus", "errorCode", "attemptNumber",
            "nextAttemptAt", "year", "quarter", "recordCount", "dataClassification",
            "artifactPurpose", "legalUseStatus", "reconciliationStatus",
        ]);
        const aeatPayloadKeys = new Set([
            "sourceItemId", "sourceItemHash", "sourceMovementId", "sourceMovementHash", "sourcePayloadSha256", "movementSequenceNumber", "fiscalSnapshotStatus", "blockingReasonCode", "mode", "dedupeKey", "signingEnvironment", "signingRequested",
            "recordType", "aeatEventType", "recordHash", "xmlSha256", "schemaKey", "schemaVersion",
            "schemaDigestSha256", "documentDecisionId", "classificationApprovalId",
            "decisionId", "decisionType", "originalInvoiceMovementId", "originalInvoiceMovementHash",
            "sequenceNumber", "environment", "validationStatus", "validatorVersion",
            "rootElement", "recordCount", "requestId", "signatureProfile", "policyOid",
            "signedXmlSha256", "signedNode", "inputXmlSha256", "certificateFingerprintSha256",
            "xmlSchemaValidation", "signatureValidation", "certificateValidation", "policyValidation",
            "certificateQualified", "certificateValidAtSigning", "certificateRevocationStatus",
            "certificateTrustListStatus", "certificatePublicKeyAlgorithm", "certificatePublicKeySizeBits",
            "certificateHolderRole",
            "adapterVersion", "submissionRequestId", "endpointEnvironment",
            "responseCode", "responseStatus", "responseHash", "csvHash",
            "acceptedCount", "rejectedCount", "failureStage", "errorCode",
            "attemptNumber", "nextAttemptAt", "terminal", "retryable",
        ]);
        const allowedPayloadKeys = item.eventType.startsWith("C3_")
            ? c3PayloadKeys
            : aeatPayloadKeys;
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

export function assertUpdateAllowed(collection, item, existingItem) {
    if (!_isRecord(item)) {
        throw _policyError("CMS_UPDATE_COLLECTION_DENIED");
    }

    if (APPEND_ONLY_COLLECTIONS.includes(collection)) {
        assertSyntheticLifecycleMutationAllowed(existingItem, "UPDATE");
        assertRecordNatureUnchanged(existingItem, item);
        return;
    }

    if (!DATA_ACCESS_WRITE_POLICY.updateCollections.includes(collection)) {
        throw _policyError("CMS_UPDATE_COLLECTION_DENIED");
    }

    if (existingItem && [
        BUSINESS_COLLECTIONS.CITAS_F2,
        BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
    ].includes(collection)) {
        assertRecordNatureUnchanged(existingItem, item);
    }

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

export function assertRemoveAllowed(collection, id, expectedControlType, existingItem) {
    if (!id) {
        throw _policyError("CMS_REMOVE_SCOPE_DENIED");
    }

    if ([
        BUSINESS_COLLECTIONS.CITAS_F2,
        BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
        BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
        BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE,
        BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z,
        BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF,
    ].includes(collection)) {
        assertSyntheticLifecycleMutationAllowed(existingItem, "REMOVE");
        return;
    }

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

export function assertBulkUpdateAllowed() {
    // No bulk update consumer is approved. Keep this API fail-closed.
    throw _policyError("CMS_BULK_UPDATE_SCOPE_DENIED");
}

export function assertBulkRemoveAllowed() {
    throw _policyError("CMS_BULK_DELETE_PROHIBITED");
}

export function assertBulkMutationDisabled(operation) {
    throw _policyError(`CMS_${operation}_DISABLED_NO_APPROVED_CONSUMERS`);
}
