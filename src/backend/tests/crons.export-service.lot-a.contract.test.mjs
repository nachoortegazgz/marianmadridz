import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const backend = resolve(here, "..");
const read = (path) => readFile(resolve(backend, path), "utf8");

test("FISCAL_LEDGER cron never impersonates a cashier and keeps verified EventLog processors", async () => {
  const crons = await read("crons.js");
  const start = crons.indexOf("async function _runOneCompensation");
  const end = crons.indexOf("async function _recoverPendingCitasPaymentProjections", start);
  assert.ok(start >= 0 && end > start, "compensation processor must exist");
  const processor = crons.slice(start, end);

  assert.doesNotMatch(processor, /import\(["']backend\/cajas\.web["']\)/);
  assert.doesNotMatch(processor, /registerBookingPayment/);
  assert.match(processor, /recoveryProcessor === "EVENT_LOG_ORDER"/);
  assert.match(processor, /recoveryProcessor === "EVENT_LOG"/);
  assert.match(processor, /registrarEventoEconomico\(\{ \.\.\.fiscalPayload, traceId \}\)/);
  assert.match(processor, /FISCAL_RECOVERY_PROCESSOR_UNSUPPORTED_OR_PAYLOAD_INCOMPLETE/);
  assert.match(processor, /status:\s*"MANUAL_RECONCILIATION_REQUIRED"/);
  assert.match(processor, /manualReconciliationRequired:\s*true/);
});

test("manual fiscal compensation persists review state and emits a traceable structured alert", async () => {
  const crons = await read("crons.js");
  const start = crons.indexOf("export async function runPendingCompensationsJob");
  const end = crons.indexOf("// CRON 4:", start);
  const job = crons.slice(start, end);
  assert.match(job, /status:\s*"MANUAL_RECONCILIATION_REQUIRED"/);
  assert.match(job, /outcome\?\.status === "MANUAL_RECONCILIATION_REQUIRED"/);
  assert.match(job, /try \{[\s\S]*notifyOperationalAlert\(/);
  assert.match(job, /catch \(alertError\)/);
  assert.match(job, /FISCAL_COMPENSATION_MANUAL_REVIEW_REQUIRED/);
  assert.match(job, /dedupeKey:\s*"FISCAL_COMPENSATION_MANUAL_REVIEW_"/);
  assert.match(job, /traceId,/);
});

test("every export WebMethod requires SiteMember, connected staff identity and Marian manager", async () => {
  const source = await read("exports/exportService.web.js");
  const methods = [...source.matchAll(/export const (\w+) = webMethod\(/g)];
  assert.equal(methods.length, 3);
  assert.doesNotMatch(source, /verifyRawSourceParity|getRawSourceOutboxMetrics|runRawSourceRecoveryFromConsole/);
  for (let index = 0; index < methods.length; index += 1) {
    const start = methods[index].index;
    const end = methods[index + 1]?.index ?? source.length;
    const method = source.slice(start, end);
    assert.match(method, /Permissions\.SiteMember/);
    assert.match(method, /await requireTpvMarianManager\(traceId\)/);
  }
  assert.doesNotMatch(source, /requireStaffCollaboratorAccess|requireMarianManager|requireMarianStaffManager/);
  assert.match(source, /await requireTpvMarianManager\(traceId\)/);
  assert.doesNotMatch(source, /requireStaffCollaboratorAccess|requireMarianManager|requireMarianStaffManager/);
});
