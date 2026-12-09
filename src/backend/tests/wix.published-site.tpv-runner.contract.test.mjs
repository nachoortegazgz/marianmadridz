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

test("authenticated TPV runner separates Published Online from the owner-provided Preview Sandbox route", async () => {
    const source = await readFile(runnerUrl, "utf8");
    assert.ok(source.includes('process.env.WIX_RUNTIME_URL || ""'));
    assert.ok(source.includes('process.env.WIX_TPV_RUNTIME_TARGET || "PUBLISHED_SITE"'));
    assert.ok(source.includes('assert.equal(tpvPagePath, "/tpv?rc=test-site"'));
    assert.ok(source.includes('assert.equal(tpvPagePath, "/tpv"'));
    assert.ok(source.includes("validatePublishedSiteUrl(baseURL)"));
    assert.ok(source.includes("isAllowedPublishedSiteOrigin(runtimeOrigin)"));
    assert.ok(source.includes('runtimeTarget,'));
    assert.doesNotMatch(source, /WIX_PREVIEW_URL|wix\\.to|WIX_EDITOR_PREVIEW|previewOrigin|previewHost/i);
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
    assert.ok(source.includes("WIX_TPV_NO_CUSTOMER_NOTIFICATIONS"));
    assert.ok(source.includes("this flag does not disable notifications"));
    assert.ok(source.includes("WIX_TPV_FICTITIOUS_TRANSACTIONS"));
    assert.ok(source.includes('process.env.WIX_QA_CUSTOMER_NAME || ""'));
    assert.ok(source.includes('process.env.WIX_QA_CUSTOMER_CONTACT_ID || ""'));
    assert.ok(source.includes('String(item.identityId || "").toLowerCase() === expectedTestCustomerContactId.toLowerCase()'));
    assert.ok(!source.includes("WIX_QA_CUSTOMER_" + "EMAIL"));
    assert.ok(!source.includes("WIX_QA_CUSTOMER_" + "PHONE"));
    assert.doesNotMatch(source, /Nacho Ortega/);
    assert.ok(source.includes('if (executionMode === "read-only")'));
    assert.ok(source.includes("noBusinessWritesInvoked"));
});


test("failed E2E session inspection is read-only and never auto-runs Ticket Z", async () => {
    const source = await readFile(runnerUrl, "utf8");
    const cleanup = source.match(/async function inspectOwnedE2eSessionAfterFailure\(\) \{([\s\S]*?)\n\}/);
    assert.ok(cleanup, "failed-session inspection must exist");
    assert.match(cleanup[1], /CASHIER_STATE/);
    assert.match(cleanup[1], /writerInvoked:\s*false/);
    assert.match(cleanup[1], /MANUAL_TICKET_Z_REQUIRED_AFTER_FAILED_E2E/);
    assert.doesNotMatch(cleanup[1], /invokeWidget\(frame,\s*"TICKET_Z"/);
    assert.doesNotMatch(cleanup[1], /SALE_REGISTER|SESSION_OPEN|CASH_MOVEMENTS_EXPORT/);
});
