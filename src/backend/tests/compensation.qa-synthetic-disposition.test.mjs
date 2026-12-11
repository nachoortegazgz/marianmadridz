import test from "node:test";
import assert from "node:assert/strict";
import { filterQaSyntheticDispositions } from "../compensation/compensationRecoveryCore.js";

test("QA synthetic disposition excludes only its exact compensation from replay", () => {
    const compensationA = { _id: "REC-QA-A", status: "PENDING_RECOVERY", attempts: 0 };
    const compensationB = { _id: "REC-LIVE-B", status: "PENDING_RECOVERY", attempts: 0 };
    const dispositions = [{
        controlType: "TPV_AUDIT_EVENT",
        eventType: "QA_SYNTHETIC_DISPOSITION",
        payload: {
            action: "QA_SYNTHETIC_DISPOSITION",
            compensationId: "REC-QA-A",
            disposition: "EXCLUDE_FROM_AUTOMATIC_REPLAY",
        },
    }, {
        controlType: "TPV_AUDIT_EVENT",
        eventType: "QA_SYNTHETIC_DISPOSITION",
        payload: {
            action: "QA_SYNTHETIC_DISPOSITION",
            compensationId: "REC-OTHER",
            disposition: "EXCLUDE_FROM_AUTOMATIC_REPLAY",
        },
    }, {
        controlType: "TPV_AUDIT_EVENT",
        eventType: "QA_SYNTHETIC_DISPOSITION",
        payload: {
            action: "QA_SYNTHETIC_DISPOSITION",
            compensationId: "REC-LIVE-B",
            disposition: "REVIEW_ONLY",
        },
    }];
    const result = filterQaSyntheticDispositions([compensationA, compensationB], dispositions);
    assert.deepEqual(result.excluded, [compensationA]);
    assert.deepEqual(result.eligible, [compensationB]);
    assert.equal(compensationA.status, "PENDING_RECOVERY");
    assert.equal(compensationA.attempts, 0);
});
