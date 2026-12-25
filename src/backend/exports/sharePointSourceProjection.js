/**
 * Versioned, field-level projection from Wix-owned SSOT collections.
 * Field names are generated from the reviewed Wix schema/field map.
 * Values (including nulls, arrays and nested objects) are preserved without
 * fiscal/accounting reinterpretation. Wix system ownership fields are excluded.
 */
const CMS_SOURCE_FIELDS = Object.freeze({
    "HistoricoCierresZ": [
        "totalTips",
        "recordNature",
        "workDate",
        "memberId",
        "staffResourceId",
        "laborRecordId",
        "snapshotJSON",
        "closedAt",
        "timeZone",
        "closingSchemaVersion",
        "closingSource",
        "auditedRecordsCount",
        "taxTypeBreakdown",
        "movementTypeBreakdown",
        "endTicketNumber",
        "startTicketNumber",
        "totalOperations",
        "totalAdjustments",
        "closeDate",
        "totalRefunds",
        "fiscalPeriod",
        "totalTaxAmount",
        "totalTaxBase",
        "totalOnline",
        "totalBizum",
        "totalCard",
        "totalCash",
        "closedBy",
        "recordDomain",
        "closingStatus",
        "operationDate",
        "consolidatedTotalAmount",
        "grossSalesTotal",
        "netTaxableAmount",
        "netTaxAmount",
        "totalesMedioPago",
        "startSequence",
        "endSequence",
        "startRecordHash",
        "endRecordHash",
        "isIntegrityVerified",
        "closingHash",
        "closingSignature",
        "closingSignatureStatus",
        "verifiedAt",
        "approverUser",
        "estadoEnvioAEAT",
        "traceId",
        "inventoryClosingId",
        "fiscalYear",
        "closingType",
        "sku",
        "wixProductId",
        "stockQuantity",
        "unitCost",
        "stockValue",
        "cuentaContable",
        "summaryData",
        "invoiceData",
        "packageStatus",
        "packageVersion",
        "sentTo",
        "sentAt"
    ],
    "LibroAsientosContablesDetalle": [
        "resourceId",
        "recordNature",
        "workDate",
        "memberId",
        "laborRecordId",
        "fechaEnvioAEAT",
        "sequenceNumber",
        "documentId",
        "auditEventId",
        "transactionId",
        "orderId",
        "bookingId",
        "linkedBookingIds",
        "refundId",
        "linkedAdvanceId",
        "journalEntryId",
        "incidentId",
        "staffResourceId",
        "catalogId",
        "thirdPartyId",
        "pairToken",
        "giftCardId",
        "giftCardOperation",
        "serviceIdRedeemed",
        "recordSource",
        "recordTimestamp",
        "generationTimestamp",
        "fechaOperacion",
        "fechaExpedicionFactura",
        "confirmedAt",
        "closedAt",
        "fiscalPeriod",
        "schemaVersion",
        "traceId",
        "eventType",
        "movementType",
        "paymentMethod",
        "channelType",
        "operationDescription",
        "amount",
        "totalAmount",
        "accountingAmount",
        "accountingSign",
        "taxBase",
        "taxAmount",
        "tipoImpositivo",
        "correctionAmount",
        "correctionReason",
        "surchargeRate",
        "surchargeAmount",
        "withholdingBase",
        "IRPFWithholdingRate",
        "IRPFWithholdingAmount",
        "lineItems",
        "desgloseDetallado",
        "bankReconciliationReference",
        "projectionStatus",
        "NIFEmisor",
        "issuerLegalName",
        "issuerThirdPartyTaxId",
        "thirdPartyLegalName",
        "issuedByThirdPartyOrRecipient",
        "NIFDestinatario",
        "recipientLegalName",
        "recipientAddress",
        "isB2B",
        "tipoFactura",
        "numSerieFactura",
        "claveRegimen",
        "calificacionOperacion",
        "fiscalRole",
        "operacionExenta",
        "article20Exempt",
        "cashBasisRegime",
        "nonSubjectReason",
        "tipoRectificativa",
        "previousInvoiceId",
        "previousInvoiceNumber",
        "previousInvoiceIssueDate",
        "inversionSujetoPasivo",
        "payloadFiscal",
        "payloadAEAT",
        "sistemaInformatico",
        "estadoEnvioAEAT",
        "csvAEAT",
        "verificationQR",
        "digitalSignature",
        "signatureAlgorithm",
        "hashAlgorithm",
        "hash",
        "previousRecordHash",
        "createdByUserId",
        "confirmedByUserId",
        "authorizedByUserId",
        "reviewedByUserId",
        "approvedByUserId",
        "correctionRequestedBy",
        "userRole",
        "payee",
        "documentType"
    ],
    "MovimientosCaja": [
        "resourceId",
        "staffResourceId",
        "fixtureId",
        "environment",
        "commitSha",
        "testRunId",
        "tipoImpositivo",
        "fechaExpedicionFactura",
        "tipoFactura",
        "numSerieFactura",
        "recordNature",
        "workDate",
        "memberId",
        "laborRecordId",
        "cashDenominationBreakdown",
        "nextCashBalance",
        "previousCashBalance",
        "cashOperationType",
        "cashMovementType",
        "documentType",
        "payee",
        "userRole",
        "approvedByUserId",
        "correctionRequestedBy",
        "reviewedByUserId",
        "authorizedByUserId",
        "confirmedByUserId",
        "createdByUserId",
        "closedAt",
        "confirmedAt",
        "journalEntryId",
        "incidentId",
        "cashCountId",
        "openingId",
        "auditEventId",
        "documentId",
        "payloadAEAT",
        "NIFEmisor",
        "NIFDestinatario",
        "IRPFWithholdingRate",
        "IRPFWithholdingAmount",
        "baseImponibleOImporteNoSujeto",
        "signatureAlgorithm",
        "hashAlgorithm",
        "verificationQR",
        "digitalSignature",
        "generationTimestamp",
        "serviceIdRedeemed",
        "giftCardOperation",
        "giftCardId",
        "accountingSign",
        "lineItems",
        "recordSource",
        "desgloseDetallado",
        "bankReconciliationReference",
        "vatAccrualStatus",
        "linkedAdvanceId",
        "article20Exempt",
        "cashBasisRegime",
        "nonSubjectReason",
        "issuerThirdPartyTaxId",
        "thirdPartyLegalName",
        "issuedByThirdPartyOrRecipient",
        "isB2B",
        "issuerLegalName",
        "correctionAmount",
        "issuerInvoiceNumber",
        "previousInvoiceIssueDate",
        "previousInvoiceNumber",
        "correctionReason",
        "withholdingBase",
        "surchargeRate",
        "linkedBookingIds",
        "bookingId",
        "hash",
        "amount",
        "taxAmount",
        "taxBase",
        "sequenceNumber",
        "transactionId",
        "previousRecordHash",
        "recordTimestamp",
        "schemaVersion",
        "traceId",
        "movementType",
        "totalAmount",
        "paymentMethod",
        "channelType",
        "operationDescription",
        "fechaOperacion",
        "recipientLegalName",
        "recipientAddress",
        "payloadFiscal",
        "sistemaInformatico",
        "estadoEnvioAEAT",
        "csvAEAT",
        "fechaEnvioAEAT",
        "tipoRectificativa",
        "previousInvoiceId",
        "claveRegimen",
        "calificacionOperacion",
        "operacionExenta",
        "inversionSujetoPasivo",
        "surchargeAmount",
        "fiscalRole",
        "eventType",
        "thirdPartyId",
        "catalogId",
        "pairToken",
        "orderId",
        "refundId",
        "fiscalPeriod",
        "accountingAmount",
        "projectionStatus"
    ],
    "RegistrosHorariosStaff": [
        "resourceId",
        "recordNature",
        "memberId",
        "employeeNumber",
        "staffName",
        "workplaceId",
        "workplaceName",
        "recordId",
        "laborRecordId",
        "clockEventType",
        "recordType",
        "source",
        "recordedAt",
        "recordedTime",
        "workDate",
        "dayKey",
        "monthKey",
        "timeZone",
        "clockInAt",
        "clockOutAt",
        "workedMinutes",
        "scheduledStartAt",
        "scheduledEndAt",
        "breakStartAt",
        "breakEndAt",
        "breakMinutes",
        "overtimeMinutes",
        "absenceType",
        "isManualAdjustment",
        "adjustmentReason",
        "adjustedAt",
        "adjustedByUserId",
        "registeredBy",
        "registeredByMemberId",
        "approvedByUserId",
        "reviewedByUserId",
        "deviceId",
        "deviceIpAddress",
        "signature",
        "recordHash",
        "previousRecordHash",
        "schemaVersion",
        "traceId",
        "meta"
    ],
    "TransaccionesTPV": [
        "recordNature",
        "operatorResourceId",
        "recordTimestamp",
        "sessionId",
        "orderId",
        "lineas",
        "subtotalNeto",
        "subtotalNetoMinor",
        "impuestosTotal",
        "impuestosTotalMinor",
        "totalVenta",
        "totalVentaMinor",
        "medioPago",
        "paymentSelection",
        "operatorId",
        "createdAt",
        "status",
        "sourceType",
        "requiresReconciliation",
        "draftOrderReason",
        "requestFingerprint",
        "currency",
        "traceId"
    ]
});

