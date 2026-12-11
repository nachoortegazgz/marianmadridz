import { BUSINESS_COLLECTIONS } from "backend/internalConfig";
import { isOperationalRecord } from "backend/recordNature";
import {
    CONSISTENCY,
    getItem,
    insertItem,
    order,
    queryItems,
    wql,
} from "backend/dataAccess";
import { hashSHA256 } from "backend/securityEngine";
import {
    AEAT_SIGNATURE_SPEC,
    resolveAeatSignatureRequirement,
} from "backend/aeatSif";
import {
    AEAT_SCHEMA_BUNDLE_SHA256,
    AEAT_SCHEMA_SET_VERSION,
} from "backend/aeatSchemaRegistry";

const COLLECTION = BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION;
const EVENT_SCHEMA_VERSION = "1";
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const ALLOWED_PAYLOAD_KEYS = new Set([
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

function _requiredText(value, field, max = 256) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
        throw Object.assign(new Error("AEAT_OUTBOX_FIELD_INVALID:" + field), {
            code: "AEAT_OUTBOX_FIELD_INVALID",
        });
    }
    return value.trim();
}

function _hash(value, field) {
    const normalized = _requiredText(value, field, 64).toLowerCase();
    if (!HASH_PATTERN.test(normalized)) {
        throw Object.assign(new Error("AEAT_OUTBOX_HASH_INVALID:" + field), {
            code: "AEAT_OUTBOX_HASH_INVALID",
        });
    }
    return normalized;
}

function _stableJson(value) {
    if (value === undefined) return "null";
    if (value instanceof Date) return JSON.stringify(value.toISOString());
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(_stableJson).join(",") + "]";
    return "{" + Object.keys(value).sort().map((key) =>
        JSON.stringify(key) + ":" + _stableJson(value[key])
    ).join(",") + "}";
}

function _uuidV8FromHash(hash) {
    const value = _hash(hash, "eventId");
    const variant = ((parseInt(value[16], 16) & 0x03) | 0x08).toString(16);
    return value.slice(0, 8) + "-" + value.slice(8, 12) + "-8" +
        value.slice(13, 16) + "-" + variant + value.slice(17, 20) + "-" + value.slice(20, 32);
}

function _safeEvent(item) {
    return {
        eventId: item.eventId,
        eventType: item.eventType,
        occurredAt: item.occurredAt,
        traceId: item.traceId,
        correlationId: item.correlationId,
        deliveryStatus: item.deliveryStatus,
        deliveryAttempts: item.deliveryAttempts,
        payload: item.payload,
        payloadHash: item.payloadHash,
    };
}

async function _buildEventItem({
    eventType,
    sourceModule,
    sourceItemId,
    traceId,
    correlationId,
    idempotencyKey,
    payload,
    deliveryStatus,
    deliveryAttempts = 0,
}) {
    const allowedTypes = new Set([
        "AEAT_MOVEMENT_PENDING_CLASSIFICATION",
        "AEAT_RECORD_PREPARED",
        "AEAT_XML_VALIDATED",
        "AEAT_SIGNING_REQUESTED",
        "AEAT_SIGNED_VALIDATED",
        "AEAT_SUBMISSION_RESPONSE_RECEIVED",
        "AEAT_SUBMISSION_RESPONSE_UNKNOWN",
        "AEAT_XML_VALIDATION_FAILED",
        "AEAT_SIGNING_FAILED",
        "AEAT_SUBMISSION_FAILED",
    ]);
    if (!allowedTypes.has(eventType)) {
        throw Object.assign(new Error("AEAT_OUTBOX_EVENT_TYPE_INVALID"), {
            code: "AEAT_OUTBOX_EVENT_TYPE_INVALID",
        });
    }
    const normalizedTraceId = _requiredText(traceId, "traceId", 180);
    const normalizedSourceId = _requiredText(sourceItemId, "sourceItemId", 128);
    const normalizedCorrelationId = _requiredText(correlationId, "correlationId", 128);
    const normalizedIdempotencyKey = _requiredText(idempotencyKey, "idempotencyKey", 512);
    if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
        Object.keys(payload).some((key) => !ALLOWED_PAYLOAD_KEYS.has(key))) {
        throw Object.assign(new Error("AEAT_OUTBOX_PAYLOAD_INVALID"), {
            code: "AEAT_OUTBOX_PAYLOAD_INVALID",
        });
    }
    if (!Number.isSafeInteger(deliveryAttempts) || deliveryAttempts < 0) {
        throw Object.assign(new Error("AEAT_OUTBOX_ATTEMPTS_INVALID"), {
            code: "AEAT_OUTBOX_ATTEMPTS_INVALID",
        });
    }
    const payloadHash = (await hashSHA256(_stableJson(payload))).toLowerCase();
    const eventId = (await hashSHA256(normalizedIdempotencyKey)).toLowerCase();
    return {
        _id: _uuidV8FromHash(eventId),
        eventId,
        eventType,
        sourceModule,
        sourceCollection: "WIX_CMS",
        sourceItemId: normalizedSourceId,
        occurredAt: new Date(),
        traceId: normalizedTraceId,
        correlationId: normalizedCorrelationId,
        idempotencyKey: normalizedIdempotencyKey,
        schemaVersion: EVENT_SCHEMA_VERSION,
        payload,
        payloadHash,
        deliveryStatus,
        deliveryAttempts,
    };
}

