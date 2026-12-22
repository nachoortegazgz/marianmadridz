import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluatePreCutoverGate } from "../../scripts/ops/pre-cutover-gate.mjs";

test("pre-cutover gate passes only when maintenance is off and date has arrived", () => {
  assert.deepEqual(evaluatePreCutoverGate({
    maintenanceEnabled: false,
    cutoverDate: "2026-12-22",
    today: "2026-12-22",
  }), { pass: true, failures: [] });
});

test("pre-cutover gate blocks while draft maintenance remains enabled", () => {
  assert.deepEqual(evaluatePreCutoverGate({
    maintenanceEnabled: true,
    cutoverDate: "2026-12-22",
    today: "2026-12-22",
  }), { pass: false, failures: ["CMS_DRAFT_MAINTENANCE_MUST_BE_FALSE"] });
});

test("pre-cutover gate blocks future cutover dates", () => {
  assert.deepEqual(evaluatePreCutoverGate({
    maintenanceEnabled: false,
    cutoverDate: "2027-01-01",
    today: "2026-12-22",
  }), { pass: false, failures: ["PRODUCTION_CUTOVER_DATE_NOT_REACHED"] });
});

test("pre-cutover gate rejects impossible calendar dates", () => {
  assert.deepEqual(evaluatePreCutoverGate({
    maintenanceEnabled: false,
    cutoverDate: "2026-02-31",
    today: "2026-12-22",
  }), { pass: false, failures: ["PRODUCTION_CUTOVER_DATE_INVALID"] });
});

test("pre-cutover gate rejects invalid current date input", () => {
  assert.deepEqual(evaluatePreCutoverGate({
    maintenanceEnabled: false,
    cutoverDate: "2026-12-22",
    today: "2026-13-01",
  }), { pass: false, failures: ["CURRENT_DATE_INVALID"] });
});
