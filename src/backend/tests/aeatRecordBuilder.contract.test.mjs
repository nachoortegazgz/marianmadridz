import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

import {
    buildAeatAltaRecordXml,
    buildAeatAnulacionRecordXml,
    buildAeatLocalRemittanceXml,
} from "../aeatRecordBuilder.js";

const issuer = {
    taxId: "B00000001",
    legalName: "PRUEBA - OBLIGADO EMISOR",
};
const systemInfo = {
    producerLegalName: "PRUEBA - PRODUCTOR SIF",
    producerTaxId: "B00000001",
    softwareName: "PRUEBA MM SIF",
    softwareId: "MM",
    version: "PRUEBA-0.0.0",
    installationNumber: "PRUEBA-INSTALACION-001",
    verifactuOnlyUse: "N",
    multiTaxpayerUse: "N",
    multipleTaxpayersIndicator: "N",
};
const generatedAt = "2026-12-08T12:00:00+01:00";
const chainFirst = { isFirstRecord: true, previous: null };

function altaInput(type = "F1") {
    return {
        environment: "LOCAL_FIXTURE",
        fixtureClass: "PRUEBA_ONLY",
        issuer,
        invoice: {
            number: "PRUEBA-SERIE-0001",
            issueDate: "08-12-2026",
            type,
            description: "PRUEBA - SERVICIO DE PELUQUERIA",
            totalTax: "21.00",
            totalAmount: "121.00",
            operationDate: "08-12-2026",
        },
        recipient: type === "F1"
            ? { legalName: "PRUEBA - CLIENTE", taxId: "C00000001" }
            : null,
        systemInfo,
        chain: chainFirst,
        breakdown: [{
            taxCode: "01",
            regimeKey: "01",
            classification: "S1",
            taxRate: "21.00",
            taxableBase: "100.00",
            taxQuota: "21.00",
        }],
        generatedAt,
    };
}

test("AEAT-XML-01 builds deterministic local-only RegistroAlta F1 XML", () => {
    const first = buildAeatAltaRecordXml(altaInput("F1"));
    const second = buildAeatAltaRecordXml(altaInput("F1"));
    assert.equal(first.xml, second.xml);
    assert.equal(first.recordType, "RegistroAlta");
    assert.equal(first.environment, "LOCAL_FIXTURE");
    assert.equal(first.fixtureClass, "PRUEBA_ONLY");
    assert.equal(first.submissionAllowed, false);
    const remittance = buildAeatLocalRemittanceXml({ issuer, records: [first] });
    const goldenXml = readFileSync(
        new URL("../../../services/aeat_validator/tests/fixtures/aeat-reg-factu-prueba.xml", import.meta.url),
        "utf8",
    );
    assert.equal(remittance.xml, goldenXml);
    assert.match(first.xml, /<sf:TipoFactura>F1<\/sf:TipoFactura>/);
    assert.match(first.xml, /<sf:IDDestinatario>/);
    assert.match(first.xml, /<sf:Huella>[A-F0-9]{64}<\/sf:Huella>/);
    assert.match(first.xml, /PRUEBA - SERVICIO DE PELUQUERIA/);
});

test("AEAT-XML-02 builds F2 without inventing a recipient", () => {
    const result = buildAeatAltaRecordXml(altaInput("F2"));
    assert.match(result.xml, /<sf:TipoFactura>F2<\/sf:TipoFactura>/);
    assert.doesNotMatch(result.xml, /<sf:Destinatarios>/);
    assert.equal(result.submissionAllowed, false);
});

test("AEAT-XML-03 builds an append-chain RegistroAnulacion using AEAT hash", () => {
    const alta = buildAeatAltaRecordXml(altaInput("F1"));
    const anulacion = buildAeatAnulacionRecordXml({
        environment: "LOCAL_FIXTURE",
        fixtureClass: "PRUEBA_ONLY",
        issuer,
        canceledInvoice: {
            number: "PRUEBA-SERIE-0001",
            issueDate: "08-12-2026",
        },
        systemInfo,
        chain: {
            isFirstRecord: false,
            previous: {
                issuerTaxId: issuer.taxId,
                invoiceNumber: "PRUEBA-SERIE-0001",
                issueDate: "08-12-2026",
                hash: alta.recordHash,
            },
        },
        generatedAt: "2026-12-08T12:01:00+01:00",
    });
    assert.match(anulacion.xml, /<sf:RegistroAnterior>/);
    assert.match(anulacion.xml, new RegExp(alta.recordHash));
    assert.match(anulacion.xml, /<sf:IDEmisorFacturaAnulada>B00000001/);
    assert.equal(anulacion.submissionAllowed, false);
});

