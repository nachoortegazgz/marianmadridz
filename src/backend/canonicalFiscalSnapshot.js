/*
 * Pure fiscal snapshot contract. No Wix, CMS, persistence, writers or transport.
 * Every tax classification is explicit; no invoice, VAT or AEAT action defaults.
 */
const SNAPSHOT_VERSION = "1.0.0";
const ENVIRONMENT = "TEST_EXTERNAL";
const TAXABLE_CLASSES = new Set(["S1", "S2"]);
const NON_SUBJECT_CLASSES = new Set(["N1", "N2"]);
const EXEMPT_CODES = new Set(["E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8"]);
const RECTIFICATION_TYPES = new Set(["R1", "R2", "R3", "R4", "R5"]);
const TAX_CODES = new Set(["01", "02", "03", "05"]);
const REGIME_KEYS = new Set([
  "01", "02", "03", "04", "05", "06", "07", "08", "09", "10",
  "11", "14", "15", "17", "18", "19", "20", "21"
]);

function fail(code) { throw new TypeError("FISCAL_SNAPSHOT:" + code); }
function object(value, field) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(field + "_OBJECT_REQUIRED");
  return value;
}
function exactKeys(value, allowed, field) {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(field + "_FIELD_UNKNOWN_" + key);
}
function text(value, field, max = 160) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) fail(field + "_TEXT_INVALID");
  return value.trim();
}
function integer(value, field, min = 0) {
  if (!Number.isSafeInteger(value) || value < min) fail(field + "_INTEGER_INVALID");
  return value;
}
function isoDate(value, field) {
  const v = text(value, field, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) fail(field + "_DATE_INVALID");
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) fail(field + "_DATE_INVALID");
  return v;
}
function timestamp(value) {
  const v = text(value, "occurredAt", 40);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(v) || Number.isNaN(Date.parse(v))) fail("OCCURRED_AT_INVALID");
  return v;
}
function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
  }
  return value;
}
function canonicalize(value) {
  if (Array.isArray(value)) return "[" + value.map(canonicalize).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonicalize(value[k])).join(",") + "}";
  }
  return JSON.stringify(value);
}
function taxTreatment(input, index) {
  const t = object(input, "lines_" + index + "_taxTreatment");
  exactKeys(t, ["kind", "taxCode", "regimeKey", "classification", "exemptCode", "rateBps"], "taxTreatment");
  const kind = text(t.kind, "taxTreatment.kind", 20);
  if (!["TAXABLE", "EXEMPT", "NON_SUBJECT"].includes(kind)) fail("TAX_TREATMENT_KIND_INVALID");
  if (!TAX_CODES.has(t.taxCode)) fail("TAX_CODE_REQUIRED_OR_INVALID");
  if (!REGIME_KEYS.has(t.regimeKey)) fail("REGIME_KEY_REQUIRED_OR_INVALID");
  const rateBps = integer(t.rateBps, "taxTreatment.rateBps");
  if (rateBps > 10000) fail("TAX_RATE_OUT_OF_RANGE");
  if (kind === "TAXABLE") {
    if (!TAXABLE_CLASSES.has(t.classification) || t.exemptCode !== undefined || rateBps === 0) fail("TAXABLE_TREATMENT_INCONSISTENT");
    return { kind, taxCode: t.taxCode, regimeKey: t.regimeKey, classification: t.classification, rateBps };
  }
  if (kind === "EXEMPT") {
    if (!EXEMPT_CODES.has(t.exemptCode) || t.classification !== undefined || rateBps !== 0) fail("EXEMPT_TREATMENT_INCONSISTENT");
    return { kind, taxCode: t.taxCode, regimeKey: t.regimeKey, exemptCode: t.exemptCode, rateBps: 0 };
  }
  if (!NON_SUBJECT_CLASSES.has(t.classification) || t.exemptCode !== undefined || rateBps !== 0) fail("NON_SUBJECT_TREATMENT_INCONSISTENT");
  return { kind, taxCode: t.taxCode, regimeKey: t.regimeKey, classification: t.classification, rateBps: 0 };
}
function buildLines(lines) {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > 100) fail("LINES_CARDINALITY_INVALID");
  return lines.map((raw, index) => {
    const line = object(raw, "line_" + index);
    exactKeys(line, ["lineId", "description", "grossBaseMinor", "discountMinor", "taxMinor", "taxTreatment"], "line");
    const lineId = text(line.lineId, "lineId", 80);
    const description = text(line.description, "line.description", 250);
    const grossBaseMinor = integer(line.grossBaseMinor, "grossBaseMinor");
    const discountMinor = integer(line.discountMinor, "discountMinor");
    if (discountMinor > grossBaseMinor) fail("DISCOUNT_EXCEEDS_LINE_BASE");
    const taxableBaseMinor = grossBaseMinor - discountMinor;
    const treatment = taxTreatment(line.taxTreatment, index);
    const taxMinor = integer(line.taxMinor, "line.taxMinor");
    if (treatment.rateBps === 0 && taxMinor !== 0) fail("ZERO_RATE_TREATMENT_HAS_TAX");
    return {
      lineId, description, grossBaseMinor, discountMinor, taxableBaseMinor,
      taxTreatment: treatment, taxMinor, totalMinor: taxableBaseMinor + taxMinor
    };
  });
}

