import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
    buildAeatAltaRecord,
    buildAeatAnulacionRecord,
    buildAeatRemittanceXml,
} from "../aeatXml.js";

const issuer = {
    taxId: "89890001K",
    legalName: "MARIANMADRID QA",
};
const systemInfo = {
    legalName: "MARIANMADRID QA",
    nif: "89890001K",
    softwareName: "MARIANMADRIDZ QA SIF",
    softwareId: "MM",
    version: "0.1.0-qa",
    installationNumber: "QA-001",
    soloVerifactu: "S",
    multiOT: "N",
    multipleOT: "N",
};
const altaInput = {
    mode: "VERIFACTU",
    issuer,
    systemInfo,
    invoiceNumber: "PRUEBA-20261208-0000001",
    issueDate: "08-12-2026",
    invoiceType: "F1",
    operationDescription: "PRUEBA SINTETICA NO FISCAL",
    recipient: {
        legalName: "CLIENTE QA",
        nif: "B12345678",
        address: { street: "CALLE QA 1", cp: "28001", city: "MADRID", province: "MADRID" },
    },
    taxBreakdown: [{
        impuesto: "01",
        taxRegimeKey: "01",
        operationClassification: "S1",
        taxRate: "10.00",
        baseAmount: "100.00",
        taxQuota: "10.00",
    }],
    totalTax: "10.00",
    totalAmount: "110.00",
    generatedAt: "2026-12-08T03:00:00+01:00",
    isFirstRecord: true,
    previousRecord: null,
};

test("AEAT-XML-01 builds deterministic RegistroAlta XML and hash", () => {
    const result = buildAeatAltaRecord(altaInput);
    assert.equal(result.recordType, "RegistroAlta");
    assert.match(result.xml, /<sf:IDVersion>1\.0<\/sf:IDVersion>/);
    assert.match(result.xml, /<sf:TipoHuella>01<\/sf:TipoHuella>/);
    assert.match(result.xml, /<sf:PrimerRegistro>S<\/sf:PrimerRegistro>/);
    assert.match(result.xml, new RegExp("<sf:Huella>" + result.recordHash + "<\\/sf:Huella>"));
    assert.equal(result.schemaKey, "REGISTRO_ALTA");
    assert.equal(result.xmlSha256.length, 64);
});

test("AEAT-XML-02 builds RegistroAnulacion with chained hash", () => {
    const alta = buildAeatAltaRecord(altaInput);
    const result = buildAeatAnulacionRecord({
        mode: "VERIFACTU",
        issuer,
        systemInfo,
        canceledInvoiceNumber: altaInput.invoiceNumber,
        canceledIssueDate: altaInput.issueDate,
        generatedAt: "2026-12-08T03:01:00+01:00",
        isFirstRecord: false,
        previousRecord: {
            issuerTaxId: issuer.taxId,
            invoiceNumber: altaInput.invoiceNumber,
            issueDate: altaInput.issueDate,
            hash: alta.recordHash,
        },
    });
    assert.equal(result.recordType, "RegistroAnulacion");
    assert.match(result.xml, /<sf:IDEmisorFacturaAnulada>89890001K<\/sf:IDEmisorFacturaAnulada>/);
    assert.match(result.xml, new RegExp("<sf:Huella>" + result.recordHash + "<\\/sf:Huella>"));
    assert.equal(result.schemaKey, "REGISTRO_ANULACION");
});

test("AEAT-XML-03 builds a two-record remittance with linked chain", () => {
    const alta = buildAeatAltaRecord(altaInput);
    const remittance = buildAeatRemittanceXml({
        mode: "VERIFACTU",
        issuer,
        systemInfo,
        records: [
            {
                recordType: "RegistroAlta",
                invoiceNumber: altaInput.invoiceNumber,
                issueDate: altaInput.issueDate,
                invoiceType: altaInput.invoiceType,
                operationDescription: altaInput.operationDescription,
                recipient: altaInput.recipient,
                taxBreakdown: altaInput.taxBreakdown,
                totalTax: altaInput.totalTax,
                totalAmount: altaInput.totalAmount,
                generatedAt: altaInput.generatedAt,
                isFirstRecord: altaInput.isFirstRecord,
                previousRecord: altaInput.previousRecord,
            },
            {
                recordType: "RegistroAnulacion",
                canceledInvoiceNumber: altaInput.invoiceNumber,
                canceledIssueDate: altaInput.issueDate,
                generatedAt: "2026-12-08T03:01:00+01:00",
                isFirstRecord: false,
                previousRecord: {
                    issuerTaxId: issuer.taxId,
                    invoiceNumber: altaInput.invoiceNumber,
                    issueDate: altaInput.issueDate,
                    hash: alta.recordHash,
                },
            },
        ],
    });
    assert.equal(remittance.recordCount, 2);
    assert.equal(remittance.recordHashes.length, 2);
    assert.equal(remittance.schemaKey, "REG_FACTU");
    assert.match(remittance.xml, /<sfLR:RegFactuSistemaFacturacion/);
    assert.match(remittance.xml, /<sfLR:RegistroFactura>/);
    assert.equal(remittance.payloadXmlSha256.length, 64);
});

