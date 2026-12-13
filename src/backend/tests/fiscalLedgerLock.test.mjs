import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { wixDataMock } from "./loader.mjs";
import { buildEventLogFiscalChainPayload } from "../fiscalHashPayload.js";
import {
  acquireFiscalLedgerLock,
  allocateFiscalSequence,
  getCashRegisterSingleton,
  releaseFiscalLedgerLock,
  rollbackFiscalSequence,
} from "../fiscalLedgerLock.js";

const CONTROL = "ControlOperativo";

test("FISCAL-LOCK-01 serializes concurrent fiscal ledger writers", async () => {
  wixDataMock._reset();
  const first = await acquireFiscalLedgerLock("trace-fiscal-lock-001", { waitMs: 0 });
  await assert.rejects(
    () => acquireFiscalLedgerLock("trace-fiscal-lock-002", { waitMs: 0 }),
    (error) => error?.code === "FISCAL_LEDGER_LOCK_BUSY",
  );

  const released = await releaseFiscalLedgerLock(first);
  assert.equal(released.released, true);

  const second = await acquireFiscalLedgerLock("trace-fiscal-lock-003", { waitMs: 0 });
  assert.notEqual(second.ownerId, first.ownerId);
  assert.equal(second.version, first.version + 2);
  const stored = wixDataMock._store.get(CONTROL).find((row) => row._id === second.id);
  assert.equal(stored.payload.lockOwnerId, second.ownerId);
  assert.equal(stored.status, "ACTIVE");
  await releaseFiscalLedgerLock(second);
  const releasedRow = wixDataMock._store.get(CONTROL).find((row) => row._id === second.id);
  assert.equal(releasedRow.payload.lockStatus, "RELEASED");
  assert.equal(releasedRow.version, second.version + 1);
});

test("FISCAL-LOCK-02 reclaims only an expired lock", async () => {
  wixDataMock._reset();
  wixDataMock._seed(CONTROL, [{
    _id: "FISCAL_LEDGER_CHAIN_LOCK",
    controlType: "SLOT_LOCK",
    dedupeKey: "FISCAL_LEDGER_HASH_SEQUENCE",
    serviceId: "00000000-0000-4000-8000-000000000001",
    resourceId: "00000000-0000-4000-8000-000000000002",
    expiresAt: new Date(Date.now() - 1000),
    payload: { lockOwnerId: "expired-owner", lockStatus: "ACTIVE" },
    traceId: "trace-expired-lock",
  }]);

  const lock = await acquireFiscalLedgerLock("trace-fiscal-lock-004", { waitMs: 0 });
  assert.notEqual(lock.ownerId, "expired-owner");
  const stored = wixDataMock._store.get(CONTROL).find((row) => row._id === lock.id);
  assert.equal(stored.payload.lockOwnerId, lock.ownerId);
  assert.equal(stored.payload.lockOwnerId, lock.ownerId);
  assert.equal(stored.version, 1);
  await releaseFiscalLedgerLock(lock);
});

test("FISCAL-LOCK-03 a previous owner cannot release a reclaimed lock", async () => {
  wixDataMock._reset();
  const first = await acquireFiscalLedgerLock("trace-fiscal-lock-005", { waitMs: 0 });
  const row = wixDataMock._store.get(CONTROL).find((item) => item._id === first.id);
  wixDataMock._seed(CONTROL, [{
    ...row,
    version: Number(first.version) + 1,
    expiresAt: new Date(Date.now() + 60_000),
    payload: { ...row.payload, lockOwnerId: "new-owner" },
  }]);

  const result = await releaseFiscalLedgerLock(first);
  assert.deepEqual(result, { released: false, reason: "OWNERSHIP_CHANGED" });
  assert.equal(wixDataMock._store.get(CONTROL).length, 1);
  assert.equal(wixDataMock._store.get(CONTROL)[0].payload.lockOwnerId, "new-owner");
});

