/*
=============================================================================
MODULE: backend/aeatRecordBuilder.js
RESPONSIBILITY: Strict, deterministic XML serialization for AEAT TikeV1.0
RegistroAlta (F1/F2/R1/R5) and RegistroAnulacion records.
SAFETY: This module is pure. It does not read Wix/CMS, persist, sign, send,
or authorize production. PRUEBA_ONLY inputs are explicitly non-submittable.
=============================================================================
*/
import { resolveAeatEnvironment } from "./internalConfig.js";
import { mapCanonicalFiscalSnapshotToAeat } from "./aeatFiscalSnapshot.js";
import { isValidNifOrEuVat } from "./validation.js";
import {
    computeAeatAltaHash,
    computeAeatAnulacionHash,
} from "./aeatHash.js";

export const AEAT_RECORD_XML_NAMESPACE =
    "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd";
export const AEAT_REMITTANCE_XML_NAMESPACE =
    "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroLR.xsd";
export const AEAT_RECORD_XML_VERSION = "1.0";

const HASH_PATTERN = /^[A-F0-9]{64}$/;
const DATE_PATTERN = /^(\d{2})-(\d{2})-(\d{4})$/;
const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const AMOUNT_PATTERN = /^-?\d{1,12}(?:\.\d{1,2})?$/;
const INVOICE_TYPES = new Set(["F1", "F2", "R1", "R2", "R3", "R4", "R5"]);
const ORIGINAL_INVOICE_TYPES = new Set(["F1", "F2"]);
const RECTIFICATION_TYPES = new Set(["I", "S"]);
const CLASSIFICATIONS = new Set(["S1", "S2", "N1", "N2"]);
const EXEMPT_CODES = new Set(["E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8"]);
const TAX_CODES = new Set(["01", "02", "03", "05"]);
const REGIME_CODES = new Set([
    "01", "02", "03", "04", "05", "06", "07", "08", "09", "10",
    "11", "14", "15", "17", "18", "19", "20", "21",
]);

function _object(value, field) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new TypeError("AEAT_RECORD_OBJECT_REQUIRED:" + field);
    }
    return value;
}

function _keys(value, allowed, field) {
    for (const key of Object.keys(value)) {
        if (!allowed.includes(key)) {
            throw new TypeError("AEAT_RECORD_FIELD_UNKNOWN:" + field + "." + key);
        }
    }
}

function _text(value, field, maxLength, { allowEmpty = false } = {}) {
    if (typeof value !== "string") {
        throw new TypeError("AEAT_RECORD_TEXT_REQUIRED:" + field);
    }
    const normalized = value.trim();
    if ((!allowEmpty && !normalized) || normalized.length > maxLength ||
        /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(normalized)) {
        throw new TypeError("AEAT_RECORD_TEXT_INVALID:" + field);
    }
    return normalized;
}

function _date(value, field) {
    const text = _text(value, field, 10);
    const match = DATE_PATTERN.exec(text);
    if (!match) throw new TypeError("AEAT_RECORD_DATE_INVALID:" + field);
    const [, dd, mm, yyyy] = match;
    const date = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)));
    if (date.getUTCFullYear() !== Number(yyyy) ||
        date.getUTCMonth() !== Number(mm) - 1 ||
        date.getUTCDate() !== Number(dd)) {
        throw new TypeError("AEAT_RECORD_DATE_INVALID:" + field);
    }
    return text;
}

function _isoDate(value, field) {
    const text = _text(value, field, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!match) throw new TypeError("AEAT_RECORD_SIF_START_DATE_INVALID");
    const [, yyyy, mm, dd] = match;
    const date = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)));
    if (date.getUTCFullYear() !== Number(yyyy) ||
        date.getUTCMonth() !== Number(mm) - 1 ||
        date.getUTCDate() !== Number(dd)) {
        throw new TypeError("AEAT_RECORD_SIF_START_DATE_INVALID");
    }
    return text;
}

function _dateTime(value, field) {
    const text = _text(value, field, 40);
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-](\d{2}):(\d{2}))$/.exec(text);
    if (!DATE_TIME_PATTERN.test(text) || !match ||
        Number.isNaN(Date.parse(text)) ||
        Number(match[4]) > 23 || Number(match[5]) > 59 || Number(match[6]) > 59 ||
        (match[7] !== "Z" && (Number(match[8]) > 14 || Number(match[9]) > 59 ||
            (Number(match[8]) === 14 && Number(match[9]) !== 0)))) {
        throw new TypeError("AEAT_RECORD_DATETIME_INVALID:" + field);
    }
    _date(match[3] + "-" + match[2] + "-" + match[1], field);
    return text;
}

