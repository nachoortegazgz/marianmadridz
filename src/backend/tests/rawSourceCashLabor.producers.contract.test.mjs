import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dispatchRawSourceBestEffort } from "../exports/rawSourceDispatch.js";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("cash producer is attached only to a newly persisted Z close and excludes replay", async () => {
  const source = await read("../tpv/tpvCierres.web.js");
  const replayBranch = source.slice(source.indexOf("if (existing.length === 1)"), source.indexOf("const expectedByPaymentMethodMinor", source.indexOf("if (existing.length === 1)")));
  assert.doesNotMatch(replayBranch, /dispatchRawSourceBestEffort/);
  assert.match(source, /const persistedClose = await persistTpvSessionClose\(/);
  assert.match(source, /if \(!replayed && !persistedClose\?\.movement\?\.replayed\)/);
  assert.match(source, /sourceSystem: "tpv-cierres"/);
  assert.match(source, /sourceDomain: "cash"/);
  assert.match(source, /sourceCollection: "HistoricoCierresZ"/);
  assert.match(source, /eventType: "CIERRE_Z_COMPLETED"/);
  assert.match(source, /schemaVersion: "1\.0\.0"/);
  assert.match(source, /buildRawSourceEventKey\(/);
});

test("labor producer keeps the write latch before record creation and dispatch", async () => {
  const source = await read("../horario.web.js");
  const guard = source.indexOf("if (writesEnabled !== true)");
  const record = source.indexOf("const record = {", guard);
  const insert = source.indexOf("const saved = await insertRecord(", record);
  const dispatch = source.indexOf("dispatchRawSourceBestEffort(", insert);
  assert.ok(guard >= 0 && record > guard && insert > record && dispatch > insert);
  assert.match(source, /sourceSystem: "staff-clocking"/);
  assert.match(source, /sourceDomain: "labor"/);
  assert.match(source, /sourceCollection: "RegistrosHorariosStaff"/);
  assert.match(source, /eventType: "STAFF_CLOCK_EVENT"/);
  assert.match(source, /schemaVersion: "1\.0\.0"/);
  assert.match(source, /buildRawSourceEventKey\(/);
});

test("labor WebMethod injects only the server-side write latch", async () => {
  const source = await read("../horario.web.js");
  assert.match(source, /async \(options = \{\}\) => registrarFichajeCore\(options, \{/);
  assert.match(source, /writesEnabled: STAFF_CLOCKING_CONFIG\.WRITES_ENABLED/);
  assert.doesNotMatch(source, /registrarFichajeCore\(options, options\.deps/);
  const guard = source.indexOf("if (writesEnabled !== true)");
  const record = source.indexOf("const record = {", guard);
  const insert = source.indexOf("const saved = await insertRecord(", record);
  const dispatch = source.indexOf("dispatchRawSourceBestEffort(", insert);
  assert.ok(guard >= 0 && record > guard && insert > record && dispatch > insert);
});

test("RAW dispatch contains synchronous and asynchronous writer failures", async () => {
  for (const writeEvent of [
    () => { throw Object.assign(new Error("sync"), { code: "SYNC_FAILURE" }); },
    async () => { throw Object.assign(new Error("async"), { code: "ASYNC_FAILURE" }); },
  ]) {
    const result = await dispatchRawSourceBestEffort({
      traceId: "trace-contract",
      eventId: "evt-contract",
    }, { writeEvent, log: { warn() {} } });
    assert.equal(result.status, "DISPATCH_FAILED");
  }
});

test("cash and labor producers declare only minimized domain payload fields", async () => {
  const cash = await read("../tpv/tpvCierres.web.js");
  const labor = await read("../horario.web.js");
  const cashPayload = cash.slice(cash.indexOf("const rawPayload = {", cash.indexOf("const persistedClose")), cash.indexOf("};", cash.indexOf("const rawPayload = {", cash.indexOf("const persistedClose"))));
  const laborPayload = labor.slice(labor.indexOf("const rawPayload = {", labor.indexOf("export async function registrarFichajeCore")), labor.indexOf("};", labor.indexOf("const rawPayload = {", labor.indexOf("export async function registrarFichajeCore"))));
  assert.doesNotMatch(cashPayload + laborPayload, /operatorId|memberId|displayName|email|phone|deviceIp|userAgent|STAFF_NAME|MEMBER_ID/i);
  for (const field of ["cierreId", "fechaCierre", "zNumber", "expectedCashMinor", "countedCashMinor", "varianceMinor", "salesCount", "totalSalesMinor", "status", "traceId"]) {
    assert.match(cashPayload, new RegExp("\\b" + field + "\\s*:"));
  }
  for (const field of ["registroId", "staffId", "tipoEvento", "jornadaYmd", "timestampIso", "traceId"]) {
    assert.match(laborPayload, new RegExp("\\b" + field + "\\s*:"));
  }
});
