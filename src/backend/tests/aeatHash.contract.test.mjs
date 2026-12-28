import test from "node:test";
import assert from "node:assert/strict";

import {
    AEAT_HASH_SPEC_VERSION,
    buildAeatAltaHashInput,
    computeAeatAltaHash,
    buildAeatAnulacionHashInput,
    computeAeatAnulacionHash,
} from "backend/aeatHash.js";

test("AEAT-HASH-01 matches official v0.1.2 first RegistroAlta vector", () => {
    const fields = {
        issuerTaxId: "89890001K",
        invoiceNumber: "12345678/G33",
        issueDate: "01-01-2024",
        invoiceType: "F1",
        totalTax: "12.35",
        totalAmount: "123.45",
        previousHash: "",
        isFirstRecord: true,
        generatedAt: "2024-01-01T19:20:30+01:00",
    };

    assert.equal(AEAT_HASH_SPEC_VERSION, "0.1.2");
    assert.equal(
        buildAeatAltaHashInput(fields),
        "IDEmisorFactura=89890001K&NumSerieFactura=12345678/G33&FechaExpedicionFactura=01-01-2024&TipoFactura=F1&CuotaTotal=12.35&ImporteTotal=123.45&Huella=&FechaHoraHusoGenRegistro=2024-01-01T19:20:30+01:00"
    );
    assert.equal(
        computeAeatAltaHash(fields),
        "3C464DAF61ACB827C65FDA19F352A4E3BDC2C640E9E9FC4CC058073F38F12F60"
    );
});

test("AEAT-HASH-02 matches official v0.1.2 chained RegistroAlta vector", () => {
    assert.equal(
        computeAeatAltaHash({
            issuerTaxId: "89890001K",
            invoiceNumber: "12345679/G34",
            issueDate: "01-01-2024",
            invoiceType: "F1",
            totalTax: "12.35",
            totalAmount: "123.45",
            previousHash: "3C464DAF61ACB827C65FDA19F352A4E3BDC2C640E9E9FC4CC058073F38F12F60",
            isFirstRecord: false,
            generatedAt: "2024-01-01T19:20:35+01:00",
        }),
        "F7B94CFD8924EDFF273501B01EE5153E4CE8F259766F88CF6ACB8935802A2B97"
    );
});

test("AEAT-HASH-03 matches official v0.1.2 RegistroAnulacion vector", () => {
    assert.equal(
        computeAeatAnulacionHash({
            issuerTaxId: "89890001K",
            canceledInvoiceNumber: "12345679/G34",
            canceledIssueDate: "01-01-2024",
            previousHash: "F7B94CFD8924EDFF273501B01EE5153E4CE8F259766F88CF6ACB8935802A2B97",
            isFirstRecord: false,
            generatedAt: "2024-01-01T19:20:40+01:00",
        }),
        "177547C0D57AC74748561D054A9CEC14B4C4EA23D1BEFD6F2E69E3A388F90C68"
    );
});

test("AEAT-HASH-04 normalizes one/two decimal lexical equivalents and trims values", () => {
    const base = {
        issuerTaxId: " 89890001K ",
        invoiceNumber: "12345678/G33",
        issueDate: "01-01-2024",
        invoiceType: "F1",
        totalTax: "12.35",
        previousHash: "",
        isFirstRecord: true,
        generatedAt: "2024-01-01T19:20:30+01:00",
    };
    const oneDecimal = computeAeatAltaHash({ ...base, totalAmount: "123.1" });
    const twoDecimals = computeAeatAltaHash({ ...base, totalAmount: "123.10" });
    assert.equal(oneDecimal, twoDecimals);
});

test("AEAT-HASH-05 rejects missing fields, invalid amounts and invalid previous hashes", () => {
    assert.throws(() => buildAeatAltaHashInput({}), /AEAT_HASH_FIRST_RECORD_FLAG_REQUIRED/);
    assert.throws(() => buildAeatAltaHashInput({
        issuerTaxId: "89890001K",
        invoiceNumber: "1",
        issueDate: "01-01-2024",
        invoiceType: "F1",
        totalTax: "1,25",
        totalAmount: "2.00",
        previousHash: "",
        isFirstRecord: true,
        generatedAt: "2024-01-01T19:20:30+01:00",
    }), /AEAT_HASH_AMOUNT_INVALID/);
    assert.throws(() => buildAeatAltaHashInput({
        issuerTaxId: "89890001K",
        invoiceNumber: "1",
        issueDate: "01-01-2024",
        invoiceType: "F1",
        totalTax: "1.25",
        totalAmount: "2.00",
        previousHash: "",
        isFirstRecord: false,
        generatedAt: "2024-01-01T19:20:30+01:00",
    }), /AEAT_HASH_PREVIOUS_HASH_INVALID/);
});


