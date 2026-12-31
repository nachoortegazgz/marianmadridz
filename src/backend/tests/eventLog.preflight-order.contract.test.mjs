import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = await readFile(resolve(here, "../eventLog.js"), "utf8");

test("FISCAL-PREFLIGHT-01 validates SIF configuration before resolving counterparties from MAPA_STAFF secret", () => {
  const writerStart = source.indexOf("export async function registrarEventoEconomico(input)");
  assert.ok(writerStart >= 0, "economic event writer exists");
  const writer = source.slice(writerStart);
  const configRead = writer.indexOf("const sistemaInformatico = await _getFiscalSystemConfig(traceId);");
  const thirdPartyLookup = writer.indexOf("const thirdParty = await _resolveMapaStaffThirdParty({");
  const lockAcquire = writer.indexOf("const ledgerLock = await acquireFiscalLedgerLock(traceId);");

  assert.ok(configRead >= 0, "canonical SIF preflight exists");
  assert.match(source, /getFiscalIssuerConfig\\(traceId\\)/);
  assert.match(source, /findMapaStaffRecord/);
  assert.doesNotMatch(source, /MAPA_STAFF_COL|dalQuery\\([^)]*MAPA_STAFF|dalInsert\\([^)]*MAPA_STAFF/);
  assert.ok(thirdPartyLookup > configRead, "third-party secret lookup must follow successful SIF validation");
  assert.ok(lockAcquire > thirdPartyLookup, "ledger lock and financial writes remain after preflight and third-party resolution");
  const executableLookups = [...writer.matchAll(/^\\s*const thirdParty = await _resolveMapaStaffThirdParty\\(\\{/gm)];
  assert.equal(executableLookups.length, 1, "exactly one executable third-party secret lookup is expected");
  assert.ok(executableLookups.every((match) => match.index > configRead), "no third-party lookup may precede SIF validation");
});