function normalizeTaxIdentity(value, field) {
  const identity = object(value, field);
  exactKeys(identity, ["taxId", "legalName", "taxIdVerified"], field);
  if (identity.taxIdVerified !== true) fail(field.toUpperCase() + "_TAX_ID_NOT_VERIFIED");
  return {
    taxId: text(identity.taxId, field + ".taxId", 20).toUpperCase(),
    legalName: text(identity.legalName, field + ".legalName", 120),
    taxIdVerified: true
  };
}
function normalizeSystemInfo(value) {
  const system = object(value, "systemInfo");
  exactKeys(system, [
    "producerTaxId", "producerTaxIdVerified", "producerLegalName", "softwareName", "softwareId",
    "version", "installationNumber", "verifactuOnlyUse",
    "multiTaxpayerUse", "multipleTaxpayersIndicator"
  ], "systemInfo");
  if (system.producerTaxIdVerified !== true) fail("SYSTEM_INFO_PRODUCER_TAX_ID_NOT_VERIFIED");
  const softwareId = text(system.softwareId, "systemInfo.softwareId", 2).toUpperCase();
  if (!/^[A-Z0-9]{2}$/.test(softwareId)) fail("SYSTEM_INFO_SOFTWARE_ID_INVALID");
  for (const key of ["verifactuOnlyUse", "multiTaxpayerUse", "multipleTaxpayersIndicator"]) {
    if (system[key] !== "S" && system[key] !== "N") fail("SYSTEM_INFO_FLAG_REQUIRED_" + key);
  }
  return {
    producerTaxId: text(system.producerTaxId, "systemInfo.producerTaxId", 20).toUpperCase(),
    producerLegalName: text(system.producerLegalName, "systemInfo.producerLegalName", 120),
    softwareName: text(system.softwareName, "systemInfo.softwareName", 30),
    softwareId,
    version: text(system.version, "systemInfo.version", 50),
    installationNumber: text(system.installationNumber, "systemInfo.installationNumber", 100),
    verifactuOnlyUse: system.verifactuOnlyUse,
    multiTaxpayerUse: system.multiTaxpayerUse,
    multipleTaxpayersIndicator: system.multipleTaxpayersIndicator
  };
}

