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

test("Booking Preview read-only Runtime workflow is manual-only and least-privilege", () => {
    assert.match(workflow, /^  workflow_dispatch:/m);
    assert.doesNotMatch(workflow, /^  push:/m);
    assert.doesNotMatch(workflow, /^  pull_request:/m);
    assert.doesNotMatch(workflow, /^  schedule:/m);
    assert.match(workflow, /WIX_BOOKING_RUNTIME_MODE: read-only/);
    assert.match(workflow, /WIX_BOOKING_PREVIEW_ROOT_URL:.*preview_root_url.*test-site/);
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

test("Booking Test Site LIVE CMS QA workflow requires explicit safety gates", () => {
    const sandboxWorkflow = readFileSync(join(root, ".github/workflows/wix-booking-preview-runtime.yml"), "utf8");
    const sandboxRunner = readFileSync(join(root, "scripts/wix-booking-preview-runtime-e2e.mjs"), "utf8");

    assert.match(sandboxWorkflow, /WIX_BOOKING_CMS_LIVE_QA_WRITES_CONFIRMED:/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_WIX_APP_LIVE_WRITES_ACKNOWLEDGED:/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_QA_WINDOW_RESERVED:/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_EXTERNAL_EFFECTS_GUARDED:/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_NOTIFICATIONS_GUARDED:/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_FICTITIOUS_RECORDS_CONFIRMED:/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_PAYMENTS_TEST_CONFIRMED:/);
    assert.match(sandboxWorkflow, /confirm_no_prior_qa_booking:/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_NO_PRIOR_QA_BOOKING_CONFIRMED:/);
    assert.match(sandboxWorkflow, /WIX_BOOKING_NO_PRIOR_QA_BOOKING_CONFIRMED: \$\{\{ inputs\.confirm_no_prior_qa_booking &&/);
    assert.match(sandboxWorkflow, /github\.run_attempt == 1/);
    assert.match(sandboxRunner, /WIX_BOOKING_NO_PRIOR_QA_BOOKING_CONFIRMED/);
    assert.match(sandboxRunner, /BOOKING_RUNTIME_RETRY_NOT_ALLOWED/);
    assert.match(sandboxRunner, /workflowRunAttempt: Number\(process\.env\.GITHUB_RUN_ATTEMPT/);
    assert.match(sandboxRunner, /operatorAttestedNoPriorQaBooking: true/);
    assert.match(sandboxRunner, /CHECKOUT_BLOCKED/);
    assert.match(sandboxRunner, /WIX_BOOKING_NOTIFICATIONS_GUARDED/);
    assert.match(sandboxRunner, /WIX_BOOKING_PAYMENTS_TEST_CONFIRMED/);
    assert.match(sandboxRunner, /page\.route\("\*\*\/\*", async \(route\) =>/);
    assert.match(sandboxRunner, /PAYMENT_PROVIDER_REQUEST_BLOCKED_DURING_PAGE_LOAD/);
    assert.match(sandboxRunner, /paymentRequestsObserved: paymentRequests/);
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
