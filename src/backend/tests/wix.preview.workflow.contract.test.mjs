import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflowUrl = new URL("../../../.github/workflows/wix-tpv-preview.yml", import.meta.url);
const runnerUrl = new URL("../../../scripts/wix-preview-tpv-e2e.mjs", import.meta.url);
const siteSmokeUrl = new URL("../../../scripts/wix-runtime-site-smoke.mjs", import.meta.url);
const controllerUrl = new URL("../../public/tpvPageController.js", import.meta.url);
const qualityWorkflowUrl = new URL("../../../.github/workflows/backend-offline-quality.yml", import.meta.url);

test("WIX-PREVIEW-01 remote Runtime runs read-only on trusted PR/push and supports manual synthetic writes", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.ok(workflow.includes("push:"));
    assert.ok(workflow.includes("pull_request:"));
    assert.ok(workflow.includes("workflow_dispatch:"));
    assert.match(workflow, /if: github\.event_name != 'pull_request' \|\| github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
    assert.ok(workflow.includes("default: read-only"));
    assert.ok(workflow.includes('node-version: "24.22.1"'));
    assert.ok(workflow.includes("secrets.CLI_API_KEY"));
    assert.ok(workflow.includes("secrets.STORAGE_STATE_B64"));
    assert.ok(workflow.includes("Create Wix Preview from the exact checkout"));
    assert.ok(workflow.includes("Execute Wix Runtime E2E against generated Preview"));
    assert.ok(!workflow.includes("site_published_once"));
});

test("WIX-PREVIEW-02 workflow bootstraps the published-site prerequisite only through confirmed main-branch publish", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const pty = await readFile(new URL("../../../scripts/wix-preview-pty.py", import.meta.url), "utf8");
    assert.match(workflow, /188bed94-177c-4bc9-a9f0-35080d874f3e/);
    assert.match(workflow, /uiVersion/);
    assert.match(workflow, /npm install --global @wix\/cli@1\.2\.22/);
    assert.match(workflow, /publish_site_confirmed:[\s\S]*?default: NO/);
    assert.ok(workflow.includes("github.event_name == 'workflow_dispatch' && inputs.publish_site_confirmed == 'YES'"));
    assert.ok(workflow.includes("github.event_name == 'push' && startsWith(github.event.head_commit.message, '[WIX-PUBLISH-BOOTSTRAP]')"));
    assert.match(workflow, /GITHUB_REF.*refs\/heads\/main/);
    assert.match(workflow, /python3 scripts\/wix-preview-pty\.py --publish/);
    assert.match(workflow, /python3 scripts\/wix-preview-pty\.py/);
    assert.match(workflow, /wix-preview-url\.txt/);
    assert.match(pty, /os\.execvp\("wix", \["wix", command\]\)/);
    assert.match(pty, /PUBLISH_SELECTOR_RE/);
    assert.match(pty, /DEFAULT_BRANCH_SOURCE_RE/);
    assert.match(pty, /def highlighted_source/);
    assert.match(pty, /selector_cursor_moved/);
    assert.match(pty, /wait_for_highlighted_source/);
    assert.match(pty, /ansi_publish_selector/);
    assert.match(pty, /ansi_preview_selector/);
    assert.ok(pty.includes("94m●") && pty.includes("Latest commit from the default branch"));
    assert.match(pty, /Remote - default branch/);
    assert.ok(pty.includes("Latest commit from origin/main"));
    assert.match(pty, /SOURCE_SELECTION_ACK_RE[\s\S]*Latest commit from/);
    assert.ok(pty.includes("final_log = clean_output(output.decode"));
    assert.match(pty, /WIX_PUBLISH_LOG_PATH/);
    assert.ok(pty.includes(String.raw`os.write(master_fd, b"\r")`));
    assert.match(workflow, /inputs\.publish_site_confirmed == 'YES'/);
    assert.ok(workflow.includes("startsWith(github.event.head_commit.message, '[WIX-PUBLISH-BOOTSTRAP]')"));
    assert.match(workflow, /wix-publish\.log/);
    assert.ok(workflow.includes("Selecting remote default branch (main)."));
    assert.ok(pty.includes("❯ Remote - default branch"));
    assert.match(pty, /PUBLISH_CONFIRM_RE/);
    assert.match(pty, /published_site_url/);
});

test("WIX-PREVIEW-03 workflow executes browser Runtime E2E and does not cancel an active cash session", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.match(workflow, /node scripts\/wix-preview-tpv-e2e\.mjs/);
    assert.match(workflow, /cancel-in-progress: false/);
    assert.match(workflow, /timeout-minutes: 75/);
    assert.match(workflow, /python3 scripts\/wix-preview-pty\.py --self-test/);
});

test("WIX-PREVIEW-04 authenticated browser state is secret-backed and never uploaded", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.match(workflow, /secrets\.STORAGE_STATE_B64/);
    assert.match(workflow, /if: github\.event_name != 'workflow_dispatch' \|\| inputs\.mode != 'bridge-smoke'/);
    assert.match(workflow, /Buffer\.from\(encoded, "base64"\)/);
    assert.match(workflow, /base64url/);
    assert.match(workflow, /cookies\[\] and origins\[\]/);
    assert.match(workflow, /RUNNER_TEMP/);
    assert.match(workflow, /chmod 600/);
    assert.match(workflow, /Upload anonymized Runtime evidence and Preview locator/);
    assert.doesNotMatch(workflow, /path:[\s\S]{0,200}storage-state\.json/);
});

