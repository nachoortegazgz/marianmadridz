import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { evaluatePreCutoverGate } from "../../../scripts/ops/pre-cutover-gate.mjs";

test("CUTOVER-01 strict-live passes when the cutover date is reached", () => {
  const result = evaluatePreCutoverGate({
        cutoverDate: "2027-01-01",
    today: "2027-01-01",
  });
  assert.equal(result.pass, true);
  assert.deepEqual(result.failures, []);
});

test("CUTOVER-02 current repository config keeps strict-live blocked only by the future cutover date", () => {
  const run = spawnSync(process.execPath, ["scripts/ops/pre-cutover-gate.mjs", "--strict-live"], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /PRODUCTION_CUTOVER_DATE=2027-01-01/);
  assert.match(run.stderr, /STRICT_LIVE_BLOCKED: PRODUCTION_CUTOVER_DATE_NOT_REACHED/);
});
