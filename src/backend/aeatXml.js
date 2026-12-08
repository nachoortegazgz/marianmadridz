/*
=============================================================================
MODULE: backend/aeatXml.js
RESPONSIBILITY: Deterministic XML builders (schema-validated by the isolated AEAT validator) for the explicitly supported
VERI*FACTU invoice profile, using pinned AEAT TikeV1.0 schema contracts.
SCOPE: No tax calculation, fiscal classification, source-of-truth writes,
XSD validation, signature, SOAP transport, or AEAT submission.
=============================================================================
*/
import { createHash } from "node:crypto";
import {
    computeAeatAltaHash,
    computeAeatAnulacionHash,
} from "./aeatHash.js";
import {
    AEAT_SCHEMA_BUNDLE_SHA256,
    AEAT_SCHEMA_SET_VERSION,
    assertAeatSchemaBundle,
} from "./aeatSchemaRegistry.js";

assertAeatSchemaBundle({
    schemaVersion: AEAT_SCHEMA_SET_VERSION,
    schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
});

const NS_LR =
    "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroLR.xsd";
const NS_SF =
    "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd";

function _assertOnlyKeys(value, allowed, field) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new TypeError("AEAT_XML_OBJECT_REQUIRED:" + field);
    }
    for (const key of Object.keys(value)) {
        if (!allowed.includes(key)) {
            throw new TypeError("AEAT_XML_UNSUPPORTED_FIELD:" + field + "." + key);
        }
    }
}

function _requiredText(value, field, maxLength) {
    if (typeof value !== "string") {
        throw new TypeError("AEAT_XML_FIELD_REQUIRED:" + field);
    }
    const text = value.trim();
    if (!text || text.length > maxLength || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text)) {
        throw new TypeError("AEAT_XML_FIELD_INVALID:" + field);
    }
    return text;
}

function _nif(value, field) {
    const nif = _requiredText(value, field, 9).toUpperCase();
    if (!/^[A-Z0-9]{9}$/.test(nif)) {
        throw new TypeError("AEAT_XML_NIF_SHAPE_INVALID:" + field);
    }
    return nif;
}

function _escapeXml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function _element(name, value) {
    return "<sf:" + name + ">" + _escapeXml(value) + "</sf:" + name + ">";
}

function _date(value, field) {
    const date = _requiredText(value, field, 10);
    const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(date);
    if (!match) throw new TypeError("AEAT_XML_DATE_INVALID:" + field);
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    if (parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month - 1 ||
        parsed.getUTCDate() !== day) {
        throw new TypeError("AEAT_XML_DATE_INVALID:" + field);
    }
    return date;
}

function _dateTime(value) {
    const dateTime = _requiredText(value, "generatedAt", 40);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(dateTime) ||
        !Number.isFinite(Date.parse(dateTime))) {
        throw new TypeError("AEAT_XML_DATETIME_WITH_TIMEZONE_REQUIRED");
    }
    return dateTime;
}

function _amountCents(value, field) {
    const amount = _requiredText(value, field, 16);
    const match = /^(0|[1-9]\d{0,11})\.(\d{2})$/.exec(amount);
    if (!match) throw new TypeError("AEAT_XML_AMOUNT_FORMAT_INVALID:" + field);
    return Number(match[1]) * 100 + Number(match[2]);
}

function _taxRate(value) {
    const rate = _requiredText(value, "taxRate", 6);
    if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(rate)) {
        throw new TypeError("AEAT_XML_TAX_RATE_INVALID");
    }
    return rate;
}

function _systemInfo(systemInfo = {}) {
    _assertOnlyKeys(systemInfo, [
        "legalName", "nif", "softwareName", "softwareId", "version",
        "installationNumber", "soloVerifactu", "multiOT", "multipleOT",
    ], "systemInfo");
    const legalName = _requiredText(systemInfo.legalName, "systemInfo.legalName", 120);
    const nif = _nif(systemInfo.nif, "systemInfo.nif");
    const softwareName = _requiredText(systemInfo.softwareName, "systemInfo.softwareName", 30);
    const softwareId = _requiredText(systemInfo.softwareId, "systemInfo.softwareId", 2);
    const version = _requiredText(systemInfo.version, "systemInfo.version", 50);
    const installationNumber = _requiredText(
        systemInfo.installationNumber,
        "systemInfo.installationNumber",
        100,
    );
    for (const [field, value] of [
        ["soloVerifactu", systemInfo.soloVerifactu],
        ["multiOT", systemInfo.multiOT],
        ["multipleOT", systemInfo.multipleOT],
    ]) {
        if (value !== "S" && value !== "N") {
            throw new TypeError("AEAT_XML_SYSTEM_FLAG_INVALID:" + field);
        }
    }

    return Object.freeze({
        legalName,
        nif,
        softwareName,
        softwareId,
        version,
        installationNumber,
        soloVerifactu: systemInfo.soloVerifactu,
        multiOT: systemInfo.multiOT,
        multipleOT: systemInfo.multipleOT,
    });
}