test("WIX-PREVIEW-05 runner is non-destructive and verifies the native Wix order, Ticket X and Ticket Z", async () => {
    const runner = await readFile(runnerUrl, "utf8");
    assert.match(runner, /PREEXISTING_OPEN_SESSION_NOT_TOUCHED/);
    assert.match(runner, /process\.env\.PLAYWRIGHT_CHANNEL \? \{ channel: process\.env\.PLAYWRIGHT_CHANNEL \} : \{\}/);
    assert.doesNotMatch(runner, /invokeWidget\(frame,\s*"SESSION_CLOSE"/);
    assert.doesNotMatch(runner, /PARTIAL_CASH_COUNT|partialCountMovementId|partialCountMinor/);
    assert.match(runner, /SALE_READBACK/);
    assert.match(runner, /cashSaleIdempotencyKey/);
    assert.match(runner, /PAGO_TPV_CONFIRMADO/);
    assert.match(runner, /cashierProjection/);
    assert.match(runner, /orderPersisted/);
    assert.match(runner, /TICKET_X/);
    assert.match(runner, /TICKET_Z/);
    assert.match(runner, /TICKET_Z_CLOSED/);
});

test("WIX-PREVIEW-06 authenticated read-only is the default; bridge smoke is explicit", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");
    const controller = await readFile(controllerUrl, "utf8");
    assert.ok(workflow.includes("default: read-only"));
    assert.match(workflow, /github\.event_name != 'workflow_dispatch' \|\| inputs\.mode != 'bridge-smoke'/);
    assert.match(workflow, /confirm_writes:[\s\S]*?default: NO/);
    assert.match(workflow, /qa_site_confirmed:[\s\S]*?owner-designated QA site[\s\S]*?default: NO/);
    assert.match(workflow, /external_effects_guarded:[\s\S]*?no real charges[\s\S]*?default: NO/);
    assert.match(runner, /WIX_TPV_E2E_MODE \|\| "read-only"/);
    assert.match(runner, /\["bridge-smoke", "read-only", "session-open", "e2e"\]/);
    assert.match(runner, /report\.result = "PASS_BRIDGE_SMOKE"/);
    assert.match(runner, /readOnly: !writeMode/);
    assert.match(runner, /executionMode === "bridge-smoke"/);
    assert.match(runner, /waitUntil: "commit"/);
    assert.doesNotMatch(runner, /waitUntil: "domcontentloaded"/);
    assert.match(runner, /new URL\(tpvPagePath, startUrl\)/);
    assert.match(runner, /Navigate directly to the TPV route/);
    assert.match(runner, /report\.widgetDiscovery =/);
    assert.match(runner, /iframeCount: iframeSummaries\.length/);
    assert.match(runner, /timeoutMs = 30000/);
    assert.match(runner, /executionMode === "e2e"/);
    assert.match(runner, /WIX_TPV_E2E_ALLOW_WRITES=YES/);
    assert.match(runner, /WIX_TPV_QA_SITE_CONFIRMED=YES/);
    assert.match(runner, /WIX_TPV_EXTERNAL_EFFECTS_GUARDED=YES/);
    assert.doesNotMatch(runner, /WIX_TPV_DATA_ISOLATION_CONFIRMED|CMS Preview isolation/);
    assert.ok(
        runner.indexOf('if (executionMode === "read-only")') <
        runner.indexOf('phase = "session-open"'),
        "Read-only return must precede SESSION_OPEN"
    );
    assert.match(runner, /report\.result = "PASS_READ_ONLY"/);
    assert.doesNotMatch(runner, /PAYMENT_SIMULATE|simulatedGatewayInvoked|simulatedPayment|simulated-payment-gateway/);
    assert.doesNotMatch(controller, /PAYMENT_SIMULATE|simularPasarelaPago/);
    assert.match(runner, /externalPaymentConfirmed/);
    assert.match(runner, /externalReference/);
    assert.match(runner, /noBusinessWritesInvoked/);
    assert.ok(runner.includes("data.capabilities"));
    assert.ok(runner.includes("permissionsStatus"));
    assert.ok(runner.includes("window.__tpvE2eContext"));
    assert.match(runner, /report\.runtimeContext\.role/);
});


test("WIX-PREVIEW-06A captures the initial Wix context before TPV frame discovery", async () => {
    const runner = await readFile(runnerUrl, "utf8");
    const contextSetup = runner.indexOf("await context.addInitScript");
    const navigation = runner.indexOf("await page.goto(tpvUrl.href");
    const frameDiscovery = runner.indexOf("frame = await waitForTpvFrame(page)");
    assert.ok(contextSetup >= 0, "Early message capture must be installed");
    assert.ok(contextSetup < navigation, "Message capture must precede TPV navigation");
    assert.ok(navigation < frameDiscovery, "TPV navigation must precede frame discovery");
    assert.match(runner, /window\.__tpvE2eCaptureInstalled = true/);
    assert.match(runner, /window\.__tpvE2eContext = data\.payload \|\| \{\}/);
    assert.doesNotMatch(runner, /async function installResponseCapture/);
});

