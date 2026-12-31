import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "..", "..", "..");
const workflow = readFileSync(join(root, ".github/workflows/wix-booking-preview-readonly-runtime.yml"), "utf8");
const runner = readFileSync(join(root, "scripts/wix-booking-preview-readonly-e2e.mjs"), "utf8");
const widgetBridge = readFileSync(join(root, "src/public/widgetBridge.js"), "utf8");
const calendarPage = readFileSync(join(root, "src/pages/Calendario de reservas 2.q39h6.js"), "utf8");
const authenticatedWorkflow = readFileSync(join(root, ".github/workflows/wix-booking-preview-authenticated-readonly-runtime.yml"), "utf8");
const batteryWorkflow = readFileSync(join(root, ".github/workflows/wix-preview-readonly-battery.yml"), "utf8");
const tpvTestSiteWorkflow = readFileSync(join(root, ".github/workflows/wix-preview-sandbox-tpv.yml"), "utf8");

test("Booking availability Runtime workflow is manual-only and remains least-privilege", () => {
    assert.match(workflow, /^  workflow_dispatch:/m);
    assert.doesNotMatch(workflow, /^  push:/m);
    assert.doesNotMatch(workflow, /^  pull_request:/m);
    assert.doesNotMatch(workflow, /^  schedule:/m);
    assert.match(workflow, /WIX_BOOKING_RUNTIME_MODE: read-only/);
    assert.match(workflow, /expected_site_state:[\s\S]*?type: choice[\s\S]*?default: published/);
    assert.match(workflow, /WIX_BOOKING_EXPECTED_SITE_STATE:.*expected_site_state.*published/);
    assert.match(workflow, /WIX_BOOKING_PREVIEW_ROOT_URL:.*preview_root_url.*test-site/);
    assert.match(workflow, /WIX_BOOKING_SIMPLE_URL:.*simple_booking_url.*booking-calendar\/corte-de-autor-styling\?rc=test-site/);
    assert.match(workflow, /WIX_BOOKING_DUAL_URL:.*dual_booking_url.*booking-calendar\/balayage-signature-degradado-natural\?rc=test-site/);
    assert.match(workflow, /preview_root_url:\n\s+description:.*\n\s+required: true\n\s+type: string\n\s+default: "https:\/\/www\.marianmadrid\.es\/\?rc=test-site"/);
    assert.match(workflow, /permissions:\n  contents: read/);
    assert.match(workflow, /defaults:\n  run:\n    shell: bash/);
    assert.match(workflow, /persist-credentials: false/);
    assert.doesNotMatch(workflow, /pull_request_target/);
    assert.doesNotMatch(workflow, /WIX_BOOKING_MEMBER_STORAGE_STATE_JSON|WIX_BOOKING_STORAGE_STATE/);
    assert.doesNotMatch(workflow, /confirm_sandbox_writes|WIX_BOOKING_E2E_MODE: sandbox-write/);

    const actions = [...workflow.matchAll(/^\s+uses:\s+([^\s]+)$/gm)].map((match) => match[1]);
    assert.ok(actions.length >= 3, "workflow must use the pinned checkout, setup-node and upload-artifact actions");
    for (const action of actions) {
        assert.match(action, /@[0-9a-f]{40}$/, "external action must be pinned to a full commit SHA: " + action);
    }
});

test("Draft state skips browser installation and public booking availability navigation", () => {
    assert.match(workflow, /BOOKING_RUNTIME=SKIPPED_SITE_DRAFT/);
    assert.match(workflow, /SKIPPED_SITE_DRAFT — public availability probe intentionally not executed/);
    assert.equal((workflow.match(/if: env\.WIX_BOOKING_EXPECTED_SITE_STATE == 'published'/g) || []).length, 2);
    assert.match(workflow, /rc=test-site is a route marker, not CMS isolation/);
});