async function _append(item) {
    try {
        const inserted = await insertItem(COLLECTION, item);
        return { created: true, event: _safeEvent(inserted || item) };
    } catch (insertError) {
        const existing = await getItem(COLLECTION, item._id, CONSISTENCY.STRONG);
        if (!existing) throw insertError;
        if (existing.eventId !== item.eventId ||
            existing.idempotencyKey !== item.idempotencyKey ||
            existing.payloadHash !== item.payloadHash) {
            throw Object.assign(new Error("AEAT_OUTBOX_IDEMPOTENCY_CONFLICT"), {
                code: "AEAT_OUTBOX_IDEMPOTENCY_CONFLICT",
            });
        }
        return { created: false, duplicate: true, event: _safeEvent(existing) };
    }
}

function _prepared(event) {
    const normalized = event?.event || event;
    if (!normalized || normalized.eventType !== "AEAT_RECORD_PREPARED" || !normalized.payload) {
        throw Object.assign(new Error("AEAT_OUTBOX_PREPARED_EVENT_REQUIRED"), {
            code: "AEAT_OUTBOX_PREPARED_EVENT_REQUIRED",
        });
    }
    return normalized;
}

/**
 * Records a Wix TPV ledger movement in the single integration outbox while
 * fiscal classification/document approval is pending. This is NOT an AEAT
 * RegistroAlta and must never be treated as submitted or compliant.
 *
 * Only identifiers, hashes and non-PII status metadata are persisted.
 */
export async function buildAeatMovementPendingEventItem(movement, traceId) {
    if (!isOperationalRecord(movement)) {
        throw Object.assign(new Error("AEAT_MOVEMENT_PENDING_SOURCE_NOT_OPERATIONAL"), {
            code: "AEAT_MOVEMENT_PENDING_SOURCE_NOT_OPERATIONAL",
        });
    }
    if (!movement || typeof movement !== "object" ||
        typeof movement._id !== "string" || !movement._id.trim() ||
        typeof movement.transactionId !== "string" || !movement.transactionId.trim() ||
        !HASH_PATTERN.test(String(movement.hash || "")) ||
        !Number.isSafeInteger(Number(movement.sequenceNumber)) ||
        Number(movement.sequenceNumber) < 1) {
        throw Object.assign(new Error("AEAT_MOVEMENT_PENDING_SOURCE_INVALID"), {
            code: "AEAT_MOVEMENT_PENDING_SOURCE_INVALID",
        });
    }
    const fiscalSnapshotStatus = movement.payloadFiscal &&
        typeof movement.payloadFiscal === "object" &&
        !Array.isArray(movement.payloadFiscal)
        ? "PRESENT_REQUIRES_APPROVAL"
        : "MISSING";
    const blockingReasonCode = fiscalSnapshotStatus === "MISSING"
        ? "FISCAL_SNAPSHOT_MISSING"
        : "CLASSIFICATION_AND_DOCUMENT_APPROVAL_REQUIRED";
    const sourcePayloadSha256 = (await hashSHA256(_stableJson({
        movementId: movement._id,
        transactionId: movement.transactionId,
        movementHash: movement.hash,
        sequenceNumber: Number(movement.sequenceNumber),
        invoiceNumber: movement.numSerieFactura || null,
        issueDate: movement.fechaExpedicionFactura || null,
        movementType: movement.movementType || null,
        eventType: movement.eventType || null,
        channelType: movement.channelType || null,
        taxBase: movement.taxBase ?? null,
        taxAmount: movement.taxAmount ?? null,
        totalAmount: movement.totalAmount ?? null,
        taxRate: movement.tipoImpositivo ?? null,
        fiscalSnapshotStatus,
    }))).toLowerCase();
    const sourceMovementId = _requiredText(movement._id, "sourceMovementId", 128);
    const sourceMovementHash = _hash(movement.hash, "sourceMovementHash");
    const payload = {
        sourceItemId: sourceMovementId,
        sourceItemHash: sourceMovementHash,
        sourceMovementId,
        sourceMovementHash,
        sourcePayloadSha256,
        movementSequenceNumber: Number(movement.sequenceNumber),
        fiscalSnapshotStatus,
        blockingReasonCode,
    };
    return _buildEventItem({
        eventType: "AEAT_MOVEMENT_PENDING_CLASSIFICATION",
        sourceModule: "AEAT_SIF",
        sourceItemId: sourceMovementId,
        traceId,
        correlationId: sourceMovementHash,
        idempotencyKey: "AEAT_MOVEMENT_PENDING_CLASSIFICATION:" +
            sourceMovementId + ":" + sourceMovementHash,
        payload,
        deliveryStatus: "PENDING",
    });
}

