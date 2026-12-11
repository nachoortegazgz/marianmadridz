import test from "node:test";
import assert from "node:assert/strict";
import { resolveAeatMadridIssueDate, resolveAeatTpvInvoiceType } from "../aeatTpvEmissionCore.js";

test("AEAT TPV selects F2 at the 3,000 EUR threshold without a recipient", () => {
    assert.deepEqual(resolveAeatTpvInvoiceType({ totalMinor: 300000 }), {
        status: "READY",
        invoiceType: "F2",
    });
});

test("AEAT TPV requires F1 recipient above 3,000 EUR", () => {
    assert.deepEqual(resolveAeatTpvInvoiceType({ totalMinor: 300001 }), {
        status: "DEFERRED",
        code: "AEAT_RECIPIENT_REQUIRED_F1",
    });
});

test("AEAT TPV selects F1 when a recipient is supplied", () => {
    assert.deepEqual(resolveAeatTpvInvoiceType({
        totalMinor: 10000,
        fiscalRecipient: { taxId: "12345678Z", legalName: "Cliente" },
    }), { status: "READY", invoiceType: "F1" });
});

test("AEAT issue date uses Europe/Madrid calendar date across UTC boundary", () => {
    assert.deepEqual(resolveAeatMadridIssueDate("2026-12-10T23:30:00.000Z"), {
        status: "READY",
        issueDate: "11-12-2026",
        seriesYear: 2026,
    });
});

test("AEAT issue date rejects missing or invalid confirmation timestamp", () => {
    assert.equal(resolveAeatMadridIssueDate(null).code, "AEAT_CONFIRMED_AT_INVALID");
    assert.equal(resolveAeatMadridIssueDate("not-a-date").status, "DEFERRED");
});
