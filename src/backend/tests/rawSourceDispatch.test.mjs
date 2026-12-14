import test from "node:test";
import assert from "node:assert/strict";
import { dispatchRawSourceBestEffort } from "../exports/rawSourceDispatch.js";

test("best-effort dispatch preserves successful writer result", async () => {
    const expected = { status: "CAPTURED_LOCAL", eventId: "synthetic-1" };
    const result = await dispatchRawSourceBestEffort(
        { eventId: "synthetic-1", traceId: "trace-1" },
        { writeEvent: async () => expected }
    );
    assert.equal(result, expected);
});

test("best-effort dispatch contains a rejected writer and emits sanitized diagnostics", async () => {
    const warnings = [];
    const result = await dispatchRawSourceBestEffort(
        { eventId: "synthetic-2", traceId: "trace-2" },
        {
            writeEvent: async () => { throw Object.assign(new Error("CMS unavailable"), { code: "CMS_UNAVAILABLE" }); },
            log: { warn: (...args) => warnings.push(args) },
        }
    );
    assert.deepEqual(result, {
        status: "DISPATCH_FAILED",
        eventId: "synthetic-2",
        errorCode: "CMS_UNAVAILABLE",
    });
    assert.equal(warnings.length, 1);
    assert.deepEqual(warnings[0], [
        "RAW_SOURCE_DISPATCH_NON_BLOCKING_ERROR",
        { errorCode: "CMS_UNAVAILABLE", traceId: "trace-2" },
    ]);
});

test("best-effort dispatch contains synchronous throws and logging failures", async () => {
    const result = await dispatchRawSourceBestEffort(
        { eventId: "synthetic-3" },
        {
            writeEvent: () => { throw new Error("untrusted detail must not be logged"); },
            log: { warn: () => { throw new Error("logger failure"); } },
        }
    );
    assert.equal(result.status, "DISPATCH_FAILED");
    assert.equal(result.errorCode, "RAW_SOURCE_DISPATCH_FAILED");
});
