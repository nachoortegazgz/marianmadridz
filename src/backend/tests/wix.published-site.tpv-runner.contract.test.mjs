import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
    validatePublishedSiteUrl,
    validateWixPreviewUrl,
    isAllowedPublishedSiteOrigin,
    isAllowedTpvParentOrigin,
} from "../../../scripts/published-site-url-guard.mjs";

const runnerUrl = new URL("../../../scripts/wix-published-site-tpv-e2e.mjs", import.meta.url);
const workflowUrl = new URL("../../../.github/workflows/wix-preview-sandbox-tpv.yml", import.meta.url);

test("published TPV target accepts only the Marian Madrid HTTPS apex and www origins", () => {
    assert.equal(validatePublishedSiteUrl("https://www.marianmadrid.es").origin, "https://www.marianmadrid.es");
    assert.equal(validatePublishedSiteUrl("https://marianmadrid.es/").origin, "https://marianmadrid.es");
    assert.equal(isAllowedPublishedSiteOrigin("https://www.marianmadrid.es"), true);
    assert.equal(isAllowedPublishedSiteOrigin("https://marianmadrid.es"), true);
});

test("published TPV target rejects Preview routes and unsafe URL forms", () => {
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

test("Preview target accepts the exact Wix External Preview document and explicitly marked Test Site routes", () => {
    const preview = validateWixPreviewUrl("https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview");
    assert.equal(preview.origin, "https://nachoortegazgz-marianmadrid.editor.wix.com");
    assert.equal(preview.pathname, "/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53");
    assert.equal(preview.searchParams.get("metaSiteId"), "188bed94-177c-4bc9-a9f0-35080d874f3e");
    assert.equal(preview.searchParams.get("dsOrigin"), "externalPreview");
    assert.equal(preview.searchParams.get("configName"), "externalPreview");

    const testSite = validateWixPreviewUrl("https://www.marianmadrid.es/catalogo?rc=test-site");
    assert.equal(testSite.origin, "https://www.marianmadrid.es");
    assert.equal(testSite.pathname, "/catalogo");
    assert.equal(testSite.searchParams.get("rc"), "test-site");
});

test("Preview target rejects changed Wix identity, query, origin and unsafe URL forms", () => {
    const rejected = [
        "",

        "https://nachoortegazgz-marianmadrid.editor.wix.com/",
        "https://nachoortegazgz-marianmadrid.editor.wix.com/tpv",
        "https://evil.example/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview",
        "http://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview",
        "https://nachoortegazgz-marianmadrid.editor.wix.com:8443/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview",
        "https://user:pass@nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview",
        "https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=wrong&dsOrigin=externalPreview&configName=externalPreview",
        "https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview&extra=1",
        "https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview#fragment",
    ];
    for (const value of rejected) {
        assert.throws(() => validateWixPreviewUrl(value), undefined, "must reject " + value);
    }
});

test("TPV runner keeps published and Preview targets explicit and separate", async () => {
    const source = await readFile(runnerUrl, "utf8");
    const navigation = await readFile(new URL("../../../scripts/wix-preview-tpv-navigation.mjs", import.meta.url), "utf8");
    assert.match(navigation, /const roles = \["button", "link", "menuitem", "tab"\]/);
    assert.ok(navigation.includes("WIX_PREVIEW_MENU_ITEM_CLICK_FAILED"));
    assert.ok(navigation.includes("WIX_PREVIEW_MENU_ITEM_VISIBLE_NOT_ACTIONABLE"));
    assert.ok(source.includes('process.env.WIX_TPV_TARGET || "published"'));
    assert.ok(source.includes('["published", "preview", "test-site"]'));
    assert.ok(source.includes("testSiteTarget"));
    assert.ok(source.includes("WIX_TEST_SITE_READ_ONLY"));
    assert.ok(source.includes("TPV_TEST_SITE_TARGET_IS_READ_ONLY"));
    assert.ok(source.includes('!writeMode || editorPreviewTarget'));
    assert.ok(source.includes("TPV_TEST_SITE_SHARED_CMS_IS_READ_ONLY_ONLY"));
    assert.ok(source.includes("WIX_TEST_SITE_SHARED_CMS_WITH_PUBLISHED_READ_ONLY"));
    assert.ok(source.includes("buildTpvPageUrl"));
    assert.equal((source.match(/buildTpvPageUrl\(\{ tpvPagePath, startUrl, runtimeTarget \}\)/g) || []).length, 2);
    assert.ok(source.includes('tpvFinalUrl.searchParams.get("rc"), "test-site"'));
    assert.ok(source.includes('process.env.WIX_RUNTIME_URL || ""'));
    assert.ok(source.includes('process.env.WIX_PREVIEW_URL || ""'));
    assert.ok(source.includes("validatePublishedSiteUrl(baseURL)"));
    assert.ok(source.includes("validateWixPreviewUrl(baseURL)"));
    assert.ok(source.includes("await navigateExternalPreviewToTpv(page)"));
    assert.ok(source.includes("WIX_PREVIEW_MENU_ITEM_AMBIGUOUS"));
    assert.ok(source.includes("previewNavigationSnapshot"));
    assert.ok(source.includes('candidate.getByRole(role, { name: pattern })'));
    assert.ok(source.includes("report.previewNavigationFailure"));
    assert.ok(source.includes("candidateLabels"));
    assert.ok(source.includes("report.previewNavigation"));
    assert.ok(source.includes("TPV_PARENT_ORIGIN_NOT_ALLOWED"));
    assert.ok(source.includes("WIX_TEST_SITE_READ_ONLY"));
    assert.ok(source.includes("WIX_TEST_SITE_SHARED_CMS_WITH_PUBLISHED_READ_ONLY"));
    assert.ok(source.includes('"WIX_EDITOR_PREVIEW"'));
    assert.ok(source.includes('? "WIX_EDITOR_PREVIEW"'));
    assert.match(source, /report\.environment = runtimeTarget === "test-site"/);
    assert.doesNotMatch(source, /process\.env\.WIX_TPV_(?:DATA_)?ENVIRONMENT/);
    assert.ok(source.includes("WIX_TPV_QA_WINDOW_RESERVED"));
    assert.doesNotMatch(source, /executionMode === "session-open"/);
    assert.ok(source.includes('["bridge-smoke", "read-only", "e2e"]'));
    assert.doesNotMatch(source, /createQaRecordMarker|createRecordMarker|recordMarker|PRUEBA-AAAAMMDD|persistExecutionTrace|EXECUTION_TRACE_CREATE/);
    assert.ok(source.includes('report.result = "PASS";'));
    assert.ok(source.includes('tpvPageIdentity: "NOT_VERIFIED"'));
    assert.ok(source.includes('report.tpvPageIdentity = "WIX_TPV_WIDGET"'));
    assert.ok(source.includes('"TPV_PAGE_NOT_RENDERED"'));
    assert.ok(source.includes('reason: "SESSION_CLOSED_BY_TICKET_Z_READBACK"'));
    assert.ok(source.includes('"TICKET_Z_CLEANUP_NOT_CLOSED"'));
    assert.ok(source.includes("cleanupClosed: report.cleanup?.closed === true"));
    assert.doesNotMatch(source, /catch\s*\([^)]*\)\s*\{\s*\}/);
    assert.doesNotMatch(source, /randomInt|const marker = `QA-/);
    assert.ok(source.includes("WIX_EDITOR_PREVIEW_NATIVE_CMS_SANDBOX_UNVERIFIED"));
    assert.ok(source.includes("cmsSandboxEnabledConfirmed"));
    assert.ok(source.includes("cmsSandboxEnabledRuntimeVerified: false"));
    assert.ok(source.includes('wixAppDataEnvironment: runtimeTarget === "preview" || runtimeTarget === "test-site" ? "LIVE_SHARED_WITH_PUBLISHED_SITE" : "LIVE"'));
    assert.ok(source.includes("wixAppCollectionsSandboxed: false"));
    assert.ok(source.includes("wixAppLiveWritesAcknowledged"));
    assert.doesNotMatch(source, /WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED/);
    assert.match(source, /externalPaymentsInvoked: 0/);
    assert.match(source, /manualOfflinePaymentsInvoked: 0/);
    assert.ok(source.includes("report.externalPaymentsInvoked === 0"));
    assert.ok(source.includes("report.manualOfflinePaymentsInvoked += 1"));
    assert.ok(source.includes("const [firstPartialEnvelope, concurrentPartialEnvelope] = await Promise.all(["));
    assert.ok(source.includes("SALE_COLLECT_PAYMENT_CARD_CONCURRENT_REPLAY"));
    assert.ok(source.includes("concurrentIdempotencyVerified: report.concurrentIdempotency?.tested === true"));
    assert.equal((source.match(/await runQa001NonStaff\(browser\)/g) || []).length, 1,
        "read-only QA-001 must run exactly once");
    assert.doesNotMatch(source, /const marker\s*=/);
    assert.doesNotMatch(source, /qaRole/);
});

test("TPV runner preserves native service workers and does not intercept all requests", async () => {
    const source = await readFile(runnerUrl, "utf8");
    assert.ok(source.includes('key !== "indexedDB"'));
    assert.ok(source.includes("browser.newContext({ ...(playwrightStorageState ? { storageState: playwrightStorageState } : {}) })"));
    assert.doesNotMatch(source, /serviceWorkers\s*:\s*["']block["']/);
    assert.doesNotMatch(source, /context\.route\(/);
});

test("Test Site workflow is fixed to read-only while runner keeps write gates closed", async () => {
    const source = await readFile(runnerUrl, "utf8");
    const workflow = await readFile(workflowUrl, "utf8");
    assert.ok(source.includes('process.env.WIX_TPV_E2E_MODE || "read-only"'));
    assert.ok(source.includes("WIX_TPV_E2E_ALLOW_WRITES"));
    assert.ok(source.includes("WIX_TPV_QA_SITE_CONFIRMED"));
    assert.ok(source.includes("WIX_TPV_QA_WINDOW_RESERVED"));
    assert.ok(source.includes("WIX_TPV_EXTERNAL_EFFECTS_GUARDED"));
    assert.ok(source.includes("WIX_TPV_AUTOMATIONS_GUARDED"));
    assert.ok(source.includes("WIX_TPV_NO_CUSTOMER_NOTIFICATIONS"));
    assert.ok(source.includes("this flag does not disable notifications"));
    assert.match(source, /automationsGuarded && noCustomerNotificationsConfirmed && fictitiousTransactionsConfirmed/);
    assert.ok(source.includes("WIX_TPV_FICTITIOUS_TRANSACTIONS"));
    assert.ok(source.includes('!writeMode || runtimeTarget === "preview"'));
    assert.ok(source.includes("TPV_TEST_SITE_TARGET_IS_READ_ONLY"));
    assert.ok(source.includes('!writeMode || editorPreviewTarget'));
    assert.ok(source.includes("TPV_TEST_SITE_SHARED_CMS_IS_READ_ONLY_ONLY"));
    assert.ok(source.includes("E2E writes require explicit acknowledgement that Wix App collections remain LIVE"));
    assert.ok(source.includes("wixAppCollectionsSandboxed: false"));
    assert.ok(source.includes("wixAppLiveWritesAcknowledged,"));
    assert.ok(source.includes('process.env.WIX_QA_CUSTOMER_NAME || ""'));
    assert.doesNotMatch(source, /Nacho Ortega/);
    assert.ok(source.includes('if (executionMode === "read-only")'));
    assert.ok(source.includes("noBusinessWritesInvoked"));
    assert.ok(source.includes("WIX_TEST_SITE_SHARED_CMS_WITH_PUBLISHED_READ_ONLY"));
    assert.ok(workflow.includes("WIX_TPV_E2E_MODE: read-only"));
    assert.ok(workflow.includes("https://www.marianmadrid.es/?rc=test-site"));
    assert.doesNotMatch(workflow, /confirm_cms_sandbox_enabled|WIX_TPV_E2E_ALLOW_WRITES/);
    assert.ok(workflow.includes("WIX_TPV_NON_STAFF_STORAGE_STATE_JSON"));
    assert.ok(workflow.includes("noBusinessWritesInvoked") || source.includes("noBusinessWritesInvoked"));
});

test("failed E2E session inspection is read-only and never auto-runs Ticket Z", async () => {
    const source = await readFile(runnerUrl, "utf8");
    const cleanup = source.match(/async function inspectOwnedE2eSessionAfterFailure\(\) \{([\s\S]*?)\n\}/);
    assert.ok(cleanup, "failed-session inspection must exist");
    assert.match(cleanup[1], /CASHIER_STATE/);
    assert.match(cleanup[1], /writerInvoked:\s*false/);
    assert.match(cleanup[1], /MANUAL_TICKET_Z_REQUIRED_AFTER_FAILED_E2E/);
    assert.doesNotMatch(cleanup[1], /invokeWidget\(frame,\s*"(?:TICKET_Z|CASH_MOVEMENTS_EXPORT|AUDIT_LIST|SESSION_OPEN)"/);
    assert.doesNotMatch(source, /attemptSafeE2eSessionClose|AUTOMATIC_SAFE_CLOSE_AFTER_E2E_FAILURE/);
    assert.match(source, /await inspectOwnedE2eSessionAfterFailure\(\)/);
});

test("QA-001 requires a dedicated non-staff session and only a read-only CASHIER_STATE probe", async () => {
    const source = await readFile(runnerUrl, "utf8");
    assert.ok(source.includes("WIX_TPV_NON_STAFF_STORAGE_STATE_PATH"));
    const start = source.indexOf("async function runQa001NonStaff");
    const end = source.indexOf("async function run()", start);
    assert.ok(start >= 0 && end > start, "QA-001 implementation must be a standalone helper");
    const qaBlock = source.slice(start, end);
    assert.ok(qaBlock.includes('invokeWidget(qaFrame, "CASHIER_STATE", {}, 20000)'));
    assert.ok(qaBlock.includes("BACKEND_FORBIDDEN_NO_RECONCILIATION"));
    assert.ok(qaBlock.includes("requiresReconciliation: false"));
    assert.ok(qaBlock.includes("NATIVE_VISIBILITY_BLOCKED_BACKEND_NOT_EXERCISED"));
    assert.ok(qaBlock.includes("QA001_MEMBER_CONTEXT_NOT_RESOLVED"));
    assert.ok(qaBlock.includes('value.code === "FORBIDDEN"'));
    assert.doesNotMatch(qaBlock, /qaRuntimeContext\?\.data\?\.role|qaRuntimeContext\?\.role/);
    assert.match(source, /await runQa001NonStaff\(browser\)/);
    assert.match(source, /QA001_BACKEND_FORBIDDEN_NOT_PROVEN/);
    assert.match(source, /QA001_NOT_EXECUTED/);
    assert.doesNotMatch(qaBlock, /passed: true, outcome: "NATIVE_VISIBILITY_BLOCKED/);
    assert.doesNotMatch(qaBlock, /QA001_SESSION_RESOLVED_AS_STAFF/);
    assert.ok(qaBlock.includes("SKIPPED_NON_STAFF_STORAGE_STATE_NOT_CONFIGURED"));
    assert.doesNotMatch(qaBlock, /SESSION_OPEN|SALE_REGISTER|SALE_COLLECT_PAYMENT|REFUND|TICKET_Z|TICKET_X/);
    const layer2 = await readFile(new URL("./run-layer2.mjs", import.meta.url), "utf8");
    assert.ok(layer2.includes("wix.published-site.tpv-runner.contract.test.mjs"));
});

test("Test Site workflow treats the non-staff QA-001 identity as optional and never references secrets in job.if", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.ok(workflow.includes("WIX_TPV_NON_STAFF_STORAGE_STATE_JSON: ${{ secrets.WIX_TPV_NON_STAFF_STORAGE_STATE_JSON }}"));
    assert.ok(!workflow.includes("WIX_BOOKING_STORAGE_STATE_JSON"));
    assert.ok(workflow.includes('raw="${WIX_TPV_NON_STAFF_STORAGE_STATE_JSON:-}"'));
    // QA-001 is supplemental: missing its separate identity must not block the STAFF read-only runtime probe.
    assert.ok(workflow.includes("optional non-staff session secret is not configured"));
    assert.ok(workflow.includes("QA001_MEMBER_SESSION=SKIPPED"));
    assert.doesNotMatch(workflow, /QA001_MEMBER_SESSION=BLOCKED/);
    assert.ok(workflow.includes("tpv-test-site-summary.json"));
    assert.ok(workflow.includes("mode: 0o600"));
    assert.ok(workflow.includes("if: always()"));
    assert.ok(workflow.includes('rm -f "${WIX_STORAGE_STATE_PATH:-$RUNNER_TEMP/mm-preview/storage-state.json}"'));
    assert.ok(workflow.includes("WIX_TPV_NON_STAFF_STORAGE_STATE_PATH"));
    const ifLines = workflow.split(/\r?\n/).filter((line) => /^\s*if\s*:/.test(line));
    assert.ok(ifLines.every((line) => !/secrets\./.test(line)));
    assert.ok(workflow.includes("WIX_TPV_E2E_MODE: read-only"));
    assert.ok(workflow.includes("https://www.marianmadrid.es/?rc=test-site"));
    assert.doesNotMatch(workflow, /confirm_cms_sandbox_enabled|WIX_TPV_E2E_ALLOW_WRITES/);
});

test("Authenticated TPV Test-Site route skips public probes while Wix is Draft", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.match(workflow, /expected_site_state:[\s\S]*?type: choice[\s\S]*?default: published/);
    assert.match(workflow, /TPV_TEST_SITE_RUNTIME=SKIPPED_SITE_DRAFT/);
    assert.equal((workflow.match(/if: env\.WIX_TPV_EXPECTED_SITE_STATE == 'published'/g) || []).length, 5);
    assert.match(workflow, /SKIPPED_SITE_DRAFT — public Test-Site route probe intentionally not executed/);
    assert.match(workflow, /Use wix-preview-readonly-battery.yml for authenticated TPV checks against Wix Editor external_preview/);
});

test("TPV parent-origin handshake allows exact Wix Editor Preview only for preview runtime", () => {
    const preview = "https://nachoortegazgz-marianmadrid.editor.wix.com";
    assert.equal(isAllowedTpvParentOrigin(preview, "preview"), true);
    for (const value of [
        "http://nachoortegazgz-marianmadrid.editor.wix.com",
        "https://nachoortegazgz-marianmadrid.editor.wix.com:8443",
        "https://user:pass@nachoortegazgz-marianmadrid.editor.wix.com",
        "https://evil.example",
        "https://marianmadrid.es",
        "https://www.marianmadrid.es",
        "https://nachoortegazgz-marianmadrid.editor.wix.com.evil.example",
    ]) assert.equal(isAllowedTpvParentOrigin(value, "preview"), false, value);
    assert.equal(isAllowedTpvParentOrigin("https://www.marianmadrid.es", "published"), true);
    assert.equal(isAllowedTpvParentOrigin("https://marianmadrid.es", "test-site"), true);
    assert.equal(isAllowedTpvParentOrigin(preview, "published"), false);
    assert.equal(isAllowedTpvParentOrigin(preview, "test-site"), false);
    assert.equal(isAllowedTpvParentOrigin("https://evil.example", "published"), false);
    assert.equal(isAllowedTpvParentOrigin("https://evil.example", "test-site"), false);
});