export async function appendAeatMovementPendingEvent(movement, traceId) {
    if (!isOperationalRecord(movement)) {
        return {
            skipped: true,
            reason: movement?.recordNature === "SYNTHETIC_TEST"
                ? "SYNTHETIC_TEST_RECORD"
                : "RECORD_NATURE_UNCLASSIFIED",
            event: null,
        };
    }
    return _append(await buildAeatMovementPendingEventItem(movement, traceId));
}

export async function buildAeatRecordPreparedEventItem(record, traceId) {
    const isAlta = record?.recordType === "RegistroAlta" &&
        record.schemaKey === "REGISTRO_ALTA";
    const isAnulacion = record?.recordType === "RegistroAnulacion" &&
        record.schemaKey === "REGISTRO_ANULACION";
    const isEvento = record?.recordType === "RegistroEvento" &&
        record.schemaKey === "REGISTRO_EVENTO";
    if (!record || (!isAlta && !isAnulacion && !isEvento) ||
        !["VERIFACTU", "NO_VERIFACTU"].includes(record.mode) ||
        (isEvento && record.mode !== "NO_VERIFACTU") ||
        !["QA", "PRODUCTION"].includes(record.environment) ||
        !Number.isSafeInteger(record.aeatSequenceNumber) || record.aeatSequenceNumber < 1 ||
        record.schemaVersion !== AEAT_SCHEMA_SET_VERSION ||
        String(record.schemaDigestSha256 || "").toLowerCase() !== AEAT_SCHEMA_BUNDLE_SHA256.toLowerCase() ||
        typeof record.xml !== "string" || !record.xml.trim()) {
        throw Object.assign(new Error("AEAT_OUTBOX_RECORD_METADATA_INVALID"), {
            code: "AEAT_OUTBOX_RECORD_METADATA_INVALID",
        });
    }
    const sourceItemId = _requiredText(record.sourceItemId || record.sourceMovementId, "sourceItemId", 128);
    const sourceItemHash = _hash(record.sourceItemHash || record.sourceMovementHash, "sourceItemHash");
    const sourceMovementId = record.sourceMovementId
        ? _requiredText(record.sourceMovementId, "sourceMovementId", 128)
        : null;
    const sourceMovementHash = record.sourceMovementHash
        ? _hash(record.sourceMovementHash, "sourceMovementHash")
        : null;
    const sourcePayloadSha256 = _hash(record.sourcePayloadSha256, "sourcePayloadSha256");
    const recordHash = _hash(record.recordHash, "recordHash");
    const xmlSha256 = _hash(record.xmlSha256, "xmlSha256");
    const calculatedXmlSha256 = await hashSHA256(record.xml);
    if (calculatedXmlSha256.toLowerCase() !== xmlSha256) {
        throw Object.assign(new Error("AEAT_OUTBOX_XML_DIGEST_MISMATCH"), {
            code: "AEAT_OUTBOX_XML_DIGEST_MISMATCH",
        });
    }
    const schemaDigestSha256 = _hash(record.schemaDigestSha256, "schemaDigestSha256");
    const schemaVersion = _requiredText(record.schemaVersion, "schemaVersion", 64);
    const decisionId = _requiredText(
        record.decisionId || record.documentDecisionId || record.cancellationDecisionId,
        "decisionId",
    );
    const decisionType = _requiredText(
        record.decisionType || (isAlta ? "ISSUANCE" : "CANCELLATION"),
        "decisionType",
        40,
    );
    let classificationApprovalId = null;
    let originalInvoiceMovementId = null;
    let originalInvoiceMovementHash = null;
    if (isAlta) {
        classificationApprovalId = _requiredText(
            record.classificationApprovalId,
            "classificationApprovalId",
        );
        if (decisionType !== "ISSUANCE") {
            throw Object.assign(new Error("AEAT_OUTBOX_DECISION_TYPE_MISMATCH"), {
                code: "AEAT_OUTBOX_DECISION_TYPE_MISMATCH",
            });
        }
    } else if (isAnulacion) {
        originalInvoiceMovementId = _requiredText(
            record.originalInvoiceMovementId,
            "originalInvoiceMovementId",
            128,
        );
        originalInvoiceMovementHash = _hash(
            record.originalInvoiceMovementHash,
            "originalInvoiceMovementHash",
        );
        if (decisionType !== "CANCELLATION") {
            throw Object.assign(new Error("AEAT_OUTBOX_DECISION_TYPE_MISMATCH"), {
                code: "AEAT_OUTBOX_DECISION_TYPE_MISMATCH",
            });
        }
    } else if (decisionType !== "EVENT") {
        throw Object.assign(new Error("AEAT_OUTBOX_DECISION_TYPE_MISMATCH"), {
            code: "AEAT_OUTBOX_DECISION_TYPE_MISMATCH",
        });
    }
    const payload = {
        sourceItemId,
        sourceItemHash,
        sourceMovementId,
        sourceMovementHash,
        sourcePayloadSha256,
        mode: record.mode,
        recordType: record.recordType,
        recordHash,
        xmlSha256,
        schemaKey: record.schemaKey,
        schemaVersion,
        schemaDigestSha256,
        decisionId,
        decisionType,
        classificationApprovalId,
        originalInvoiceMovementId,
        originalInvoiceMovementHash,
        ...(isEvento ? { aeatEventType: _requiredText(record.eventType, "eventType", 2) } : {}),
        sequenceNumber: record.aeatSequenceNumber,
        environment: record.environment,
    };
    const idempotencyKey = "AEAT_RECORD_PREPARED:" +
        sourceMovementId + ":" + record.aeatSequenceNumber + ":" + recordHash;
    return _buildEventItem({
        eventType: "AEAT_RECORD_PREPARED",
        sourceModule: "AEAT_SIF",
        sourceItemId,
        traceId,
        correlationId: recordHash,
        idempotencyKey,
        payload,
        deliveryStatus: "PREPARED",
    });
}
export async function appendAeatRecordPreparedEvent(record, traceId) {
    return _append(await buildAeatRecordPreparedEventItem(record, traceId));
}

