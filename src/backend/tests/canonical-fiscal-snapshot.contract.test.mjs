import test from "node:test";
import assert from "node:assert/strict";
import { buildCanonicalFiscalSnapshot } from "../canonicalFiscalSnapshot.js";

const source = { kind: "COUNTER_SALE", sourceId: "SALE-1", sourceRevision: "rev-1", occurredAt: "2026-12-08T10:00:00+01:00" };
const invoice = { documentKind: "FISCAL_INVOICE", series: "MM-2026", number: "MM-2026-0001", issueDate: "2026-12-08", currency: "EUR", simplifiedInvoiceEligible: true, simplifiedInvoiceEligibilityVerified: true };
const lines = [{ lineId: "L1", description: "Corte", grossBaseMinor: 10000, discountMinor: 1000, taxMinor: 1890, taxTreatment: { kind: "TAXABLE", taxCode: "01", regimeKey: "01", classification: "S1", rateBps: 2100 } }];

const issuer = { taxId: "B00000001", legalName: "PRUEBA - EMISOR", taxIdVerified: true };
const systemInfo = {
  producerTaxId: "B00000001", producerTaxIdVerified: true, producerLegalName: "PRUEBA - PRODUCTOR",
  softwareName: "PRUEBA MM SIF", softwareId: "MM", version: "PRUEBA-0.0.0",
  installationNumber: "PRUEBA-INSTALACION-001",
  verifactuOnlyUse: "S", multiTaxpayerUse: "N", multipleTaxpayersIndicator: "N"
};
const build = (input) => input.invoice?.documentKind === "NON_FISCAL_JUSTIFICATION"
  ? buildCanonicalFiscalSnapshot(input)
  : buildCanonicalFiscalSnapshot({ issuer, systemInfo, ...input });


