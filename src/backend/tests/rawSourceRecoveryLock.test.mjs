import test from "node:test";
import assert from "node:assert/strict";
import { runRawSourceRecoveryWithLock } from "../exports/rawSourceRecoveryLock.js";
import { BUSINESS_COLLECTIONS } from "backend/internalConfig";
import { wixDataMock } from "./loader.mjs";

const BASE_TIME = new Date("2026-12-14T10:00:00.000Z");

function lockRows() {
    return (wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) || [])
        .filter((row) => row.controlType === "WEBHOOK_CLAIM" &&
            row.eventType === "RAW_SOURCE_RECOVERY_LOCK");
}

test.beforeEach(() => wixDataMock._reset());

test("one concurrent recovery worker acquires the global ControlOperativo lock", async () => {
    let finishFirst;
    let startedFirst;
    const started = new Promise((resolve) => { startedFirst = resolve; });
    const finish = new Promise((resolve) => { finishFirst = resolve; });
    const first = runRawSourceRecoveryWithLock({
        ownerToken: "raw-worker-one",
        now: BASE_TIME,
        leaseMs: 60_000,
        recover: async ({ beforeAttempt }) => {
            await beforeAttempt();
            startedFirst();
            await finish;
            return { status: "COMPLETED", attempted: 1, delivered: 1, pending: 0 };
        },
    });
    await started;
    const second = await runRawSourceRecoveryWithLock({
        ownerToken: "raw-worker-two",
        now: BASE_TIME,
        recover: async () => ({ status: "UNEXPECTED" }),
    });
    assert.equal(second.status, "LOCKED");
    assert.equal(second.attempted, 0);
    assert.equal(lockRows().length, 1);
    assert.equal(lockRows()[0].version, 2);
    finishFirst();
    const firstResult = await first;
    assert.equal(firstResult.status, "COMPLETED");
    assert.equal(firstResult.lockReleased, true);
    assert.equal(lockRows()[0].status, "FAILED_RETRYABLE");
});

test("expired recovery lease is taken over and fences the previous worker release", async () => {
    let finishFirst;
    let startedFirst;
    const started = new Promise((resolve) => { startedFirst = resolve; });
    const finish = new Promise((resolve) => { finishFirst = resolve; });
    const first = runRawSourceRecoveryWithLock({
        ownerToken: "raw-worker-expired",
        now: BASE_TIME,
        leaseMs: 1000,
        recover: async ({ beforeAttempt }) => {
            await beforeAttempt();
            startedFirst();
            await finish;
            return { status: "COMPLETED", attempted: 1, delivered: 1, pending: 0 };
        },
    });
    await started;
    const takeover = await runRawSourceRecoveryWithLock({
        ownerToken: "raw-worker-takeover",
        now: new Date(BASE_TIME.getTime() + 1001),
        leaseMs: 5000,
        recover: async () => ({ status: "COMPLETED", attempted: 0, delivered: 0, pending: 0 }),
    });
    assert.equal(takeover.lockReleased, true);
    finishFirst();
    const stale = await first;
    assert.equal(stale.status, "LOCK_RELEASE_UNCONFIRMED");
    assert.equal(lockRows()[0].traceId, "raw-worker-takeover");
    assert.equal(lockRows()[0].status, "FAILED_RETRYABLE");
});

test("recovery lock rejects invalid owner and unsafe lease durations", async () => {
    await assert.rejects(
        runRawSourceRecoveryWithLock({ ownerToken: "", recover: async () => ({}) }),
        { code: "RAW_RECOVERY_LOCK_OWNER_INVALID" }
    );
    await assert.rejects(
        runRawSourceRecoveryWithLock({ ownerToken: "worker", leaseMs: 999, recover: async () => ({}) }),
        { code: "RAW_RECOVERY_LOCK_LEASE_INVALID" }
    );
});

test("storage failure during lock acquisition fails closed without invoking recovery", async () => {
    wixDataMock._insertErrors.set(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO, new Error("storage unavailable"));
    let invoked = false;
    await assert.rejects(
        runRawSourceRecoveryWithLock({
            ownerToken: "raw-worker-storage-failure",
            now: BASE_TIME,
            recover: async () => { invoked = true; return {}; },
        })
    );
    assert.equal(invoked, false);
});