function _systemInfoXml(systemInfo) {
    return "<sf:SistemaInformatico>" +
        _element("NombreRazon", systemInfo.legalName) +
        _element("NIF", systemInfo.nif) +
        _element("NombreSistemaInformatico", systemInfo.softwareName) +
        _element("IdSistemaInformatico", systemInfo.softwareId) +
        _element("Version", systemInfo.version) +
        _element("NumeroInstalacion", systemInfo.installationNumber) +
        _element("TipoUsoPosibleSoloVerifactu", systemInfo.soloVerifactu) +
        _element("TipoUsoPosibleMultiOT", systemInfo.multiOT) +
        _element("IndicadorMultiplesOT", systemInfo.multipleOT) +
        "</sf:SistemaInformatico>";
}

function _chain(input, issuerTaxId) {
    if (input.previousRecord) {
        _assertOnlyKeys(
            input.previousRecord,
            ["issuerTaxId", "invoiceNumber", "issueDate", "hash"],
            "previousRecord",
        );
    }
    if (typeof input.isFirstRecord !== "boolean") {
        throw new TypeError("AEAT_XML_FIRST_RECORD_FLAG_REQUIRED");
    }
    const previous = input.previousRecord || null;
    if (input.isFirstRecord) {
        if (previous || input.previousHash) {
            throw new TypeError("AEAT_XML_FIRST_RECORD_CANNOT_HAVE_PREVIOUS");
        }
        return Object.freeze({
            previousHash: "",
            xml: "<sf:PrimerRegistro>S</sf:PrimerRegistro>",
        });
    }

    if (!previous) throw new TypeError("AEAT_XML_PREVIOUS_RECORD_REQUIRED");
    const previousIssuer = _nif(previous.issuerTaxId, "previousRecord.issuerTaxId");
    const previousInvoiceNumber = _requiredText(
        previous.invoiceNumber,
        "previousRecord.invoiceNumber",
        60,
    );
    const previousIssueDate = _date(previous.issueDate, "previousRecord.issueDate");
    const previousHash = _requiredText(previous.hash, "previousRecord.hash", 64).toUpperCase();

    if (previousIssuer !== issuerTaxId ||
        !/^[A-F0-9]{64}$/.test(previousHash) ||
        (input.previousHash && String(input.previousHash).toUpperCase() !== previousHash)) {
        throw new TypeError("AEAT_XML_PREVIOUS_RECORD_CHAIN_MISMATCH");
    }

    return Object.freeze({
        previousHash,
        identity: Object.freeze({
            issuerTaxId: previousIssuer,
            invoiceNumber: previousInvoiceNumber,
            issueDate: previousIssueDate,
        }),
        xml: "<sf:RegistroAnterior>" +
            _element("IDEmisorFactura", previousIssuer) +
            _element("NumSerieFactura", previousInvoiceNumber) +
            _element("FechaExpedicionFactura", previousIssueDate) +
            _element("Huella", previousHash) +
            "</sf:RegistroAnterior>",
    });
}

function _recipientXml(recipient) {
    if (!recipient) return "";
    _assertOnlyKeys(recipient, ["legalName", "nif", "address"], "recipient");
    if (recipient.address) {
        _assertOnlyKeys(
            recipient.address,
            ["street", "cp", "city", "province"],
            "recipient.address",
        );
    }
    const legalName = _requiredText(recipient.legalName, "recipient.legalName", 120);
    const nif = _nif(recipient.nif, "recipient.nif");
    return "<sf:Destinatarios><sf:IDDestinatario>" +
        _element("NombreRazon", legalName) +
        _element("NIF", nif) +
        "</sf:IDDestinatario></sf:Destinatarios>";
}

