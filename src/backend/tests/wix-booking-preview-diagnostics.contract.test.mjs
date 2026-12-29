import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
    new URL("../../../scripts/wix-booking-preview-readonly-e2e.mjs", import.meta.url),
    "utf8"
);

test("BOOKING-PREVIEW-DIAG-01 captures bounded iframe and frame diagnostics", () => {
    assert.match(source, /async function collectBookingComponentDiagnostics\(page, responseStatus\)/);
    assert.match(source, /iframeElementCount/);
    assert.match(source, /frameCount:\s*page\.frames\(\)\.length/);
    for (const selector of ["#btnConfirm", "#heroServiceTitle", "#calendarGrid", "#slotsContainer"]) {
        assert.ok(source.includes(selector), "missing diagnostic selector: " + selector);
    }
});

test("BOOKING-PREVIEW-DIAG-01B waits for the Wix HTML component host before accepting a nested frame", () => {
    assert.match(source, /html1HostCount: htmlHostSelectorCounts\["#html1"\] \|\| 0/);
    assert.match(source, /for \(const candidate of page\.frames\(\)\)/);
    assert.doesNotMatch(source, /const html1Host = page\.locator\("#html1"\)/);
    assert.doesNotMatch(source, /if \(html1HostCount > 0\)/);
    assert.match(source, /timeoutMs = 60000/);
    assert.match(source, /waitForLoadState\("load", \{ timeout: 20000 \}\)/);
    assert.match(source, /locator\("#SITE_CONTAINER"\)\.waitFor\(\{ state: "attached", timeout: 15000 \}\)/);
});

test("BOOKING-PREVIEW-DIAG-02 redacts contact data and keeps missing component as a failure", () => {
    assert.match(source, /error\.diagnostics\s*=\s*await collectBookingComponentDiagnostics\(page, response\?\.status\(\)\)/);
    assert.match(source, /assert\.equal\(report\.bookingCreateRequestsObserved, 0/);
    assert.match(source, /assert\.equal\(report\.bookingSubmissionAttempted, false/);
    assert.match(source, /_BOOKING_HTML_COMPONENT_NOT_FOUND/);
});

test("BOOKING-PREVIEW-DIAG-03 diagnostics contain structural metadata only, never frame text or titles", () => {
    const start = source.indexOf("async function collectBookingComponentDiagnostics(page, responseStatus)");
    const end = source.indexOf("\nasync function findBookingFrame", start);
    assert.ok(start >= 0 && end > start, "diagnostics function boundaries must exist");
    const diagnostics = source.slice(start, end);
    assert.doesNotMatch(diagnostics, /innerText|bodyText|pageTitle|element\.title|frame\.url\(\)/);
    assert.match(diagnostics, /selectorCounts/);
    assert.match(diagnostics, /iframeElementCount/);
    assert.match(diagnostics, /htmlHostSelectorCounts/);
    assert.match(diagnostics, /iframeHostnames/);
    assert.match(diagnostics, /responseStatus/);
    assert.match(diagnostics, /pageUrl: safeRoute\(page\.url\(\)\)/);
    assert.doesNotMatch(diagnostics, /REDACTED_EMAIL|REDACTED_PHONE/);
});
