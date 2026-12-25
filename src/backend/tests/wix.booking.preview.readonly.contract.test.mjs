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

test("Booking Preview read-only Runtime workflow runs on main updates or manually and remains least-privilege", () => {
    assert.match(workflow, /^  workflow_dispatch:/m);
    assert.match(workflow, /^  push:\n    branches:\n      - main$/m);
    assert.doesNotMatch(workflow, /^  pull_request:/m);
    assert.doesNotMatch(workflow, /^  schedule:/m);
    assert.match(workflow, /WIX_BOOKING_RUNTIME_MODE: read-only/);
    assert.match(workflow, /WIX_BOOKING_PREVIEW_ROOT_URL:.*preview_root_url.*test-site/);
    assert.match(workflow, /WIX_BOOKING_SIMPLE_URL:.*simple_booking_url.*booking-calendar\/corte-clásico\?rc=test-site/);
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

test("Bookings QA write workflow uses owner-confirmed test mode, QA identity and no-payment contract", () => {
    const sandboxWorkflow = readFileSync(join(root, ".github/workflows/wix-booking-preview-runtime.yml"), "utf8");
    const sandboxRunner = readFileSync(join(root, "scripts/wix-booking-preview-runtime-e2e.mjs"), "utf8");
    const bookingWriterTest = readFileSync(join(root, "src/backend/tests/qa.dual-booking.writer.offline.test.mjs"), "utf8");

    assert.match(sandboxWorkflow, /^  workflow_dispatch:/m);
    assert.doesNotMatch(sandboxWorkflow, /^  push:/m);
    assert.match(sandboxWorkflow, /WIX_BOOKING_E2E_MODE: sandbox-write/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_PREVIEW_ROOT_URL:.*rc=test-site/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_SIMPLE_URL:.*booking-calendar\/corte-clásico\?rc=test-site/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_DUAL_URL:.*booking-calendar\/balayage-signature-degradado-natural\?rc=test-site/);
    assert.match(sandboxRunner, /EXPLICIT_URL_OVERRIDE/);
    assert.match(sandboxRunner, /EXPLICIT_ROUTES/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_NOTIFICATIONS_ATTESTED: YES/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_TEST_EMAIL: "qa-bookings@example\.test"/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_TEST_PHONE: "\+34000000000"/);
    assert.doesNotMatch(sandboxWorkflow, /secrets\.WIX_BOOKING_TEST_/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_MEMBER_STORAGE_STATE_JSON/);
    assert.match(sandboxWorkflow, /node scripts\/wix-booking-preview-runtime-e2e\.mjs/);
    assert.match(sandboxWorkflow, /node --no-warnings --loader \.\/src\/backend\/tests\/loader\.mjs --test src\/backend\/tests\/qa\.simple-booking\.writer\.offline\.test\.mjs/);
    assert.match(sandboxRunner, /PREVIEW_PAGE_HTTP_ERROR status=/);
    assert.match(sandboxWorkflow, /Remove private QA member state/);
    assert.match(sandboxWorkflow, /External payment requests observed:/);
    assert.match(sandboxRunner, /createQaRecordMarker/);
    assert.match(sandboxRunner, /PRESENCIAL_OFFLINE; PAYMENT_FLOW_NOT_TESTED; NO_REAL_CHARGE/);
    assert.match(sandboxRunner, /PAYMENT_REQUEST_OBSERVED/);
    assert.match(sandboxRunner, /message\.requiresPayment, false/);
    assert.match(sandboxRunner, /message\.channelType, "PRESENCIAL"/);
    assert.match(bookingWriterTest, /participantNotification\.notifyParticipants === false/);
    assert.match(bookingWriterTest, /sendSmsReminder === false/);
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
