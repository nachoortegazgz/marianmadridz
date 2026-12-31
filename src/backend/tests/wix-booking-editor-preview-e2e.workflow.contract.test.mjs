import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

test("Bookings write E2E is manual and uses the operator-supplied annotation", async () => {
    const [workflow, runner] = await Promise.all([
        readFile(join(root, ".github/workflows/wix-booking-editor-preview-qa-e2e.yml"), "utf8"),
        readFile(join(root, "scripts/wix-booking-editor-preview-qa-e2e.mjs"), "utf8"),
    ]);
    assert.match(workflow, /workflow_dispatch:/);
    assert.doesNotMatch(workflow, /^\s{2}pull_request:/m);
    assert.match(workflow, /human_annotation:[\s\S]*required:\s*true/);
    assert.match(workflow, /WIX_BOOKING_QA_HUMAN_ANNOTATION:\s*\$\{\{\s*inputs\.human_annotation\s*\}\}/);
    assert.match(runner, /humanAnnotation\.length >= 3 && humanAnnotation\.length <= 200/);
    assert.match(runner, /preferences\.fill\(humanAnnotation\)/);
    assert.doesNotMatch(runner, /createQaRecordMarker|qaMarker|recordMarker/);
    assert.match(runner, /WIX_BOOKING_QA_WRITE_AUTHORIZED/);
    assert.match(workflow, /authorize_shared_cms_write:[\\s\\S]*required:\\s*true[\\s\\S]*default:\\s*false/);
    assert.match(workflow, /if: inputs\\.authorize_shared_cms_write == true/);
    await assert.rejects(readFile(join(root, "scripts/wix-booking-preview-runtime-e2e.mjs"), "utf8"), (error) => error?.code === "ENOENT");
    await assert.rejects(readFile(join(root, ".github/workflows/wix-booking-preview-runtime.yml"), "utf8"), (error) => error?.code === "ENOENT");
});