test("WIX-PREVIEW-07 local storageState generator is authenticated, local-only and does not expose credentials", async () => {
    const generator = await readFile(new URL("../../../scripts/generate-wix-preview-storage-state.mjs", import.meta.url), "utf8");
    const gitignore = await readFile(new URL("../../../.gitignore", import.meta.url), "utf8");
    assert.match(generator, /WIX_PREVIEW_URL/);
    assert.match(generator, /PLAYWRIGHT_MODULE_ROOT/);
    assert.match(generator, /browserChannel = String\(env\.PLAYWRIGHT_CHANNEL \|\| "msedge"\)/);
    assert.match(generator, /chromium\.launch\(\{ channel: browserChannel, headless: false \}\)/);
    const playwrightConfig = await readFile(new URL("../../../playwright.config.js", import.meta.url), "utf8");
    assert.match(playwrightConfig, /channel: process\.env\.PLAYWRIGHT_CHANNEL \|\| 'msedge'/);
    assert.match(generator, /context\.storageState\(\{ indexedDB: true \}\)/);
    assert.match(generator, /origin\.indexedDB\?\.length/);
    assert.match(generator, /writeFile\(outputPath, JSON\.stringify\(state, null, 2\)/);
    assert.match(generator, /metaSiteId/);
    assert.match(generator, /new URL\("\/tpv", landingUrl\)/);
    assert.match(generator, /waitUntil: "commit"/);
    assert.doesNotMatch(generator, /waitUntil: "domcontentloaded"/);
    assert.match(generator, /async function inspectTpvBridge\(page/);
    assert.match(generator, /label: "NO_RENDERED"/);
    assert.match(generator, /WIX_TPV_HANDSHAKE_REQUIRED/);
    assert.match(generator, /if \(handshakeRequired && !bridge\.connected\)/);
    assert.doesNotMatch(generator, /TPV_WIDGET_FRAME_NOT_FOUND|waitForFunction/);
    assert.match(generator, /No browser authentication state was captured/);
    assert.match(generator, /wix-preview-storage-state\.json/);
    assert.match(generator, /Authenticated storage state saved locally/);
    assert.doesNotMatch(generator, /WIX_STORAGE_STATE_B64/);
    assert.match(generator, /chmod\(outputPath, 0o600\)/);
    assert.match(gitignore, /^\.local\/$/m);
    assert.doesNotMatch(generator, /console\.log\([^\n]*(?:cookies|storageState\.json content)/i);
    assert.doesNotMatch(generator, /fetch\(|wix\.request\(|upload/i);
});


test("WIX-PREVIEW-08 CLI_API_KEY is available only to trusted pushes, same-repository PRs and manual dispatch", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.match(workflow, /npm install --global @wix\/cli@1\.2\.22/);
    assert.match(workflow, /CLI_API_KEY: \$\{\{ secrets\.CLI_API_KEY \}\}/);
    assert.match(workflow, /wix login --api-key "\$CLI_API_KEY"/);
    assert.match(workflow, /wix whoami/);
    assert.ok(workflow.includes("workflow_dispatch:"));
    assert.match(workflow, /unset CLI_API_KEY/);
    assert.match(workflow, /python3 scripts\/wix-preview-pty\.py/);
    assert.match(workflow, /python3 scripts\/wix-preview-pty\.py --publish/);
});

test("WIX-PREVIEW-11 Playwright resolves the Wix CLI short link before the TPV route", async () => {
    const runner = await readFile(runnerUrl, "utf8");
    assert.match(runner, /resolve-wix-cli-preview/);
    assert.match(runner, /startUrl\.hostname === "wix\.to"/);
    assert.match(runner, /redirectResponse = await page\.goto\(startUrl\.href/);
    assert.match(runner, /WIX_TPV_ENVIRONMENT/);
    assert.match(runner, /WIX_TPV_DATA_ENVIRONMENT/);
});

test("WIX-PREVIEW-12 Playwright bridge resolver", async () => {
    const runner = await readFile(runnerUrl, "utf8");
    assert.match(runner, /const previewFallbackOrigin = "https:\/\/nachoortegazgz-marianmadrid\.editor\.wix\.com"/);
    assert.match(runner, /origins\.includes\(fallbackOrigin\) \? fallbackOrigin : null/);
    assert.match(runner, /resolvedOrigin,/);
    assert.match(runner, /fallbackUsed:/);
    assert.match(runner, /report\.parentOriginResolution = originResolution/);
    assert.doesNotMatch(runner, /postMessage\([\s\S]{0,300},\s*["']\*["']\s*\)/);
});


test("WIX-PREVIEW-10 published QA runtime is classified correctly and uses manual offline payments without a simulator", async () => {
    const runner = await readFile(runnerUrl, "utf8");
    const controller = await readFile(controllerUrl, "utf8");
    const nativeCommerce = await readFile(new URL("../tpv/tpvNativeCommerce.js", import.meta.url), "utf8");
    assert.match(runner, /WIX_PUBLISHED_SITE_READ_ONLY/);
    assert.match(runner, /LIVE_SITE_DATA_READ_ONLY/);
    assert.match(runner, /externalPaymentConfirmed/);
    assert.match(runner, /externalReference/);
    assert.doesNotMatch(runner, /simulated-payment-gateway|simulatedGatewayInvoked|PAYMENT_SIMULATE/);
    assert.doesNotMatch(controller, /PAYMENT_SIMULATE|simularPasarelaPago/);
    assert.match(nativeCommerce, /offlinePayment: true/);
    assert.match(nativeCommerce, /userDefinedName: \{ custom: config\.custom \}/);
});

test("Wix Runtime uses read-only on PR/push and manual dispatch for writes", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.ok(workflow.includes("WIX_TPV_E2E_MODE: ${{ github.event_name == 'workflow_dispatch' && inputs.mode || 'read-only' }}"));
    assert.match(workflow, /Execute Wix Runtime E2E against generated Preview/);
    assert.match(workflow, /if: github\.event_name == 'workflow_dispatch' && \(inputs\.mode == 'e2e' \|\| inputs\.mode == 'session-open'\)/);
    assert.match(workflow, /CONFIRM_WRITES: \$\{\{ inputs\.confirm_writes \}\}/);
    assert.match(workflow, /QA_SITE_CONFIRMED: \$\{\{ inputs\.qa_site_confirmed \}\}/);
    assert.match(workflow, /EXTERNAL_EFFECTS_GUARDED: \$\{\{ inputs\.external_effects_guarded \}\}/);
    assert.match(workflow, /secrets\.STORAGE_STATE_B64/);
    assert.doesNotMatch(workflow, /preview_url:/);
});

test("WIX-PREVIEW-14 session-open mode uses an explicit counted amount and stops after the opening read-back", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");

    assert.match(workflow, /- session-open/);
    assert.match(workflow, /opening_cash:[\s\S]*?required: false[\s\S]*?type: string/);
    assert.match(workflow, /inputs\.mode == 'session-open'/);
    assert.match(workflow, /WIX_TPV_OPENING_CASH: \$\{\{ inputs\.opening_cash \}\}/);
    assert.match(runner, /const writeMode = executionMode === "session-open" \|\| executionMode === "e2e"/);
    assert.match(runner, /const openingCashInput = process\.env\.WIX_TPV_OPENING_CASH/);
    assert.match(runner, /parseOpeningCash\(openingCashInput\)/);
    assert.match(runner, /report\.result = "PASS_SESSION_OPEN"/);
    assert.match(runner, /SESSION_OPEN did not confirm persistent read-back/);
    assert.match(runner, /CASHIER_STATE_AFTER_SESSION_OPEN/);
    assert.ok(
        runner.indexOf('if (executionMode === "session-open")') <
        runner.indexOf('phase = "cash-movement"'),
        "session-open must return before cash movements"
    );
    assert.doesNotMatch(runner, /fill\("300,00"\)|30100|openingCashMinor: 30000/);
});

test("WIX-PREVIEW-13 E2E write gate uses owner QA authorization, not CMS Sandbox selection", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");
    assert.match(workflow, /qa_site_confirmed:[\s\S]*?owner-designated QA site/);
    assert.match(workflow, /external_effects_guarded:[\s\S]*?no real charges/);
    assert.match(workflow, /QA_SITE_CONFIRMED: \$\{\{ inputs\.qa_site_confirmed \}\}/);
    assert.match(workflow, /EXTERNAL_EFFECTS_GUARDED: \$\{\{ inputs\.external_effects_guarded \}\}/);
    assert.match(runner, /const qaSiteConfirmed = process\.env\.WIX_TPV_QA_SITE_CONFIRMED === "YES"/);
    assert.match(runner, /const externalEffectsGuarded = process\.env\.WIX_TPV_EXTERNAL_EFFECTS_GUARDED === "YES"/);
    assert.match(runner, /qaEnvironmentClassification: liveSiteReadOnly[\s\S]*?OWNER_CONFIRMED_WIX_PREVIEW_SANDBOX/);
    assert.match(runner, /cmsDataPlane: qaSiteConfirmed \? "OWNER_CONFIRMED_WIX_PREVIEW_SANDBOX" : "NOT_OWNER_CONFIRMED"/);
    assert.match(runner, /E2E writes require WIX_TPV_QA_SITE_CONFIRMED=YES/);
    assert.match(runner, /E2E writes require WIX_TPV_EXTERNAL_EFFECTS_GUARDED=YES/);
    assert.match(runner, /dataEnvironment:[\s\S]*?WIX_EDITOR_PREVIEW_SANDBOX/);
});


test("WIX-PREVIEW-15 controlled QA writes use a secret-designated customer and fictitious offline transactions only", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");
    const sales = await readFile(new URL("../tpv/tpvVentas.web.js", import.meta.url), "utf8");
    const nativeCommerce = await readFile(new URL("../tpv/tpvNativeCommerce.js", import.meta.url), "utf8");
    const pty = await readFile(new URL("../../../scripts/wix-preview-pty.py", import.meta.url), "utf8");

    assert.ok(workflow.includes("automations_guarded:"));
    assert.ok(workflow.includes("fictitious_transactions_confirmed:"));
    assert.ok(workflow.includes("test_customer_confirmed:"));
    assert.ok(workflow.includes("secrets.WIX_QA_CUSTOMER_EMAIL"));
    assert.ok(workflow.includes("inputs.mode == 'e2e'"));
    assert.ok(workflow.includes("Active Wix Automations have not been confirmed safe for synthetic QA triggers"));
    assert.ok(workflow.includes("Fictitious transaction confirmation is required"));
    assert.ok(workflow.includes("Missing Actions secret WIX_QA_CUSTOMER_PHONE"));
    assert.ok(workflow.includes("wix-preview.log"));
    assert.ok(workflow.includes("secrets.WIX_QA_CUSTOMER_PHONE"));

    assert.ok(runner.includes('const testCustomerName = "Nacho Ortega";'));
    assert.ok(runner.includes("WIX_QA_CUSTOMER_EMAIL"));
    assert.ok(runner.includes("WIX_QA_CUSTOMER_PHONE"));
    assert.ok(runner.includes("search: testCustomerName"));
    assert.ok(runner.includes("item.emailHint") && runner.includes("item.phoneHint"));
    assert.ok(runner.includes("randomInt(0, 36 ** 7)"));
    assert.ok(runner.includes("isPruebaMarker(marker)"));
    assert.ok(runner.includes("withPruebaPrefix"));
    assert.ok(runner.includes("openingReason = withPruebaPrefix"));
    assert.ok(runner.includes("firstPartialReference = withPruebaPrefix"));
    assert.ok(runner.includes('timeZone: "Europe/Madrid"'));
    assert.ok(!runner.includes("WIX_TPV_TEST_CUSTOMER_NAME"));
    assert.ok(!workflow.includes("WIX_TPV_TEST_CUSTOMER_NAME"));
    assert.ok(runner.includes('phase = "test-customer-resolution"'));
    assert.ok(runner.includes('"CUSTOMERS_SEARCH"'));
    assert.ok(runner.includes("assert.equal(identityMatches.length, 1"));
    assert.ok(runner.includes("contactId: testCustomerContactId"));
    assert.ok(runner.includes("customerContactId, testCustomerContactId"));
    assert.ok(runner.includes("customerContactId|displayName|firstName|lastName|customerName|email|emailHint|phone|phoneHint"));
    assert.ok(runner.includes("manualOfflinePaymentsInvoked"));
    assert.ok(runner.includes("manualCashRefundInvoked"));
    assert.ok(runner.includes('"REFUND_OPTIONS"'));
    assert.ok(runner.includes('"REFUND_CALCULATE"'));
    assert.ok(runner.includes('"REFUND"'));
    assert.ok(runner.includes("DEVOLUCION_EFECTIVO"));
    assert.ok(runner.includes("refundLedgerRecords.length, 1"));
    assert.ok(runner.includes("refundCashMovements.length, 1"));
    assert.ok(runner.includes("refundPaymentRows.length, 1"));
    assert.ok(runner.includes("Correlated cash evidence"));
    assert.ok(runner.includes("refundReplay.replayed"));
    assert.ok(runner.includes("syntheticCashReturn: true"));
    assert.ok(runner.includes("attemptSafeE2eSessionClose"));
    assert.ok(runner.includes("countedByPaymentMethodFromMovements"));
    assert.ok(runner.includes("TPV_Z_PAYMENT_METHODS"));
    assert.ok(runner.includes("countAttempt: 1"));
    assert.ok(runner.includes("countAttempt: 2"));
    assert.ok(runner.includes("cashWithdrawn: 0"));
    assert.ok(runner.includes("ticketZReplay.replayed"));
    assert.ok(runner.includes("TICKET_Z_COUNT_ATTEMPT_1"));
    assert.ok(runner.includes("TICKET_Z_COUNT_ATTEMPT_2"));
    assert.ok(runner.includes("ticketZ.firstCountAuditId"));
    assert.ok(runner.includes("ticketZ.secondCountAuditId"));
    assert.ok(runner.includes("ticketZRecountVerified"));
    assert.ok(runner.includes("ticketZIdempotentReplay"));
    assert.ok(runner.includes("ticketZAllPaymentMethodsReconciled"));
    assert.ok(runner.includes('executionMode !== "e2e"'));
    assert.ok(runner.includes("ownedSessionId"));
    assert.ok(runner.includes("AUTOMATIC_SAFE_CLOSE_AFTER_E2E_FAILURE"));
    assert.ok(runner.includes("COMPLETE_OWNED_RECOUNT_AFTER_E2E_FAILURE"));
    assert.ok(runner.includes("TICKET_Z_COUNT_ATTEMPT_1"));
    assert.ok(runner.includes("APERTURA_CAJA"));
    assert.ok(runner.includes("openingAudit.actorId !== firstCountAudit.actorId"));
    assert.ok(runner.includes("externalPaymentsInvoked: false"));
    assert.ok(!runner.includes("report.externalPaymentsInvoked = true"));
    assert.ok(runner.includes("firstPartialReference = withPruebaPrefix"));
    assert.ok(runner.includes("secondPartialReference = withPruebaPrefix"));
    assert.ok(runner.includes("expectedEmailHint") && runner.includes("expectedPhoneHint"));
    assert.ok(sales.includes("customerContactId,"));
    assert.ok(sales.includes("customerContactId: record.customerContactId || null"));
    assert.ok(nativeCommerce.includes("offlinePayment: true"));
    assert.ok(nativeCommerce.includes("externalRefund: true"));
    assert.ok(!nativeCommerce.includes("sendCustomerEmail: true"));
    assert.match(workflow, /publish_site_confirmed/);
    assert.ok(workflow.includes("startsWith(github.event.head_commit.message, '[WIX-PUBLISH-BOOTSTRAP]')"));
    assert.ok(workflow.includes("github.run_attempt == 1"));
    assert.ok(pty.includes('else b"\\x1b[B"'));
    assert.ok(pty.includes("wait_for_highlighted_source"));
    assert.ok(pty.includes("timeout_seconds: float = 5"));
    assert.ok(pty.includes('os.write(master_fd, b"\\r")'));
    assert.ok(pty.includes('if command == "preview" and process_exit_code is None and preview_success:'));
});

test("WIX-PREVIEW-16 publish remains gated and main-branch Preview selects the remote default-branch commit", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const pty = await readFile(new URL("../../../scripts/wix-preview-pty.py", import.meta.url), "utf8");
    assert.ok(workflow.includes("workflow_dispatch:"));
    assert.ok(!workflow.includes("site_published_once"));
    assert.ok(!workflow.includes("Verify Wix Preview prerequisite"));
    assert.ok(workflow.includes('node-version: "24.22.1"'));
    assert.match(workflow, /publish_site_confirmed/);
    assert.match(workflow, /python3 scripts\/wix-preview-pty\.py --publish/);
    assert.match(pty, /PUBLISH_PIPELINE_TASK_NOT_FOUND/);
    assert.match(workflow, /test "\$\(git rev-parse HEAD\)" = "\$GITHUB_SHA"/);
    assert.ok(workflow.includes('REMOTE_MAIN_SHA="$(git ls-remote origin refs/heads/main | awk'));
    assert.ok(workflow.includes('test -n "$REMOTE_MAIN_SHA" && test "$REMOTE_MAIN_SHA" = "$GITHUB_SHA"'));
    assert.ok(workflow.includes("Create Wix Preview from the exact checkout"));
    assert.ok(workflow.includes("PREVIEW_SOURCE_ARGS=(--remote-preview)"));
    assert.ok(workflow.includes('Selecting remote default branch (main).'));
    assert.ok(workflow.includes('git ls-remote origin refs/heads/main'));
    assert.ok(workflow.includes('REMOTE_MAIN_SHA" = "$GITHUB_SHA'));
    assert.ok(workflow.includes('Pull-request run: selecting Local code'));
    assert.ok(pty.includes("continue.{0,100}publish"));
    assert.match(pty, /Failed to get deployment pipeline details/i);
    assert.ok(workflow.includes("wix-publish.log"));
});

test("WIX-PREVIEW-17 PR quality gates execute Wix Runtime tooling syntax checks offline", async () => {
    const workflow = await readFile(qualityWorkflowUrl, "utf8");
    assert.ok(workflow.includes("Validate Wix Preview PTY controller"));
    assert.ok(workflow.includes("python3 scripts/wix-preview-pty.py --self-test"));
    assert.ok(workflow.includes("Validate Wix Runtime E2E runner syntax"));
    assert.ok(workflow.includes("node --check scripts/wix-preview-tpv-e2e.mjs"));
    assert.ok(workflow.includes("node --check scripts/wix-runtime-site-smoke.mjs"));
});

test("WIX-PREVIEW-18 authenticated Runtime crawls internal site pages without business writes", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const smoke = await readFile(siteSmokeUrl, "utf8");
    const tpv = await readFile(new URL("../../../scripts/wix-preview-tpv-e2e.mjs", import.meta.url), "utf8");
    const pty = await readFile(new URL("../../../scripts/wix-preview-pty.py", import.meta.url), "utf8");
    assert.ok(workflow.includes("Run site-wide read-only page smoke"));
    assert.ok(workflow.includes("node scripts/wix-runtime-site-smoke.mjs"));
    assert.ok(workflow.includes("id: runtime_target"));
    assert.ok(workflow.includes("id: auth_state"));
    assert.ok(workflow.includes("id: playwright"));
    assert.ok(workflow.includes("steps.runtime_target.outcome == 'success'"));
    assert.ok(workflow.includes("env -u WIX_STORAGE_STATE_PATH node scripts/wix-runtime-site-smoke.mjs"));
    assert.ok(smoke.includes("wixSiteContainerCount"));
    assert.ok(smoke.includes("WIX_STORAGE_STATE_PATH_REQUIRED_FOR_PREVIEW"));
    assert.ok(smoke.includes("if (storageStatePath) contextOptions.storageState = storageStatePath;"));
    assert.ok(tpv.includes('environment: liveSiteReadOnly ? "WIX_PUBLISHED_SITE_READ_ONLY" : "WIX_EDITOR_PREVIEW"'));
    assert.ok(workflow.includes("wix-runtime-site-smoke-report.json"));
    assert.ok(workflow.includes("Safe cleanup: attempted="));
    assert.ok(workflow.includes("if: env.WIX_TPV_E2E_MODE != 'bridge-smoke'"));
    assert.ok(workflow.includes("WIX_PREVIEW_RETRYABLE_PIPELINE_ERROR"));
    assert.ok(workflow.includes("sleep \"$delay\""));
    assert.ok(workflow.includes("PREVIEW_SOURCE_ARGS=(--remote-preview)"));
    assert.ok(!workflow.includes("WIX_RUNTIME_TARGET=published-site-read-only"));
    assert.ok(tpv.includes("LIVE_SITE_E2E_MUST_BE_READ_ONLY"));
    assert.ok(tpv.includes("LIVE_SITE_DATA_READ_ONLY"));
    assert.ok(smoke.includes("assert.ok(storageStatePath || isPublishedSite"));
    assert.ok(smoke.includes('serviceWorkers: "block"'));
    assert.match(smoke, /channel: process\.env\.PLAYWRIGHT_CHANNEL \|\| "msedge"/);
    assert.ok(smoke.includes("page.goto(target"));
    assert.ok(smoke.includes('waitUntil: isPublishedSite ? "commit" : "domcontentloaded"'));
    assert.ok(smoke.includes('page.on("pageerror"'));
    assert.ok(smoke.includes("MAX_PAGES = 40"));
    assert.ok(smoke.includes("MAX_DEPTH = 3"));
    assert.ok(smoke.includes('locator("#heroServiceTitle")'));
    assert.ok(smoke.includes('locator("#calendarGrid .day-cell")'));
    assert.ok(smoke.includes('locator("#btnConfirm").isDisabled()'));
    assert.ok(smoke.includes("bookingWidgetChecks.length > 0"));
    assert.ok(smoke.includes("PASS_SITE_SMOKE"));
    assert.ok(smoke.includes("resourceFailures"));
    assert.ok(smoke.includes("page.on(\"response\""));
    assert.doesNotMatch(smoke, /SESSION_OPEN|SALE_REGISTER|SALE_COLLECT_PAYMENT|TICKET_Z|REFUND/);
});

test("WIX-PREVIEW-19 bridge-smoke bypasses only the auth-state decode gate and reaches the runner", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");
    assert.match(workflow, /steps\.auth_state\.outcome == 'success'[\s\S]*?inputs\.mode == 'bridge-smoke'/);
    assert.match(workflow, /steps\.playwright\.outcome == 'success'/);
    assert.match(runner, /const authRequired = executionMode !== "bridge-smoke"/);
});

test("WIX-PREVIEW-20 main Preview selects the remote default branch; PR Preview preserves the exact local checkout and retries only transient pipeline lookup errors", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const pty = await readFile(new URL("../../../scripts/wix-preview-pty.py", import.meta.url), "utf8");
    assert.match(pty, /TIMEOUT_SECONDS = 720/);
    assert.match(pty, /SELECTION_ACK_TIMEOUT_SECONDS = 45/);
    assert.match(pty, /PREVIEW_DEPLOYMENT_ACK_TIMEOUT_SECONDS = 120/);
    assert.match(pty, /SOURCE_SELECTION_ACK_RE[\s\S]*Latest commit from/);
    assert.match(pty, /selection_submitted/);
    assert.match(pty, /Wix CLI acknowledged the selected source/);
    assert.match(pty, /PREVIEW_START_RE/);
    assert.match(pty, /and preview_started/);
    assert.match(pty, /did not acknowledge the submitted \{command\} source selection/);
    assert.match(pty, /DEFAULT_BRANCH_SOURCE_RE/);
    assert.match(pty, /command == "publish" or preview_source == "remote"/);
    assert.ok(workflow.includes("PREVIEW_SOURCE_ARGS=(--remote-preview)"));
    assert.match(workflow, /for attempt in 1 2 3 4 5; do/);
    assert.ok(workflow.includes('grep -q "^WIX_PREVIEW_RETRYABLE_PIPELINE_ERROR$" "$ATTEMPT_LOG"'));
    assert.match(workflow, /sleep "\$delay"/);
    assert.match(workflow, /wix-preview-attempt-\$\{attempt\}\.log/);
    assert.match(workflow, /Wix Preview did not become ready after 5 attempts and bounded waits/);
});