export async function buildAeatXmlValidatedEventItem(preparedEvent, validation, traceId) {
    const prepared = _prepared(preparedEvent);
    const source = prepared.payload;
    if (!validation || validation.status !== "PASS" ||
        validation.schemaKey !== source.schemaKey ||
        validation.schemaVersion !== source.schemaVersion ||
        String(validation.schemaDigestSha256 || "").toLowerCase() !== source.schemaDigestSha256 ||
        String(validation.payloadXmlSha256 || "").toLowerCase() !== source.xmlSha256 ||
        !validation.validatorVersion ||
        validation.rootElement !== source.recordType) {
        throw Object.assign(new Error("AEAT_OUTBOX_XML_VALIDATION_MISMATCH"), {
            code: "AEAT_OUTBOX_XML_VALIDATION_MISMATCH",
        });
    }
    const payload = {
        sourceItemId: source.sourceItemId,
        sourceItemHash: source.sourceItemHash,
        sourceMovementId: source.sourceMovementId,
        sourceMovementHash: source.sourceMovementHash,
        sourcePayloadSha256: source.sourcePayloadSha256,
        mode: source.mode,
        recordType: source.recordType,
        ...(source.aeatEventType ? { aeatEventType: source.aeatEventType } : {}),
        recordHash: source.recordHash,
        xmlSha256: source.xmlSha256,
        schemaKey: source.schemaKey,
        schemaVersion: source.schemaVersion,
        schemaDigestSha256: source.schemaDigestSha256,
        decisionId: source.decisionId,
        decisionType: source.decisionType,
        classificationApprovalId: source.classificationApprovalId,
        originalInvoiceMovementId: source.originalInvoiceMovementId,
        originalInvoiceMovementHash: source.originalInvoiceMovementHash,
        sequenceNumber: source.sequenceNumber,
        environment: source.environment,
        validationStatus: "PASS",
        validatorVersion: _requiredText(validation.validatorVersion, "validatorVersion", 80),
        rootElement: validation.rootElement,
        recordCount: Number.isSafeInteger(validation.recordCount) ? validation.recordCount : 1,
    };
    return _buildEventItem({
        eventType: "AEAT_XML_VALIDATED",
        sourceModule: "AEAT_VALIDATOR",
        sourceItemHash: source.sourceItemHash,
        sourceItemId: source.sourceItemId || source.sourceMovementId,
        traceId,
        correlationId: source.recordHash,
        idempotencyKey: "AEAT_XML_VALIDATED:" + source.recordHash + ":" +
            source.xmlSha256 + ":" + payload.validatorVersion,
        payload,
        deliveryStatus: "VALIDATED",
    });
}

export async function appendAeatXmlValidatedEvent(preparedEvent, validation, traceId) {
    return _append(await buildAeatXmlValidatedEventItem(preparedEvent, validation, traceId));
}

