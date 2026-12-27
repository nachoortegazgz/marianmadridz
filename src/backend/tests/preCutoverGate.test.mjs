import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { evaluatePreCutoverGate } from "../../../scripts/ops/pre-cutover-gate.mjs";

test("CUTOVER-01 strict-live requires an explicit operator-supplied date", () => {
  const run = spawnSync(process.execPath, ["scripts/ops/pre-cutover-gate.mjs", "--strict-live"], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stderr, /STRICT_LIVE_BLOCKED: RELEASE_CUTOVER_DATE_REQUIRED/);
});

test("CUTOVER-02 explicit future date remains a manual release gate", () => {
  const result = evaluatePreCutoverGate({
    cutoverDate: "2027-01-01",
    today: "2026-12-27",
  });
  assert.equal(result.pass, false);
  assert.deepEqual(result.failures, ["RELEASE_CUTOVER_DATE_NOT_REACHED"]);
});

test("CUTOVER-03 invalid explicit date is rejected", () => {
  const result = evaluatePreCutoverGate({
    cutoverDate: "2026-02-31",
    today: "2026-12-27",
  });
  assert.equal(result.pass, false);
  assert.deepEqual(result.failures, ["RELEASE_CUTOVER_DATE_INVALID"]);
});