test("AEAT-HASH-06 builds RegistroEvento input in official field order", async () => {
    const {
        buildAeatEventoHashInput,
        computeAeatEventoHash,
    } = await import("backend/aeatHash.js");
    const fields = {
        systemInfoNif: "89890001K",
        systemInfoOtherId: "",
        softwareId: "MM",
        softwareVersion: "1.0",
        installationNumber: "QA-001",
        issuerTaxId: "89890001K",
        eventType: "01",
        previousEventHash: "",
        isFirstEvent: true,
        generatedAt: "2026-12-08T03:00:00+01:00",
    };
    assert.equal(
        buildAeatEventoHashInput(fields),
        "NIF=89890001K&ID=&IdSistemaInformatico=MM&Version=1.0&NumeroInstalacion=QA-001&NIF=89890001K&TipoEvento=01&HuellaEvento=&FechaHoraHusoGenEvento=2026-12-08T03:00:00+01:00",
    );
    assert.equal(
        computeAeatEventoHash(fields),
        "66D5ED2EEF74B38D007B9EE8A4215396DDF3343F43B8CB438A7B6A52428E344B",
    );
});

test("AEAT-HASH-07 requires exactly one system identity NIF or IDOtro/ID", async () => {
    const { buildAeatEventoHashInput } = await import("backend/aeatHash.js");
    const base = {
        softwareId: "MM",
        softwareVersion: "1.0",
        installationNumber: "QA-001",
        issuerTaxId: "89890001K",
        eventType: "01",
        previousEventHash: "",
        isFirstEvent: true,
        generatedAt: "2026-12-08T03:00:00+01:00",
    };
    assert.throws(
        () => buildAeatEventoHashInput({ ...base }),
        /AEAT_HASH_EVENT_SYSTEM_ID_EXCLUSIVE/,
    );
    assert.throws(
        () => buildAeatEventoHashInput({
            ...base,
            systemInfoNif: "89890001K",
            systemInfoOtherId: "ID-OTHER",
        }),
        /AEAT_HASH_EVENT_SYSTEM_ID_EXCLUSIVE/,
    );
    assert.doesNotThrow(
        () => buildAeatEventoHashInput({
            ...base,
            systemInfoOtherId: "ID-OTHER",
        }),
    );
});

test("AEAT-HASH-08 normalizes ISO issue dates to the official DD-MM-YYYY hash input", () => {
    const alta = {
        issuerTaxId: "89890001K",
        invoiceNumber: "MM-2026-001",
        issueDate: "2026-12-28",
        invoiceType: "F1",
        totalTax: "0",
        totalAmount: "0",
        previousHash: "",
        isFirstRecord: true,
        generatedAt: "2026-12-28T09:00:00+01:00",
    };
    assert.match(
        buildAeatAltaHashInput(alta),
        /FechaExpedicionFactura=28-12-2026/
    );
    assert.equal(
        computeAeatAltaHash(alta),
        computeAeatAltaHash({ ...alta, issueDate: "28-12-2026" })
    );

    const anulacion = {
        issuerTaxId: "89890001K",
        canceledInvoiceNumber: "MM-2026-001",
        canceledIssueDate: "2026-12-28",
        previousHash: "",
        isFirstRecord: true,
        generatedAt: "2026-12-28T09:00:00+01:00",
    };
    assert.match(
        buildAeatAnulacionHashInput(anulacion),
        /FechaExpedicionFacturaAnulada=28-12-2026/
    );
    assert.equal(
        computeAeatAnulacionHash(anulacion),
        computeAeatAnulacionHash({ ...anulacion, canceledIssueDate: "28-12-2026" })
    );
});

test("AEAT-HASH-09 rejects impossible dates and unsupported date formats", () => {
    const alta = {
        issuerTaxId: "89890001K",
        invoiceNumber: "MM-2026-001",
        issueDate: "2026-02-29",
        invoiceType: "F1",
        totalTax: "0",
        totalAmount: "0",
        previousHash: "",
        isFirstRecord: true,
        generatedAt: "2026-12-28T09:00:00+01:00",
    };
    assert.throws(() => buildAeatAltaHashInput(alta), /AEAT_HASH_DATE_INVALID:issueDate/);
    assert.throws(
        () => buildAeatAltaHashInput({ ...alta, issueDate: "2026/12/28" }),
        /AEAT_HASH_DATE_INVALID:issueDate/
    );
    assert.doesNotThrow(() =>
        buildAeatAltaHashInput({ ...alta, issueDate: "2024-02-29" })
    );
});