const SYSTEM_FIELDS = new Set(["_id", "_createdDate", "_updatedDate", "_owner", "_revision"]);
const RESTRICTED_SOURCE_FIELDS = Object.freeze({
    HistoricoCierresZ: new Set(["memberId", "staffResourceId", "closedBy", "closingSignature", "approverUser"]),
    LibroAsientosContablesDetalle: new Set([
        "memberId", "staffResourceId", "NIFEmisor", "NIFDestinatario",
        "recipientLegalName", "recipientAddress", "digitalSignature",
        "operationDescription", "correctionReason", "bankReconciliationReference",
        "issuerLegalName", "thirdPartyLegalName", "nonSubjectReason",
        "createdByUserId", "confirmedByUserId", "authorizedByUserId",
        "reviewedByUserId", "approvedByUserId", "pairToken",
    ]),
    MovimientosCaja: new Set([
        "staffResourceId", "memberId", "approvedByUserId", "reviewedByUserId",
        "authorizedByUserId", "confirmedByUserId", "createdByUserId",
        "NIFEmisor", "NIFDestinatario", "digitalSignature",
        "recipientLegalName", "recipientAddress", "pairToken",
        "operationDescription", "correctionReason", "bankReconciliationReference",
        "issuerLegalName", "thirdPartyLegalName", "nonSubjectReason",
    ]),
    RegistrosHorariosStaff: new Set([
        "resourceId", "memberId", "employeeNumber", "staffName", "adjustedByUserId",
        "registeredBy", "registeredByMemberId", "workplaceName", "adjustmentReason", "approvedByUserId",
        "reviewedByUserId", "deviceId", "deviceIpAddress", "signature",
    ]),
    TransaccionesTPV: new Set(["operatorResourceId", "operatorId", "pairToken", "draftOrderReason"]),
});
const SENSITIVE_KEY = /(?:password|secret|token|authorization|access.?key|client.?secret|pan|cvv|card.?number|iban|bank.?account|private.?key|payload.?aeat|payload.?fiscal|verifactu|estado.?envio.?aeat|fecha.?envio.?aeat|csv.?aeat|verification.?qr|sistema.?informatico)/i;
const RESTRICTED_NESTED_KEY = /(?:email|phone|mobile|address|nif|tax.?id|employee.?number|staff.?name|member.?id|resource.?id|device.?id|device.?ip|ip.?address|operator.?id|pair.?token|signature|note|reason|description|comment|observation|bank.?reconciliation.?reference|first.?name|last.?name|full.?name|legal.?name|recipient|third.?party|issuer|company|vat.?id|postal.?code|street|workplace.?name|created.?by.?user.?id|approved.?by.?user.?id|reviewed.?by.?user.?id)/i;
const isRestrictedKey = (key) => String(key).toLowerCase() !== "pairtoken" && SENSITIVE_KEY.test(key);

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

