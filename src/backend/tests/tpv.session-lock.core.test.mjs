import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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


test("physical ledger sequence allocation and append execute under the global CAS lock", async () => {
    const [repository, config] = await Promise.all([
        readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8"),
        readFile(new URL("../internalConfig.js", import.meta.url), "utf8"),
    ]);
    const start = repository.indexOf("export async function insertTpvEvent");
    const end = repository.indexOf("export async function queryTpvRecords", start);
    const writer = repository.slice(start, end);
    const physicalStart = writer.indexOf("return withTpvScopedLock({");
    const physicalBlock = writer.slice(physicalStart);
    assert.match(writer, /assertTpvSessionLockOwnership\(sessionLock/);
    assert.match(physicalBlock, /controlType: CONTROL_TYPE\.TPV_PHYSICAL_LEDGER_LOCK/);
    assert.match(physicalBlock, /scopeField: "ledger"/);
    assert.match(physicalBlock, /sort: \["sequenceNumber DESC"\]/);
    assert.match(physicalBlock, /insertItem\(BUSINESS_COLLECTIONS\.MOVIMIENTOS_CAJA, ledgerItem\)/);
    assert.match(config, /TPV_PHYSICAL_LEDGER_LOCK: "TPV_PHYSICAL_LEDGER_LOCK"/);
    assert.match(config, /\[CONTROL_TYPE\.TPV_PHYSICAL_LEDGER_LOCK\]/);
});