function _amount(value, field) {
    const text = _text(value, field, 16);
    if (!AMOUNT_PATTERN.test(text)) {
        throw new TypeError("AEAT_RECORD_AMOUNT_INVALID:" + field);
    }
    return text.includes(".") ? text : text + ".00";
}

function _enum(value, allowed, field) {
    const text = _text(value, field, 10);
    if (!allowed.has(text)) throw new TypeError("AEAT_RECORD_ENUM_INVALID:" + field);
    return text;
}

function _nif(value, field) {
    const text = _text(value, field, 9).toUpperCase();
    // XSD NIFType is lexical length=9. Tax-ID checksum/business validation
    // is deliberately delegated to AEAT and is not simulated here.
    if (text.length !== 9) throw new TypeError("AEAT_RECORD_NIF_SHAPE_INVALID:" + field);
    return text;
}

function _xml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function _tag(name, value) {
    return "<sf:" + name + ">" + _xml(value) + "</sf:" + name + ">";
}

function _personXml(person, field) {
    _object(person, field);
    _keys(person, ["legalName", "taxId"], field);
    return _tag("NombreRazon", _text(person.legalName, field + ".legalName", 120)) +
        _tag("NIF", _nif(person.taxId, field + ".taxId"));
}

function _systemXml(system) {
    _object(system, "systemInfo");
    _keys(system, [
        "producerLegalName", "producerTaxId", "softwareName", "softwareId",
        "version", "installationNumber", "verifactuOnlyUse",
        "multiTaxpayerUse", "multipleTaxpayersIndicator", "fechaInicioVerifactu",
    ], "systemInfo");
    if (system.fechaInicioVerifactu !== undefined) {
        _isoDate(system.fechaInicioVerifactu, "systemInfo.fechaInicioVerifactu");
    }
    const id = _text(system.softwareId, "systemInfo.softwareId", 2);
    if (!/^[A-Z0-9]{2}$/.test(id)) {
        throw new TypeError("AEAT_RECORD_SIF_ID_INVALID");
    }
    for (const key of ["verifactuOnlyUse", "multiTaxpayerUse", "multipleTaxpayersIndicator"]) {
        if (!["S", "N"].includes(system[key])) {
            throw new TypeError("AEAT_RECORD_SIF_FLAG_INVALID:" + key);
        }
    }
    return "<sf:SistemaInformatico>" +
        _personXml({ legalName: system.producerLegalName, taxId: system.producerTaxId }, "systemInfo.producer") +
        _tag("NombreSistemaInformatico", _text(system.softwareName, "systemInfo.softwareName", 30)) +
        _tag("IdSistemaInformatico", id) +
        _tag("Version", _text(system.version, "systemInfo.version", 50)) +
        _tag("NumeroInstalacion", _text(system.installationNumber, "systemInfo.installationNumber", 100)) +
        _tag("TipoUsoPosibleSoloVerifactu", system.verifactuOnlyUse) +
        _tag("TipoUsoPosibleMultiOT", system.multiTaxpayerUse) +
        _tag("IndicadorMultiplesOT", system.multipleTaxpayersIndicator) +
        "</sf:SistemaInformatico>";
}

