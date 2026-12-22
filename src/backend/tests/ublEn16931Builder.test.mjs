import assert from "node:assert/strict";
import { test } from "node:test";
import { buildUblEn16931Invoice } from "../fiscal/ublEn16931Builder.js";

const parties = {
  issuer: {
    taxId: "B12345674",
    legalName: "MARIAN MADRID SL",
    address: { street: "Calle de prueba 1", city: "Zaragoza", postalCode: "50012", countryCode: "ES" },
  },
  recipient: {
    taxId: "12345678Z",
    legalName: "CLIENTE EMPRESA SL",
    address: { street: "Avenida de prueba 2", city: "Madrid", postalCode: "28001", countryCode: "ES" },
  },
};

const f1 = {
  ...parties,
  invoiceType: "F1",
  invoiceNumber: "F1-2026-0001",
  issueDate: "2026-12-22",
  totalMinor: 12100,
  lines: [{
    id: "1",
    description: "Servicio de peluquería",
    quantity: 1,
    unitPriceMinor: 10000,
    vatCategory: "S",
    vatRateBps: 2100,
  }],
};

test("UBL-01 builds deterministic UBL 2.1 EN16931 core Invoice F1 in integer minor units", () => {
  const xml = buildUblEn16931Invoice(f1);
  assert.equal(xml, buildUblEn16931Invoice(f1));
  assert.match(xml, /<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"/);
  assert.match(xml, /<cbc:CustomizationID>urn:cen.eu:en16931:2017<\/cbc:CustomizationID>/);
  assert.match(xml, /<cbc:InvoiceTypeCode>380<\/cbc:InvoiceTypeCode>/);
  assert.match(xml, /<cbc:CompanyID>ESB12345674<\/cbc:CompanyID>/);
  assert.match(xml, /<cbc:TaxAmount currencyID="EUR">21\.00<\/cbc:TaxAmount>/);
  assert.match(xml, /<cbc:PayableAmount currencyID="EUR">121\.00<\/cbc:PayableAmount>/);
});

test("UBL-02 builds R1 CreditNote with original invoice BillingReference", () => {
  const xml = buildUblEn16931Invoice({
    ...f1,
    invoiceType: "R1",
    invoiceNumber: "R1-2026-0001",
    totalMinor: 12100,
    originalInvoice: { invoiceNumber: "F1-2026-0001", issueDate: "2026-12-20" },
  });
  assert.match(xml, /<CreditNote xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"/);
  assert.match(xml, /<cbc:CreditNoteTypeCode>381<\/cbc:CreditNoteTypeCode>/);
  assert.match(xml, /<cbc:ID>F1-2026-0001<\/cbc:ID><cbc:IssueDate>2026-12-20<\/cbc:IssueDate>/);
  assert.match(xml, /<cac:CreditNoteLine>/);
  assert.doesNotMatch(xml, /<cac:InvoiceLine>/);
});

test("UBL-03 supports zero and exempt VAT categories with an exemption reason", () => {
  const zero = buildUblEn16931Invoice({
    ...parties, invoiceType: "F1", invoiceNumber: "F1-ZERO", issueDate: "2026-12-22", totalMinor: 1000,
    lines: [{ description: "Producto tipo cero", quantity: 1, unitPriceMinor: 1000, vatCategory: "Z", vatRateBps: 0 }],
  });
  assert.match(zero, /<cbc:ID>Z<\/cbc:ID>/);
  const exempt = buildUblEn16931Invoice({
    ...parties, invoiceType: "F1", invoiceNumber: "F1-EXEMPT", issueDate: "2026-12-22", totalMinor: 1000,
    lines: [{ description: "Operación exenta", quantity: 1, unitPriceMinor: 1000, vatCategory: "E", vatRateBps: 0, taxExemptionReason: "Exención legal de prueba" }],
  });
  assert.match(exempt, /<cbc:TaxExemptionReason>Exención legal de prueba<\/cbc:TaxExemptionReason>/);
});

test("UBL-04 calculates grouped VAT using integer half-up rounding", () => {
  const xml = buildUblEn16931Invoice({
    ...parties, invoiceType: "F1", invoiceNumber: "F1-ROUND", issueDate: "2026-12-22", totalMinor: 4,
    lines: [{ description: "Tres céntimos", quantity: 1, unitPriceMinor: 3, vatCategory: "S", vatRateBps: 2100 }],
  });
  assert.match(xml, /<cbc:TaxAmount currencyID="EUR">0\.01<\/cbc:TaxAmount>/);
  assert.match(xml, /<cbc:PayableAmount currencyID="EUR">0\.04<\/cbc:PayableAmount>/);
});

test("UBL-05 rejects totals, series types, dates, party IDs and rectificative references that do not reconcile", () => {
  assert.throws(() => buildUblEn16931Invoice({ ...f1, totalMinor: 12099 }), { code: "UBL_BR_CO_15_VIOLATION" });
  assert.throws(() => buildUblEn16931Invoice({ ...f1, invoiceType: "F2" }), { code: "UBL_INVOICE_TYPE_UNSUPPORTED" });
  assert.throws(() => buildUblEn16931Invoice({ ...f1, issueDate: "2026-02-31" }), { code: "UBL_ISSUE_DATE_INVALID" });
  assert.throws(() => buildUblEn16931Invoice({ ...f1, recipient: { ...parties.recipient, taxId: "123" } }), { code: "UBL_RECIPIENT_TAX_ID_INVALID" });
  assert.throws(() => buildUblEn16931Invoice({ ...f1, invoiceType: "R1" }), { code: "UBL_RECTIFICATION_ORIGINAL_INVOICE_REQUIRED" });
});

test("UBL-06 escapes XML text and rejects invalid VAT rates", () => {
  const xml = buildUblEn16931Invoice({
    ...parties, invoiceType: "F1", invoiceNumber: "F1-ESCAPE", issueDate: "2026-12-22", totalMinor: 100,
    lines: [{ description: "Servicio & cuidado <premium>", quantity: 1, unitPriceMinor: 100, vatCategory: "Z", vatRateBps: 0 }],
  });
  assert.match(xml, /Servicio &amp; cuidado &lt;premium&gt;/);
  assert.throws(() => buildUblEn16931Invoice({
    ...f1, lines: [{ ...f1.lines[0], vatRateBps: 0 }], totalMinor: 10000,
  }), { code: "UBL_VAT_RATE_INVALID" });
});


test("UBL-07 supports R1 through R5 as UBL 2.1 CreditNotes with billing references", () => {
  for (const invoiceType of ["R1", "R2", "R3", "R4", "R5"]) {
    const xml = buildUblEn16931Invoice({
      ...f1,
      invoiceType,
      invoiceNumber: invoiceType + "-2026-0001",
      originalInvoice: { invoiceNumber: "F1-2026-0001", issueDate: "2026-12-20" },
    });
    assert.match(xml, /<CreditNote xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"/);
    assert.match(xml, /<cbc:CreditNoteTypeCode>381<\/cbc:CreditNoteTypeCode>/);
    assert.match(xml, /<cac:BillingReference>/);
    assert.match(xml, /<cac:CreditNoteLine>/);
    assert.match(xml, /<cbc:CreditedQuantity unitCode="C62">1<\/cbc:CreditedQuantity>/);
    assert.doesNotMatch(xml, /<cac:InvoiceLine>/);
  }
});

test("UBL-08 emits EndpointID with escaped schemeID and country-specific VAT prefix", () => {
  const xml = buildUblEn16931Invoice({
    ...f1,
    issuer: {
      ...parties.issuer,
      taxId: "DE123456789",
      address: { ...parties.issuer.address, countryCode: "DE" },
      endpointId: { schemeID: "0088", value: "5790000000001&2" },
    },
    recipient: {
      ...parties.recipient,
      endpointId: { schemeID: "0192", value: "123456789" },
    },
  });
  assert.match(xml, /<cbc:EndpointID schemeID="0088">5790000000001&amp;2<\/cbc:EndpointID>/);
  assert.match(xml, /<cbc:EndpointID schemeID="0192">123456789<\/cbc:EndpointID>/);
  assert.match(xml, /<cbc:CompanyID>DE123456789<\/cbc:CompanyID>/);
  assert.doesNotMatch(xml, /<cbc:CompanyID>ESDE123456789<\/cbc:CompanyID>/);
});

test("UBL-09 enforces BR-CO-15: tax exclusive plus VAT equals tax inclusive payable", () => {
  const xml = buildUblEn16931Invoice(f1);
  assert.match(xml, /<cbc:TaxExclusiveAmount currencyID="EUR">100\.00<\/cbc:TaxExclusiveAmount>/);
  assert.match(xml, /<cbc:TaxAmount currencyID="EUR">21\.00<\/cbc:TaxAmount>/);
  assert.match(xml, /<cbc:TaxInclusiveAmount currencyID="EUR">121\.00<\/cbc:TaxInclusiveAmount>/);
  assert.match(xml, /<cbc:PayableAmount currencyID="EUR">121\.00<\/cbc:PayableAmount>/);
  assert.throws(() => buildUblEn16931Invoice({ ...f1, totalMinor: 12099 }), { code: "UBL_BR_CO_15_VIOLATION" });
});
