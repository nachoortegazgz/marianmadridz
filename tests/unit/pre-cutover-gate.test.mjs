import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluatePreCutoverGate } from "../../scripts/ops/pre-cutover-gate.mjs";

const validSources = {
  internalConfig: `
    export const SHAREPOINT_SYNC_CONFIG = Object.freeze({ ENABLED: false });
    export const AEAT_TPV_FISCAL_WRITES_ENABLED = false;
    export const AEAT_ENVIRONMENT_CONFIG = Object.freeze({ PRODUCTION_APPROVED: false });
  `,
  bookingPolicy: `
    export const BOOKING_DEPOSIT_POLICY = Object.freeze({ DEPOSIT_AMOUNT_EUR: 0 });
    export const BOOKING_PAYMENT_CHANNEL_POLICY = Object.freeze({ ONLINE: true, IN_PERSON: true });
  `,
  allCode: "export const readExecutionTraces = true;",
};

test("strict gate passes only when every code invariant is explicit and safe", () => {
  assert.deepEqual(evaluatePreCutoverGate({
    cutoverDate: "2026-12-31", today: "2026-12-31", sources: validSources,
  }), { pass: true, failures: [] });
});

test("strict gate blocks missing SharePoint, booking zero-deposit and universal channel policies", () => {
  const result = evaluatePreCutoverGate({
    cutoverDate: "2026-12-31", today: "2026-12-31",
    sources: { ...validSources, internalConfig: "export const AEAT_TPV_FISCAL_WRITES_ENABLED = false;", bookingPolicy: "" },
  });
  assert.equal(result.pass, false);
  assert.deepEqual(result.failures, [
    "SHAREPOINT_SYNC_ENABLED_FALSE_NOT_DECLARED",
    "AEAT_PRODUCTION_APPROVAL_NOT_FALSE",
    "BOOKING_DEPOSIT_POLICY_ZERO_NOT_EXPLICIT",
    "BOOKING_PAYMENT_CHANNELS_NOT_UNIVERSALLY_ENABLED",
  ]);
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