function _chainXml(chain) {
    _object(chain, "chain");
    _keys(chain, ["isFirstRecord", "previous"], "chain");
    if (typeof chain.isFirstRecord !== "boolean") {
        throw new TypeError("AEAT_RECORD_CHAIN_FIRST_FLAG_REQUIRED");
    }
    if (chain.isFirstRecord) {
        if (chain.previous !== null && chain.previous !== undefined) {
            throw new TypeError("AEAT_RECORD_FIRST_CHAIN_HAS_PREVIOUS");
        }
        return "<sf:Encadenamiento><sf:PrimerRegistro>S</sf:PrimerRegistro></sf:Encadenamiento>";
    }
    const previous = _object(chain.previous, "chain.previous");
    _keys(previous, ["issuerTaxId", "invoiceNumber", "issueDate", "hash"], "chain.previous");
    const hash = _text(previous.hash, "chain.previous.hash", 64).toUpperCase();
    if (!HASH_PATTERN.test(hash)) throw new TypeError("AEAT_RECORD_PREVIOUS_HASH_INVALID");
    return "<sf:Encadenamiento><sf:RegistroAnterior>" +
        _tag("IDEmisorFactura", _nif(previous.issuerTaxId, "chain.previous.issuerTaxId")) +
        _tag("NumSerieFactura", _text(previous.invoiceNumber, "chain.previous.invoiceNumber", 60)) +
        _tag("FechaExpedicionFactura", _date(previous.issueDate, "chain.previous.issueDate")) +
        _tag("Huella", hash) +
        "</sf:RegistroAnterior></sf:Encadenamiento>";
}

function _breakdownXml(rows) {
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > 12) {
        throw new TypeError("AEAT_RECORD_BREAKDOWN_CARDINALITY_INVALID");
    }
    return "<sf:Desglose>" + rows.map((row, index) => {
        _object(row, "breakdown[" + index + "]");
        _keys(row, [
            "taxCode", "regimeKey", "classification", "exemptCode",
            "taxRate", "taxableBase", "baseAtCost", "taxQuota",
            "surchargeRate", "surchargeQuota",
        ], "breakdown[" + index + "]");
        const classification = row.classification === undefined || row.classification === null
            ? ""
            : _enum(row.classification, CLASSIFICATIONS, "breakdown.classification");
        const exemptCode = row.exemptCode === undefined || row.exemptCode === null
            ? ""
            : _enum(row.exemptCode, EXEMPT_CODES, "breakdown.exemptCode");
        if (Boolean(classification) === Boolean(exemptCode)) {
            throw new TypeError("AEAT_RECORD_BREAKDOWN_CLASSIFICATION_EXCLUSIVE");
        }
        let xml = "<sf:DetalleDesglose>";
        if (row.taxCode !== undefined && row.taxCode !== null) {
            xml += _tag("Impuesto", _enum(row.taxCode, TAX_CODES, "breakdown.taxCode"));
        }
        if (row.regimeKey !== undefined && row.regimeKey !== null) {
            xml += _tag("ClaveRegimen", _enum(row.regimeKey, REGIME_CODES, "breakdown.regimeKey"));
        }
        xml += classification
            ? _tag("CalificacionOperacion", classification)
            : _tag("OperacionExenta", exemptCode);
        if (row.taxRate !== undefined && row.taxRate !== null) {
            const rate = _text(row.taxRate, "breakdown.taxRate", 6);
            if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(rate)) {
                throw new TypeError("AEAT_RECORD_TAX_RATE_INVALID");
            }
            xml += _tag("TipoImpositivo", rate);
        }
        xml += _tag("BaseImponibleOimporteNoSujeto", _amount(row.taxableBase, "breakdown.taxableBase"));
        if (row.baseAtCost !== undefined && row.baseAtCost !== null) {
            xml += _tag("BaseImponibleACoste", _amount(row.baseAtCost, "breakdown.baseAtCost"));
        }
        if (row.taxQuota !== undefined && row.taxQuota !== null) {
            xml += _tag("CuotaRepercutida", _amount(row.taxQuota, "breakdown.taxQuota"));
        }
        if (row.surchargeRate !== undefined && row.surchargeRate !== null) {
            const rate = _text(row.surchargeRate, "breakdown.surchargeRate", 6);
            if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(rate)) {
                throw new TypeError("AEAT_RECORD_SURCHARGE_RATE_INVALID");
            }
            xml += _tag("TipoRecargoEquivalencia", rate);
        }
        if (row.surchargeQuota !== undefined && row.surchargeQuota !== null) {
            xml += _tag("CuotaRecargoEquivalencia", _amount(row.surchargeQuota, "breakdown.surchargeQuota"));
        }
        return xml + "</sf:DetalleDesglose>";
    }).join("") + "</sf:Desglose>";
}

