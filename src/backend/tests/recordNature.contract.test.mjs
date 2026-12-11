import test from "node:test";
import assert from "node:assert/strict";

import {
    RECORD_NATURE,
    isSyntheticTestRecord,
    normalizeRecordNature,
    shouldApplyFiscalDomainValidation,
} from "../recordNature.js";

test("RECORD-NATURE-01 identifies only the canonical synthetic marker", () => {
    assert.equal(isSyntheticTestRecord({ recordNature: "SYNTHETIC_TEST" }), true);
    assert.equal(isSyntheticTestRecord({ recordNature: "synthetic_test" }), false);
    assert.equal(isSyntheticTestRecord({}), false);
    assert.equal(isSyntheticTestRecord(null), false);
});

test("RECORD-NATURE-02 normalizes unmarked records as operational by default", () => {
    const record = {};
    assert.equal(normalizeRecordNature(record), record);
    assert.equal(record.recordNature, RECORD_NATURE.OPERATIONAL);
    assert.equal(shouldApplyFiscalDomainValidation(record), true);
});

test("RECORD-NATURE-03 preserves explicit synthetic classification for test fixtures", () => {
    const record = { recordNature: RECORD_NATURE.SYNTHETIC_TEST, amount: "test-value" };
    normalizeRecordNature(record);
    assert.equal(isSyntheticTestRecord(record), true);
    assert.equal(shouldApplyFiscalDomainValidation(record), false);
});

test("RECORD-NATURE-04 rejects unknown nature values rather than silently downgrading", () => {
    assert.throws(
        () => normalizeRecordNature({ recordNature: "UNKNOWN" }),
        (error) => error.code === "RECORD_NATURE_INVALID",
    );
});

test("RECORD-NATURE-05 does not classify legacy/unmarked records as synthetic", () => {
    for (const record of [{}, { isTest: true }, { environment: "QA" }, { recordSource: "TEST" }]) {
        assert.equal(isSyntheticTestRecord(record), false);
        assert.equal(shouldApplyFiscalDomainValidation(record), true);
    }
});
