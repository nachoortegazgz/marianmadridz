import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { evaluatePreCutoverGate } from "../../../scripts/ops/pre-cutover-gate.mjs";

const validSources = {
  internalConfig: `
    export const SHAREPOINT_SYNC_CONFIG = Object.freeze({ ENABLED: false });
    export const AEAT_TPV_FISCAL_WRITES_ENABLED = false;
    export const AEAT_ENVIRONMENT_CONFIG = Object.freeze({
      DEFAULT_ENVIRONMENT: "TEST_EXTERNAL",
      PRODUCTION_APPROVED: false,
      ALLOWED_ENVIRONMENTS: Object.freeze(["TEST_EXTERNAL"]),
    });
    export const DEPOSIT_POLICY = Object.freeze({
      DEFAULT_DEPOSIT_TYPE: "FREE",
      DEFAULT_DEPOSIT_AMOUNT_EUR: 0,
      UNIVERSAL_CHANNELS_ENABLED: true,
    });
  `,
  bookingPolicy: "",
  allCode: "export const readExecutionTraces = true;",
};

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
    sources: validSources,
  });
  assert.equal(result.pass, false);
  assert.deepEqual(result.failures, ["RELEASE_CUTOVER_DATE_NOT_REACHED"]);
});

test("CUTOVER-03 invalid explicit date is rejected", () => {
  const result = evaluatePreCutoverGate({
    cutoverDate: "2026-02-31",
    today: "2026-12-27",
    sources: validSources,
  });
  assert.equal(result.pass, false);
  assert.deepEqual(result.failures, ["RELEASE_CUTOVER_DATE_INVALID"]);
});

test("CUTOVER-04 canonical policy constants are mandatory and fail closed", () => {
  const sources = {
    ...validSources,
    internalConfig: validSources.internalConfig.replace('UNIVERSAL_CHANNELS_ENABLED: true', 'UNIVERSAL_CHANNELS_ENABLED: false'),
  };
  const result = evaluatePreCutoverGate({
    cutoverDate: "2026-12-27",
    today: "2026-12-27",
    sources,
  });
  assert.equal(result.pass, false);
  assert.deepEqual(result.failures, ["DEPOSIT_POLICY_CHANNELS_NOT_UNIVERSALLY_ENABLED"]);
});
