import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

const workflowUrl = new URL("../../../.github/workflows/wix-published-site-runtime.yml", import.meta.url);
const legacyWorkflowUrl = new URL("../../../.github/workflows/wix-tpv-preview.yml", import.meta.url);
const previewWorkflowUrl = new URL("../../../.github/workflows/wix-preview-sandbox-tpv.yml", import.meta.url);
const smokeUrl = new URL("../../../scripts/wix-runtime-site-smoke.mjs", import.meta.url);

test("published-site smoke runs only on main push or explicit dispatch and never invokes Wix Preview", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.match(workflow, /WIX_RUNTIME_URL: https:\/\/www\.marianmadrid\.es/);
    assert.match(workflow, /WIX_TPV_E2E_MODE: read-only/);
    assert.match(workflow, /node scripts\/wix-runtime-site-smoke\.mjs/);
    assert.doesNotMatch(workflow, /^  pull_request:/m);
    assert.doesNotMatch(workflow, /CLI_API_KEY|wix login|wix preview|wix publish|wix-preview-pty|--publish|WIX_PREVIEW_URL/);
});



test("Wix Preview Sandbox workflow requires authenticated state and performs read-only checks", async () => {
    const workflow = await readFile(previewWorkflowUrl, "utf8");
    assert.match(workflow, /^  workflow_dispatch:/m);
    assert.match(workflow, /WIX_TPV_TARGET: preview/);
    assert.match(workflow, /WIX_PREVIEW_URL: \\$\{\\{ inputs\\.preview_url \\}\\}/);
    assert.match(workflow, /WIX_TPV_E2E_MODE: read-only/);
    assert.match(workflow, /secrets\.WIX_PREVIEW_STORAGE_STATE_JSON/);
    assert.match(workflow, /PREVIEW_STORAGE_STATE=VALIDATED/);
    assert.match(workflow, /Remove private Preview storage state/);
    assert.match(workflow, /node scripts\/wix-published-site-tpv-e2e\.mjs/);
    assert.doesNotMatch(workflow, /WIX_TPV_E2E_ALLOW_WRITES|WIX_TPV_OPENING_CASH|WIX_TPV_E2E_MODE: (?!read-only)/);
    assert.doesNotMatch(workflow, /^  pull_request:/m);
});

test("obsolete Wix Preview workflow is absent", async () => {
    await assert.rejects(access(legacyWorkflowUrl), { code: "ENOENT" });
});

test("retired Wix Preview authentication, smoke and publish tooling stays absent", async () => {
    const retiredPaths = [
        "../../../scripts/wix-preview-smoke.mjs",
        "../../../scripts/generate-wix-preview-storage-state.mjs",
        "../../../scripts/wix-preview-authenticated.mjs",
        "../../../scripts/generate-storage-state.js",
        "../../../scripts/wix-publish-pty.py",
        "../../../docs/PLAYWRIGHT-EDGE-AUTH.md",
    ];
    for (const relativePath of retiredPaths) {
        const url = new URL(relativePath, import.meta.url);
        await assert.rejects(access(url), { code: "ENOENT" }, relativePath + " must remain retired");
    }
});

test("retired editor Playwright configuration and Wix Preview runtime harness stay absent", async () => {
    const retiredPaths = [
        "../../../playwright.config.js",
        "../../../tests/README-playwright.md",
        "../../../tests/auth.setup.js",
        "../../../tests/wix-editor.spec.js",
        "../../../tests/runtime/runtime-all.spec.js",
        "../../../tests/runtime/caja-concurrency.spec.js",
    ];
    for (const relativePath of retiredPaths) {
        const url = new URL(relativePath, import.meta.url);
        await assert.rejects(access(url), { code: "ENOENT" }, relativePath + " must remain retired");
    }
});

test("published-site smoke is HTTPS-only, allowlisted and does not use authenticated state", async () => {
    const smoke = await readFile(smokeUrl, "utf8");
    assert.match(smoke, /process\.env\.WIX_RUNTIME_URL \|\| ""/);
    assert.doesNotMatch(smoke, /process\.env\.WIX_PREVIEW_URL/);
    assert.match(smoke, /WIX_RUNTIME_URL_HOST_NOT_ALLOWED/);
    assert.match(smoke, /LIVE_SITE_SMOKE_MUST_BE_READ_ONLY/);
    assert.match(smoke, /PUBLISHED_SITE_SMOKE_MUST_NOT_USE_AUTHENTICATED_STORAGE_STATE/);
    assert.match(smoke, /runtimeTarget: "PUBLISHED_SITE_READ_ONLY"/);
    assert.match(smoke, /const storageStatePath = String\(process\.env\.WIX_STORAGE_STATE_PATH \|\| ""\)\.trim\(\)/);
    assert.match(smoke, /assert\.equal\(storageStatePath, "", "PUBLISHED_SITE_SMOKE_MUST_NOT_USE_AUTHENTICATED_STORAGE_STATE"\)/);
    assert.doesNotMatch(smoke, /storageState\s*:/);
    assert.doesNotMatch(smoke, /WIX_EDITOR_PREVIEW|WIX_PREVIEW_URL/);
});
