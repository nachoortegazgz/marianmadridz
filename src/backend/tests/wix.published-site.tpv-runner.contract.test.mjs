import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
    validatePublishedSiteUrl,
    validateWixPreviewUrl,
    isAllowedPublishedSiteOrigin,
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
    assert.ok(source.includes('process.env.WIX_TPV_TARGET || "published"'));
    assert.ok(source.includes("TPV_TEST_SITE_SHARED_CMS_IS_READ_ONLY_ONLY"));
    assert.ok(source.includes("WIX_TEST_SITE_SHARED_CMS_WITH_PUBLISHED_READ_ONLY"));
    assert.ok(source.includes('tpvUrl.searchParams.set("rc", "test-site")'));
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
    assert.ok(source.includes('runtimeTarget === "preview" ? "WIX_EDITOR_PREVIEW" : "PUBLISHED_SITE"'));
    assert.ok(source.includes('"WIX_EDITOR_PREVIEW"'));
    assert.ok(source.includes('? "WIX_EDITOR_PREVIEW"'));
    assert.match(source, /report\.environment = runtimeTarget === "preview"/);
    assert.doesNotMatch(source, /process\.env\.WIX_TPV_(?:DATA_)?ENVIRONMENT/);
    assert.ok(source.includes("WIX_TPV_QA_WINDOW_RESERVED"));
    assert.doesNotMatch(source, /executionMode === "session-open"/);
    assert.ok(source.includes('["bridge-smoke", "read-only", "e2e"]'));
    assert.ok(source.includes("createQaRecordMarker"));
    assert.ok(source.includes('report.result = "PASS";'));
    assert.ok(source.includes('tpvPageIdentity: "NOT_VERIFIED"'));
    assert.ok(source.includes('report.tpvPageIdentity = "WIX_TPV_WIDGET"'));
    assert.ok(source.includes('"TPV_PAGE_NOT_RENDERED"'));
    assert.ok(source.includes('reason: "SESSION_CLOSED_BY_TICKET_Z_READBACK"'));
    assert.ok(source.includes('"TICKET_Z_CLEANUP_NOT_CLOSED"'));
    assert.ok(source.includes("cleanupClosed: report.cleanup?.closed === true"));
    assert.doesNotMatch(source, /catch\s*\([^)]*\)\s*\{\s*\}/);
    assert.doesNotMatch(source, /randomInt|const marker = `QA-/);
    assert.ok(source.includes("WIX_EDITOR_PREVIEW_LIVE_NATIVE_CMS_OWNER_CONFIRMED"));
    assert.ok(source.includes("liveCmsSyntheticWritesConfirmed"));
    assert.ok(source.includes("const writeAuthorizationGate = writeMode"));
    assert.ok(source.includes("writesEnabled: writeAuthorizationGate"));
    assert.ok(source.includes("nativeCmsDataPlaneRuntimeVerified: false"));
    assert.ok(source.includes('wixAppDataEnvironment: runtimeTarget === "preview" ? "LIVE_SHARED_WITH_PUBLISHED_SITE" : "LIVE"'));
    assert.ok(source.includes("wixAppCollectionsSandboxed: false"));
    assert.match(source, /dataEnvironment: runtimeTarget === "preview"\s*\? "WIX_EDITOR_PREVIEW_LIVE_NATIVE_CMS_OWNER_CONFIRMED"/);
    assert.doesNotMatch(source, /liveCmsSyntheticWritesConfirmed \? "WIX_EDITOR_PREVIEW_LIVE_NATIVE_CMS_OWNER_CONFIRMED" : "WIX_EDITOR_PREVIEW_LIVE_NATIVE_CMS_OWNER_CONFIRMED"/);
    assert.ok(source.includes("wixAppLiveWritesAcknowledged"));
    assert.doesNotMatch(source, /WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED/);
    assert.ok(source.includes("const ticketZMarker = createRecordMarker();"));
    assert.equal((source.match(/recordMarker: ticketZMarker/g) || []).length, 2,
        "both Ticket Z count attempts must carry the same QA marker");
    assert.match(source, /externalPaymentsInvoked: 0/);
    assert.match(source, /manualOfflinePaymentsInvoked: 0/);
    assert.ok(source.includes("report.externalPaymentsInvoked === 0"));
    assert.ok(source.includes("report.manualOfflinePaymentsInvoked += 1"));
    assert.ok(source.includes("const [firstPartialEnvelope, concurrentPartialEnvelope] = await Promise.all(["));
    assert.ok(source.includes("SALE_COLLECT_PAYMENT_CARD_CONCURRENT_REPLAY"));
    assert.ok(source.includes("concurrentIdempotencyVerified: report.concurrentIdempotency?.tested === true"));
    assert.equal((source.match(/await runQa001NonStaff\(browser\)/g) || []).length, 1,
        "read-only QA-001 must run exactly once");
    assert.ok(source.includes("safeQaAnnotation"));
    assert.match(source, /markerFormat: "QA-AAAAMMDD-XXXXXXX"/);
    assert.doesNotMatch(source, /const marker = `PRUEBA-/);
    assert.doesNotMatch(source, /qaRole/);
});