test("AEAT-XML-04 rejects unsupported fiscal profiles and modes", () => {
    const noVerifactuAlta = buildAeatAltaRecord({
        ...altaInput,
        mode: "NO_VERIFACTU",
    });
    assert.equal(noVerifactuAlta.mode, "NO_VERIFACTU");
    const noVerifactuAnulacion = buildAeatAnulacionRecord({
        mode: "NO_VERIFACTU",
        issuer: altaInput.issuer,
        systemInfo: altaInput.systemInfo,
        canceledInvoiceNumber: "F-2026-001",
        canceledIssueDate: "08-12-2026",
        generatedAt: altaInput.generatedAt,
        isFirstRecord: true,
        previousRecord: null,
    });
    assert.equal(noVerifactuAnulacion.mode, "NO_VERIFACTU");
    assert.throws(
        () => buildAeatAltaRecord({ ...altaInput, mode: "UNKNOWN" }),
        /AEAT_XML_MODE_INVALID/,
    );
    assert.throws(
        () => buildAeatAltaRecord({ ...altaInput, invoiceType: "R1" }),
        /AEAT_XML_INVOICE_TYPE_NOT_SUPPORTED/,
    );
    assert.throws(
        () => buildAeatAltaRecord({
            ...altaInput,
            taxBreakdown: [{
                ...altaInput.taxBreakdown[0],
                operationClassification: "S2",
            }],
        }),
        /AEAT_XML_TAX_PROFILE_NOT_SUPPORTED/,
    );
});

test("AEAT-XML-05 rejects totals that do not reconcile with tax breakdown", () => {
    assert.throws(
        () => buildAeatAltaRecord({ ...altaInput, totalAmount: "111.00" }),
        /AEAT_XML_TOTALS_DO_NOT_MATCH_TAX_BREAKDOWN/,
    );
    assert.throws(
        () => buildAeatAltaRecord({
            ...altaInput,
            taxBreakdown: [{ ...altaInput.taxBreakdown[0], baseAmount: "100.001" }],
        }),
        /AEAT_XML_AMOUNT_FORMAT_INVALID/,
    );
});

test("AEAT-XML-06 rejects broken chain and invalid timezone", () => {
    assert.throws(
        () => buildAeatAltaRecord({
            ...altaInput,
            isFirstRecord: false,
            previousRecord: null,
        }),
        /AEAT_XML_PREVIOUS_RECORD_REQUIRED/,
    );
    assert.throws(
        () => buildAeatAltaRecord({ ...altaInput, generatedAt: "2026-12-08T03:00:00" }),
        /AEAT_XML_DATETIME_WITH_TIMEZONE_REQUIRED/,
    );
});

test("AEAT-XML-07 rejects batches over AEAT's 1,000 record limit", () => {
    assert.throws(
        () => buildAeatRemittanceXml({
            mode: "VERIFACTU",
            issuer,
            systemInfo,
            records: Array.from({ length: 1001 }, () => ({
                recordType: "RegistroAlta",
                invoiceNumber: altaInput.invoiceNumber,
                issueDate: altaInput.issueDate,
                invoiceType: altaInput.invoiceType,
                operationDescription: altaInput.operationDescription,
                recipient: altaInput.recipient,
                taxBreakdown: altaInput.taxBreakdown,
                totalTax: altaInput.totalTax,
                totalAmount: altaInput.totalAmount,
                generatedAt: altaInput.generatedAt,
                isFirstRecord: altaInput.isFirstRecord,
                previousRecord: altaInput.previousRecord,
            })),
        }),
        /AEAT_XML_REMITTANCE_RECORD_COUNT_INVALID/,
    );
});

test("AEAT-XML-08 builder output matches immutable synthetic fixtures", () => {
    const alta = buildAeatAltaRecord(altaInput);
    const anulacion = buildAeatAnulacionRecord({
        mode: "VERIFACTU",
        issuer,
        systemInfo,
        canceledInvoiceNumber: altaInput.invoiceNumber,
        canceledIssueDate: altaInput.issueDate,
        generatedAt: "2026-12-08T03:01:00+01:00",
        isFirstRecord: false,
        previousRecord: {
            issuerTaxId: issuer.taxId,
            invoiceNumber: altaInput.invoiceNumber,
            issueDate: altaInput.issueDate,
            hash: alta.recordHash,
        },
    });
    const remittance = buildAeatRemittanceXml({
        mode: "VERIFACTU",
        issuer,
        systemInfo,
        records: [
            {
                recordType: "RegistroAlta",
                invoiceNumber: altaInput.invoiceNumber,
                issueDate: altaInput.issueDate,
                invoiceType: altaInput.invoiceType,
                operationDescription: altaInput.operationDescription,
                recipient: altaInput.recipient,
                taxBreakdown: altaInput.taxBreakdown,
                totalTax: altaInput.totalTax,
                totalAmount: altaInput.totalAmount,
                generatedAt: altaInput.generatedAt,
                isFirstRecord: true,
                previousRecord: null,
            },
            {
                recordType: "RegistroAnulacion",
                canceledInvoiceNumber: altaInput.invoiceNumber,
                canceledIssueDate: altaInput.issueDate,
                generatedAt: "2026-12-08T03:01:00+01:00",
                isFirstRecord: false,
                previousRecord: {
                    issuerTaxId: issuer.taxId,
                    invoiceNumber: altaInput.invoiceNumber,
                    issueDate: altaInput.issueDate,
                    hash: alta.recordHash,
                },
            },
        ],
    });
    const fixtureBase = new URL(
        "../../../docs/integraciones/aeat-artifacts/2026-12-08/fixtures/",
        import.meta.url,
    );
    assert.equal(
        alta.xml + "\n",
        readFileSync(new URL("RegistroAlta-PRUEBA-QA.xml", fixtureBase), "utf8"),
    );
    assert.equal(
        anulacion.xml + "\n",
        readFileSync(new URL("RegistroAnulacion-PRUEBA-QA.xml", fixtureBase), "utf8"),
    );
    assert.equal(
        remittance.xml + "\n",
        readFileSync(new URL("RegFactuSistemaFacturacion-PRUEBA-QA.xml", fixtureBase), "utf8"),
    );
});
