import test from "node:test";
import assert from "node:assert/strict";
import { assertTpvSessionLockOwnership } from "../tpv/tpvSessionLockCore.js";

const lock = {
    controlType: "TPV_SESSION_LOCK",
    traceId: "trace-123",
    status: "ACTIVE",
    expiresAt: new Date("2026-12-04T13:05:00.000Z"),
    payload: { sessionId: "TPV-SESSION-20261204" },
};
const context = {
    sessionId: "TPV-SESSION-20261204",
    traceId: "trace-123",
    controlType: "TPV_SESSION_LOCK",
    now: new Date("2026-12-04T13:00:00.000Z").getTime(),
};

test("physical ledger writes require the live session lock owned by the same trace", () => {
    assert.equal(assertTpvSessionLockOwnership(lock, context), true);
});

test("physical ledger writes reject missing, expired or foreign session locks", () => {
    assert.throws(() => assertTpvSessionLockOwnership(null, context), {
        message: "TPV_SESSION_LOCK_REQUIRED",
    });
    assert.throws(() => assertTpvSessionLockOwnership({
        ...lock,
        expiresAt: new Date("2026-12-04T12:59:59.000Z"),
    }, context), { message: "TPV_SESSION_LOCK_REQUIRED" });
    assert.throws(() => assertTpvSessionLockOwnership({
        ...lock,
        traceId: "trace-other",
    }, context), { message: "TPV_SESSION_LOCK_REQUIRED" });
    assert.throws(() => assertTpvSessionLockOwnership({
        ...lock,
        payload: { sessionId: "TPV-SESSION-20261203" },
    }, context), { message: "TPV_SESSION_LOCK_REQUIRED" });
    assert.throws(() => assertTpvSessionLockOwnership({
        ...lock,
        status: "RELEASED",
    }, context), { message: "TPV_SESSION_LOCK_REQUIRED" });
});