function _buildAlta(input, declareNamespace) {
    _assertOnlyKeys(input, [
        "mode", "issuer", "systemInfo", "invoiceNumber", "issueDate",
        "invoiceType", "operationDescription", "recipient", "taxBreakdown",
        "totalTax", "totalAmount", "generatedAt", "isFirstRecord",
        "previousRecord", "previousHash",
    ], "RegistroAlta");
    _assertOnlyKeys(input.issuer, ["taxId", "legalName"], "issuer");
    if (!["VERIFACTU", "NO_VERIFACTU"].includes(input.mode)) {
        throw new TypeError("AEAT_XML_MODE_INVALID");
    }
    const issuerTaxId = _nif(input.issuer?.taxId, "issuer.taxId");
    const issuerLegalName = _requiredText(input.issuer?.legalName, "issuer.legalName", 120);
    const systemInfo = _systemInfo(input.systemInfo);
    const invoiceNumber = _requiredText(input.invoiceNumber, "invoiceNumber", 60);
    const issueDate = _date(input.issueDate, "issueDate");
    const invoiceType = _requiredText(input.invoiceType, "invoiceType", 2);
    if (!["F1", "F2"].includes(invoiceType)) {
        throw new TypeError("AEAT_XML_INVOICE_TYPE_NOT_SUPPORTED");
    }
    const operationDescription = _requiredText(
        input.operationDescription,
        "operationDescription",
        500,
    );
    if (invoiceType === "F1") {
        if (!input.recipient || !input.recipient.address) {
            throw new TypeError("AEAT_XML_F1_RECIPIENT_AND_POSTAL_CODE_REQUIRED");
        }
        const recipientPostalCode = _requiredText(
            input.recipient.address.cp,
            "recipient.address.cp",
            5,
        );
        if (!/^\d{5}$/.test(recipientPostalCode)) {
            throw new TypeError("AEAT_XML_F1_RECIPIENT_POSTAL_CODE_INVALID");
        }
    }
    const generatedAt = _dateTime(input.generatedAt);
    const chain = _chain(input, issuerTaxId);

    if (!Array.isArray(input.taxBreakdown) ||
        input.taxBreakdown.length < 1 ||
        input.taxBreakdown.length > 12) {
        throw new TypeError("AEAT_XML_TAX_BREAKDOWN_COUNT_INVALID");
    }

    let baseCents = 0;
    let taxCents = 0;
    const breakdownXml = input.taxBreakdown.map((line, index) => {
        _assertOnlyKeys(
            line,
            ["impuesto", "taxRegimeKey", "operationClassification", "taxRate", "baseAmount", "taxQuota"],
            "taxBreakdown[" + index + "]",
        );
        if (!line || line.impuesto !== "01" ||
            line.taxRegimeKey !== "01" ||
            line.operationClassification !== "S1") {
            throw new TypeError("AEAT_XML_TAX_PROFILE_NOT_SUPPORTED:" + index);
        }
        const rate = _taxRate(line.taxRate);
        const base = _requiredText(line.baseAmount, "taxBreakdown.baseAmount", 16);
        const quota = _requiredText(line.taxQuota, "taxBreakdown.taxQuota", 16);
        baseCents += _amountCents(base, "taxBreakdown.baseAmount");
        taxCents += _amountCents(quota, "taxBreakdown.taxQuota");
        return "<sf:DetalleDesglose>" +
            _element("Impuesto", "01") +
            _element("ClaveRegimen", "01") +
            _element("CalificacionOperacion", "S1") +
            _element("TipoImpositivo", rate) +
            _element("BaseImponibleOimporteNoSujeto", base) +
            _element("CuotaRepercutida", quota) +
            "</sf:DetalleDesglose>";
    }).join("");

    const totalTax = _requiredText(input.totalTax, "totalTax", 16);
    const totalAmount = _requiredText(input.totalAmount, "totalAmount", 16);
    const totalTaxCents = _amountCents(totalTax, "totalTax");
    const totalAmountCents = _amountCents(totalAmount, "totalAmount");
    if (totalTaxCents !== taxCents || totalAmountCents !== baseCents + taxCents) {
        throw new TypeError("AEAT_XML_TOTALS_DO_NOT_MATCH_TAX_BREAKDOWN");
    }

    const recordHash = computeAeatAltaHash({
        issuerTaxId,
        invoiceNumber,
        issueDate,
        invoiceType,
        totalTax,
        totalAmount,
        previousHash: chain.previousHash,
        isFirstRecord: input.isFirstRecord,
        generatedAt,
    });

    const recordXml =
        "<sf:RegistroAlta" +
        (declareNamespace ? ' xmlns:sf="' + NS_SF + '"' : "") +
        ">" +
        _element("IDVersion", "1.0") +
        "<sf:IDFactura>" +
        _element("IDEmisorFactura", issuerTaxId) +
        _element("NumSerieFactura", invoiceNumber) +
        _element("FechaExpedicionFactura", issueDate) +
        "</sf:IDFactura>" +
        _element("NombreRazonEmisor", issuerLegalName) +
        _element("TipoFactura", invoiceType) +
        _element("DescripcionOperacion", operationDescription) +
        _recipientXml(input.recipient) +
        "<sf:Desglose>" + breakdownXml + "</sf:Desglose>" +
        _element("CuotaTotal", totalTax) +
        _element("ImporteTotal", totalAmount) +
        "<sf:Encadenamiento>" + chain.xml + "</sf:Encadenamiento>" +
        _systemInfoXml(systemInfo) +
        _element("FechaHoraHusoGenRegistro", generatedAt) +
        _element("TipoHuella", "01") +
        _element("Huella", recordHash) +
        "</sf:RegistroAlta>";

    return Object.freeze({
        mode: input.mode,
        recordType: "RegistroAlta",
        xml: recordXml,
        xmlSha256: createHash("sha256").update(recordXml, "utf8").digest("hex").toUpperCase(),
        recordHash,
        chainIdentity: Object.freeze({ issuerTaxId, invoiceNumber, issueDate }),
        schemaKey: "REGISTRO_ALTA",
        schemaVersion: AEAT_SCHEMA_SET_VERSION,
        schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
    });
}