function validateNestedValue(value, path, depth = 0) {
    if (depth > 12) fail("SHAREPOINT_SYNC_PAYLOAD_NESTING_LIMIT");
    if (value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) {
        return value.map((entry, index) => validateNestedValue(entry, path + "[" + index + "]", depth + 1));
    }
    const result = {};
    for (const [key, nested] of Object.entries(value)) {
        if (isRestrictedKey(key) && nested !== null && nested !== undefined) {
            fail("SHAREPOINT_SYNC_PAYLOAD_RESTRICTED_FIELD");
        }
        if (RESTRICTED_NESTED_KEY.test(key) && nested !== null && nested !== undefined) {
            fail("SHAREPOINT_SYNC_PAYLOAD_PII_FIELD_REQUIRES_APPROVAL");
        }
        result[key] = validateNestedValue(nested, path + "." + key, depth + 1);
    }
    return result;
}

/**
 * Returns the exact source fields authorized by the reviewed field map.
 * Unknown collections/fields fail closed; source IDs and system timestamps
 * remain separate from business payload and are never replaced by Graph IDs.
 */
export function projectWixCmsSourceRecord(sourceCollection, record) {
    const allowed = CMS_SOURCE_FIELDS[sourceCollection];
    if (!allowed || !record || typeof record !== "object" || Array.isArray(record)) {
        fail("SHAREPOINT_SYNC_SOURCE_PROJECTION_UNAVAILABLE");
    }
    const allowedSet = new Set(allowed);
    const keys = Object.keys(record);
    if (keys.some((key) => isRestrictedKey(key) && record[key] !== null && record[key] !== undefined)) {
        fail("SHAREPOINT_SYNC_SOURCE_RESTRICTED_FIELD");
    }
    const restricted = RESTRICTED_SOURCE_FIELDS[sourceCollection] || new Set();
    const unknown = keys.filter((key) =>
        !SYSTEM_FIELDS.has(key) && key !== "__sharePointSourceCollection" &&
        !allowedSet.has(key) && !restricted.has(key)
    );
    if (unknown.length) fail("SHAREPOINT_SYNC_SOURCE_FIELD_UNMAPPED");
    const excludedFieldNames = [];
    for (const key of restricted) {
        if (Object.prototype.hasOwnProperty.call(record, key) &&
            record[key] !== null && record[key] !== undefined) {
            excludedFieldNames.push(key);
        }
    }
    const payload = {};
    for (const key of allowed) {
        if (restricted.has(key)) continue;
        if (Object.prototype.hasOwnProperty.call(record, key)) {
            payload[key] = validateNestedValue(record[key], key);
        }
    }
    const sourceMetadata = {};
    for (const key of ["_createdDate", "_updatedDate", "_revision"]) {
        if (Object.prototype.hasOwnProperty.call(record, key)) sourceMetadata[key] = record[key];
    }
    return {
        payload,
        sourceMetadata,
        privacyReview: {
            status: excludedFieldNames.length ? "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL" : "MAPPED_NONPERSONAL_FIELDS_ONLY",
            excludedFieldNames,
            policyVersion: "mmlast-data-minimization/1",
        },
    };
}

export function getWixCmsSourceProjectionFields(sourceCollection) {
    const fields = CMS_SOURCE_FIELDS[sourceCollection];
    if (!Array.isArray(fields)) return [];
    const restricted = RESTRICTED_SOURCE_FIELDS[sourceCollection] || new Set();
    return fields.filter((field) => !restricted.has(field));
}