test("FISCAL-LOCK-07 concurrent reclaim of one expired lock has a single CAS winner", async () => {
  wixDataMock._reset();
  wixDataMock._seed(CONTROL, [{
    _id: "FISCAL_LEDGER_CHAIN_LOCK",
    controlType: "SLOT_LOCK",
    dedupeKey: "FISCAL_LEDGER_HASH_SEQUENCE",
    serviceId: "00000000-0000-4000-8000-000000000001",
    resourceId: "00000000-0000-4000-8000-000000000002",
    version: 4,
    status: "ACTIVE",
    expiresAt: new Date(Date.now() - 1000),
    payload: { lockOwnerId: "expired-owner", lockStatus: "ACTIVE" },
    traceId: "trace-expired-lock-concurrent",
  }]);

  const results = await Promise.allSettled([
    acquireFiscalLedgerLock("trace-fiscal-lock-cas-a", { waitMs: 0 }),
    acquireFiscalLedgerLock("trace-fiscal-lock-cas-b", { waitMs: 0 }),
  ]);
  const winners = results.filter((result) => result.status === "fulfilled");
  const losers = results.filter((result) => result.status === "rejected");

  assert.equal(winners.length, 1, "only one contender can reclaim the expired lock");
  assert.equal(losers.length, 1, "the competing contender must observe the active lease");
  assert.equal(losers[0].reason?.code, "FISCAL_LEDGER_LOCK_BUSY");
  const winner = winners[0].value;
  const stored = wixDataMock._store.get(CONTROL).find((row) => row._id === winner.id);
  assert.equal(stored.payload.lockOwnerId, winner.ownerId);
  assert.equal(stored.version, 5);
  await releaseFiscalLedgerLock(winner);
});

test("FISCAL-LOCK-04 release reports CMS read failure without throwing", async () => {
  wixDataMock._reset();
  const lock = await acquireFiscalLedgerLock("trace-fiscal-lock-release-read-001", { waitMs: 0 });
  const originalGet = wixDataMock.get;
  wixDataMock.get = async () => {
    throw Object.assign(new Error("simulated CMS read outage"), { code: "CMS_UNAVAILABLE" });
  };

  try {
    const result = await releaseFiscalLedgerLock(lock);
    assert.deepEqual(result, {
      released: false,
      reason: "RELEASE_READ_FAILED",
      errorCode: "CMS_UNAVAILABLE",
    });
  } finally {
    wixDataMock.get = originalGet;
  }
});

test("FISCAL-LOCK-05 allocates and rolls back sequence in the only CajaActual item", async () => {
  wixDataMock._reset();
  const year = new Intl.DateTimeFormat("en", { timeZone: "Europe/Madrid", year: "numeric" }).format(new Date());
  wixDataMock._seed("CajaActual", [{
    _id: "SINGLE_ITEM_ID",
    singletonKey: "CAJA_PRINCIPAL",
    isOpen: true,
    sequenceCounters: { appliedMovementIds: ["movement-existing"] },
  }]);

  const lock = await acquireFiscalLedgerLock("trace-sequence-singleton-001", { waitMs: 0 });
  try {
    const seq = await allocateFiscalSequence(lock, {
      sequenceNumber: 8,
      numSerieFactura: `FAC-${year}-00007`,
    });

    assert.deepEqual(seq, {
      sequenceNumber: 9,
      yearSequence: 8,
      numSerieFactura: `FAC-${year}-00008`,
    });
    const register = await getCashRegisterSingleton();
    assert.equal(register._id, "SINGLE_ITEM_ID");
    assert.equal(register.sequenceCounters.seqGlobal, 9);
    assert.equal(register.sequenceCounters[year], 8);
    assert.deepEqual(register.sequenceCounters.appliedMovementIds, ["movement-existing"]);
    assert.equal((wixDataMock._store.get("CajaActual") || []).length, 1);

    assert.equal(await rollbackFiscalSequence(lock, seq), true);
    const rolledBack = await getCashRegisterSingleton();
    assert.equal(rolledBack.sequenceCounters.seqGlobal, 8);
    assert.equal(rolledBack.sequenceCounters[year], 7);
    assert.deepEqual(rolledBack.sequenceCounters.appliedMovementIds, ["movement-existing"]);
    assert.equal((wixDataMock._store.get("CajaActual") || []).length, 1);
  } finally {
    await releaseFiscalLedgerLock(lock);
  }
});

