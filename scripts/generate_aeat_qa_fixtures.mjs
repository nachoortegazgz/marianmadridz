// Reproducible, synthetic-only fixtures for offline AEAT XSD validation.
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

import {
    buildAeatAltaRecord,
    buildAeatAnulacionRecord,
    buildAeatRemittanceXml,
} from "backend/aeatXml.js";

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
const alta = buildAeatAltaRecord(altaInput);
const anulacionInput = {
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
};
const anulacion = buildAeatAnulacionRecord(anulacionInput);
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
            generatedAt: anulacionInput.generatedAt,
            isFirstRecord: false,
            previousRecord: anulacionInput.previousRecord,
        },
    ],
});

const directory = "docs/integraciones/aeat-artifacts/2026-12-08/fixtures";
await mkdir(directory, { recursive: true });
const files = {
    "RegistroAlta-PRUEBA-QA.xml": alta.xml,
    "RegistroAnulacion-PRUEBA-QA.xml": anulacion.xml,
    "RegFactuSistemaFacturacion-PRUEBA-QA.xml": remittance.xml,
};
const manifest = {
    synthetic: true,
    productionEligible: false,
    recordPrefix: "PRUEBA-",
    purpose: "Offline XSD integration fixtures only; never submit to AEAT or use as business data.",
    schemaVersion: alta.schemaVersion,
    schemaDigestSha256: alta.schemaDigestSha256,
    files: {},
};
for (const [name, xml] of Object.entries(files)) {
    await writeFile(directory + "/" + name, xml + "\n", "utf8");
    manifest.files[name] = {
        sha256: createHash("sha256").update(xml + "\n", "utf8").digest("hex").toUpperCase(),
        bytes: Buffer.byteLength(xml + "\n", "utf8"),
    };
}
await writeFile(directory + "/manifest.json", JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ status: "GENERATED", files: Object.keys(files), recordHashes: [alta.recordHash, anulacion.recordHash] }));