test("TPV runner preserves native service workers and does not intercept all requests", async () => {
    const source = await readFile(runnerUrl, "utf8");
    assert.ok(source.includes('key !== "indexedDB"'));
    assert.ok(source.includes("browser.newContext({ ...(playwrightStorageState ? { storageState: playwrightStorageState } : {}) })"));
    assert.doesNotMatch(source, /serviceWorkers\s*:\s*["']block["']/);
    assert.doesNotMatch(source, /context\.route\(/);
});

test("read-only is the default and every write mode requires explicit QA and side-effect gates", async () => {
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
    assert.ok(source.includes("TPV_OPERATIONAL_WRITES_REQUIRE_WIX_EDITOR_PREVIEW"));
    assert.ok(source.includes("E2E writes require explicit acknowledgement that Wix App collections remain LIVE"));
    assert.match(workflow, /confirm_live_cms_synthetic_writes/);
    assert.match(workflow, /WIX_TPV_LIVE_CMS_SYNTHETIC_WRITES_CONFIRMED/);
    assert.ok(source.includes("E2E writes require explicit owner confirmation for synthetic writes to LIVE native CMS collections"));
    assert.match(workflow, /confirm_wix_app_live_writes/);
    assert.doesNotMatch(workflow, /CLI_API_KEY|@wix\\/cli|wix login|wix whoami/);
    assert.match(workflow, /WIX_TPV_WIX_APP_LIVE_WRITES_ACKNOWLEDGED/);
    assert.match(workflow, /Wix App collections.*remain LIVE/);
    assert.match(workflow, /report\.wixAppCollectionsSandboxed/);
    assert.match(workflow, /report\.wixAppLiveWritesAcknowledged/);
    assert.ok(source.includes('process.env.WIX_QA_CUSTOMER_NAME || ""'));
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

test("TPV Preview workflow requires MEMBER state for QA-001 and never references secrets in job.if", async () => {
    const workflow = await readFile(new URL("../../../.github/workflows/wix-preview-sandbox-tpv.yml", import.meta.url), "utf8");
    assert.ok(workflow.includes("WIX_TPV_NON_STAFF_STORAGE_STATE_JSON: ${{ secrets.WIX_TPV_NON_STAFF_STORAGE_STATE_JSON }}"));
    assert.ok(!workflow.includes("WIX_BOOKING_STORAGE_STATE_JSON"),
        "a generic booking-member session must not be used as proof of a non-staff identity");
    assert.ok(workflow.includes('raw="${WIX_TPV_NON_STAFF_STORAGE_STATE_JSON:-}"'));
    assert.ok(workflow.includes("WIX_TPV_NON_STAFF_STORAGE_STATE_JSON is required for read-only QA-001."));
    assert.ok(workflow.includes("QA001_MEMBER_SESSION=BLOCKED"));
    assert.ok(workflow.includes("            exit 1"));
    assert.ok(workflow.includes("tpv-test-site-summary.json"));
    assert.ok(workflow.includes("QA-001 non-staff backend denial:"));
    assert.ok(workflow.includes("mode: 0o600"));
    assert.ok(workflow.includes("if: always()"));
    assert.ok(workflow.includes('rm -f "$WIX_STORAGE_STATE_PATH"'));
    assert.ok(workflow.includes("WIX_TPV_NON_STAFF_STORAGE_STATE_PATH"));
    const ifLines = workflow.split(/\r?\n/).filter((line) => /^\s*if\s*:/.test(line));
    assert.ok(ifLines.every((line) => !/secrets\./.test(line)), "secrets must not be used in job/step if expressions");
    assert.ok(workflow.includes("WIX_TPV_E2E_MODE: ${{ inputs.execution_mode }}"));
    assert.ok(workflow.includes("https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview"));
    assert.ok(workflow.includes("WIX_TPV_E2E_ALLOW_WRITES: ${{ inputs.execution_mode == 'e2e' && 'YES' || '' }}"));
    assert.ok(workflow.includes("default: read-only"));
    assert.ok(workflow.includes("WIX_TPV_QA_WINDOW_RESERVED:"));
    assert.ok(workflow.includes("report.dataEnvironment"));
    assert.ok(workflow.includes("report.safeQaAnnotation?.markerFormat"));
});
