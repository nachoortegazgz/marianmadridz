import test from "node:test";
import assert from "node:assert/strict";
import { validateGovernance } from "../../scripts/check-ai-governance.mjs";

test("canonical AI governance documents remain coherent", () => {
  assert.deepEqual(validateGovernance(), []);
});
