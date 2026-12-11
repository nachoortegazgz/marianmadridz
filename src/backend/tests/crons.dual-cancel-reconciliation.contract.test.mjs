import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../crons.js", import.meta.url), "utf8");
const start = source.indexOf("export async function reconcileInconsistentDualPairs()");
const end = source.indexOf("// =============================================================================\n// CRON 7:", start);
const reconciler = start >= 0 && end > start ? source.slice(start, end) : "";

test("dual pair reconciler verifies native and CMS cancellation states before RECONCILED", () => {
    assert.ok(reconciler.length > 0);
    assert.match(reconciler, /assessDualCancellationState\(/);
    assert.match(reconciler, /DUAL_CANCELLATION_STATUS_MISMATCH/);
    assert.match(reconciler, /DUAL_CANCELLATION_STATUS_UNVERIFIED/);
    assert.ok(reconciler.indexOf("assessDualCancellationState(") < reconciler.indexOf('status: "RECONCILED"'));
});