test("ticket mostrador sin NIF maps to F2 only with explicit simplified eligibility", () => {
  const result = build({ source, invoice, lines });
  assert.equal(result.document.invoiceType, "F2");
  assert.equal(result.recipient, null);
  assert.equal(result.aeatMapping.recordKind, "RegistroAlta");
  assert.equal(result.aeatMapping.submissionAllowed, false);
});
test("customer tax ID maps to F1 and requires legal name", () => {
  const result = build({ source, invoice, customer: { taxId: "X1234567L", legalName: "Cliente prueba", taxIdVerified: true }, lines });
  assert.equal(result.document.invoiceType, "F1");
  assert.equal(result.recipient.legalName, "Cliente prueba");
  assert.throws(() => build({ source, invoice, customer: { taxId: "X1234567L", taxIdVerified: true }, lines }), /customer\.legalName_TEXT_INVALID/);
});
test("booking with identified customer maps to F1; booking without tax ID cannot silently become F2", () => {
  const booking = { ...source, kind: "BOOKING" };
  assert.equal(build({ source: booking, invoice, customer: { taxId: "X1234567L", legalName: "Cliente", taxIdVerified: true }, lines }).document.invoiceType, "F1");
  assert.throws(() => build({ source: booking, invoice, lines }), /F2_NOT_ALLOWED_FOR_THIS_SOURCE/);
});
test("F2 requires explicit legal eligibility; no F1/21% fallback exists", () => {
  const noEligibility = { ...invoice }; delete noEligibility.simplifiedInvoiceEligible;
  assert.throws(() => build({ source, invoice: noEligibility, lines }), /SIMPLIFIED_INVOICE_ELIGIBILITY_NOT_CONFIRMED/);
  const noTreatment = [{ lineId: "L1", description: "Corte", grossBaseMinor: 10000, discountMinor: 0 }];
  assert.throws(() => build({ source, invoice, lines: noTreatment }), /lines_0_taxTreatment_OBJECT_REQUIRED/);
});
test("discount is allocated on each line before VAT calculation", () => {
  const result = build({ source, invoice, lines });
  assert.equal(result.lines[0].taxableBaseMinor, 9000);
  assert.equal(result.lines[0].taxMinor, 1890);
  assert.equal(result.totals.totalMinor, 10890);
});
test("exempt and non-subject VAT treatments require explicit keys and never infer a rate", () => {
  const exempt = [{ lineId: "E", description: "Operación exenta", grossBaseMinor: 5000, discountMinor: 0, taxMinor: 0, taxTreatment: { kind: "EXEMPT", taxCode: "01", regimeKey: "01", exemptCode: "E1", rateBps: 0 } }];
  assert.equal(build({ source, invoice, lines: exempt }).totals.taxMinor, 0);
  const nonSubject = [{ lineId: "N", description: "No sujeta", grossBaseMinor: 5000, discountMinor: 0, taxMinor: 0, taxTreatment: { kind: "NON_SUBJECT", taxCode: "01", regimeKey: "01", classification: "N1", rateBps: 0 } }];
  assert.equal(build({ source, invoice, lines: nonSubject }).lines[0].taxTreatment.classification, "N1");
  assert.throws(() => build({ source, invoice, lines: [{ ...exempt[0], taxTreatment: { kind: "EXEMPT", taxCode: "01", regimeKey: "01", exemptCode: "E1" } }] }), /taxTreatment.rateBps_INTEGER_INVALID/);
});
test("advance deposit of 20 EUR is applied to final balance without reducing taxable base", () => {
  const result = build({
    source, invoice, lines,
    advanceApplication: { advanceDocumentId: "ADV-1", advanceDocumentKind: "ADVANCE_INVOICE", appliedMinor: 2000, availableMinor: 2000 },
    payments: [{ paymentId: "PAY-1", kind: "CARD", amountMinor: 8890 }]
  });
  assert.equal(result.totals.taxableBaseMinor, 9000);
  assert.equal(result.advanceApplication.appliedMinor, 2000);
  assert.equal(result.aeatMapping.advanceTaxReconciliationRequired, true);
  assert.equal(result.totals.paidMinor, 10890);
  assert.equal(result.totals.outstandingMinor, 0);
  assert.throws(() => build({ source, invoice, lines, advanceApplication: { advanceDocumentId: "ADV-1", advanceDocumentKind: "ADVANCE_INVOICE", appliedMinor: 20000, availableMinor: 20000 } }), /ADVANCE_APPLICATION_EXCEEDS_INVOICE/);
});
test("refund alone never infers annulment or rectification", () => {
  assert.throws(() => build({
    source, invoice, lines,
    originalDocument: { documentId: "INV-1", status: "ISSUED", totalMinor: 10890 },
    refundDisposition: { action: "NO_FISCAL", originalDocumentId: "INV-1", reasonCode: "CUSTOMER_RETURN", refundAmountMinor: 2000 }
  }), /NON_FISCAL_REFUND_REQUIRES_NOT_ISSUED_DOCUMENT/);
});
test("annulment and R1-R5 rectification are distinct explicit AEAT actions", () => {
  const originalDocument = { documentId: "INV-1", status: "ISSUED", totalMinor: 10890 };
  const annul = build({ source, invoice, lines, originalDocument, refundDisposition: { action: "REGISTRO_ANULACION", originalDocumentId: "INV-1", reasonCode: "ERRONEOUS_OR_DUPLICATE", refundAmountMinor: 10890 } });
  assert.equal(annul.aeatMapping.recordKind, "RegistroAnulacion");
  const rect = build({ source, invoice, lines, originalDocument, refundDisposition: { action: "RECTIFICATIVA", originalDocumentId: "INV-1", reasonCode: "PRICE_ADJUSTMENT", rectificationType: "R1", refundAmountMinor: 2000 } });
  assert.equal(rect.aeatMapping.recordKind, "RegistroAltaRectificativa");
  assert.equal(rect.refundDisposition.rectificationType, "R1");
  assert.throws(() => build({ source, invoice, lines, originalDocument, refundDisposition: { action: "RECTIFICATIVA", originalDocumentId: "INV-1", reasonCode: "X", rectificationType: "R6", refundAmountMinor: 2000 } }), /RECTIFICATION_TYPE_R1_R5_REQUIRED/);
});
test("non-fiscal justificante is explicitly excluded from AEAT and cannot carry tax data", () => {
  const result = build({
    source,
    invoice: { documentKind: "NON_FISCAL_JUSTIFICATION", number: "JUST-1", issueDate: "2026-12-08" }
  });
  assert.equal(result.aeatMapping.recordKind, null);
  assert.equal(result.aeatMapping.submissionAllowed, false);
  assert.throws(() => build({
    source, invoice: { documentKind: "NON_FISCAL_JUSTIFICATION", number: "JUST-2", issueDate: "2026-12-08" }, lines
  }), /NON_FISCAL_JUSTIFICATION_HAS_FISCAL_DATA/);
});
test("snapshot is deeply immutable and canonical JSON is stable", () => {
  const first = build({ source, invoice, lines });
  const second = build({ source, invoice, lines });
  assert.ok(Object.isFrozen(first));
  assert.ok(Object.isFrozen(first.lines));
  assert.ok(Object.isFrozen(first.lines[0]));
  assert.equal(first.canonicalJson, second.canonicalJson);
  assert.throws(() => { first.lines[0].discountMinor = 500; }, TypeError);
});
test("unknown fields, invalid money and inconsistent tax classification fail closed", () => {
  assert.throws(() => build({ source, invoice, lines, extra: true }), /FIELD_UNKNOWN_extra/);
  assert.throws(() => build({ source, invoice, lines: [{ ...lines[0], discountMinor: -1 }] }), /discountMinor_INTEGER_INVALID/);
  assert.throws(() => build({ source, invoice, lines: [{ ...lines[0], taxTreatment: { kind: "TAXABLE", taxCode: "01", regimeKey: "01", classification: "N1", rateBps: 2100 } }] }), /TAXABLE_TREATMENT_INCONSISTENT/);
});

