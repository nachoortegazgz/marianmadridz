/* global BigInt */
const UBL_NS = "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2";
const CREDIT_NOTE_NS = "urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2";
const CAC_NS = "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2";
const CBC_NS = "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2";
const CUSTOMIZATION_ID = "urn:cen.eu:en16931:2017";

function fail(code) {
  const error = new Error(code);
  error.code = code;
  throw error;
}

function text(value, code, maxLength = 200) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) fail(code);
  return value.trim();
}

function escapeXml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function element(name, value, attributes = "") {
  return "<cbc:" + name + attributes + ">" + escapeXml(value) + "</cbc:" + name + ">";
}

function amount(minor) {
  if (!Number.isSafeInteger(minor) || minor < 0) fail("UBL_AMOUNT_INVALID");
  return Math.floor(minor / 100) + "." + String(minor % 100).padStart(2, "0");
}

function percent(basisPoints) {
  return Math.floor(basisPoints / 100) + "." + String(basisPoints % 100).padStart(2, "0");
}

function realDate(value, code) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(code);
  const [year, month, day] = value.split("-").map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  if (new Date(timestamp).toISOString().slice(0, 10) !== value) fail(code);
  return value;
}

function taxIdentifier(value, countryCode, code) {
  const raw = text(value, code, 16).toUpperCase();
  const id = raw.startsWith(countryCode) ? raw : countryCode + raw;
  const localPart = id.slice(countryCode.length);
  const valid = countryCode === "ES"
    ? /^[A-Z0-9]{9}$/.test(localPart)
    : /^[A-Z0-9]{2,14}$/.test(localPart);
  if (!valid) fail(code);
  return id;
}

function normalizeParty(party, prefix) {
  if (!party || typeof party !== "object") fail("UBL_" + prefix + "_INVALID");
  const legalName = text(party.legalName, "UBL_" + prefix + "_NAME_REQUIRED", 120);
  const address = party.address;
  if (!address || typeof address !== "object") fail("UBL_" + prefix + "_ADDRESS_REQUIRED");
  const countryCode = text(address.countryCode, "UBL_" + prefix + "_COUNTRY_REQUIRED", 2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(countryCode)) fail("UBL_COUNTRY_CODE_INVALID");
  const taxId = taxIdentifier(party.taxId, countryCode, "UBL_" + prefix + "_TAX_ID_INVALID");
  const endpointId = party.endpointId === undefined ? null : {
    value: text(party.endpointId?.value, "UBL_" + prefix + "_ENDPOINT_ID_INVALID", 100),
    schemeID: text(party.endpointId?.schemeID, "UBL_" + prefix + "_ENDPOINT_SCHEME_INVALID", 10),
  };
  if (endpointId && !/^[A-Za-z0-9]{1,10}$/.test(endpointId.schemeID)) fail("UBL_ENDPOINT_SCHEME_INVALID");
  return {
    legalName,
    taxId,
    endpointId,
    street: text(address.street, "UBL_" + prefix + "_STREET_REQUIRED", 150),
    city: text(address.city, "UBL_" + prefix + "_CITY_REQUIRED", 100),
    postalCode: text(address.postalCode, "UBL_" + prefix + "_POSTAL_CODE_REQUIRED", 20),
    countryCode,
  };
}

function partyXml(party, role) {
  const partyName = "<cac:PartyLegalEntity>" + element("RegistrationName", party.legalName) + "</cac:PartyLegalEntity>";
  const postal = "<cac:PostalAddress>" + element("StreetName", party.street) +
    element("CityName", party.city) + element("PostalZone", party.postalCode) +
    "<cac:Country>" + element("IdentificationCode", party.countryCode) + "</cac:Country></cac:PostalAddress>";
  const tax = "<cac:PartyTaxScheme>" + element("CompanyID", party.taxId) +
    "<cac:TaxScheme>" + element("ID", "VAT") + "</cac:TaxScheme></cac:PartyTaxScheme>";
  const endpoint = party.endpointId
    ? '<cbc:EndpointID schemeID="' + escapeXml(party.endpointId.schemeID) + '">' + escapeXml(party.endpointId.value) + '</cbc:EndpointID>'
    : "";
  return "<cac:Accounting" + role + "Party><cac:Party>" + endpoint + postal + tax + partyName +
    "</cac:Party></cac:Accounting" + role + "Party>";
}

