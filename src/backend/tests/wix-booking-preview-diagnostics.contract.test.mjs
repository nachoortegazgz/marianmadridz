import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
    new URL("../../../scripts/wix-booking-preview-readonly-e2e.mjs", import.meta.url),
    "utf8"
);

test("BOOKING-PREVIEW-DIAG-01 captures bounded iframe and frame diagnostics", () => {
    assert.match(source, /async function collectBookingComponentDiagnostics\(page\)/);
    assert.match(source, /iframeElementCount:\s*iframeElements\.length/);
    assert.match(source, /frameCount:\s*page\.frames\(\)\.length/);
    for (const selector of ["#btnConfirm", "#heroServiceTitle", "#calendarGrid", "#slotsContainer"]) {
        assert.ok(source.includes(selector), "missing diagnostic selector: " + selector);
    }
});

test("BOOKING-PREVIEW-DIAG-02 redacts contact data and keeps missing component as a failure", () => {
    assert.match(source, /REDACTED_EMAIL/);
    assert.match(source, /REDACTED_PHONE/);
    assert.match(source, /error\.diagnostics\s*=\s*await collectBookingComponentDiagnostics\(page\)/);
    assert.match(source, /assert\.equal\(report\.bookingCreateRequestsObserved, 0/);
    assert.match(source, /assert\.equal\(report\.bookingSubmissionAttempted, false/);
    assert.match(source, /_BOOKING_HTML_COMPONENT_NOT_FOUND/);
});