function customerAndInvoiceType(source, customer, invoice) {
  if (customer !== undefined && customer !== null) {
    object(customer, "customer");
    exactKeys(customer, ["taxId", "legalName", "taxIdVerified"], "customer");
  }
  const hasTaxId = customer && typeof customer.taxId === "string" && customer.taxId.trim().length > 0;
  if (hasTaxId) {
    return {
      invoiceType: "F1",
      recipient: normalizeTaxIdentity(customer, "customer")
    };
  }
  if (customer && customer.taxId !== undefined && customer.taxId !== null && customer.taxId !== "") fail("CUSTOMER_TAX_ID_INVALID");
  if (invoice.simplifiedInvoiceEligible !== true || invoice.simplifiedInvoiceEligibilityVerified !== true) fail("SIMPLIFIED_INVOICE_ELIGIBILITY_NOT_CONFIRMED");
  if (source.kind !== "COUNTER_SALE") fail("F2_NOT_ALLOWED_FOR_THIS_SOURCE");
  if (customer && customer.legalName) fail("CUSTOMER_IDENTITY_INCOMPLETE");
  return { invoiceType: "F2", recipient: null };
}
function buildAdvanceApplication(value, invoiceTotalMinor) {
  if (value === undefined || value === null) return null;
  const a = object(value, "advanceApplication");
  exactKeys(a, ["advanceDocumentId", "advanceDocumentKind", "appliedMinor", "availableMinor"], "advanceApplication");
  const kind = text(a.advanceDocumentKind, "advanceDocumentKind", 32);
  if (!["ADVANCE_INVOICE", "SECURITY_DEPOSIT"].includes(kind)) fail("ADVANCE_KIND_INVALID");
  const appliedMinor = integer(a.appliedMinor, "advanceAppliedMinor", 1);
  const availableMinor = integer(a.availableMinor, "advanceAvailableMinor", 1);
  if (appliedMinor > availableMinor) fail("ADVANCE_APPLICATION_EXCEEDS_AVAILABLE_BALANCE");
  if (appliedMinor > invoiceTotalMinor) fail("ADVANCE_APPLICATION_EXCEEDS_INVOICE");
  return {
    advanceDocumentId: text(a.advanceDocumentId, "advanceDocumentId", 100),
    advanceDocumentKind: kind,
    appliedMinor,
    availableMinor
  };
}
function buildRefundDisposition(value, originalDocument) {
  if (value === undefined || value === null) return null;
  const r = object(value, "refundDisposition");
  exactKeys(r, ["action", "originalDocumentId", "reasonCode", "rectificationType", "refundAmountMinor"], "refundDisposition");
  const action = text(r.action, "refundAction", 40);
  if (!["REGISTRO_ANULACION", "RECTIFICATIVA", "NO_FISCAL"].includes(action)) fail("REFUND_ACTION_INVALID");
  if (!originalDocument || typeof originalDocument !== "object") fail("REFUND_ORIGINAL_DOCUMENT_REQUIRED");
  exactKeys(originalDocument, ["documentId", "status", "totalMinor"], "originalDocument");
  if (!["ISSUED", "NOT_ISSUED"].includes(originalDocument.status)) fail("ORIGINAL_DOCUMENT_STATUS_INVALID");
  const originalDocumentId = text(r.originalDocumentId, "originalDocumentId", 100);
  if (originalDocumentId !== text(originalDocument.documentId, "originalDocument.documentId", 100)) fail("REFUND_ORIGINAL_DOCUMENT_MISMATCH");
  const reasonCode = text(r.reasonCode, "refundReasonCode", 60);
  const refundAmountMinor = integer(r.refundAmountMinor, "refundAmountMinor", 1);
  const originalTotalMinor = integer(originalDocument.totalMinor, "originalDocument.totalMinor", 1);
  if (refundAmountMinor > originalTotalMinor) fail("REFUND_EXCEEDS_ORIGINAL_TOTAL");
  if (action === "REGISTRO_ANULACION") {
    if (originalDocument.status !== "ISSUED") fail("ANNULMENT_REQUIRES_ISSUED_DOCUMENT");
    if (!["ERRONEOUS_OR_DUPLICATE", "OTHER_LEGAL_CANCELLATION"].includes(reasonCode)) fail("ANNULMENT_REASON_NOT_CONFIRMED");
    if (r.rectificationType !== undefined) fail("ANNULMENT_CANNOT_HAVE_RECTIFICATION_TYPE");
    return { action, originalDocumentId, reasonCode, refundAmountMinor, aeatRecord: "RegistroAnulacion" };
  }
  if (action === "RECTIFICATIVA") {
    if (originalDocument.status !== "ISSUED") fail("RECTIFICATION_REQUIRES_ISSUED_DOCUMENT");
    if (!RECTIFICATION_TYPES.has(r.rectificationType)) fail("RECTIFICATION_TYPE_R1_R5_REQUIRED");
    return { action, originalDocumentId, reasonCode, refundAmountMinor, rectificationType: r.rectificationType, aeatRecord: "RegistroAltaRectificativa" };
  }
  if (originalDocument.status !== "NOT_ISSUED") fail("NON_FISCAL_REFUND_REQUIRES_NOT_ISSUED_DOCUMENT");
  if (r.rectificationType !== undefined) fail("NON_FISCAL_REFUND_CANNOT_HAVE_RECTIFICATION_TYPE");
  return { action, originalDocumentId, reasonCode, refundAmountMinor, aeatRecord: null };
}

/**
 * Input is an approved business fact snapshot, not browser-authoritative fiscal data.
 * It returns a frozen, canonical DTO. It never creates or submits an AEAT record.
 */