export async function buildAeatSigningRequestedEventItem(validatedEvent, request, traceId) {
    const validated = validatedEvent?.event || validatedEvent;
    const isPreparedEventRecord = validated?.eventType === "AEAT_RECORD_PREPARED" &&
        validated.payload?.recordType === "RegistroEvento" &&
        validated.payload?.mode === "NO_VERIFACTU";
    const isValidatedRecord = validated?.eventType === "AEAT_XML_VALIDATED" &&
        validated.payload?.validationStatus === "PASS";
    if ((!isPreparedEventRecord && !isValidatedRecord) ||
        (isValidatedRecord && validated.payload?.environment !== "QA") ||
        (isPreparedEventRecord && validated.payload?.environment !== "QA") ||
        !request ||
        typeof request.signingRequested !== "boolean" ||
        request.environment !== "TEST_EXTERNAL" ||
        request.signatureProfile !== AEAT_SIGNATURE_SPEC.profile ||
        request.policyOid !== AEAT_SIGNATURE_SPEC.policyOid) {
        throw Object.assign(new Error("AEAT_OUTBOX_SIGNING_REQUEST_INVALID"), {
            code: "AEAT_OUTBOX_SIGNING_REQUEST_INVALID",
        });
    }
    const source = validated.payload;
    const requirement = resolveAeatSignatureRequirement({
        mode: source.mode,
        recordType: source.recordType,
        ...(source.aeatEventType ? { aeatEventType: source.aeatEventType } : {}),
        signingRequested: request.signingRequested,
    });
    if (!requirement.shouldSign) {
        throw Object.assign(new Error("AEAT_OUTBOX_SIGNING_NOT_REQUIRED"), {
            code: "AEAT_OUTBOX_SIGNING_NOT_REQUIRED",
        });
    }
    const requestId = _requiredText(request.requestId, "requestId", 180);
    const dedupeKey = _requiredText(request.dedupeKey, "dedupeKey", 256);
    const payload = {
        sourceItemId: source.sourceItemId,
        sourceItemHash: source.sourceItemHash,
        sourceMovementId: source.sourceMovementId,
        sourceMovementHash: source.sourceMovementHash,
        sourcePayloadSha256: source.sourcePayloadSha256,
        mode: source.mode,
        recordType: source.recordType,
        ...(source.aeatEventType ? { aeatEventType: source.aeatEventType } : {}),
        recordHash: source.recordHash,
        xmlSha256: source.xmlSha256,
        schemaKey: source.schemaKey,
        schemaVersion: source.schemaVersion,
        schemaDigestSha256: source.schemaDigestSha256,
        decisionId: source.decisionId,
        decisionType: source.decisionType,
        classificationApprovalId: source.classificationApprovalId,
        originalInvoiceMovementId: source.originalInvoiceMovementId,
        originalInvoiceMovementHash: source.originalInvoiceMovementHash,
        sequenceNumber: source.sequenceNumber,
        environment: source.environment,
        requestId,
        dedupeKey,
        signingEnvironment: request.environment,
        signingRequested: request.signingRequested,
        signatureProfile: request.signatureProfile,
        policyOid: request.policyOid,
    };
    return _buildEventItem({
        eventType: "AEAT_SIGNING_REQUESTED",
        sourceModule: "AEAT_SIF",
        sourceItemHash: source.sourceItemHash,
        sourceItemId: source.sourceItemId || source.sourceMovementId,
        traceId,
        correlationId: source.recordHash,
        idempotencyKey: "AEAT_SIGNING_REQUESTED:" + source.recordHash + ":" + requestId,
        payload,
        deliveryStatus: "SIGNING_REQUESTED",
    });
}

export async function appendAeatSigningRequestedEvent(validatedEvent, request, traceId) {
    return _append(await buildAeatSigningRequestedEventItem(validatedEvent, request, traceId));
}

