import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const legacyWorkflowUrl = new URL("../../../.github/workflows/wix-tpv-preview.yml", import.meta.url);
const publishedWorkflowUrl = new URL("../../../.github/workflows/wix-published-site-runtime.yml", import.meta.url);
const smokeUrl = new URL("../../../scripts/wix-runtime-site-smoke.mjs", import.meta.url);

test("legacy Wix CLI Preview job remains disabled", async () => {
    const workflow = await readFile(legacyWorkflowUrl, "utf8");
    const job = workflow.match(/  wix-runtime-e2e:\n([\s\S]*?)\n    env:/);
    assert.ok(job, "legacy Preview job must remain present for traceability");
    assert.match(job[1], /^    if: false$/m);
    assert.equal((job[1].match(/^    if:/gm) || []).length, 1,
        "legacy Preview job must have exactly one job-level condition");
    assert.doesNotMatch(job[1], /^    if: github\./m);
});

test("published-site Runtime workflow targets Marian Madrid and never invokes Wix CLI, Preview or Publish", async () => {
    const workflow = await readFile(publishedWorkflowUrl, "utf8");
    assert.ok(workflow.includes("WIX_RUNTIME_URL: https://www.marianmadrid.es"));
    assert.ok(workflow.includes("WIX_TPV_E2E_MODE: read-only"));
    assert.ok(workflow.includes("node scripts/wix-runtime-site-smoke.mjs"));
    assert.ok(workflow.includes("permissions:\n  contents: read"));
    assert.doesNotMatch(workflow, /^  pull_request:/m,
        "published-site Runtime must not execute as an online pull-request check");
    assert.doesNotMatch(workflow, /CLI_API_KEY|wix login|wix preview|wix publish|wix-preview-pty|--publish|WIX_PREVIEW_URL/);
});

test("published-site crawler is HTTPS-only, host-allowlisted and public/read-only", async () => {
    const smoke = await readFile(smokeUrl, "utf8");
    assert.ok(smoke.includes('process.env.WIX_RUNTIME_URL || ""'));
    assert.doesNotMatch(smoke, /process\.env\.WIX_PREVIEW_URL/);
    assert.ok(smoke.includes("WIX_RUNTIME_URL_MUST_BE_HTTPS"));
    assert.ok(smoke.includes("WIX_RUNTIME_URL_HOST_NOT_ALLOWED"));
    assert.ok(smoke.includes("WIX_RUNTIME_URL_PORT_NOT_ALLOWED"));
    assert.ok(smoke.includes("PUBLISHED_SITE_SMOKE_MUST_NOT_USE_AUTHENTICATED_STORAGE_STATE"));
    assert.ok(smoke.includes("LIVE_SITE_SMOKE_MUST_BE_READ_ONLY"));
    assert.ok(smoke.includes('runtimeTarget: "PUBLISHED_SITE_READ_ONLY"'));
    assert.ok(smoke.includes('waitUntil: "load"'));
    assert.doesNotMatch(smoke, /context\.route\("\*\*\/\*"/);
    assert.doesNotMatch(smoke, /serviceWorkers:\s*"block"/);
    assert.doesNotMatch(smoke, /SESSION_OPEN|SALE_REGISTER|SALE_COLLECT_PAYMENT|TICKET_Z|REFUND/);
});

test("crawler accepts only HTTPS Marian origins and strips sensitive URL components before traversal", async () => {
    const smoke = await readFile(smokeUrl, "utf8");
    assert.ok(smoke.includes("function sameOriginOrMarianAlias"));
    assert.ok(smoke.includes('url.protocol === "https:"'));
    assert.ok(smoke.includes("!url.username"));
    assert.ok(smoke.includes("!url.password"));
    assert.ok(smoke.includes('url.port === ""'));
    assert.ok(smoke.includes("function normalizeInternalLink"));
    assert.ok(smoke.includes("SENSITIVE_QUERY_KEY.test(key)"));
    assert.ok(smoke.includes("SKIP_PATH.test(url.pathname)"));
    assert.ok(smoke.includes("runtimeHost: baseURL.hostname"));
    assert.doesNotMatch(smoke, /isPublishedSite|previewOrigin|previewHost|WIX_PREVIEW_URL|WIX_EDITOR_PREVIEW/);
});
