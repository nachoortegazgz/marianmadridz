import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
    validatePublishedSiteUrl,
    isAllowedPublishedSiteOrigin,
} from "../../../scripts/published-site-url-guard.mjs";

const runnerUrl = new URL("../../../scripts/wix-published-site-tpv-e2e.mjs", import.meta.url);

test("published TPV runner accepts only the Marian Madrid HTTPS apex and www origins", () => {
    assert.equal(validatePublishedSiteUrl("https://www.marianmadrid.es").origin, "https://www.marianmadrid.es");
    assert.equal(validatePublishedSiteUrl("https://marianmadrid.es/").origin, "https://marianmadrid.es");
    assert.equal(isAllowedPublishedSiteOrigin("https://www.marianmadrid.es"), true);
    assert.equal(isAllowedPublishedSiteOrigin("https://marianmadrid.es"), true);
});

test("published TPV runner rejects Preview, foreign, insecure and non-root targets", () => {
    const rejected = [
        "",
        "not-a-url",
        "http://www.marianmadrid.es/",
        "https://wix.to/abc123",
        "https://evil.example/",
        "https://www.marianmadrid.es:8443/",
        "https://www.marianmadrid.es/tpv",
        "https://www.marianmadrid.es/?token=secret",
        "https://www.marianmadrid.es/#session",
        "https://user:pass@www.marianmadrid.es/",
    ];
    for (const value of rejected) {
        assert.throws(() => validatePublishedSiteUrl(value), undefined, "must reject " + value);
    }
});

test("authenticated TPV runner uses the published runtime URL and has no Preview fallback", async () => {
    const source = await readFile(runnerUrl, "utf8");
    assert.ok(source.includes('process.env.WIX_RUNTIME_URL || ""'));
    assert.doesNotMatch(source, /WIX_PREVIEW_URL|wix\.to|WIX_EDITOR_PREVIEW|previewOrigin|previewHost/i);
    assert.ok(source.includes("validatePublishedSiteUrl(baseURL)"));
    assert.ok(source.includes("isAllowedPublishedSiteOrigin(runtimeOrigin)"));
    assert.ok(source.includes('runtimeTarget: "PUBLISHED_SITE"'));
});

test("published TPV runner preserves native service workers and does not intercept all requests", async () => {
    const source = await readFile(runnerUrl, "utf8");
    assert.ok(source.includes("browser.newContext({ ...(storageState ? { storageState } : {}) })"));
    assert.doesNotMatch(source, /serviceWorkers\s*:\s*["']block["']/);
    assert.doesNotMatch(source, /context\.route\(/);
});

test("read-only is the default and every write mode requires explicit QA and side-effect gates", async () => {
    const source = await readFile(runnerUrl, "utf8");
    assert.ok(source.includes('process.env.WIX_TPV_E2E_MODE || "read-only"'));
    assert.ok(source.includes("WIX_TPV_E2E_ALLOW_WRITES"));
    assert.ok(source.includes("WIX_TPV_QA_SITE_CONFIRMED"));
    assert.ok(source.includes("WIX_TPV_EXTERNAL_EFFECTS_GUARDED"));
    assert.ok(source.includes("WIX_TPV_AUTOMATIONS_GUARDED"));
    assert.ok(source.includes("WIX_TPV_FICTITIOUS_TRANSACTIONS"));
    assert.ok(source.includes('process.env.WIX_QA_CUSTOMER_NAME || ""'));
    assert.doesNotMatch(source, /Nacho Ortega/);
    assert.ok(source.includes('if (executionMode === "read-only")'));
    assert.ok(source.includes("noBusinessWritesInvoked"));
});


test("authenticated TPV Runtime workflow is manual, confirmed and read-only only", async () => {
    const workflow = await readFile(new URL("../../../.github/workflows/wix-published-site-tpv-readonly.yml", import.meta.url), "utf8");
    assert.match(workflow, /workflow_dispatch:/);
    assert.doesNotMatch(workflow, /^\s{2}push:/m);
    assert.doesNotMatch(workflow, /^\s{2}pull_request:/m);
    assert.match(workflow, /confirmacion == 'SOLO_LECTURA'/);
    assert.match(workflow, /WIX_TPV_E2E_MODE: read-only/);
    assert.match(workflow, /WIX_TPV_RUNTIME_URL|WIX_RUNTIME_URL/);
    assert.match(workflow, /secrets\.WIX_TPV_STORAGE_STATE_JSON/);
    assert.match(workflow, /persist-credentials: false/);
    assert.match(workflow, /WIX_TPV_E2E_ALLOW_WRITES: ""/);
    assert.match(workflow, /WIX_TPV_OPENING_CASH: ""/);
    assert.doesNotMatch(workflow, /WIX_TPV_E2E_MODE: (session-open|e2e)/);
    assert.doesNotMatch(workflow, /WIX_QA_CUSTOMER_(NAME|EMAIL|PHONE)/);
    assert.doesNotMatch(workflow, /WIX_TPV_E2E_ALLOW_WRITES: YES/);
    assert.match(workflow, /Remove private QA session/);
    assert.match(workflow, /Upload redacted Runtime evidence/);
});

test("read-only TPV runner returns before any session-open or transaction method", async () => {
    const source = await readFile(runnerUrl, "utf8");
    const readOnlyStart = source.indexOf('if (executionMode === "read-only")');
    const readOnlyEnd = source.indexOf('let testCustomerContactId = null;', readOnlyStart);
    assert.ok(readOnlyStart >= 0);
    assert.ok(readOnlyEnd > readOnlyStart);
    const readOnlyBlock = source.slice(readOnlyStart, readOnlyEnd).replace(/\/\/.*$/gm, "");
    assert.match(readOnlyBlock, /return;/);
    assert.doesNotMatch(readOnlyBlock, /SESSION_OPEN|CASH_MOVEMENT(?!S_EXPORT)|TPV_SALE|TICKET_X|TICKET_Z|REFUND|PAYMENT/);
});

test("session-open mode cannot adopt a pre-existing session and requires canonical Caja read-back", async () => {
    const source = await readFile(runnerUrl, "utf8");
    assert.match(source, /state\.operationalStatus === "ABIERTA"[\s\S]*?PREEXISTING_OPEN_SESSION_NOT_TOUCHED/);
    assert.match(source, /state\.canOpenSession !== true/);
    assert.match(source, /ownedSessionId = sessionId/);
    assert.match(source, /projectionStatus, "CANONICAL"/);
    assert.match(source, /report\.result = "PASS_SESSION_OPEN"/);
    assert.match(source, /if \(executionMode !== "e2e" \|\| !ownedSessionId/);
});