export async function buildAeatSignedValidatedEventItem(signingEvent, signedResult, traceId) {
    const signing = signingEvent?.event || signingEvent;
    const source = signing?.payload;
    if (!signing || signing.eventType !== "AEAT_SIGNING_REQUESTED" ||
        !signedResult || signedResult.status !== "SIGNED_VALIDATED" ||
        signedResult.requestId !== source?.requestId ||
        signedResult.traceId !== signing.traceId ||
        signedResult.dedupeKey !== source?.dedupeKey ||
        !signedResult.evidence ||
        String(signedResult.evidence.inputXmlSha256 || "").toLowerCase() !== source?.xmlSha256 ||
        String(signedResult.evidence.schemaDigestSha256 || "").toLowerCase() !== source?.schemaDigestSha256 ||
        signedResult.evidence.xmlSchemaValidation !== "PASS" ||
        signedResult.evidence.signatureValidation !== "PASS" ||
        signedResult.evidence.certificateValidation !== "PASS" ||
        signedResult.evidence.policyValidation !== "PASS" ||
        signedResult.evidence.certificateQualified !== true ||
        signedResult.evidence.certificateValidAtSigning !== true ||
        signedResult.evidence.certificateRevocationStatus !== "GOOD" ||
        signedResult.evidence.certificateTrustListStatus !== "QUALIFIED" ||
        signedResult.evidence.certificatePublicKeyAlgorithm !== "RSA" ||
        !Number.isInteger(signedResult.evidence.certificatePublicKeySizeBits) ||
        signedResult.evidence.certificatePublicKeySizeBits < 1024 ||
        !["ISSUER", "AUTHORIZED_REPRESENTATIVE"].includes(signedResult.evidence.certificateHolderRole) ||
        String(signedResult.signatureProfile || "") !== source?.signatureProfile ||
        String(signedResult.policyOid || "") !== source?.policyOid ||
        signedResult.signedNode !== source?.recordType ||
        typeof signedResult.signedXml !== "string" || !signedResult.signedXml.trim()) {
        throw Object.assign(new Error("AEAT_OUTBOX_SIGNED_RESULT_INVALID"), {
            code: "AEAT_OUTBOX_SIGNED_RESULT_INVALID",
        });
    }
    const signedXmlSha256 = _hash(signedResult.signedXmlSha256, "signedXmlSha256");
    const calculatedSignedXmlSha256 = await hashSHA256(signedResult.signedXml);
    if (calculatedSignedXmlSha256.toLowerCase() !== signedXmlSha256) {
        throw Object.assign(new Error("AEAT_OUTBOX_SIGNED_XML_DIGEST_MISMATCH"), {
            code: "AEAT_OUTBOX_SIGNED_XML_DIGEST_MISMATCH",
        });
    }
    const certificateFingerprintSha256 = _hash(
        signedResult.certificateFingerprintSha256,
        "certificateFingerprintSha256",
    );
    const payload = {
        sourceItemId: source.sourceItemId,
        sourceItemHash: source.sourceItemHash,
        sourceMovementId: source.sourceMovementId,
        sourceMovementHash: source.sourceMovementHash,
        sourcePayloadSha256: source.sourcePayloadSha256,
        mode: source.mode,
        recordType: source.recordType,
        ...(source.aeatEventType ? { aeatEventType: source.aeatEventType } : {}),
        recordHash: source.recordHash,
        xmlSha256: source.xmlSha256,
        schemaKey: source.schemaKey,
        schemaVersion: source.schemaVersion,
        schemaDigestSha256: source.schemaDigestSha256,
        decisionId: source.decisionId,
        decisionType: source.decisionType,
        classificationApprovalId: source.classificationApprovalId,
        originalInvoiceMovementId: source.originalInvoiceMovementId,
        originalInvoiceMovementHash: source.originalInvoiceMovementHash,
        sequenceNumber: source.sequenceNumber,
        environment: source.environment,
        requestId: source.requestId,
        dedupeKey: source.dedupeKey,
        signingEnvironment: source.signingEnvironment,
        signingRequested: source.signingRequested,
        signatureProfile: source.signatureProfile,
        policyOid: source.policyOid,
        signedXmlSha256,
        signedNode: signedResult.signedNode,
        inputXmlSha256: source.xmlSha256,
        certificateFingerprintSha256,
        xmlSchemaValidation: signedResult.evidence.xmlSchemaValidation,
        signatureValidation: signedResult.evidence.signatureValidation,
        certificateValidation: signedResult.evidence.certificateValidation,
        policyValidation: signedResult.evidence.policyValidation,
        certificateQualified: signedResult.evidence.certificateQualified,
        certificateValidAtSigning: signedResult.evidence.certificateValidAtSigning,
        certificateRevocationStatus: signedResult.evidence.certificateRevocationStatus,
        certificateTrustListStatus: signedResult.evidence.certificateTrustListStatus,
        certificatePublicKeyAlgorithm: signedResult.evidence.certificatePublicKeyAlgorithm,
        certificatePublicKeySizeBits: signedResult.evidence.certificatePublicKeySizeBits,
        certificateHolderRole: signedResult.evidence.certificateHolderRole,
        adapterVersion: _requiredText(signedResult.adapterVersion, "adapterVersion", 80),
        validatorVersion: _requiredText(signedResult.validatorVersion, "validatorVersion", 80),
    };
    return _buildEventItem({
        eventType: "AEAT_SIGNED_VALIDATED",
        sourceModule: "AEAT_XADES_ADAPTER",
        sourceItemHash: source.sourceItemHash,
        sourceItemId: source.sourceItemId || source.sourceMovementId,
        traceId,
        correlationId: source.recordHash,
        idempotencyKey: "AEAT_SIGNED_VALIDATED:" + source.recordHash + ":" + signedXmlSha256,
        payload,
        deliveryStatus: "SIGNED",
    });
}