test("AEAT-XML-04 wraps only PRUEBA_ONLY records in TikeV1.0 remittance root", () => {
    const alta = buildAeatAltaRecordXml(altaInput("F2"));
    const result = buildAeatLocalRemittanceXml({ issuer, records: [alta] });
    assert.equal(result.recordCount, 1);
    assert.equal(result.submissionAllowed, false);
    assert.match(result.xml, /RegFactuSistemaFacturacion/);
    assert.match(result.xml, /<sfLR:Cabecera>/);
    assert.match(result.xml, /<sfLR:RegistroFactura>/);
    assert.match(result.xml, /<sf:ObligadoEmision>/);
});

test("AEAT-XML-05 rejects unknown fields, incomplete chain and non-fixture environments", () => {
    assert.throws(
        () => buildAeatAltaRecordXml({ ...altaInput(), taxOverride: "123" }),
        /AEAT_RECORD_FIELD_UNKNOWN/,
    );
    assert.throws(
        () => buildAeatAltaRecordXml({
            ...altaInput(),
            chain: { isFirstRecord: false, previous: null },
        }),
        /AEAT_HASH_PREVIOUS_HASH_INVALID|AEAT_RECORD_OBJECT_REQUIRED/,
    );
    assert.throws(
        () => buildAeatAltaRecordXml({
            ...altaInput(),
            environment: "TEST_EXTERNAL",
        }),
        /AEAT_RECORD_ONLY_LOCAL_PRUEBA_FIXTURE/,
    );
});

test("AEAT-XML-06 escapes XML metacharacters and rejects malformed fiscal values", () => {
    const result = buildAeatAltaRecordXml({
        ...altaInput("F2"),
        invoice: {
            ...altaInput("F2").invoice,
            description: "PRUEBA A & B <servicio>",
        },
    });
    assert.match(result.xml, /PRUEBA A &amp; B &lt;servicio&gt;/);
    assert.throws(
        () => buildAeatAltaRecordXml({
            ...altaInput("F2"),
            invoice: { ...altaInput("F2").invoice, issueDate: "31-02-2026" },
        }),
        /AEAT_RECORD_DATE_INVALID/,
    );
    assert.throws(
        () => buildAeatAltaRecordXml({
            ...altaInput("F2"),
            systemInfo: { ...systemInfo, softwareId: "M" },
        }),
        /AEAT_RECORD_SIF_ID_INVALID/,
    );
});

test("AEAT-XML-04 builds R5 rectification for an original F2", () => {
    const input = altaInput("F2");
    input.invoice.type = "R5";
    input.rectification = { type: "I", originalInvoice: { issuerTaxId: issuer.taxId, invoiceNumber: "PRUEBA-F2-0001", issueDate: "07-12-2026", type: "F2" } };
    const result = buildAeatAltaRecordXml(input);
    assert.match(result.xml, /<sf:TipoFactura>R5<\/sf:TipoFactura>/);
    assert.match(result.xml, /<sf:TipoRectificativa>I<\/sf:TipoRectificativa>/);
    assert.match(result.xml, /<sf:NumSerieFactura>PRUEBA-F2-0001<\/sf:NumSerieFactura>/);
    assert.doesNotMatch(result.xml, /<sf:Destinatarios>/);
});
test("AEAT-XML-05 builds R1 rectification for an original F1 and requires recipient", () => {
    const input = altaInput("F1");
    input.invoice.type = "R1";
    input.rectification = { type: "I", originalInvoice: { issuerTaxId: issuer.taxId, invoiceNumber: "PRUEBA-F1-0001", issueDate: "07-12-2026", type: "F1" } };
    const result = buildAeatAltaRecordXml(input);
    assert.match(result.xml, /<sf:TipoFactura>R1<\/sf:TipoFactura>/);
    assert.match(result.xml, /<sf:TipoRectificativa>I<\/sf:TipoRectificativa>/);
    assert.match(result.xml, /<sf:NumSerieFactura>PRUEBA-F1-0001<\/sf:NumSerieFactura>/);
    input.recipient = null;
    assert.throws(() => buildAeatAltaRecordXml(input), /RECTIFICATION_RECIPIENT_REQUIRED/);
});

test("AEAT-XML-06 rejects a rectification whose original invoice type does not match R1/R5", () => {
    const input = altaInput("F2");
    input.invoice.type = "R5";
    input.rectification = {
        type: "I",
        originalInvoice: { issuerTaxId: issuer.taxId, invoiceNumber: "PRUEBA-F1-0001", issueDate: "07-12-2026", type: "F1" },
    };
    assert.throws(() => buildAeatAltaRecordXml(input), /RECTIFICATION_ORIGINAL_TYPE_MISMATCH/);
});