test("Booking component failure diagnostics distinguish missing host, missing iframe and HTTP status", () => {
    assert.match(runner, /async function collectBookingComponentDiagnostics\(page, responseStatus\)/);
    assert.match(runner, /htmlHostSelectorCounts/);
    assert.match(runner, /pageUrl: safeRoute\(page\.url\(\)\)/);
    assert.match(runner, /iframeHostnames/);
    assert.match(runner, /async function findBookingFrame\(page, timeoutMs = 60000\)/);
    assert.match(runner, /await page\.waitForLoadState\("load", \{ timeout: 20000 \}\)\.catch\(\(\) => null\)/);
    assert.match(runner, /html1HostCount/);
    assert.match(runner, /for \(const candidate of page\.frames\(\)\)/);
    assert.doesNotMatch(runner, /const html1Host = page\.locator\("#html1"\)/);
    assert.doesNotMatch(runner, /if \(html1HostCount > 0\)/);
    assert.match(runner, /candidate\.locator\("#btnConfirm"\)/);
    assert.match(runner, /stage: "BOOKING_IFRAME_WAIT_TIMEOUT"/);
    assert.match(runner, /diagnostics: error\?\.diagnostics/);
    assert.match(runner, /responseStatus: Number\.isInteger\(responseStatus\) \? responseStatus : null/);
    assert.match(runner, /collectBookingComponentDiagnostics\(page, response\?\.status\(\)\)/);
});