export async function appendAeatSignedValidatedEvent(signingEvent, signedResult, traceId) {
    return _append(await buildAeatSignedValidatedEventItem(signingEvent, signedResult, traceId));
}

export async function buildAeatSubmissionResponseEventItem(signedEvent, response, traceId) {
    const signed = signedEvent?.event || signedEvent;
    const source = signed?.payload;
    if (!signed || signed.eventType !== "AEAT_SIGNED_VALIDATED" ||
        signed.payload?.mode !== "VERIFACTU" ||
        !response ||
        !["ACCEPTED", "REJECTED", "RESPONSE_UNKNOWN"].includes(response.status) ||
        !["TEST", "PRODUCTION"].includes(response.endpointEnvironment) ||
        (source?.environment === "QA" && response.endpointEnvironment !== "TEST") ||
        (source?.environment === "PRODUCTION" && response.endpointEnvironment !== "PRODUCTION")) {
        throw Object.assign(new Error("AEAT_OUTBOX_SUBMISSION_RESPONSE_INVALID"), {
            code: "AEAT_OUTBOX_SUBMISSION_RESPONSE_INVALID",
        });
    }
    const submissionRequestId = _requiredText(
        response.submissionRequestId,
        "submissionRequestId",
        180,
    );
    const responseHash = _hash(response.responseHash, "responseHash");
    const payload = {
        sourceItemId: source.sourceItemId,
        sourceItemHash: source.sourceItemHash,
        sourceMovementId: source.sourceMovementId,
        sourceMovementHash: source.sourceMovementHash,
        sourcePayloadSha256: source.sourcePayloadSha256,
        mode: source.mode,
        recordType: source.recordType,
        ...(source.aeatEventType ? { aeatEventType: source.aeatEventType } : {}),
        recordHash: source.recordHash,
        xmlSha256: source.xmlSha256,
        schemaKey: source.schemaKey,
        schemaVersion: source.schemaVersion,
        schemaDigestSha256: source.schemaDigestSha256,
        decisionId: source.decisionId,
        decisionType: source.decisionType,
        classificationApprovalId: source.classificationApprovalId,
        originalInvoiceMovementId: source.originalInvoiceMovementId,
        originalInvoiceMovementHash: source.originalInvoiceMovementHash,
        sequenceNumber: source.sequenceNumber,
        environment: source.environment,
        dedupeKey: source.dedupeKey,
        signingEnvironment: source.signingEnvironment,
        signingRequested: source.signingRequested,
        signatureProfile: source.signatureProfile,
        policyOid: source.policyOid,
        signedXmlSha256: source.signedXmlSha256,
        certificateFingerprintSha256: source.certificateFingerprintSha256,
        submissionRequestId,
        endpointEnvironment: response.endpointEnvironment,
        responseCode: _requiredText(response.responseCode, "responseCode", 80),
        responseStatus: response.status,
        responseHash,
        ...(response.csvHash ? { csvHash: _hash(response.csvHash, "csvHash") } : {}),
        ...(Number.isSafeInteger(response.acceptedCount) ? { acceptedCount: response.acceptedCount } : {}),
        ...(Number.isSafeInteger(response.rejectedCount) ? { rejectedCount: response.rejectedCount } : {}),
    };
    const eventType = response.status === "RESPONSE_UNKNOWN"
        ? "AEAT_SUBMISSION_RESPONSE_UNKNOWN"
        : "AEAT_SUBMISSION_RESPONSE_RECEIVED";
    return _buildEventItem({
        eventType,
        sourceModule: "AEAT_TRANSPORT",
        sourceItemHash: source.sourceItemHash,
        sourceItemId: source.sourceItemId || source.sourceMovementId,
        traceId,
        correlationId: source.recordHash,
        idempotencyKey: "AEAT_SUBMISSION_RESPONSE:" + source.recordHash + ":" +
            submissionRequestId + ":" + responseHash,
        payload,
        deliveryStatus: response.status,
    });
}

export async function appendAeatSubmissionResponseEvent(signedEvent, response, traceId) {
    return _append(await buildAeatSubmissionResponseEventItem(signedEvent, response, traceId));
}

