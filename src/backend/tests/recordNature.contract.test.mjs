import test from "node:test";
import assert from "node:assert/strict";

import {
    RECORD_NATURE,
    isSyntheticTestRecord,
    normalizeRecordNature,
    stampRecordNatureForLifecycle,
    getLifecycleRecordNature,
    assertRecordNatureUnchanged,
} from "../recordNature.js";

test("RECORD-NATURE-01 identifies only the canonical synthetic marker", () => {
    assert.equal(isSyntheticTestRecord({ recordNature: "SYNTHETIC_TEST" }), true);
    assert.equal(isSyntheticTestRecord({ recordNature: "synthetic_test" }), false);
    assert.equal(isSyntheticTestRecord({}), false);
    assert.equal(isSyntheticTestRecord(null), false);
});

test("RECORD-NATURE-02 leaves legacy/unmarked records unclassified", () => {
    const record = {};
    assert.throws(() => normalizeRecordNature(record), (error) => error.code === "RECORD_NATURE_REQUIRED");
});

test("RECORD-NATURE-02B lifecycle switch stamps new writes from server policy", () => {
    const record = {};
    assert.equal(getLifecycleRecordNature(), RECORD_NATURE.SYNTHETIC_TEST);
    assert.equal(stampRecordNatureForLifecycle(record), record);
    assert.equal(record.recordNature, RECORD_NATURE.SYNTHETIC_TEST);
    assert.throws(() => stampRecordNatureForLifecycle({ recordNature: RECORD_NATURE.OPERATIONAL }), /RECORD_NATURE_CLIENT_OVERRIDE_DENIED/);
});

test("RECORD-NATURE-03 validates the canonical synthetic marker without bypassing fiscal validators", () => {
    const record = { recordNature: RECORD_NATURE.SYNTHETIC_TEST, amount: "test-value" };
    normalizeRecordNature(record);
    assert.equal(isSyntheticTestRecord(record), true);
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
    }
});

test("RECORD-NATURE-06 keeps historical unclassified values unchanged during native Wix sync", () => {
    const historical = { _id: "legacy-booking", status: "PENDING" };
    const unchanged = { ...historical, status: "CANCELED" };
    assert.doesNotThrow(() => assertRecordNatureUnchanged(historical, unchanged));
    assert.throws(() => assertRecordNatureUnchanged(historical, {
        ...unchanged, recordNature: "SYNTHETIC_TEST",
    }), (error) => error.code === "RECORD_NATURE_IMMUTABLE");
});