function normalizeLines(lines) {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 500) fail("UBL_LINES_INVALID");
  return lines.map((line, index) => {
    if (!line || typeof line !== "object") fail("UBL_LINE_INVALID");
    const id = line.id === undefined ? String(index + 1) : text(String(line.id), "UBL_LINE_ID_INVALID", 60);
    const description = text(line.description, "UBL_LINE_DESCRIPTION_REQUIRED", 250);
    const quantity = line.quantity;
    const unitPriceMinor = line.unitPriceMinor;
    if (!Number.isSafeInteger(quantity) || quantity <= 0 ||
        !Number.isSafeInteger(unitPriceMinor) || unitPriceMinor < 0) fail("UBL_LINE_AMOUNT_INVALID");
    const baseMinor = quantity * unitPriceMinor;
    if (!Number.isSafeInteger(baseMinor)) fail("UBL_LINE_AMOUNT_INVALID");
    const vatCategory = line.vatCategory;
    const vatRateBps = line.vatRateBps;
    if (!["S", "Z", "E"].includes(vatCategory) ||
        !Number.isSafeInteger(vatRateBps) || vatRateBps < 0 || vatRateBps > 10000) {
      fail("UBL_VAT_CATEGORY_INVALID");
    }
    if ((vatCategory === "S" && vatRateBps === 0) ||
        (vatCategory !== "S" && vatRateBps !== 0)) fail("UBL_VAT_RATE_INVALID");
    const exemptionReason = vatCategory === "E"
      ? text(line.taxExemptionReason, "UBL_TAX_EXEMPTION_REASON_REQUIRED", 250)
      : "";
    return { id, description, quantity, unitPriceMinor, baseMinor, vatCategory, vatRateBps, exemptionReason };
  });
}

function taxGroupKey(line) {
  return [line.vatCategory, line.vatRateBps, line.exemptionReason].join("|");
}

function roundTaxMinor(baseMinor, rateBps) {
  return Number((BigInt(baseMinor) * BigInt(rateBps) + 5000n) / 10000n);
}

function buildTaxGroups(lines) {
  const groups = new Map();
  for (const line of lines) {
    const key = taxGroupKey(line);
    const group = groups.get(key) || {
      vatCategory: line.vatCategory,
      vatRateBps: line.vatRateBps,
      exemptionReason: line.exemptionReason,
      taxableMinor: 0,
    };
    group.taxableMinor += line.baseMinor;
    if (!Number.isSafeInteger(group.taxableMinor)) fail("UBL_AMOUNT_INVALID");
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) =>
    a.vatCategory.localeCompare(b.vatCategory) || a.vatRateBps - b.vatRateBps ||
    a.exemptionReason.localeCompare(b.exemptionReason)
  ).map((group) => ({ ...group, taxMinor: roundTaxMinor(group.taxableMinor, group.vatRateBps) }));
}

function taxCategoryXml(group) {
  return "<cac:TaxCategory>" + element("ID", group.vatCategory) +
    element("Percent", percent(group.vatRateBps)) +
    (group.exemptionReason ? element("TaxExemptionReason", group.exemptionReason) : "") +
    "<cac:TaxScheme>" + element("ID", "VAT") + "</cac:TaxScheme></cac:TaxCategory>";
}

function lineTaxCategoryXml(line) {
  return "<cac:ClassifiedTaxCategory>" + element("ID", line.vatCategory) +
    element("Percent", percent(line.vatRateBps)) +
    (line.exemptionReason ? element("TaxExemptionReason", line.exemptionReason) : "") +
    "<cac:TaxScheme>" + element("ID", "VAT") + "</cac:TaxScheme></cac:ClassifiedTaxCategory>";
}

function taxTotalXml(groups, taxTotalMinor) {
  const subtotals = groups.map((group) =>
    "<cac:TaxSubtotal>" +
    element("TaxableAmount", amount(group.taxableMinor), ' currencyID="EUR"') +
    element("TaxAmount", amount(group.taxMinor), ' currencyID="EUR"') +
    taxCategoryXml(group) +
    "</cac:TaxSubtotal>"
  ).join("");
  return "<cac:TaxTotal>" + element("TaxAmount", amount(taxTotalMinor), ' currencyID="EUR"') +
    subtotals + "</cac:TaxTotal>";
}

function invoiceLineXml(line, isCreditNote) {
  const quantityName = isCreditNote ? "CreditedQuantity" : "InvoicedQuantity";
  const lineName = isCreditNote ? "CreditNoteLine" : "InvoiceLine";
  return "<cac:" + lineName + ">" +
    element("ID", line.id) +
    element(quantityName, String(line.quantity), ' unitCode="C62"') +
    element("LineExtensionAmount", amount(line.baseMinor), ' currencyID="EUR"') +
    "<cac:Item>" + element("Name", line.description) + lineTaxCategoryXml(line) + "</cac:Item>" +
    "<cac:Price>" + element("PriceAmount", amount(line.unitPriceMinor), ' currencyID="EUR"') + "</cac:Price>" +
    "</cac:" + lineName + ">";
}

