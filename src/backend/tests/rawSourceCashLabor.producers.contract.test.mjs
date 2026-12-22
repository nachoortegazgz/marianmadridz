import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dispatchRawSourceBestEffort } from "../exports/rawSourceDispatch.js";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("Z close persists native ticket and cash ledger without legacy RAW sidecar", async () => {
  const source = await read("../tpv/tpvCierres.web.js");
  assert.match(source, /const \{ item, replayed \} = await insertTpvEvent\(TPV_COLLECTIONS\.TICKET_Z/);
  assert.match(source, /const persistedClose = await persistTpvSessionClose\(/);
  assert.match(source, /await appendTpvAudit\(/);
  assert.doesNotMatch(source, /dispatchRawSourceBestEffort|buildRawSourceEventKey|HistoricoCierresZ|CIERRE_Z_COMPLETED/);
});

test("labor producer keeps the write latch before record creation and dispatch", async () => {
  const source = await read("../horario.web.js");
  const guard = source.indexOf("if (writesEnabled !== true)");
  const record = source.indexOf("const record = {", guard);
  const insert = source.indexOf("const saved = await insertRecord(", record);
  const dispatch = source.indexOf("dispatchRawSourceBestEffort(", insert);
  assert.ok(guard >= 0 && record > guard && insert > record && dispatch > insert);
  assert.match(source, /sourceSystem: "MARIAN_LABOR"/);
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

test("labor payload remains minimized and contains only the approved event fields", async () => {
  const labor = await read("../horario.web.js");
  const laborPayloadAt = labor.indexOf("const rawPayload = {", labor.indexOf("export async function registrarFichajeCore"));
  const laborPayloadEnd = labor.indexOf("};", laborPayloadAt);
  const laborPayload = labor.slice(laborPayloadAt, laborPayloadEnd);
  assert.doesNotMatch(laborPayload, /operatorId|memberId|displayName|email|phone|deviceIp|userAgent|STAFF_NAME|MEMBER_ID/i);
  for (const field of ["registroId", "staffId", "tipoEvento", "jornadaYmd", "timestampIso", "traceId"]) {
    assert.match(laborPayload, new RegExp("\\b" + field + "\\s*:"));
  }
});

