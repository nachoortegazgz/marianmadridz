import test from "node:test";
import assert from "node:assert/strict";
import { _roundMoney, _readPositiveAmount } from "public/mmUtils";

test("MONEY-01 rounds finite numeric amounts using the canonical currency precision", () => {
    assert.equal(_roundMoney(12.345), 12.35);
    assert.equal(_roundMoney("12.34"), 12.34);
    assert.equal(_roundMoney(-12.345), -12.34);
    assert.equal(_roundMoney(12), 12);
});

test("MONEY-02 rejects invalid values instead of silently converting them to zero", () => {
    for (const value of [
        null,
        undefined,
        "",
        "   ",
        "not-a-number",
        NaN,
        Infinity,
        -Infinity,
        true,
        false,
        {},
        [],
    ]) {
        assert.throws(
            () => _roundMoney(value),
            { code: "INVALID_MONEY_AMOUNT" },
            "expected invalid amount to be rejected: " + String(value)
        );
    }
});


test("MONEY-03 positive amount reader rejects absent, non-finite, zero and non-positive values", () => {
    assert.equal(_readPositiveAmount(12.34), 12.34);
    assert.equal(_readPositiveAmount("12.34"), 12.34);
    for (const value of [
        null, undefined, "", "   ", "not-a-number", NaN, Infinity, -Infinity,
        true, false, {}, [], 0, -0.01, "-12.34", "1e2", "12.345", 1.234,
    ]) {
        assert.throws(
            () => _readPositiveAmount(value),
            { code: "INVALID_POSITIVE_AMOUNT" },
            "expected invalid positive amount to reject: " + String(value)
        );
    }
});