function billingReferenceXml(originalInvoice) {
  if (!originalInvoice || typeof originalInvoice !== "object") fail("UBL_RECTIFICATION_ORIGINAL_INVOICE_REQUIRED");
  const id = text(originalInvoice.invoiceNumber, "UBL_RECTIFICATION_ORIGINAL_INVOICE_ID_REQUIRED", 60);
  const issueDate = realDate(originalInvoice.issueDate, "UBL_RECTIFICATION_ORIGINAL_INVOICE_DATE_INVALID");
  return "<cac:BillingReference><cac:InvoiceDocumentReference>" +
    element("ID", id) + element("IssueDate", issueDate) +
    "</cac:InvoiceDocumentReference></cac:BillingReference>";
}

export function buildUblEn16931Invoice(dto) {
  if (!dto || typeof dto !== "object" || Array.isArray(dto)) fail("UBL_DTO_INVALID");
  const invoiceType = dto.invoiceType;
  if (!["F1", "R1", "R2", "R3", "R4", "R5"].includes(invoiceType)) fail("UBL_INVOICE_TYPE_UNSUPPORTED");
  const invoiceNumber = text(dto.invoiceNumber, "UBL_INVOICE_NUMBER_REQUIRED", 60);
  const issueDate = realDate(dto.issueDate, "UBL_ISSUE_DATE_INVALID");
  if (dto.currency !== undefined && dto.currency !== "EUR") fail("UBL_CURRENCY_UNSUPPORTED");
  if (!Number.isSafeInteger(dto.totalMinor) || dto.totalMinor < 0) fail("UBL_TOTAL_INVALID");
  const issuer = normalizeParty(dto.issuer, "ISSUER");
  const recipient = normalizeParty(dto.recipient, "RECIPIENT");
  const lines = normalizeLines(dto.lines);
  const groups = buildTaxGroups(lines);
  const lineTotalMinor = lines.reduce((sum, line) => sum + line.baseMinor, 0);
  const taxTotalMinor = groups.reduce((sum, group) => sum + group.taxMinor, 0);
  const calculatedTotalMinor = lineTotalMinor + taxTotalMinor;
  const brCo15TotalMinor = lineTotalMinor + taxTotalMinor;
  if (!Number.isSafeInteger(calculatedTotalMinor) || calculatedTotalMinor !== brCo15TotalMinor ||
      brCo15TotalMinor !== dto.totalMinor) fail("UBL_BR_CO_15_VIOLATION");

  const isCreditNote = invoiceType.startsWith("R");
  const rootName = isCreditNote ? "CreditNote" : "Invoice";
  const rootNs = isCreditNote ? CREDIT_NOTE_NS : UBL_NS;
  const typeCode = isCreditNote ? element("CreditNoteTypeCode", "381") : element("InvoiceTypeCode", "380");
  const reference = isCreditNote ? billingReferenceXml(dto.originalInvoice) : "";
  const parties = partyXml(issuer, "Supplier") + partyXml(recipient, "Customer");
  const tax = taxTotalXml(groups, taxTotalMinor);
  const lineXml = lines.map((line) => invoiceLineXml(line, isCreditNote)).join("");
  const monetary = "<cac:LegalMonetaryTotal>" +
    element("LineExtensionAmount", amount(lineTotalMinor), ' currencyID="EUR"') +
    element("TaxExclusiveAmount", amount(lineTotalMinor), ' currencyID="EUR"') +
    element("TaxInclusiveAmount", amount(calculatedTotalMinor), ' currencyID="EUR"') +
    element("PayableAmount", amount(calculatedTotalMinor), ' currencyID="EUR"') +
    "</cac:LegalMonetaryTotal>";

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<" + rootName + ' xmlns="' + rootNs + '" xmlns:cac="' + CAC_NS + '" xmlns:cbc="' + CBC_NS + '">',
    element("CustomizationID", CUSTOMIZATION_ID),
    element("ID", invoiceNumber),
    element("IssueDate", issueDate),
    typeCode,
    element("DocumentCurrencyCode", "EUR"),
    reference,
    parties,
    tax,
    monetary,
    lineXml,
    "</" + rootName + ">",
  ].filter(Boolean).join("\n");
}
