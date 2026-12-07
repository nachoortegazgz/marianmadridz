import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflowUrl = new URL("../../../.github/workflows/wix-published-site-runtime.yml", import.meta.url);
const legacyWorkflowUrl = new URL("../../../.github/workflows/wix-tpv-preview.yml", import.meta.url);
const smokeUrl = new URL("../../../scripts/wix-runtime-site-smoke.mjs", import.meta.url);

test("published-site Runtime targets the live domain without invoking Wix Preview or Publish", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.match(workflow, /WIX_RUNTIME_URL: https:\/\/www\.marianmadrid\.es/);
    assert.match(workflow, /WIX_TPV_E2E_MODE: read-only/);
    assert.match(workflow, /node scripts\/wix-runtime-site-smoke\.mjs/);
    assert.doesNotMatch(workflow, /CLI_API_KEY|wix login|wix preview|wix publish|wix-preview-pty|--publish/);
});

test("legacy Preview workflow is disabled so pushes cannot create Preview deployments", async () => {
    const workflow = await readFile(legacyWorkflowUrl, "utf8");
    assert.match(workflow, /wix-runtime-e2e:[\s\S]*?if: false/);
});

test("published-site smoke accepts only HTTPS Marian Madrid production origins and remains read-only", async () => {
    const smoke = await readFile(smokeUrl, "utf8");
    assert.match(smoke, /process\.env\.WIX_RUNTIME_URL \|\| process\.env\.WIX_PREVIEW_URL/);
    assert.match(smoke, /WIX_RUNTIME_URL_HOST_NOT_ALLOWED/);
    assert.match(smoke, /LIVE_SITE_SMOKE_MUST_BE_READ_ONLY/);
    assert.match(smoke, /if \(!isPublishedSite && \["marianmadrid\.es", "www\.marianmadrid\.es"\]/);
    assert.match(smoke, /if \(!isPublishedSite && \["marianmadrid\.es", "www\.marianmadrid\.es"\]/);
});