function _rectificationXml(rectification, invoiceType, issuerTaxId, canonicalOriginalInvoice) {
    if (!["R1", "R2", "R3", "R4", "R5"].includes(invoiceType)) {
        if (rectification !== undefined && rectification !== null) throw new TypeError("AEAT_RECORD_RECTIFICATION_NOT_ALLOWED");
        return "";
    }
    const value = _object(rectification, "rectification");
    _keys(value, ["type", "originalInvoice"], "rectification");
    const rectificationType = _enum(value.type, RECTIFICATION_TYPES, "rectification.type");
    const original = _object(value.originalInvoice, "rectification.originalInvoice");
    _keys(original, ["issuerTaxId", "invoiceNumber", "issueDate", "type"], "rectification.originalInvoice");
    const originalType = _enum(original.type, ORIGINAL_INVOICE_TYPES, "rectification.originalInvoice.type");
    const originalIssuerTaxId = _nif(original.issuerTaxId, "rectification.originalInvoice.issuerTaxId");
    if (originalIssuerTaxId !== issuerTaxId) throw new TypeError("AEAT_RECORD_RECTIFICATION_ISSUER_MISMATCH");
    const originalIsSimplified = canonicalOriginalInvoice?.isSimplified;
    if ((["R1", "R2", "R3", "R4"].includes(invoiceType) &&
            !["F1", "F2"].includes(originalType)) ||
        (invoiceType === "R5" && originalType !== "F2") ||
        (canonicalOriginalInvoice &&
            ((["R1", "R2", "R3", "R4"].includes(invoiceType) && originalType === "F2" && originalIsSimplified !== false) ||
             (invoiceType === "R5" && originalIsSimplified !== true)))) {
        throw new TypeError("AEAT_RECORD_RECTIFICATION_ORIGINAL_TYPE_MISMATCH");
    }
    return _tag("TipoRectificativa", rectificationType) +
        "<sf:FacturasRectificadas><sf:IDFacturaRectificada>" +
        _tag("IDEmisorFactura", originalIssuerTaxId) +
        _tag("NumSerieFactura", _text(original.invoiceNumber, "rectification.originalInvoice.invoiceNumber", 60)) +
        _tag("FechaExpedicionFactura", _date(original.issueDate, "rectification.originalInvoice.issueDate")) +
        "</sf:IDFacturaRectificada></sf:FacturasRectificadas>";
}

function _rootRecord(element, inner) {
    return '<sf:' + element + ' xmlns:sf="' + AEAT_RECORD_XML_NAMESPACE + '">' +
        inner + "</sf:" + element + ">";
}

function _environment(input) {
    if (input.environment === "LOCAL_FIXTURE" && input.fixtureClass === "PRUEBA_ONLY") return;
    if (resolveAeatEnvironment(input.environment) !== "TEST_EXTERNAL" || input.fixtureClass !== undefined) {
        throw new TypeError("AEAT_RECORD_ENVIRONMENT_INVALID");
    }
}