test("Booking Preview read-only runner never submits or mutates a booking", () => {
    assert.match(runner, /WIX_BOOKING_RUNTIME_MODE,\s*"read-only"/);
    assert.match(runner, /bookingSubmissionAttempted:\s*false/);
    assert.match(runner, /businessWritesInvoked:\s*false/);
    assert.match(runner, /bookingCreateRequestsObserved/);
    assert.ok(runner.includes("async function navigateWixPage"));
    assert.ok(runner.includes('waitUntil: "commit"'));
    assert.ok(runner.includes('waitForLoadState("domcontentloaded", { timeout: 10000 }).catch(() => null)'));
    assert.match(runner, /bookingWebModuleSubmitMessagesBlocked/);
    assert.match(runner, /page\.addInitScript\(/);
    assert.match(runner, /window\.addEventListener\("message"/);
    assert.match(runner, /message\.type === "MM_BOOK"/);
    assert.match(runner, /event\.stopImmediatePropagation\(\)/);
    assert.match(widgetBridge, /BOOK:\s*"MM_BOOK"/);
    assert.match(calendarPage, /MESSAGE_TYPES\.BOOK/);
    assert.match(runner, /bookings-service\/v2\/bookings/);
    assert.ok(runner.includes("page.route("));
    assert.ok(runner.includes('route.abort("blockedbyclient")'),
        "unexpected booking-create POST must be blocked before network delivery");
    assert.match(runner, /days\.nth\(dayIndex\)\.click\(\)/,
        "the only interactive selection is a calendar-day availability read");
    assert.doesNotMatch(runner, /confirmButton\.click|btnConfirm[^\n]*\.click|\.submit\(/);
    assert.doesNotMatch(runner, /\.fill\(|\.check\(/,
        "the read-only probe must not enter customer data or submit consent fields");
    assert.match(runner, /WIX_BOOKING_STORAGE_STATE_PATH/);
    assert.match(runner, /readFile\(storageStatePath/);
    assert.equal((runner.match(/await createBrowserContext\(browser\)/g) || []).length, 2,
        "route discovery and both booking cases must use the authenticated context factory");
    assert.match(runner, /authenticationMode: storageState \? "authenticated-qa-member" : "anonymous"/);
    assert.doesNotMatch(runner, /WIX_BOOKING_MEMBER_STORAGE_STATE_JSON/,
        "the runner must receive only a protected file path, never a secret value through reportable code");
});

test("obsolete Test Site write workflow is retired and Editor Preview writes require explicit human authorization", async () => {
    assert.throws(
        () => readFileSync(new URL("../../../.github/workflows/wix-booking-preview-runtime.yml", import.meta.url), "utf8"),
        { code: "ENOENT" },
    );
    assert.throws(
        () => readFileSync(new URL("../../../scripts/wix-booking-preview-runtime-e2e.mjs", import.meta.url), "utf8"),
        { code: "ENOENT" },
    );
    const manualWorkflow = readFileSync(new URL("../../../.github/workflows/wix-booking-editor-preview-qa-e2e.yml", import.meta.url), "utf8");
    assert.match(manualWorkflow, /^  workflow_dispatch:/m);
    assert.doesNotMatch(manualWorkflow, /^  pull_request:/m);
    assert.match(manualWorkflow, /human_annotation:[\s\S]*required:\s*true/);
    assert.match(manualWorkflow, /authorize_shared_cms_write:[\s\S]*required:\s*true[\s\S]*default:\s*false/);
    assert.match(manualWorkflow, /if: inputs\.authorize_shared_cms_write == true/);
    assert.match(manualWorkflow, /WIX_BOOKING_QA_HUMAN_ANNOTATION/);
    assert.match(manualWorkflow, /WIX_BOOKING_QA_WRITE_AUTHORIZED/);
});

test("Booking Preview read-only summary reports observed write boundaries", () => {
    assert.match(workflow, /Booking submission attempted:/);
    assert.match(workflow, /Booking create requests observed:/);
    assert.match(workflow, /Booking WebModule submit messages blocked:/);
    assert.match(workflow, /Business writes invoked:/);
    assert.match(workflow, /no customer form submission, booking creation, cancellation, payment or notification request/);
});

test("Booking Preview authenticated read-only workflow requires private state and cannot submit", () => {
    const authWorkflow = readFileSync(join(root, ".github/workflows/wix-booking-preview-authenticated-readonly-runtime.yml"), "utf8");
    assert.match(authWorkflow, /^  workflow_dispatch:/m);
    assert.doesNotMatch(authWorkflow, /^  push:/m);
    assert.doesNotMatch(authWorkflow, /^  pull_request:/m);
    assert.match(authWorkflow, /WIX_BOOKING_RUNTIME_MODE: read-only/);
    assert.match(authWorkflow, /WIX_BOOKING_MEMBER_STORAGE_STATE_JSON/);
    assert.match(authWorkflow, /WIX_BOOKING_STORAGE_STATE_PATH/);
    assert.match(authWorkflow, /node scripts\/wix-booking-preview-readonly-e2e.mjs/);
    assert.match(authWorkflow, /Remove private QA member state/);
    assert.doesNotMatch(authWorkflow, /confirm_sandbox_writes|sandbox-write|WIX_BOOKING_E2E_MODE/);
    assert.match(authWorkflow, /permissions:\n  contents: read/);
    const actions = [...authWorkflow.matchAll(/^\s+uses:\s+([^\s]+)$/gm)].map((match) => match[1]);
    assert.ok(actions.length >= 3);
    for (const action of actions) {
        assert.match(action, /@[0-9a-f]{40}$/);
    }
});

test("Authenticated Preview report classifies QA-011 and QA-012 without overstating read-only coverage", () => {
    assert.match(runner, /qaCoverage:\s*\{/);
    assert.match(runner, /NOT_VERIFIED_BY_UI_AVAILABILITY_PROBE/);
    assert.match(runner, /PARTIAL_READ_ONLY_AVAILABILITY/);
    assert.match(runner, /NOT_EXECUTED_READ_ONLY_SCOPE/);
    assert.match(runner, /fullDualLifecycleVerified:\s*false/);
    assert.match(authenticatedWorkflow, /WIX_BOOKING_READONLY_REPORT: marian-runtime-booking-readonly-report\.json/);
    assert.match(authenticatedWorkflow, /name: marian-runtime-booking-readonly-report-/);
    assert.match(authenticatedWorkflow, /path: marian-runtime-booking-readonly-report\.json/);
    assert.match(authenticatedWorkflow, /if \[ -s marian-runtime-booking-readonly-report\.json \]/);
    assert.match(authenticatedWorkflow, /readFile\("marian-runtime-booking-readonly-report\.json", "utf8"\)/);
    assert.match(authenticatedWorkflow, /QA-011 dual availability:/);
    assert.match(authenticatedWorkflow, /QA-012 failure\/concurrency coverage:/);
});


test("Read-only booking route evidence never misclassifies rc=test-site as an isolated Preview sandbox", () => {
    assert.match(runner, /validateTestSiteUrl/);
    assert.match(runner, /runtimeTarget:\s*"WIX_PUBLISHED_SITE_READ_ONLY"/);
    assert.match(runner, /dataEnvironment:\s*"WIX_LIVE_CMS_SHARED"/);
    assert.doesNotMatch(runner, /WIX_EDITOR_PREVIEW_SANDBOX|WIX_PREVIEW_SANDBOX/);
    assert.match(workflow, /Published-site URL; rc=test-site is a route marker, not CMS isolation/);
    assert.match(workflow, /Wix Published Site Test-Site Route/);
});

test("Draft read-only battery keeps TPV on Editor Preview and skips public Bookings availability", () => {
    assert.match(batteryWorkflow, /expected_site_state:[\s\S]*?type: choice[\s\S]*?default: published/);
    assert.match(batteryWorkflow, /WIX_BOOKING_EXPECTED_SITE_STATE:.*expected_site_state.*published/);
    assert.equal((batteryWorkflow.match(/if: env\.WIX_BOOKING_EXPECTED_SITE_STATE == 'published'/g) || []).length, 6);
    assert.match(batteryWorkflow, /SKIPPED_SITE_DRAFT — public Bookings probe intentionally not executed/);
    assert.match(batteryWorkflow, /WIX_TPV_TARGET: preview/);
    assert.match(batteryWorkflow, /Wix Editor Preview URL; native CMS data plane is LIVE/);
});

test("Authenticated Bookings Test-Site route skips all public probes while Wix is Draft", () => {
    assert.match(authenticatedWorkflow, /expected_site_state:[\s\S]*?type: choice[\s\S]*?default: published/);
    assert.match(authenticatedWorkflow, /BOOKING_AUTH_RUNTIME=SKIPPED_SITE_DRAFT/);
    assert.equal((authenticatedWorkflow.match(/if: env\.WIX_BOOKING_EXPECTED_SITE_STATE == 'published'/g) || []).length, 4);
    assert.match(authenticatedWorkflow, /SKIPPED_SITE_DRAFT — public Test-Site route probe intentionally not executed/);
    assert.doesNotMatch(authenticatedWorkflow, /Wix Editor Preview Sandbox/);
});


test("Published read-only Test Site probes run by default while retaining an explicit Draft opt-out", () => {
    assert.match(workflow, /default: published/);
    assert.match(workflow, /inputs\.expected_site_state \\|\\| 'published'/);
    assert.match(authenticatedWorkflow, /default: published/);
    assert.match(authenticatedWorkflow, /inputs\.expected_site_state \\|\\| 'published'/);
    assert.match(tpvTestSiteWorkflow, /default: published/);
    assert.match(tpvTestSiteWorkflow, /inputs\.expected_site_state \\|\\| 'published'/);
    assert.match(batteryWorkflow, /default: published/);
    assert.match(batteryWorkflow, /inputs\.expected_site_state \\|\\| 'published'/);
    for (const source of [workflow, authenticatedWorkflow, tpvTestSiteWorkflow, batteryWorkflow]) {
        assert.match(source, /draft/);
        assert.match(source, /published/);
        assert.match(source, /WIX_BOOKING_RUNTIME_MODE: read-only|WIX_TPV_E2E_MODE: read-only/);
    }
});
