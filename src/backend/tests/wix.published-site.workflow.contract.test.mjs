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
    assert.doesNotMatch(workflow, /^  pull_request:/m);
    assert.doesNotMatch(workflow, /CLI_API_KEY|wix login|wix preview|wix publish|wix-preview-pty|--publish|WIX_PREVIEW_URL/);
});

test("legacy Preview job is disabled with one valid YAML condition", async () => {
    const workflow = await readFile(legacyWorkflowUrl, "utf8");
    const job = workflow.match(/  wix-runtime-e2e:\n([\s\S]*?)\n    env:/);
    assert.ok(job, "legacy Preview job must remain structurally present");
    assert.match(job[1], /^    if: false$/m);
    assert.doesNotMatch(job[1], /^    if: github\./m);
});

test("published-site smoke permits only the production domain and does not require authenticated storage state", async () => {
    const smoke = await readFile(smokeUrl, "utf8");
    assert.match(smoke, /process\.env\.WIX_RUNTIME_URL \|\| ""/);
    assert.doesNotMatch(smoke, /process\.env\.WIX_PREVIEW_URL/);
    assert.match(smoke, /WIX_RUNTIME_URL_HOST_NOT_ALLOWED/);
    assert.match(smoke, /LIVE_SITE_SMOKE_MUST_BE_READ_ONLY/);
    assert.match(smoke, /PUBLISHED_SITE_SMOKE_MUST_NOT_USE_AUTHENTICATED_STORAGE_STATE/);
    assert.match(smoke, /runtimeTarget: "PUBLISHED_SITE_READ_ONLY"/);
    assert.match(smoke, /waitUntil: "load"/);
    assert.doesNotMatch(smoke, /isPublishedSite|previewOrigin|previewHost|WIX_EDITOR_PREVIEW/);
    assert.doesNotMatch(smoke, /context\.route\("\*\*\/\*"/);
});