function _stableValue(value) {
    if (Array.isArray(value)) return value.map(_stableValue);
    if (value && typeof value === "object") {
        return Object.keys(value).sort().reduce((result, key) => {
            if (value[key] !== undefined) result[key] = _stableValue(value[key]);
            return result;
        }, {});
    }
    return value;
}
function _sameCanonicalValue(left, right) {
    return JSON.stringify(_stableValue(left)) === JSON.stringify(_stableValue(right));
}
function _assertTestExternalSnapshot(input, issuerTaxId, invoice, systemInfo, recipient, expectedRecordType) {
    if (input.environment !== "TEST_EXTERNAL") return false;
    const snapshot = _object(input.canonicalSnapshot, "canonicalSnapshot");
    const reconciliation = snapshot.source?.paymentReconciliation;
    const recordTypeValid = expectedRecordType === "RegistroAlta"
        ? (snapshot.recordType === undefined || snapshot.recordType === "RegistroAlta")
        : snapshot.recordType === expectedRecordType;
    if (snapshot.status !== "READY" || snapshot.snapshotVersion !== "1.0.0" ||
        !recordTypeValid || snapshot.source?.serverResolved !== true ||
        reconciliation?.verified !== true || reconciliation.currency !== "EUR" ||
        !Number.isSafeInteger(reconciliation.amountCents)) {
        throw new TypeError("AEAT_RECORD_CANONICAL_SNAPSHOT_REQUIRED");
    }
    if (expectedRecordType === "RegistroAlta") {
        if (!snapshot.invoice || reconciliation.amountCents !== snapshot.invoice.totalAmountCents ||
            snapshot.invoice.number !== invoice.number || snapshot.invoice.issueDate !== invoice.issueDate ||
            snapshot.invoice.type !== invoice.type ||
            snapshot.invoice.totalAmountCents !== Math.round(Number(invoice.totalAmount) * 100) ||
            snapshot.invoice.totalTaxCents !== Math.round(Number(invoice.totalTax) * 100)) {
            throw new TypeError("AEAT_RECORD_CANONICAL_INVOICE_MISMATCH");
        }
        if ((invoice.type === "F1" || (["R1", "R2", "R3", "R4"].includes(invoice.type) && snapshot.originalInvoice?.type === "F1")) && !recipient) {
            throw new TypeError("AEAT_RECORD_TEST_EXTERNAL_RECIPIENT_REQUIRED");
        }
    } else if (reconciliation.amountCents !== 0) {
        throw new TypeError("AEAT_RECORD_CANCELLATION_RECONCILIATION_INVALID");
    }
    if (!isValidNifOrEuVat(issuerTaxId) || !isValidNifOrEuVat(systemInfo.producerTaxId) ||
        systemInfo.producerTaxId.toUpperCase() !== issuerTaxId ||
        !/^[A-Z0-9]{2}$/.test(String(systemInfo.softwareId || "")) ||
        !String(systemInfo.softwareName || "").trim() ||
        !String(systemInfo.version || "").trim() ||
        !String(systemInfo.installationNumber || "").trim()) {
        throw new TypeError("AEAT_RECORD_TEST_EXTERNAL_SIF_OR_ISSUER_INVALID");
    }
    if (recipient && !isValidNifOrEuVat(recipient.taxId)) {
        throw new TypeError("AEAT_RECORD_TEST_EXTERNAL_RECIPIENT_NIF_INVALID");
    }
    const canonical = mapCanonicalFiscalSnapshotToAeat(snapshot);
    if (expectedRecordType === "RegistroAlta") {
        const canonicalInvoice = {
            number: invoice.number, issueDate: invoice.issueDate, type: invoice.type,
            description: invoice.description, totalTax: invoice.totalTax, totalAmount: invoice.totalAmount,
            ...(invoice.operationDate ? { operationDate: invoice.operationDate } : {}),
        };
        if (Array.isArray(canonical.withholdings) && canonical.withholdings.length > 0) {
            throw new TypeError("AEAT_RECORD_CANONICAL_WITHHOLDINGS_UNSUPPORTED");
        }
        if (!_sameCanonicalValue(canonical.issuer, input.issuer) ||
            !_sameCanonicalValue(canonicalInvoice, invoice) ||
            !_sameCanonicalValue(canonical.systemInfo, systemInfo) ||
            !_sameCanonicalValue(canonical.breakdown, input.breakdown) ||
            !_sameCanonicalValue(canonical.recipient || null, recipient || null) ||
            !_sameCanonicalValue(canonical.rectification || null, input.rectification || null)) {
            throw new TypeError("AEAT_RECORD_CANONICAL_PAYLOAD_MISMATCH");
        }
    } else if (!_sameCanonicalValue(canonical.issuer, input.issuer) ||
        !_sameCanonicalValue(canonical.systemInfo, systemInfo) ||
        !_sameCanonicalValue(canonical.canceledInvoice, input.canceledInvoice)) {
        throw new TypeError("AEAT_RECORD_CANONICAL_PAYLOAD_MISMATCH");
    }
    return true;
}

/**
 * Builds a local-only RegistroAlta XML fragment for F1/F2.
 * This intentionally cannot create a TEST_EXTERNAL-submittable artifact.
 */
