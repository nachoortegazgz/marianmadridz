import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
const read = (path) => readFile(resolve(process.cwd(), path), "utf8");
test("TPV-LEDGER-01 Ticket Z closes the local session day without rewriting generatedAt", async () => {
  const [cajas, cierres] = await Promise.all([read("src/backend/cajas.web.js"), read("src/backend/tpv/tpvCierres.web.js")]);
  assert.match(cajas, /queryTpvRecords\(TPV_COLLECTIONS\.TICKET_Z/);
  assert.match(cajas, /_madridDateKey\(ticket\.operationDate\)/);
  assert.match(cajas, /_madridDateKey\(latestSession\.operationDate\)/);
  assert.match(cajas, /_madridDateKey\(latestSession\.openedAt\)/);
  assert.match(cajas, /_madridDateKey\(ticket\.openedAt\)/);
  assert.match(cajas, /_madridDateKey\(ticket\.generatedAt\)/);
  assert.match(cajas, /dalGet\(HISTORICO_CIERRES_Z_COL/);
  assert.match(cierres, /operationDate: String\(session\.operationDate \|\| _madridDateKey\(session\.openedAt\) \|\| _madridDateKey\(closedAt\)\)/);
  assert.match(cierres, /generatedAt: closedAt/);
});
test("TPV-LEDGER-02 TPV ledger movements cannot be projected again by cajas.web.js", async () => {
  const cajas = await read("src/backend/cajas.web.js");
  const start = cajas.indexOf("async function _updateCajaActual");
  const end = cajas.indexOf("export async function updateCajaActualFromMovement", start);
  assert.ok(start >= 0 && end > start);
  const projection = cajas.slice(start, end);
  assert.match(projection, /recordSource/);
  assert.match(projection, /TPV_LEDGER_SOURCE/);
  assert.match(projection, /TPV_LEDGER_OWNED_BY_TPV_REPOSITORY/);
});