test("WIX-PREVIEW-21 Playwright CI pins Microsoft Edge, verifies a real browser launch and isolates browser binaries", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.match(workflow, /PLAYWRIGHT_BROWSERS_PATH="\$RUNNER_TEMP\/playwright-browsers"/);
    assert.match(workflow, /echo "PLAYWRIGHT_BROWSERS_PATH=\$PLAYWRIGHT_BROWSERS_PATH" >> "\$GITHUB_ENV"/);
    assert.match(workflow, /npm install --global @playwright\/test@1\.65\.1/);
    assert.match(workflow, /PLAYWRIGHT_CHANNEL: msedge/);
    assert.match(workflow, /playwright install --with-deps msedge/);
    assert.match(workflow, /timeout-minutes: 15/);
    assert.match(workflow, /createRequire\(moduleRoot \+ "\/@playwright\/test\/index\.js"\)/);
    assert.match(workflow, /const browserChannel = process\.env\.PLAYWRIGHT_CHANNEL \|\| "msedge"/);
    assert.match(workflow, /chromium\.launch\(\{ channel: browserChannel, headless: true \}\)/);
    assert.match(workflow, /PLAYWRIGHT_BROWSER_LAUNCH=SUCCESS/);
    assert.match(workflow, /PLAYWRIGHT_BROWSER=" \+ browserChannel/);
    assert.ok(
        workflow.indexOf("Install pinned Playwright and Microsoft Edge") <
        workflow.indexOf("Create Wix Preview from the exact checkout"),
        "Playwright browser dependencies must be verified before requesting the remote Preview"
    );
});

