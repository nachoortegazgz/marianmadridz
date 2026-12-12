import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = await readFile(resolve(here, "../eventLog.js"), "utf8");

test("FISCAL-PREFLIGHT-01 validates SIF configuration before auxiliary third-party writes", () => {
  const writerStart = source.indexOf("export async function registrarEventoEconomico(input)");
  assert.ok(writerStart >= 0, "economic event writer exists");
  const writer = source.slice(writerStart);
  const configRead = writer.indexOf("const sistemaInformatico = await _getFiscalSystemConfig(traceId);");
  const thirdPartyUpsert = writer.indexOf("const thirdParty = await _upsertMapaStaff({");
  const lockAcquire = writer.indexOf("const ledgerLock = await acquireFiscalLedgerLock(traceId);");

  assert.ok(configRead >= 0, "canonical SIF preflight exists");
  assert.ok(thirdPartyUpsert > configRead, "third-party creation must follow successful SIF validation");
  assert.ok(lockAcquire > thirdPartyUpsert, "ledger lock and financial writes remain after preflight and third-party resolution");
  assert.equal(writer.indexOf("_upsertMapaStaff({"), thirdPartyUpsert, "no earlier third-party write may precede SIF validation");
});
