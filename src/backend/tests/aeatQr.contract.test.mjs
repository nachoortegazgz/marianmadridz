import test from "node:test";
import assert from "node:assert/strict";

import { buildAeatQrUrl, buildVerifactuQrUrl } from "../aeatQr.js";

test("VERIFACTU-QR-01 builds the AEAT external-test URL from canonical invoice data", () => {
    const url = new URL(buildVerifactuQrUrl({
        issuerTaxId: " b12345674 ",
        invoiceNumber: "FAC/2026&001",
        issueDate: "2026-12-02",
        totalAmount: 21,
    }));

    assert.equal(url.origin, "https://prewww2.aeat.es");
    assert.equal(url.pathname, "/wlpl/TIKE-CONT/ValidarQR");
    assert.deepEqual([...url.searchParams.entries()], [
        ["nif", "B12345674"],
        ["numserie", "FAC/2026&001"],
        ["fecha", "02-12-2026"],
        ["importe", "21.00"],
    ]);

    const maximumLengthInvoiceNumber = "F".repeat(60);
    const maxLengthUrl = new URL(buildVerifactuQrUrl({
        issuerTaxId: "B12345674",
        invoiceNumber: maximumLengthInvoiceNumber,
        issueDate: "2026-12-02",
        totalAmount: 21,
    }));
    assert.equal(maxLengthUrl.searchParams.get("numserie"), maximumLengthInvoiceNumber);
});

test("VERIFACTU-QR-02 rejects invalid dates, NIF length, missing identifiers and invalid amounts", () => {
    const valid = {
        issuerTaxId: "B12345674",
        invoiceNumber: "FAC-1",
        issueDate: "2026-12-02",
        totalAmount: 21,
    };

    for (const invalid of [
        { ...valid, issueDate: "2026-02-29" },
        { ...valid, issuerTaxId: " " },
        { ...valid, issuerTaxId: "B1234567" },
        { ...valid, issuerTaxId: "B1234!674" },
        { ...valid, invoiceNumber: "" },
        { ...valid, invoiceNumber: "F".repeat(61) },
        { ...valid, invoiceNumber: "FACTURA-" + String.fromCharCode(241) },
        { ...valid, totalAmount: -0.01 },
        { ...valid, totalAmount: Number.NaN },
        { ...valid, totalAmount: "21.00" },
        null,
    ]) {
        assert.throws(
            () => buildVerifactuQrUrl(invalid),
            { message: "FISCAL_QR_INPUT_INVALID" },
        );
    }
});

test("VERIFACTU-QR-03 supports leap-day dates and exact euro cents", () => {
    const url = new URL(buildVerifactuQrUrl({
        issuerTaxId: "B12345674",
        invoiceNumber: "FAC-2024-1",
        issueDate: "2024-02-29",
        totalAmount: 18.15,
    }));

    assert.equal(url.searchParams.get("fecha"), "29-02-2024");
    assert.equal(url.searchParams.get("importe"), "18.15");
    assert.throws(
        () => buildVerifactuQrUrl({
            issuerTaxId: "B12345674",
            invoiceNumber: "FAC-ROUNDING-1",
            issueDate: "2024-02-29",
            totalAmount: 18.155,
        }),
        /FISCAL_QR_INPUT_INVALID/,
    );
});

test("VERIFACTU-QR-04 selects the NO_VERIFACTU endpoint only when explicitly requested", () => {
    const url = new URL(buildAeatQrUrl({
        mode: "NO_VERIFACTU",
        issuerTaxId: "B12345674",
        invoiceNumber: "FAC-1",
        issueDate: "2026-12-02",
        totalAmount: 21,
    }));
    assert.equal(url.origin, "https://prewww2.aeat.es");
    assert.equal(url.pathname, "/wlpl/TIKE-CONT/ValidarQRNoVerifactu");
});

test("VERIFACTU-QR-05 production URL generation remains disabled", () => {
    assert.throws(
        () => buildAeatQrUrl({
            environment: "PRODUCTION",
            issuerTaxId: "B12345674",
            invoiceNumber: "FAC-1",
            issueDate: "2026-12-02",
            totalAmount: 21,
        }),
        /FISCAL_QR_PRODUCTION_DISABLED/,
    );
});