test("WIX-PREVIEW-22 Preview URL is normalized once, validated, propagated and is the only Runtime navigation target", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");
    const smoke = await readFile(siteSmokeUrl, "utf8");
    assert.ok(workflow.includes('PREVIEW_URL="$(tr -d \'\\r\\n\' < wix-preview-url.txt | xargs)"'));
    assert.ok(workflow.includes('test -n "$PREVIEW_URL"'));
    assert.ok(workflow.includes('printf \'WIX_PREVIEW_URL=%s\\n\' "$PREVIEW_URL"'));
    assert.ok(workflow.includes('} >> "$GITHUB_ENV"'));
    assert.ok(workflow.includes('RUNTIME_TARGET="${WIX_RUNTIME_TARGET:-NOT_SET}"'));
    assert.ok(workflow.includes('Runtime target: $RUNTIME_TARGET'));
    assert.ok(!workflow.includes('Runtime target: \${RUNTIME_TARGET'));
    assert.match(runner, /const baseURL = String\(process\.env\.WIX_PREVIEW_URL \|\| ""\)\.trim\(\)/);
    assert.match(runner, /WIX_PREVIEW_URL_MUST_BE_WIX_CLI_PREVIEW/);
    assert.match(runner, /WIX_PREVIEW_REDIRECTED_TO_PUBLISHED_SITE/);
    assert.match(runner, /page\.waitForURL\(\(url\) =>/);
    assert.match(runner, /url\.hostname !== "wix\.to"/);
    assert.match(runner, /request\.isNavigationRequest\(\)/);
    assert.match(smoke, /const baseURLValue = String\(process\.env\.WIX_PREVIEW_URL \|\| ""\)\.trim\(\)/);
    assert.doesNotMatch(smoke, /wix-preview-url\.txt/);
    assert.match(smoke, /WIX_PREVIEW_REDIRECTED_TO_PUBLISHED_SITE/);
    assert.match(smoke, /request\.isNavigationRequest\(\)/);
});