test("non-fiscal refund disposition stays outside AEAT record generation", () => {
  const result = build({
    source, invoice, lines,
    originalDocument: { documentId: "DRAFT-1", status: "NOT_ISSUED", totalMinor: 10890 },
    refundDisposition: { action: "NO_FISCAL", originalDocumentId: "DRAFT-1", reasonCode: "NO_INVOICE_ISSUED", refundAmountMinor: 500 }
  });
  assert.equal(result.aeatMapping.recordKind, null);
  assert.equal(result.aeatMapping.submissionAllowed, false);
});

test("customer NIF is rejected unless backend verification is explicitly attested", () => {
  assert.throws(() => build({
    source, invoice, customer: { taxId: "X1234567L", legalName: "Cliente sin verificar" }, lines
  }), /CUSTOMER_TAX_ID_NOT_VERIFIED/);
});
test("refund amount cannot exceed the referenced original document total", () => {
  assert.throws(() => build({
    source, invoice, lines,
    originalDocument: { documentId: "INV-2", status: "ISSUED", totalMinor: 10890 },
    refundDisposition: { action: "RECTIFICATIVA", originalDocumentId: "INV-2", reasonCode: "PRICE_ADJUSTMENT", rectificationType: "R1", refundAmountMinor: 10891 }
  }), /REFUND_EXCEEDS_ORIGINAL_TOTAL/);
});

test("advance application cannot exceed the remaining amount of its referenced document", () => {
  assert.throws(() => build({
    source, invoice, lines,
    advanceApplication: { advanceDocumentId: "ADV-1", advanceDocumentKind: "SECURITY_DEPOSIT", appliedMinor: 2001, availableMinor: 2000 }
  }), /ADVANCE_APPLICATION_EXCEEDS_AVAILABLE_BALANCE/);
});
test("unknown customer and original-document fields are rejected", () => {
  assert.throws(() => build({ source, invoice, customer: { note: "untrusted" }, lines }), /customer_FIELD_UNKNOWN_note/);
  assert.throws(() => build({
    source, invoice, lines,
    originalDocument: { documentId: "INV-3", status: "ISSUED", totalMinor: 10890, extra: true },
    refundDisposition: { action: "RECTIFICATIVA", originalDocumentId: "INV-3", reasonCode: "PRICE_ADJUSTMENT", rectificationType: "R1", refundAmountMinor: 1000 }
  }), /originalDocument_FIELD_UNKNOWN_extra/);
});