export function buildAeatAltaRecordXml(input = {}) {
    _environment(input);
    _keys(input, [
        "environment", "fixtureClass", "canonicalSnapshot", "issuer", "invoice", "systemInfo",
        "chain", "breakdown", "generatedAt", "recipient", "rectification",
    ], "input");
    const issuer = _object(input.issuer, "issuer");
    _keys(issuer, ["taxId", "legalName"], "issuer");
    const issuerTaxId = _nif(issuer.taxId, "issuer.taxId");
    const issuerName = _text(issuer.legalName, "issuer.legalName", 120);
    const invoice = _object(input.invoice, "invoice");
    _keys(invoice, ["number", "issueDate", "type", "description", "totalTax", "totalAmount", "operationDate"], "invoice");
    const invoiceNumber = _text(invoice.number, "invoice.number", 60);
    const issueDate = _date(invoice.issueDate, "invoice.issueDate");
    const invoiceType = _enum(invoice.type, INVOICE_TYPES, "invoice.type");
    const description = _text(invoice.description, "invoice.description", 500);
    const totalTax = _amount(invoice.totalTax, "invoice.totalTax");
    const totalAmount = _amount(invoice.totalAmount, "invoice.totalAmount");
    const generatedAt = _dateTime(input.generatedAt, "generatedAt");
    const chain = _object(input.chain, "chain");
    const previousHash = chain.isFirstRecord ? "" : chain.previous?.hash;
    const recordHash = computeAeatAltaHash({
        issuerTaxId,
        invoiceNumber,
        issueDate,
        invoiceType,
        totalTax,
        totalAmount,
        previousHash,
        isFirstRecord: chain.isFirstRecord,
        generatedAt,
    });
    let inner = _tag("IDVersion", AEAT_RECORD_XML_VERSION) +
        "<sf:IDFactura>" +
        _tag("IDEmisorFactura", issuerTaxId) +
        _tag("NumSerieFactura", invoiceNumber) +
        _tag("FechaExpedicionFactura", issueDate) +
        "</sf:IDFactura>" +
        _tag("NombreRazonEmisor", issuerName) +
        _tag("TipoFactura", invoiceType);
    inner += _rectificationXml(input.rectification, invoiceType, issuerTaxId, input.canonicalSnapshot?.originalInvoice);
    if (invoice.operationDate !== undefined && invoice.operationDate !== null) {
        inner += _tag("FechaOperacion", _date(invoice.operationDate, "invoice.operationDate"));
    }
    inner += _tag("DescripcionOperacion", description);
    const originalInvoiceType = input.canonicalSnapshot?.originalInvoice?.type || input.rectification?.originalInvoice?.type;
    const originalIsFullF2 = originalInvoiceType === "F2" && input.canonicalSnapshot?.originalInvoice?.isSimplified === false;
    if (["R1", "R2", "R3", "R4"].includes(invoiceType) && !originalIsFullF2 && (input.recipient === undefined || input.recipient === null)) {
        throw new TypeError("AEAT_RECORD_RECTIFICATION_RECIPIENT_REQUIRED");
    }
    if (invoiceType === "R5" && input.recipient !== undefined && input.recipient !== null) {
        throw new TypeError("AEAT_RECORD_R5_RECIPIENT_NOT_ALLOWED");
    }
    if (input.recipient !== undefined && input.recipient !== null) {
        const recipient = _object(input.recipient, "recipient");
        _keys(recipient, ["legalName", "taxId"], "recipient");
        inner += "<sf:Destinatarios><sf:IDDestinatario>" +
            _personXml(recipient, "recipient") +
            "</sf:IDDestinatario></sf:Destinatarios>";
    }
    inner += _breakdownXml(input.breakdown) +
        _tag("CuotaTotal", totalTax) +
        _tag("ImporteTotal", totalAmount) +
        _chainXml(chain) +
        _systemXml(input.systemInfo) +
        _tag("FechaHoraHusoGenRegistro", generatedAt) +
        _tag("TipoHuella", "01") +
        _tag("Huella", recordHash);
    const submissionAllowed = _assertTestExternalSnapshot(input, issuerTaxId, invoice, input.systemInfo, input.recipient, "RegistroAlta");
    return Object.freeze({
        recordType: "RegistroAlta",
        environment: input.environment,
        fixtureClass: input.environment === "LOCAL_FIXTURE" ? "PRUEBA_ONLY" : null,
        submissionAllowed,
        issuerTaxId,
        recordHash,
        xml: _rootRecord("RegistroAlta", inner),
    });
}