test("WIX-PREVIEW-23 Playwright packages are pinned explicitly and browser channel is consumed", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");
    const smoke = await readFile(siteSmokeUrl, "utf8");
    assert.match(workflow, /npm install --global @playwright\/test@1\.65\.1 playwright@1\.65\.1/);
    assert.match(workflow, /process\.env\.PLAYWRIGHT_CHANNEL \\|\\| "msedge"/);
    assert.match(runner, /process\.env\.PLAYWRIGHT_CHANNEL/);
    assert.match(smoke, /process\.env\.PLAYWRIGHT_CHANNEL \\|\\| "msedge"/);
});

test("WIX-PREVIEW-24 authenticated read-only TPV retains storage state while bridge-smoke can bypass it", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");
    assert.ok(workflow.includes("Decode authenticated Playwright state"));
    assert.ok(workflow.includes("if: github.event_name != 'workflow_dispatch' || inputs.mode != 'bridge-smoke'"));
    assert.match(workflow, /secrets\.STORAGE_STATE_B64/);
    assert.match(runner, /const authRequired = executionMode !== "bridge-smoke"/);
    assert.match(runner, /Authenticated Preview E2E requires WIX_STORAGE_STATE_PATH/);
});

test("WIX-PREVIEW-21 Playwright CI pins Microsoft Edge, verifies a real browser launch and isolates browser binaries", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.match(workflow, /PLAYWRIGHT_BROWSERS_PATH="\$RUNNER_TEMP\/playwright-browsers"/);
    assert.match(workflow, /echo "PLAYWRIGHT_BROWSERS_PATH=\$PLAYWRIGHT_BROWSERS_PATH" >> "\$GITHUB_ENV"/);
    assert.match(workflow, /npm install --global @playwright\/test@1\.65\.1/);
    assert.match(workflow, /PLAYWRIGHT_CHANNEL: msedge/);
    assert.match(workflow, /playwright install --with-deps msedge/);
    assert.match(workflow, /timeout-minutes: 15/);
    assert.match(workflow, /createRequire\(moduleRoot \+ "\/@playwright\/test\/index\.js"\)/);
    assert.match(workflow, /const browserChannel = process\.env\.PLAYWRIGHT_CHANNEL \|\| "msedge"/);
    assert.match(workflow, /chromium\.launch\(\{ channel: browserChannel, headless: true \}\)/);
    assert.match(workflow, /PLAYWRIGHT_BROWSER_LAUNCH=SUCCESS/);
    assert.match(workflow, /PLAYWRIGHT_BROWSER=" \+ browserChannel/);
    assert.ok(
        workflow.indexOf("Install pinned Playwright and Microsoft Edge") <
        workflow.indexOf("Create Wix Preview from the exact checkout"),
        "Playwright browser dependencies must be verified before requesting the remote Preview"
    );
});

