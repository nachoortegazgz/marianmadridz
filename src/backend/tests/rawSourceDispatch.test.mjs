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
        errorCode: "CMS_UNAVAILABLE",
    });
    assert.equal(warnings.length, 1);
    assert.deepEqual(warnings[0], [
        "RAW_SOURCE_DISPATCH_NON_BLOCKING_ERROR",
        { errorCode: "CMS_UNAVAILABLE", traceId: "trace-2" },
    ]);
});

test("best-effort dispatch never promotes arbitrary error messages to diagnostic codes", async () => {
    const warnings = [];
    const result = await dispatchRawSourceBestEffort(
        { eventId: "synthetic-3", traceId: "trace-3" },
        {
            writeEvent: async () => { throw new Error("ACCESS_TOKEN_EXPOSED"); },
            log: { warn: (...args) => warnings.push(args) },
        }
    );
    assert.deepEqual(result, {
        status: "DISPATCH_FAILED",
        errorCode: "RAW_SOURCE_DISPATCH_FAILED",
    });
    assert.deepEqual(warnings[0][1], {
        errorCode: "RAW_SOURCE_DISPATCH_FAILED",
        traceId: "trace-3",
    });
});

test("best-effort dispatch contains synchronous throws and logging failures", async () => {
    const result = await dispatchRawSourceBestEffort(
        { eventId: "synthetic-4", traceId: "trace-4" },
        {
            writeEvent: () => { throw new Error("untrusted detail must not be logged"); },
            log: { warn: () => { throw new Error("logger failure"); } },
        }
    );
    assert.equal(result.status, "DISPATCH_FAILED");
    assert.equal(result.errorCode, "RAW_SOURCE_DISPATCH_FAILED");
});

test("best-effort dispatch omits malformed trace identifiers from diagnostics", async () => {
    const warnings = [];
    await dispatchRawSourceBestEffort(
        { traceId: "secret value\nwith newline" },
        {
            writeEvent: async () => { throw new Error("failure"); },
            log: { warn: (...args) => warnings.push(args) },
        }
    );
    assert.equal(warnings[0][1].traceId, "");
});