export async function buildAeatFailureEventItem(preparedEvent, failure, traceId) {
    const prepared = _prepared(preparedEvent);
    const source = prepared.payload;
    if (!failure ||
        !["XML_VALIDATION", "SIGNING", "SUBMISSION"].includes(failure.stage) ||
        typeof failure.terminal !== "boolean") {
        throw Object.assign(new Error("AEAT_OUTBOX_FAILURE_INVALID"), {
            code: "AEAT_OUTBOX_FAILURE_INVALID",
        });
    }
    const errorCode = _requiredText(failure.errorCode, "errorCode", 80);
    if (!/^[A-Z0-9_]{3,80}$/.test(errorCode) ||
        !Number.isSafeInteger(failure.attemptNumber) || failure.attemptNumber < 1) {
        throw Object.assign(new Error("AEAT_OUTBOX_FAILURE_INVALID"), {
            code: "AEAT_OUTBOX_FAILURE_INVALID",
        });
    }
    const nextAttemptAt = failure.nextAttemptAt === null || failure.nextAttemptAt === undefined
        ? null
        : _requiredText(failure.nextAttemptAt, "nextAttemptAt", 40);
    if (nextAttemptAt &&
        (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(nextAttemptAt) ||
            !Number.isFinite(Date.parse(nextAttemptAt)))) {
        throw Object.assign(new Error("AEAT_OUTBOX_FAILURE_INVALID"), {
            code: "AEAT_OUTBOX_FAILURE_INVALID",
        });
    }
    const payload = {
        sourceItemId: source.sourceItemId,
        sourceItemHash: source.sourceItemHash,
        sourceMovementId: source.sourceMovementId,
        sourceMovementHash: source.sourceMovementHash,
        sourcePayloadSha256: source.sourcePayloadSha256,
        mode: source.mode,
        recordType: source.recordType,
        ...(source.aeatEventType ? { aeatEventType: source.aeatEventType } : {}),
        recordHash: source.recordHash,
        xmlSha256: source.xmlSha256,
        schemaKey: source.schemaKey,
        schemaVersion: source.schemaVersion,
        schemaDigestSha256: source.schemaDigestSha256,
        decisionId: source.decisionId,
        decisionType: source.decisionType,
        classificationApprovalId: source.classificationApprovalId,
        originalInvoiceMovementId: source.originalInvoiceMovementId,
        originalInvoiceMovementHash: source.originalInvoiceMovementHash,
        sequenceNumber: source.sequenceNumber,
        environment: source.environment,
        failureStage: failure.stage,
        errorCode,
        attemptNumber: failure.attemptNumber,
        nextAttemptAt,
        terminal: failure.terminal,
        retryable: !failure.terminal,
    };
    const eventType = failure.stage === "XML_VALIDATION"
        ? "AEAT_XML_VALIDATION_FAILED"
        : failure.stage === "SIGNING"
            ? "AEAT_SIGNING_FAILED"
            : "AEAT_SUBMISSION_FAILED";
    return _buildEventItem({
        eventType,
        sourceModule: "AEAT_SIF",
        sourceItemHash: source.sourceItemHash,
        sourceItemId: source.sourceItemId || source.sourceMovementId,
        traceId,
        correlationId: source.recordHash,
        idempotencyKey: eventType + ":" + source.recordHash + ":" + failure.attemptNumber,
        payload,
        deliveryStatus: failure.terminal ? "TERMINAL_ERROR" : "RETRYABLE_ERROR",
        deliveryAttempts: failure.attemptNumber,
    });
}

export async function appendAeatFailureEvent(preparedEvent, failure, traceId) {
    return _append(await buildAeatFailureEventItem(preparedEvent, failure, traceId));
}

export async function listAeatIntegrationEvents(limit = 25, offset = 0) {
    const boundedLimit = Number(limit);
    const boundedOffset = Number(offset);
    if (!Number.isSafeInteger(boundedLimit) || boundedLimit < 1 || boundedLimit > 100 ||
        !Number.isSafeInteger(boundedOffset) || boundedOffset < 0 || boundedOffset > 5000) {
        throw Object.assign(new Error("AEAT_OUTBOX_PAGING_INVALID"), {
            code: "AEAT_OUTBOX_PAGING_INVALID",
        });
    }
    const result = await queryItems({
        dataCollectionId: COLLECTION,
        filter: wql.startsWith("eventType", "AEAT_"),
        sort: order.asc("occurredAt"),
        limit: boundedLimit,
        offset: boundedOffset,
        consistency: CONSISTENCY.STRONG,
    });
    return { items: result.items.map(_safeEvent), totalCount: result.totalCount };
}

export async function getAeatRecordEvents(recordHash) {
    const normalized = _hash(recordHash, "recordHash");
    const result = await queryItems({
        dataCollectionId: COLLECTION,
        filter: wql.eq("correlationId", normalized),
        sort: order.asc("occurredAt"),
        limit: 100,
        offset: 0,
        consistency: CONSISTENCY.STRONG,
    });
    return { items: result.items.filter((item) => item.eventType.startsWith("AEAT_")).map(_safeEvent) };
}