test("WIX-PREVIEW-22 Preview URL is normalized once, validated, propagated and is the only Runtime navigation target", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");
    const smoke = await readFile(siteSmokeUrl, "utf8");
    assert.ok(workflow.includes('PREVIEW_URL="$(tr -d \'\\r\\n\' < wix-preview-url.txt | xargs)"'));
    assert.ok(workflow.includes('test -n "$PREVIEW_URL"'));
    assert.ok(workflow.includes('printf \'WIX_PREVIEW_URL=%s\\n\' "$PREVIEW_URL"'));
    assert.ok(workflow.includes('} >> "$GITHUB_ENV"'));
    assert.ok(workflow.includes('RUNTIME_TARGET="${WIX_RUNTIME_TARGET:-NOT_SET}"'));
    assert.ok(workflow.includes('Runtime target: $RUNTIME_TARGET'));
    assert.ok(!workflow.includes('Runtime target: \${RUNTIME_TARGET'));
    assert.match(runner, /const baseURL = String\(process\.env\.WIX_PREVIEW_URL \|\| ""\)\.trim\(\)/);
    assert.match(runner, /WIX_PREVIEW_URL_MUST_BE_WIX_CLI_PREVIEW/);
    assert.match(runner, /WIX_PREVIEW_REDIRECTED_TO_PUBLISHED_SITE/);
    assert.match(runner, /page\.waitForURL\(\(url\) =>/);
    assert.match(runner, /url\.hostname !== "wix\.to"/);
    assert.match(runner, /request\.isNavigationRequest\(\)/);
    assert.match(smoke, /const baseURLValue = String\(process\.env\.WIX_PREVIEW_URL \|\| ""\)\.trim\(\)/);
    assert.doesNotMatch(smoke, /wix-preview-url\.txt/);
    assert.match(smoke, /WIX_PREVIEW_REDIRECTED_TO_PUBLISHED_SITE/);
    assert.match(smoke, /request\.isNavigationRequest\(\)/);
});

test("WIX-PREVIEW-23 Playwright packages are pinned explicitly and browser channel is consumed", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");
    const smoke = await readFile(siteSmokeUrl, "utf8");
    assert.match(workflow, /npm install --global @playwright\/test@1\.65\.1 playwright@1\.65\.1/);
    assert.match(workflow, /process\.env\.PLAYWRIGHT_CHANNEL \\|\\| "msedge"/);
    assert.match(runner, /process\.env\.PLAYWRIGHT_CHANNEL/);
    assert.match(smoke, /process\.env\.PLAYWRIGHT_CHANNEL \\|\\| "msedge"/);
});

test("WIX-PREVIEW-24 authenticated read-only TPV retains storage state while bridge-smoke can bypass it", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    const runner = await readFile(runnerUrl, "utf8");
    assert.ok(workflow.includes("Decode authenticated Playwright state"));
    assert.ok(workflow.includes("if: github.event_name != 'workflow_dispatch' || inputs.mode != 'bridge-smoke'"));
    assert.match(workflow, /secrets\.STORAGE_STATE_B64/);
    assert.match(runner, /const authRequired = executionMode !== "bridge-smoke"/);
    assert.match(runner, /Authenticated Preview E2E requires WIX_STORAGE_STATE_PATH/);
});
