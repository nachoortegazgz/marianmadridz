import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluatePreCutoverGate } from "../../scripts/ops/pre-cutover-gate.mjs";

const validSources = {
  internalConfig: `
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
  allCode: "export const readExecutionTraces = true;",
};

test("strict gate passes only when every code invariant is explicit and safe", () => {
  assert.deepEqual(evaluatePreCutoverGate({
    cutoverDate: "2026-12-31", today: "2026-12-31", sources: validSources,
  }), { pass: true, failures: [] });
});

test("strict gate blocks missing AEAT and booking zero-deposit and universal channel policies", () => {
  const result = evaluatePreCutoverGate({
    cutoverDate: "2026-12-31", today: "2026-12-31",
    sources: { ...validSources, internalConfig: "export const AEAT_TPV_FISCAL_WRITES_ENABLED = false;" },
  });
  assert.equal(result.pass, false);
  assert.deepEqual(result.failures, [
    "AEAT_PRODUCTION_APPROVAL_NOT_FALSE",
    "AEAT_TEST_EXTERNAL_ONLY_NOT_DECLARED",
    "DEPOSIT_POLICY_FREE_ZERO_NOT_EXPLICIT",
    "DEPOSIT_POLICY_CHANNELS_NOT_UNIVERSALLY_ENABLED",
  ]);
});

test("strict gate rejects a reintroduced global SharePoint sync latch", () => {
  const result = evaluatePreCutoverGate({
    cutoverDate: "2026-12-31", today: "2026-12-31",
    sources: { ...validSources, internalConfig: validSources.internalConfig + '\nexport const SHAREPOINT_SYNC_CONFIG = Object.freeze({ ENABLED: false });' },
  });
  assert.deepEqual(result.failures, ["SHAREPOINT_GLOBAL_SYNC_LATCH_PRESENT"]);
});
test("strict gate blocks synthetic trace backdoors", () => {
  const result = evaluatePreCutoverGate({
    cutoverDate: "2026-12-31", today: "2026-12-31",
    sources: { ...validSources, allCode: "export const createExecutionTrace = webMethod(Permissions.Anyone, handler);" },
  });
  assert.deepEqual(result.failures, ["SYNTHETIC_TRACE_BACKDOOR_PRESENT"]);
});

test("pre-cutover gate blocks future cutover dates", () => {
  assert.deepEqual(evaluatePreCutoverGate({
    cutoverDate: "2027-01-01", today: "2026-12-31", sources: validSources,
  }), { pass: false, failures: ["RELEASE_CUTOVER_DATE_NOT_REACHED"] });
});

test("pre-cutover gate rejects impossible calendar dates", () => {
  assert.deepEqual(evaluatePreCutoverGate({
    cutoverDate: "2026-02-31", today: "2026-12-31", sources: validSources,
  }), { pass: false, failures: ["RELEASE_CUTOVER_DATE_INVALID"] });
});

test("pre-cutover gate rejects invalid current date input", () => {
  assert.deepEqual(evaluatePreCutoverGate({
    cutoverDate: "2026-12-31", today: "2026-13-01", sources: validSources,
  }), { pass: false, failures: ["CURRENT_DATE_INVALID"] });
});