function _buildAnulacion(input, declareNamespace) {
    _assertOnlyKeys(input, [
        "mode", "issuer", "systemInfo", "canceledInvoiceNumber",
        "canceledIssueDate", "generatedAt", "isFirstRecord",
        "previousRecord", "previousHash",
    ], "RegistroAnulacion");
    _assertOnlyKeys(input.issuer, ["taxId", "legalName"], "issuer");
    if (!["VERIFACTU", "NO_VERIFACTU"].includes(input.mode)) {
        throw new TypeError("AEAT_XML_MODE_INVALID");
    }
    const issuerTaxId = _nif(input.issuer?.taxId, "issuer.taxId");
    const systemInfo = _systemInfo(input.systemInfo);
    const canceledInvoiceNumber = _requiredText(
        input.canceledInvoiceNumber,
        "canceledInvoiceNumber",
        60,
    );
    const canceledIssueDate = _date(input.canceledIssueDate, "canceledIssueDate");
    const generatedAt = _dateTime(input.generatedAt);
    const chain = _chain(input, issuerTaxId);

    const recordHash = computeAeatAnulacionHash({
        issuerTaxId,
        canceledInvoiceNumber,
        canceledIssueDate,
        previousHash: chain.previousHash,
        isFirstRecord: input.isFirstRecord,
        generatedAt,
    });

    const recordXml =
        "<sf:RegistroAnulacion" +
        (declareNamespace ? ' xmlns:sf="' + NS_SF + '"' : "") +
        ">" +
        _element("IDVersion", "1.0") +
        "<sf:IDFactura>" +
        _element("IDEmisorFacturaAnulada", issuerTaxId) +
        _element("NumSerieFacturaAnulada", canceledInvoiceNumber) +
        _element("FechaExpedicionFacturaAnulada", canceledIssueDate) +
        "</sf:IDFactura>" +
        "<sf:Encadenamiento>" + chain.xml + "</sf:Encadenamiento>" +
        _systemInfoXml(systemInfo) +
        _element("FechaHoraHusoGenRegistro", generatedAt) +
        _element("TipoHuella", "01") +
        _element("Huella", recordHash) +
        "</sf:RegistroAnulacion>";

    return Object.freeze({
        mode: input.mode,
        recordType: "RegistroAnulacion",
        xml: recordXml,
        xmlSha256: createHash("sha256").update(recordXml, "utf8").digest("hex").toUpperCase(),
        recordHash,
        chainIdentity: Object.freeze({
            issuerTaxId,
            invoiceNumber: canceledInvoiceNumber,
            issueDate: canceledIssueDate,
        }),
        schemaKey: "REGISTRO_ANULACION",
        schemaVersion: AEAT_SCHEMA_SET_VERSION,
        schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
    });
}

export function buildAeatAltaRecord(input = {}) {
    return _buildAlta(input, true);
}

export function buildAeatAnulacionRecord(input = {}) {
    return _buildAnulacion(input, true);
}

