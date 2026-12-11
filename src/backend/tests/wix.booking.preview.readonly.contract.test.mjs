import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "..", "..", "..");
const workflow = readFileSync(join(root, ".github/workflows/wix-booking-preview-readonly-runtime.yml"), "utf8");
const runner = readFileSync(join(root, "scripts/wix-booking-preview-readonly-e2e.mjs"), "utf8");

test("Booking Preview read-only Runtime workflow is manual-only and least-privilege", () => {
    assert.match(workflow, /^  workflow_dispatch:/m);
    assert.doesNotMatch(workflow, /^  push:/m);
    assert.doesNotMatch(workflow, /^  pull_request:/m);
    assert.doesNotMatch(workflow, /^  schedule:/m);
    assert.match(workflow, /WIX_BOOKING_RUNTIME_MODE: read-only/);
    assert.ok(workflow.includes("WIX_BOOKING_PREVIEW_ROOT_URL: ${{ inputs.preview_root_url }}"));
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
    assert.match(runner, /bookings-service\/v2\/bookings/);
    assert.match(runner, /days\.nth\(dayIndex\)\.click\(\)/,
        "the only interactive selection is a calendar-day availability read");
    assert.doesNotMatch(runner, /confirmButton\.click|btnConfirm[^\n]*\.click|\.submit\(/);
    assert.doesNotMatch(runner, /\.fill\(|\.check\(/,
        "the read-only probe must not enter customer data or submit consent fields");
    assert.doesNotMatch(runner, /storageState|WIX_BOOKING_MEMBER_STORAGE_STATE_JSON/,
        "the read-only probe must not need a member session or private browser credentials");
});

test("Booking Preview read-only summary reports observed write boundaries", () => {
    assert.match(workflow, /Booking submission attempted:/);
    assert.match(workflow, /Booking create requests observed:/);
    assert.match(workflow, /Business writes invoked:/);
    assert.match(workflow, /no customer form submission, booking creation, cancellation, payment or notification request/);
});
