import test from "node:test";
import assert from "node:assert/strict";
import { createTpvCajaProjectionLockReleaseError } from "../tpv/tpvCajaProjectionLockCore.js";

test("projection lock returns no error when release is confirmed", () => {
    const result = createTpvCajaProjectionLockReleaseError({
        releaseResult: { released: true },
        traceId: "trace-release-ok",
    });
    assert.equal(result, null);
});

test("projection lock exposes a reconciliation error when release fails after a successful operation", () => {
    const result = createTpvCajaProjectionLockReleaseError({
        releaseResult: { released: false, reason: "OWNERSHIP_CHANGED" },
        traceId: "trace-release-only",
    });
    assert.equal(result.code, "TPV_CASH_REGISTER_LOCK_RELEASE_FAILED");
    assert.equal(result.traceId, "trace-release-only");
    assert.equal(result.releaseError, "OWNERSHIP_CHANGED");
    assert.equal(result.cause, undefined);
});

test("projection lock preserves both the original operation error and the release failure", () => {
    const operationError = Object.assign(new Error("projection write failed"), {
        code: "TPV_PROJECTION_WRITE_FAILED",
    });
    const result = createTpvCajaProjectionLockReleaseError({
        operationError,
        releaseResult: { released: false, reason: "RELEASE_READ_FAILED" },
        traceId: "trace-operation-and-release",
    });
    assert.equal(result.code, "TPV_CASH_REGISTER_OPERATION_AND_LOCK_RELEASE_FAILED");
    assert.equal(result.cause, operationError);
    assert.equal(result.releaseError, "RELEASE_READ_FAILED");
    assert.equal(result.traceId, "trace-operation-and-release");
});

test("projection lock normalizes a thrown release error without exposing its message", () => {
    const releaseError = Object.assign(new Error("provider payload with private data"), {
        code: "WIX_RELEASE_TIMEOUT",
    });
    const result = createTpvCajaProjectionLockReleaseError({
        releaseError,
        traceId: "trace-release-thrown",
    });
    assert.equal(result.code, "TPV_CASH_REGISTER_LOCK_RELEASE_FAILED");
    assert.equal(result.releaseError, "WIX_RELEASE_TIMEOUT");
    assert.doesNotMatch(result.releaseError, /private data|provider payload/i);
});