/** Builds a local-only RegistroAnulacion XML fragment. */
export function buildAeatAnulacionRecordXml(input = {}) {
    _environment(input);
    _keys(input, [
        "environment", "fixtureClass", "canonicalSnapshot", "issuer", "canceledInvoice",
        "systemInfo", "chain", "generatedAt",
    ], "input");
    const issuer = _object(input.issuer, "issuer");
    _keys(issuer, ["taxId", "legalName"], "issuer");
    const issuerTaxId = _nif(issuer.taxId, "issuer.taxId");
    _text(issuer.legalName, "issuer.legalName", 120);
    const canceled = _object(input.canceledInvoice, "canceledInvoice");
    _keys(canceled, ["number", "issueDate"], "canceledInvoice");
    const invoiceNumber = _text(canceled.number, "canceledInvoice.number", 60);
    const issueDate = _date(canceled.issueDate, "canceledInvoice.issueDate");
    const generatedAt = _dateTime(input.generatedAt, "generatedAt");
    const chain = _object(input.chain, "chain");
    const previousHash = chain.isFirstRecord ? "" : chain.previous?.hash;
    const recordHash = computeAeatAnulacionHash({
        issuerTaxId,
        canceledInvoiceNumber: invoiceNumber,
        canceledIssueDate: issueDate,
        previousHash,
        isFirstRecord: chain.isFirstRecord,
        generatedAt,
    });
    const inner = _tag("IDVersion", AEAT_RECORD_XML_VERSION) +
        "<sf:IDFactura>" +
        _tag("IDEmisorFacturaAnulada", issuerTaxId) +
        _tag("NumSerieFacturaAnulada", invoiceNumber) +
        _tag("FechaExpedicionFacturaAnulada", issueDate) +
        "</sf:IDFactura>" +
        _chainXml(chain) +
        _systemXml(input.systemInfo) +
        _tag("FechaHoraHusoGenRegistro", generatedAt) +
        _tag("TipoHuella", "01") +
        _tag("Huella", recordHash);
    const submissionAllowed = _assertTestExternalSnapshot(input, issuerTaxId, input.canceledInvoice, input.systemInfo, null, "RegistroAnulacion");
    return Object.freeze({
        recordType: "RegistroAnulacion",
        environment: input.environment,
        fixtureClass: input.environment === "LOCAL_FIXTURE" ? "PRUEBA_ONLY" : null,
        submissionAllowed,
        issuerTaxId,
        recordHash,
        xml: _rootRecord("RegistroAnulacion", inner),
    });
}

/**
 * Wraps local-only record fragments in the official remittance root.
 * The caller must pass one issuer and 1..1000 fragments of the same class.
 */
export function buildAeatLocalRemittanceXml({ issuer, records } = {}) {
    _object(issuer, "issuer");
    _keys(issuer, ["taxId", "legalName"], "issuer");
    const taxId = _nif(issuer.taxId, "issuer.taxId");
    const legalName = _text(issuer.legalName, "issuer.legalName", 120);
    if (!Array.isArray(records) || records.length < 1 || records.length > 1000) {
        throw new TypeError("AEAT_RECORD_REMITTANCE_CARDINALITY_INVALID");
    }
    for (const record of records) {
        if (!record || record.environment !== "LOCAL_FIXTURE" ||
            record.fixtureClass !== "PRUEBA_ONLY" || record.submissionAllowed !== false ||
            record.issuerTaxId !== taxId ||
            !["RegistroAlta", "RegistroAnulacion"].includes(record.recordType) ||
            typeof record.xml !== "string" ||
            !record.xml.startsWith("<sf:" + record.recordType + " ")) {
            throw new TypeError("AEAT_RECORD_REMITTANCE_FIXTURE_REQUIRED");
        }
    }
    const body = "<sfLR:Cabecera><sf:ObligadoEmision>" +
        _tag("NombreRazon", legalName) + _tag("NIF", taxId) +
        "</sf:ObligadoEmision></sfLR:Cabecera>" +
        records.map(record => "<sfLR:RegistroFactura>" + record.xml +
            "</sfLR:RegistroFactura>").join("");
    return Object.freeze({
        environment: "LOCAL_FIXTURE",
        fixtureClass: "PRUEBA_ONLY",
        submissionAllowed: false,
        recordCount: records.length,
        xml: '<?xml version="1.0" encoding="UTF-8"?>' +
            '<sfLR:RegFactuSistemaFacturacion xmlns:sfLR="' + AEAT_REMITTANCE_XML_NAMESPACE +
            '" xmlns:sf="' + AEAT_RECORD_XML_NAMESPACE + '">' +
            body + "</sfLR:RegFactuSistemaFacturacion>",
    });
}
