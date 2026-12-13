import test from "node:test";
import assert from "node:assert/strict";
import { _normalizeLocalIsoStr, _readDate, isDateYmd, _cloneDeep } from "public/mmUtils";

test("C0-DATE-01 rejects impossible calendar dates and out-of-range clock values", () => {
    assert.equal(isDateYmd("2026-02-31"), false);
    assert.equal(_readDate("2026-02-31"), null);
    assert.equal(_normalizeLocalIsoStr("2026-02-31T10:00"), "");
    assert.equal(_normalizeLocalIsoStr("2026-12-13T24:00"), "");
    assert.equal(_normalizeLocalIsoStr("2026-12-13T10:60"), "");
    assert.equal(_normalizeLocalIsoStr("2026-12-13T10:30:59"), "2026-12-13T10:30:59");
});

test("C0-CLONE-01 preserves special keys as own properties without mutating the clone prototype", () => {
    const source = JSON.parse('{"safe":1,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}');
    const clone = _cloneDeep(source);
    assert.equal(clone.safe, 1);
    assert.equal(Object.prototype.polluted, undefined);
    assert.equal(Object.getPrototypeOf(clone), Object.prototype);
    assert.equal(Object.hasOwn(clone, "__proto__"), true);
    assert.equal(clone.__proto__.polluted, true);
    assert.equal(Object.hasOwn(clone, "constructor"), true);
    assert.equal(clone.constructor.prototype.polluted, true);
});