export function buildCanonicalFiscalSnapshot(input = {}) {
  object(input, "input");
  exactKeys(input, [
    "source", "issuer", "systemInfo", "customer", "invoice", "lines", "payments",
    "advanceApplication", "refundDisposition", "originalDocument"
  ], "input");
  const source = object(input.source, "source");
  exactKeys(source, ["kind", "sourceId", "sourceRevision", "occurredAt"], "source");
  if (!["COUNTER_SALE", "BOOKING"].includes(source.kind)) fail("SOURCE_KIND_INVALID");
  const sourceId = text(source.sourceId, "sourceId", 100);
  const sourceRevision = text(source.sourceRevision, "sourceRevision", 80);
  const occurredAt = timestamp(source.occurredAt);
  const invoice = object(input.invoice, "invoice");
  exactKeys(invoice, ["documentKind", "series", "number", "issueDate", "currency", "simplifiedInvoiceEligible", "simplifiedInvoiceEligibilityVerified"], "invoice");
  const documentKind = text(invoice.documentKind, "documentKind", 32);
  if (documentKind === "NON_FISCAL_JUSTIFICATION") {
    if (input.lines !== undefined || input.payments !== undefined || input.advanceApplication || input.refundDisposition) fail("NON_FISCAL_JUSTIFICATION_HAS_FISCAL_DATA");
    const snapshot = {
      schemaVersion: SNAPSHOT_VERSION, environment: ENVIRONMENT,
      source: { kind: source.kind, sourceId, sourceRevision, occurredAt },
      document: { kind: documentKind, series: null, number: text(invoice.number, "justification.number", 80), issueDate: isoDate(invoice.issueDate, "issueDate"), invoiceType: null },
      recipient: null, lines: [], totals: null, payments: [],
      advanceApplication: null, refundDisposition: null,
      aeatMapping: { recordKind: null, submissionAllowed: false, reason: "NON_FISCAL_JUSTIFICATION" }
    };
    return deepFreeze({ ...snapshot, canonicalJson: canonicalize(snapshot) });
  }
  if (documentKind !== "FISCAL_INVOICE") fail("DOCUMENT_KIND_INVALID");
  const issuer = normalizeTaxIdentity(input.issuer, "issuer");
  const systemInfo = normalizeSystemInfo(input.systemInfo);
  const classification = customerAndInvoiceType(source, input.customer, invoice);
  const lines = buildLines(input.lines);
  const taxableBaseMinor = lines.reduce((sum, line) => sum + line.taxableBaseMinor, 0);
  const taxMinor = lines.reduce((sum, line) => sum + line.taxMinor, 0);
  const totalMinor = taxableBaseMinor + taxMinor;
  const series = text(invoice.series, "invoice.series", 60);
  const number = text(invoice.number, "invoice.number", 80);
  const issueDate = isoDate(invoice.issueDate, "issueDate");
  if (invoice.currency !== "EUR") fail("CURRENCY_EUR_REQUIRED");
  const advanceApplication = buildAdvanceApplication(input.advanceApplication, totalMinor);
  const payments = input.payments === undefined ? [] : input.payments;
  if (!Array.isArray(payments)) fail("PAYMENTS_ARRAY_REQUIRED");
  const normalizedPayments = payments.map((p, i) => {
    object(p, "payment_" + i);
    exactKeys(p, ["paymentId", "kind", "amountMinor"], "payment");
    const kind = text(p.kind, "payment.kind", 20);
    if (!["CASH", "CARD", "BIZUM", "GIFT_CARD", "OTHER"].includes(kind)) fail("PAYMENT_KIND_INVALID");
    return { paymentId: text(p.paymentId, "paymentId", 100), kind, amountMinor: integer(p.amountMinor, "payment.amountMinor", 1) };
  });
  const paidMinor = normalizedPayments.reduce((sum, p) => sum + p.amountMinor, 0) + (advanceApplication?.appliedMinor || 0);
  if (paidMinor > totalMinor) fail("PAYMENTS_EXCEED_INVOICE_TOTAL");
  const refundDisposition = buildRefundDisposition(input.refundDisposition, input.originalDocument);
  const snapshot = {
    schemaVersion: SNAPSHOT_VERSION, environment: ENVIRONMENT,
    source: { kind: source.kind, sourceId, sourceRevision, occurredAt },
    issuer,
    systemInfo,
    document: { kind: documentKind, series, number, issueDate, currency: "EUR", invoiceType: classification.invoiceType },
    recipient: classification.recipient,
    lines,
    totals: { taxableBaseMinor, taxMinor, totalMinor, paidMinor, outstandingMinor: totalMinor - paidMinor },
    payments: normalizedPayments,
    advanceApplication,
    refundDisposition,
    aeatMapping: {
      recordKind: refundDisposition ? refundDisposition.aeatRecord : "RegistroAlta",
      invoiceType: classification.invoiceType,
      submissionAllowed: false,
      advanceTaxReconciliationRequired: Boolean(advanceApplication),
      environment: ENVIRONMENT
    }
  };
  return deepFreeze({ ...snapshot, canonicalJson: canonicalize(snapshot) });
}

export const FISCAL_SNAPSHOT_CONTRACT = Object.freeze({
  version: SNAPSHOT_VERSION,
  environment: ENVIRONMENT,
  submissionAllowed: false,
  rectificationTypes: Object.freeze([...RECTIFICATION_TYPES])
});
