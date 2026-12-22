import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { evaluatePreCutoverGate } from "../../../scripts/ops/pre-cutover-gate.mjs";

test("CUTOVER-01 strict-live blocks draft maintenance and a future cutover date", () => {
  const result = evaluatePreCutoverGate({
    maintenanceEnabled: true,
    cutoverDate: "2027-01-01",
    today: "2026-12-22",
  });
  assert.equal(result.pass, false);
  assert.deepEqual(result.failures, [
    "CMS_DRAFT_MAINTENANCE_MUST_BE_FALSE",
    "PRODUCTION_CUTOVER_DATE_NOT_REACHED",
  ]);
});

test("CUTOVER-02 strict-live passes only after maintenance is off and date is reached", () => {
  const result = evaluatePreCutoverGate({
    maintenanceEnabled: false,
    cutoverDate: "2027-01-01",
    today: "2027-01-01",
  });
  assert.equal(result.pass, true);
  assert.deepEqual(result.failures, []);
});

test("CUTOVER-03 current repository config makes --strict-live exit nonzero", () => {
  const run = spawnSync(process.execPath, ["scripts/ops/pre-cutover-gate.mjs", "--strict-live"], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /CMS_DRAFT_MAINTENANCE_ENABLED=true/);
  assert.match(run.stdout, /PRODUCTION_CUTOVER_DATE=2027-01-01/);
  assert.match(run.stderr, /STRICT_LIVE_BLOCKED/);
});