test("FISCAL-LOCK-06 refuses to allocate when the CajaActual principal item is missing", async () => {
  wixDataMock._reset();
  const lock = await acquireFiscalLedgerLock("trace-sequence-singleton-002", { waitMs: 0 });
  try {
    await assert.rejects(
      () => allocateFiscalSequence(lock, null),
      (error) => error?.code === "CAJA_PRINCIPAL_MISSING",
    );
    assert.equal((wixDataMock._store.get("CajaActual") || []).length, 0);
  } finally {
    await releaseFiscalLedgerLock(lock);
  }
});
test("FISCAL-LOCK-08 rejects a malformed sequence counter without resetting it to zero", async () => {
  wixDataMock._reset();
  wixDataMock._seed("CajaActual", [{
    _id: "SINGLE_ITEM_ID",
    singletonKey: "CAJA_PRINCIPAL",
    sequenceCounters: { seqGlobal: "corrupt-counter", appliedMovementIds: [] },
  }]);

  const lock = await acquireFiscalLedgerLock("trace-sequence-counter-invalid-001", { waitMs: 0 });
  try {
    await assert.rejects(
      () => allocateFiscalSequence(lock, null),
      (error) => error?.code === "FISCAL_SEQUENCE_COUNTER_INVALID",
    );
    const register = await getCashRegisterSingleton();
    assert.equal(register.sequenceCounters.seqGlobal, "corrupt-counter");
  } finally {
    await releaseFiscalLedgerLock(lock);
  }
});
test("FISCAL-LOCK-09 rejects malformed previous invoice number instead of restarting yearly sequence", async () => {
  wixDataMock._reset();
  wixDataMock._seed("CajaActual", [{
    _id: "SINGLE_ITEM_ID",
    singletonKey: "CAJA_PRINCIPAL",
    fiscalSequenceCounter: 0,
    sequenceCounters: { appliedMovementIds: [] },
  }]);

  const lock = await acquireFiscalLedgerLock("trace-last-invoice-invalid-001", { waitMs: 0 });
  try {
    await assert.rejects(
      () => allocateFiscalSequence(lock, {
        numSerieFactura: "FAC-2026-BROKEN",
        sequenceNumber: 14,
      }),
      (error) => error?.code === "FISCAL_SEQUENCE_LAST_INVOICE_INVALID",
    );
    const register = await getCashRegisterSingleton();
    assert.equal(register.sequenceCounters.seqGlobal, undefined);
  } finally {
    await releaseFiscalLedgerLock(lock);
  }
});
test("FISCAL-LOCK-10 rejects a latest movement without sequenceNumber", async () => {
  wixDataMock._reset();
  wixDataMock._seed("CajaActual", [{
    _id: "SINGLE_ITEM_ID",
    singletonKey: "CAJA_PRINCIPAL",
    fiscalSequenceCounter: 14,
    sequenceCounters: { appliedMovementIds: [] },
  }]);

  const lock = await acquireFiscalLedgerLock("trace-last-movement-sequence-missing-001", { waitMs: 0 });
  try {
    await assert.rejects(
      () => allocateFiscalSequence(lock, {
        numSerieFactura: "FAC-2026-00014",
      }),
      (error) => error?.code === "FISCAL_SEQUENCE_LAST_MOVEMENT_INVALID",
    );
    const register = await getCashRegisterSingleton();
    assert.equal(register.sequenceCounters.seqGlobal, undefined);
  } finally {
    await releaseFiscalLedgerLock(lock);
  }
});

test("FISCAL-TIMEZONE-01 derives Madrid offsets from formatToParts for winter and summer", () => {
  const source = readFileSync(new URL("../fiscalHashPayload.js", import.meta.url), "utf8");
  assert.match(source, /formatToParts\(dt\)/);
  assert.match(source, /Date\.UTC\(/);
  assert.doesNotMatch(source, /toLocaleString\(/);

  const movement = { taxAmount: 0, totalAmount: 0 };
  const winter = buildEventLogFiscalChainPayload(movement, new Date("2026-01-15T12:00:00.000Z"));
  const summer = buildEventLogFiscalChainPayload(movement, new Date("2026-07-15T12:00:00.000Z"));
  assert.match(winter, /FechaHoraHusoGenRegistro=2026-01-15T13:00:00\+01:00/);
  assert.match(summer, /FechaHoraHusoGenRegistro=2026-07-15T14:00:00\+02:00/);
});
