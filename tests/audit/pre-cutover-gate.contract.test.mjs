import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluatePreCutoverGate } from "../../scripts/ops/pre-cutover-gate.mjs";

test("release gate requires explicit disabled external writers and complete booking payment policy", () => {
  const result = evaluatePreCutoverGate({
    cutoverDate: "2026-12-31",
    today: "2026-12-31",
    sources: {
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
      allCode: "export const readExecutionTraces = true;",
    },
  });
  assert.deepEqual(result, { pass: true, failures: [] });
});
