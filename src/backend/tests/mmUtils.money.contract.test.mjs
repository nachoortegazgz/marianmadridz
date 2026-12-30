import test from "node:test";
import assert from "node:assert/strict";
import { _roundMoney, toMinorUnitsExact, roundMoney } from "public/mmUtils";

 test("MONEY-00 legacy and canonical names are the same exported function", () => {
    assert.strictEqual(_roundMoney, roundMoney);
});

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

test("DATE-01 _readDate rejects impossible calendar dates", async () => {
    const { _readDate, isDateYmd } = await import("public/mmUtils");
    assert.equal(isDateYmd("2026-02-30"), false);
    assert.equal(_readDate("2026-02-30"), null);
    assert.equal(_readDate("2026-02-29"), null);
    assert.equal(_readDate("2026-13-01"), null);
    assert.equal(_readDate("2026-00-10"), null);
    assert.equal(_readDate("2026-01-00"), null);
    assert.equal(_readDate("2024-02-29"), "2024-02-29");
});

test("DATE-02 Madrid conversion rejects DST gaps and overlaps", async () => {
    const { getUtcDateFromMadridLocal } = await import("public/mmUtils");
    assert.equal(getUtcDateFromMadridLocal("2026-03-29T02:30"), null);
    assert.equal(getUtcDateFromMadridLocal("2026-10-25T02:30"), null);
    assert.equal(getUtcDateFromMadridLocal("2026-03-29T03:30")?.toISOString(), "2026-03-29T01:30:00.000Z");
    assert.equal(getUtcDateFromMadridLocal("2026-10-25T03:30")?.toISOString(), "2026-10-25T02:30:00.000Z");
});

test("DATE-03 explicit numeric offsets must match Madrid; UTC Z remains absolute", async () => {
    const { getUtcDateFromMadridLocal } = await import("public/mmUtils");
    assert.equal(getUtcDateFromMadridLocal("2026-03-29T02:30+01:00"), null);
    assert.equal(getUtcDateFromMadridLocal("2026-03-29T02:30+02:00"), null);
    assert.equal(getUtcDateFromMadridLocal("2026-10-25T02:30"), null);
    assert.equal(getUtcDateFromMadridLocal("2026-10-25T02:30+02:00")?.toISOString(), "2026-10-25T00:30:00.000Z");
    assert.equal(getUtcDateFromMadridLocal("2026-10-25T02:30+01:00")?.toISOString(), "2026-10-25T01:30:00.000Z");
    assert.equal(getUtcDateFromMadridLocal("2026-12-13T10:00+02:00"), null);
    assert.equal(getUtcDateFromMadridLocal("2026-12-13T10:00+01:00")?.toISOString(), "2026-12-13T09:00:00.000Z");
    assert.equal(getUtcDateFromMadridLocal("2026-03-29T03:30+02:00")?.toISOString(), "2026-03-29T01:30:00.000Z");
    assert.equal(getUtcDateFromMadridLocal("2026-03-29T02:30Z")?.toISOString(), "2026-03-29T02:30:00.000Z");
    assert.equal(getUtcDateFromMadridLocal("2026-03-29T02:30Z", { rejectUtcZ: true }), null);
});

test("NUM-01 canonical parser rejects implicit coercions", async () => {
    const { parseFiniteNumber, readNonNegativeMinutes, toFiniteNumber } = await import("public/mmUtils");
    assert.equal(parseFiniteNumber("0x10"), null);
    assert.equal(parseFiniteNumber("1e2"), null);
    assert.equal(parseFiniteNumber("  "), null);
    assert.equal(parseFiniteNumber("12.5"), 12.5);
    assert.equal(readNonNegativeMinutes("1e2"), null);
    assert.equal(toFiniteNumber("0x10", 7), 7);
});

test("MONEY-03 rejects coerced precision and non-decimal strings", () => {
    for (const value of ["0x10", "1e2"]) assert.throws(() => _roundMoney(value), { code: "INVALID_MONEY_AMOUNT" });
    for (const decimals of ["2", 1.5, -1, 16, Infinity]) assert.throws(() => _roundMoney(1.23, decimals), { code: "INVALID_MONEY_DECIMALS" });
});

test("MONEY-04 exact decimal conversion avoids EPSILON and preserves legacy tie semantics", () => {
    assert.equal(roundMoney(1.005), 1.01);
    assert.equal(roundMoney(-1.005), -1);
    assert.equal(toMinorUnitsExact("12.34", 2, true), 1234);
    assert.equal(toMinorUnitsExact("12.3400", 2, true), 1234);
    assert.equal(toMinorUnitsExact("12.345", 2, true), null);
    assert.equal(toMinorUnitsExact("0x10", 2, true), null);
    assert.equal(toMinorUnitsExact("1e2", 2, true), null);
    assert.equal(toMinorUnitsExact(1e-7, 2, true), null);
    assert.equal(toMinorUnitsExact(1e2, 2, true), 10000);
    assert.equal(_roundMoney(1.005), 1.01);
    assert.equal(_roundMoney(-12.345), -12.34);
    assert.throws(() => roundMoney(1.23, "2"), { code: "INVALID_MONEY_DECIMALS" });
});


test("NUM-02 zero-fallback positive amount adapter is removed after consumer migration", async () => {
    const helpers = await import("public/mmUtils");
    assert.equal(helpers._readPositiveAmount, undefined);
    assert.equal(helpers.toFiniteNumber("not-a-number", 7), 7);
    assert.equal(helpers.parseFiniteNumber("not-a-number"), null);
});
