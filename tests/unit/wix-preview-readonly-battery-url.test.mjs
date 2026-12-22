import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflowUrl = new URL("../../.github/workflows/wix-preview-readonly-battery.yml", import.meta.url);

test("TPV battery defaults to the canonical Wix Editor external Preview URL", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const canonical = "https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview";

    assert.ok(workflow.includes('default: "' + canonical + '"'));
    assert.ok(workflow.includes("https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/"));
    assert.ok(!workflow.includes("https://www.marianmadrid.es/tpv?rc=test-site"));
    assert.match(workflow, /case "\$WIX_PREVIEW_URL" in[\s\S]*nachoortegazgz-marianmadrid\.editor\.wix\.com\/html\/editor\/web\/renderer\/external_preview\/document/);
});

test("TPV battery does not inject retired environment overrides", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.doesNotMatch(workflow, /WIX_TPV_ENVIRONMENT:|WIX_TPV_DATA_ENVIRONMENT:/);
    assert.match(workflow, /native CMS data plane is LIVE/i);
});

test("TPV battery evaluates the storage-state secret instead of a literal placeholder", async () => {
    const workflow = await readFile(workflowUrl, "utf8");

    assert.match(workflow, /if \[ -z "\$\{WIX_TPV_STORAGE_STATE_JSON:-\}" \]; then/);
    assert.equal(workflow.includes('\\${WIX_TPV_STORAGE_STATE_JSON:-}'), false);
});