export function buildAeatRemittanceXml(input = {}) {
    _assertOnlyKeys(
        input,
        ["mode", "issuer", "systemInfo", "representative", "records"],
        "remittance",
    );
    _assertOnlyKeys(input.issuer, ["taxId", "legalName"], "issuer");
    if (input.representative) {
        _assertOnlyKeys(input.representative, ["legalName", "nif"], "representative");
    }
    if (input.mode !== "VERIFACTU") {
        throw new TypeError("AEAT_XML_BUILDER_SUPPORTS_VERIFACTU_ONLY");
    }
    const issuerTaxId = _nif(input.issuer?.taxId, "issuer.taxId");
    const issuerLegalName = _requiredText(input.issuer?.legalName, "issuer.legalName", 120);
    const systemInfo = _systemInfo(input.systemInfo);
    if (!Array.isArray(input.records) ||
        input.records.length < 1 ||
        input.records.length > 1000) {
        throw new TypeError("AEAT_XML_REMITTANCE_RECORD_COUNT_INVALID");
    }

    const builtRecords = input.records.map((record, index) => {
        if (!record || typeof record !== "object") {
            throw new TypeError("AEAT_XML_REMITTANCE_RECORD_INVALID:" + index);
        }
        if (record.recordType === "RegistroAlta") {
            _assertOnlyKeys(record, [
                "recordType", "invoiceNumber", "issueDate", "invoiceType",
                "operationDescription", "recipient", "taxBreakdown", "totalTax",
                "totalAmount", "generatedAt", "isFirstRecord", "previousRecord",
                "previousHash",
            ], "records[" + index + "]");
            const recordFields = { ...record };
            delete recordFields.recordType;
            return _buildAlta({
                mode: input.mode,
                issuer: { taxId: issuerTaxId, legalName: issuerLegalName },
                systemInfo,
                ...recordFields,
            }, false);
        }
        if (record.recordType === "RegistroAnulacion") {
            _assertOnlyKeys(record, [
                "recordType", "canceledInvoiceNumber", "canceledIssueDate",
                "generatedAt", "isFirstRecord", "previousRecord", "previousHash",
            ], "records[" + index + "]");
            const recordFields = { ...record };
            delete recordFields.recordType;
            return _buildAnulacion({
                mode: input.mode,
                issuer: { taxId: issuerTaxId, legalName: issuerLegalName },
                systemInfo,
                ...recordFields,
            }, false);
        }
        throw new TypeError("AEAT_XML_REMITTANCE_RECORD_TYPE_INVALID:" + index);
    });

    for (let index = 1; index < builtRecords.length; index += 1) {
        const previous = builtRecords[index - 1];
        const currentInput = input.records[index];
        const currentPrevious = currentInput.previousRecord;
        if (!currentPrevious ||
            currentPrevious.hash?.toUpperCase() !== previous.recordHash ||
            currentPrevious.issuerTaxId?.toUpperCase() !== previous.chainIdentity.issuerTaxId ||
            currentPrevious.invoiceNumber !== previous.chainIdentity.invoiceNumber ||
            currentPrevious.issueDate !== previous.chainIdentity.issueDate) {
            throw new TypeError("AEAT_XML_REMITTANCE_CHAIN_ORDER_INVALID:" + index);
        }
    }

    let representativeXml = "";
    if (input.representative) {
        const representativeName = _requiredText(
            input.representative.legalName,
            "representative.legalName",
            120,
        );
        const representativeNif = _nif(
            input.representative.nif,
            "representative.nif",
        );
        representativeXml = "<sf:Representante>" +
            _element("NombreRazon", representativeName) +
            _element("NIF", representativeNif) +
            "</sf:Representante>";
    }

    const xml =
        '<sfLR:RegFactuSistemaFacturacion xmlns:sfLR="' + NS_LR + '" xmlns:sf="' + NS_SF + '">' +
        "<sfLR:Cabecera>" +
        "<sf:ObligadoEmision>" +
        _element("NombreRazon", issuerLegalName) +
        _element("NIF", issuerTaxId) +
        "</sf:ObligadoEmision>" +
        representativeXml +
        "</sfLR:Cabecera>" +
        builtRecords.map((record) =>
            "<sfLR:RegistroFactura>" + record.xml + "</sfLR:RegistroFactura>"
        ).join("") +
        "</sfLR:RegFactuSistemaFacturacion>";

    assertAeatSchemaBundle({
        schemaVersion: AEAT_SCHEMA_SET_VERSION,
        schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
    });

    return Object.freeze({
        mode: input.mode,
        xml,
        payloadXmlSha256: createHash("sha256").update(xml, "utf8").digest("hex").toUpperCase(),
        recordCount: builtRecords.length,
        recordHashes: Object.freeze(builtRecords.map((record) => record.recordHash)),
        schemaKey: "REG_FACTU",
        schemaVersion: AEAT_SCHEMA_SET_VERSION,
        schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
    });
}
