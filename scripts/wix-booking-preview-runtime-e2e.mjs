import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";

const reportPath = process.env.WIX_BOOKING_E2E_REPORT || "wix-booking-preview-runtime-report.json";
const runtimeTarget = String(process.env.WIX_BOOKING_TARGET || "").trim();
const executionMode = String(process.env.WIX_BOOKING_E2E_MODE || "").trim();
const previewRootUrl = String(process.env.WIX_BOOKING_PREVIEW_ROOT_URL || "").trim();
const simpleUrlOverride = String(process.env.WIX_BOOKING_SIMPLE_URL || "").trim();
const dualUrlOverride = String(process.env.WIX_BOOKING_DUAL_URL || "").trim();
const statePath = String(process.env.WIX_BOOKING_STORAGE_STATE_PATH || "").trim();
const moduleRoot = String(process.env.PLAYWRIGHT_MODULE_ROOT || "").trim();
const testIdentity = {
    name: String(process.env.WIX_BOOKING_TEST_NAME || "").trim(),
    email: String(process.env.WIX_BOOKING_TEST_EMAIL || "").trim(),
    phone: String(process.env.WIX_BOOKING_TEST_PHONE || "").trim(),
};
const runId = String(process.env.GITHUB_RUN_ID || ("local-" + Date.now())).replace(/[^a-zA-Z0-9-]/g, "");

assert.equal(runtimeTarget, "test-site", "BOOKING_RUNTIME_TARGET_MUST_BE_TEST_SITE");
assert.equal(executionMode, "test-site-live-qa-write", "BOOKING_RUNTIME_MODE_MUST_BE_TEST_SITE_LIVE_QA_WRITE");
assert.equal(String(process.env.GITHUB_RUN_ATTEMPT || "1"), "1", "BOOKING_RUNTIME_RETRY_NOT_ALLOWED");
for (const [name, value] of Object.entries({
    WIX_BOOKING_CMS_LIVE_QA_WRITES_CONFIRMED: process.env.WIX_BOOKING_CMS_LIVE_QA_WRITES_CONFIRMED,
    WIX_BOOKING_WIX_APP_LIVE_WRITES_ACKNOWLEDGED: process.env.WIX_BOOKING_WIX_APP_LIVE_WRITES_ACKNOWLEDGED,
    WIX_BOOKING_QA_WINDOW_RESERVED: process.env.WIX_BOOKING_QA_WINDOW_RESERVED,
    WIX_BOOKING_EXTERNAL_EFFECTS_GUARDED: process.env.WIX_BOOKING_EXTERNAL_EFFECTS_GUARDED,
    WIX_BOOKING_NOTIFICATIONS_GUARDED: process.env.WIX_BOOKING_NOTIFICATIONS_GUARDED,
    WIX_BOOKING_FICTITIOUS_RECORDS_CONFIRMED: process.env.WIX_BOOKING_FICTITIOUS_RECORDS_CONFIRMED,
    WIX_BOOKING_PAYMENTS_TEST_CONFIRMED: process.env.WIX_BOOKING_PAYMENTS_TEST_CONFIRMED,
    WIX_BOOKING_NO_PRIOR_QA_BOOKING_CONFIRMED: process.env.WIX_BOOKING_NO_PRIOR_QA_BOOKING_CONFIRMED,
})) {
    assert.equal(String(value || "").trim(), "YES", "BOOKING_RUNTIME_GATE_REQUIRED_" + name);
}
assert.ok(statePath, "BOOKING_MEMBER_STORAGE_STATE_PATH_REQUIRED");
assert.ok(moduleRoot, "PLAYWRIGHT_MODULE_ROOT_REQUIRED");
assert.ok(testIdentity.name.length >= 2, "BOOKING_TEST_NAME_SECRET_REQUIRED");
assert.match(testIdentity.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/, "BOOKING_TEST_EMAIL_SECRET_INVALID");
assert.match(testIdentity.phone, /^\+?[0-9][0-9 ()-]{6,20}$/, "BOOKING_TEST_PHONE_SECRET_INVALID");

function validatePreviewUrl(value, label, { allowRoot = false } = {}) {
    let url;
    try {
        url = new URL(value);
    } catch {
        throw new Error(label + "_INVALID_URL");
    }
    assert.equal(url.protocol, "https:", label + "_MUST_USE_HTTPS");
    assert.equal(url.hostname, "www.marianmadrid.es", label + "_HOST_NOT_ALLOWLISTED");
    assert.equal(url.port, "", label + "_PORT_NOT_ALLOWED");
    assert.equal(url.username, "", label + "_USERNAME_NOT_ALLOWED");
    assert.equal(url.password, "", label + "_PASSWORD_NOT_ALLOWED");
    assert.equal(url.hash, "", label + "_FRAGMENT_NOT_ALLOWED");
    assert.equal(url.searchParams.getAll("rc").length, 1, label + "_TEST_SITE_MARKER_DUPLICATED");
    assert.equal(url.searchParams.get("rc"), "test-site", label + "_MUST_IDENTIFY_WIX_TEST_SITE");
    if (!allowRoot) {
        assert.ok(url.pathname !== "/" && url.pathname.length > 1, label + "_SERVICE_ROUTE_REQUIRED");
    }
    url.hash = "";
    return url.toString();
}

const rootUrl = validatePreviewUrl(previewRootUrl, "WIX_BOOKING_PREVIEW_ROOT_URL", { allowRoot: true });
const simpleOverride = simpleUrlOverride
    ? validatePreviewUrl(simpleUrlOverride, "WIX_BOOKING_SIMPLE_URL")
    : null;
const dualOverride = dualUrlOverride
    ? validatePreviewUrl(dualUrlOverride, "WIX_BOOKING_DUAL_URL")
    : null;
assert.ok(!simpleOverride || !dualOverride || simpleOverride !== dualOverride, "BOOKING_SIMPLE_AND_DUAL_URLS_MUST_DIFFER");

const storageState = JSON.parse(await readFile(statePath, "utf8"));
assert.ok(Array.isArray(storageState.cookies) && storageState.cookies.length > 0, "BOOKING_MEMBER_COOKIES_REQUIRED");
assert.ok(Array.isArray(storageState.origins), "BOOKING_MEMBER_ORIGINS_REQUIRED");

const require = createRequire(moduleRoot + "/@playwright/test/index.js");
const { chromium } = require("playwright");

const report = {
    result: "FAIL",
    runtimeTarget: "WIX_TEST_SITE",
    dataEnvironment: "WIX_CMS_LIVE_QA; WIX_APP_COLLECTIONS_LIVE",
    executionMode,
    runId,
    workflowRunAttempt: Number(process.env.GITHUB_RUN_ATTEMPT || "1"),
    discovery: {
        result: "NOT_STARTED",
        visitedPages: 0,
        bookingPagesFound: 0,
        simpleRouteFound: false,
        dualRouteFound: false,
    },
    cases: [],
    externalPaymentsObserved: false,
    paymentMode: "PRESENCIAL_OFFLINE; PAYMENT_FLOW_NOT_TESTED; CHECKOUT_BLOCKED",
    operatorAttestedNoPriorQaBooking: true,
    testIdentityVerified: false,
    notificationRouting: "OWNER_ATTESTED_GUARDED; RUNTIME_ROUTING_NOT_INDEPENDENTLY_VERIFIED",
    participantNotificationsRequested: false,
    smsRemindersRequested: false,
    cleanup: "RETAINED_QA_RECORDS_IN_LIVE_CMS_FOR_RECONCILIATION",
    timestamp: new Date().toISOString(),
};

function safeError(error) {
    const message = String(error?.message || error)
        .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]")
        .replace(/\b(?:\+?\d[\d\s().-]{7,}\d)\b/g, "[REDACTED_PHONE]")
        .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
        .replace(/https?:\/\/\S+/gi, "[REDACTED_URL]")
        .replace(/[^ \x20-\x7E]/g, " ")
        .slice(0, 400);
    return {
        name: String(error?.name || "Error"),
        code: String(error?.code || ""),
        message,
    };
}

async function persistReport() {
    report.timestamp = new Date().toISOString();
    await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
}

async function findBookingFrame(page, timeoutMs = 90000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        for (const candidate of page.frames()) {
            const found = await candidate.locator("#btnConfirm").count().catch(() => 0);
            if (found) return candidate;
        }
        await page.waitForTimeout(250);
    }
    throw Object.assign(new Error("BOOKING_HTML_COMPONENT_NOT_FOUND"), { code: "BOOKING_HTML_COMPONENT_NOT_FOUND" });
}

async function inspectServiceType(frame) {
    await frame.locator("#heroServiceTitle").waitFor({ state: "visible", timeout: 12000 });
    const days = frame.locator("#calendarGrid .day-cell.available");
    await days.first().waitFor({ state: "visible", timeout: 15000 });
    const dayCount = await days.count();

    for (let dayIndex = 0; dayIndex < Math.min(dayCount, 5); dayIndex += 1) {
        await days.nth(dayIndex).click();
        const slots = frame.locator("#slotsContainer .slot-btn");
        try {
            await slots.first().waitFor({ state: "visible", timeout: 7000 });
        } catch {
            continue;
        }
        const slotCount = await slots.count();
        if (!slotCount) continue;
        for (let slotIndex = 0; slotIndex < slotCount; slotIndex += 1) {
            const phase2 = (await slots.nth(slotIndex).locator(".slot-phase2").count()) > 0;
            return phase2 ? "dual" : "simple";
        }
    }
    return null;
}

function internalPreviewUrl(href, root) {
    try {
        const url = new URL(href, root);
        if (url.protocol !== "https:" || url.hostname !== "www.marianmadrid.es") return null;
        if (url.pathname === "/") return null;
        url.searchParams.set("rc", "test-site");
        url.hash = "";
        return url.toString();
    } catch {
        return null;
    }
}

async function discoverBookingRoutes(browser) {
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();
    const queue = [rootUrl];
    const visited = new Set();
    const found = { simple: simpleOverride, dual: dualOverride };
    const maxPages = 30;

    try {
        while (queue.length && visited.size < maxPages && (!found.simple || !found.dual)) {
            const currentUrl = queue.shift();
            if (!currentUrl || visited.has(currentUrl)) continue;
            visited.add(currentUrl);

            try {
                const response = await page.goto(currentUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
                if (!response || response.status() >= 400) continue;
                const finalUrl = new URL(page.url());
                if (finalUrl.protocol !== "https:" || finalUrl.hostname !== "www.marianmadrid.es" ||
                    finalUrl.searchParams.get("rc") !== "test-site") {
                    continue;
                }
            } catch {
                continue;
            }

            const frame = await findBookingFrame(page, 7000).catch(() => null);
            if (frame) {
                const kind = await inspectServiceType(frame).catch(() => null);
                if (kind && !found[kind]) found[kind] = page.url();
                report.discovery.bookingPagesFound += 1;
                await persistReport();
            }

            const links = await page.locator("a[href]").evaluateAll((anchors) =>
                anchors.map((anchor) => anchor.href).filter(Boolean)
            ).catch(() => []);
            for (const href of links) {
                const candidate = internalPreviewUrl(href, rootUrl);
                if (candidate && !visited.has(candidate) && !queue.includes(candidate)) queue.push(candidate);
            }
        }

        report.discovery.visitedPages = visited.size;
        report.discovery.simpleRouteFound = Boolean(found.simple);
        report.discovery.dualRouteFound = Boolean(found.dual);
        report.discovery.result = found.simple && found.dual ? "PASS" : "INCOMPLETE";
        await persistReport();

        assert.ok(found.simple, "SIMPLE_BOOKING_ROUTE_NOT_DISCOVERED");
        assert.ok(found.dual, "DUAL_BOOKING_ROUTE_NOT_DISCOVERED");
        assert.notEqual(found.simple, found.dual, "BOOKING_SIMPLE_AND_DUAL_ROUTES_MUST_DIFFER");
        return [
            { name: "simple", url: found.simple, dual: false },
            { name: "dual", url: found.dual, dual: true },
        ];
    } finally {
        await context.close();
    }
}

async function chooseSlot(frame, dual) {
    const days = frame.locator("#calendarGrid .day-cell.available");
    await days.first().waitFor({ state: "visible", timeout: 60000 });
    const dayCount = await days.count();

    for (let dayIndex = 0; dayIndex < Math.min(dayCount, 14); dayIndex += 1) {
        await days.nth(dayIndex).click();
        const buttons = frame.locator("#slotsContainer .slot-btn");
        try {
            await buttons.first().waitFor({ state: "visible", timeout: 12000 });
        } catch {
            continue;
        }

        const count = await buttons.count();
        for (let index = 0; index < count; index += 1) {
            const button = buttons.nth(index);
            const hasPhase2 = (await button.locator(".slot-phase2").count()) > 0;
            if (hasPhase2 === dual) {
                await button.click();
                return {
                    label: (await button.innerText()).replace(/\s+/g, " ").trim().slice(0, 120),
                    phase2Detected: hasPhase2,
                };
            }
        }
    }

    throw Object.assign(
        new Error(dual ? "DUAL_SLOT_WITH_PHASE_2_NOT_AVAILABLE" : "SIMPLE_SLOT_WITHOUT_PHASE_2_NOT_AVAILABLE"),
        { code: "EXPECTED_BOOKING_SLOT_NOT_AVAILABLE" },
    );
}

async function runCase(browser, testCase) {
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();
    const marker = ("PRUEBA-RUNTIME-" + runId + "-" + testCase.name).slice(0, 120);
    const expectedOrigin = new URL(testCase.url).origin;
    let paymentRequests = 0;

    page.on("request", (request) => {
        const requestUrl = request.url();
        if (/checkout|payment-intent|payment-session|wix-payments/i.test(requestUrl)) paymentRequests += 1;
    });
    // Hard-stop payment-provider traffic before it can leave the browser. The E2E
    // only validates unpaid, in-person booking creation; it never exercises checkout.
    await page.route("**/*", async (route) => {
        if (/checkout|payment-intent|payment-session|wix-payments/i.test(route.request().url())) {
            await route.abort("blockedbyclient");
            return;
        }
        await route.continue();
    });

    await page.addInitScript((allowedOrigin) => {
        if (window === window.parent) return;
        window.__mmBookingRuntimeMessages = [];
        window.addEventListener("message", (event) => {
            if (event.source !== window.parent) return;
            const message = event?.data;
            if (!message || message.type !== "MM_BOOK") return;
            const payload = message.payload && typeof message.payload === "object" ? message.payload : {};
            const data = payload.data && typeof payload.data === "object" ? payload.data : {};
            window.__mmBookingRuntimeMessages.push({
                origin: String(event.origin || ""),
                sourceIsParent: event.source === window.parent,
                expectedOrigin: allowedOrigin,
                messageId: String(message.messageId || ""),
                bridgeId: String(message.bridgeId || ""),
                status: String(payload.status || ""),
                errorCode: String(payload.error?.code || ""),
                bookingId: String(data.bookingId || ""),
                bookingIds: Array.isArray(data.bookingIds) ? data.bookingIds.map(String) : [],
                isDual: data.isDual === true,
                requiresPayment: data.requiresPayment === true,
                channelType: String(data.channelType || ""),
            });
        });
    }, expectedOrigin);

    try {
        const response = await page.goto(testCase.url, { waitUntil: "domcontentloaded", timeout: 60000 });
        assert.ok(response && response.status() < 400, testCase.name.toUpperCase() + "_PREVIEW_PAGE_HTTP_ERROR");
        const finalUrl = new URL(page.url());
        assert.equal(finalUrl.protocol, "https:", testCase.name.toUpperCase() + "_FINAL_URL_NOT_HTTPS");
        assert.equal(finalUrl.hostname, "www.marianmadrid.es", testCase.name.toUpperCase() + "_FINAL_HOST_NOT_ALLOWLISTED");
        assert.equal(finalUrl.searchParams.getAll("rc").length, 1, testCase.name.toUpperCase() + "_TEST_SITE_MARKER_DUPLICATED");
        assert.equal(finalUrl.searchParams.get("rc"), "test-site", testCase.name.toUpperCase() + "_TEST_SITE_MARKER_LOST");

        const frame = await findBookingFrame(page);
        assert.equal(paymentRequests, 0, testCase.name.toUpperCase() + "_PAYMENT_PROVIDER_REQUEST_BLOCKED_DURING_PAGE_LOAD");
        await frame.locator("#heroServiceTitle").waitFor({ state: "visible", timeout: 60000 });
        await frame.locator("#inputName").waitFor({ state: "visible", timeout: 30000 });

        // Override any preloaded Wix member profile with the protected QA identity.
        await frame.locator("#inputName").fill(testIdentity.name);
        await frame.locator("#inputEmail").fill(testIdentity.email);
        await frame.locator("#inputPhone").fill(testIdentity.phone);
        const identityMatches = await frame.evaluate((expected) => {
            const value = (id) => String(document.getElementById(id)?.value || "").trim();
            return value("inputName") === expected.name &&
                value("inputEmail").toLowerCase() === expected.email.toLowerCase() &&
                value("inputPhone").replace(/[^0-9+]/g, "") === expected.phone.replace(/[^0-9+]/g, "");
        }, testIdentity);
        assert.equal(identityMatches, true, testCase.name.toUpperCase() + "_QA_IDENTITY_MISMATCH");
        report.testIdentityVerified = true;

        await frame.locator("#inputPreferences").fill(marker);
        await frame.locator('input[name="channelType"][value="PRESENCIAL"]').check();
        await frame.locator("#inputRGPD").check();

        const selectedSlot = await chooseSlot(frame, testCase.dual);
        const confirmButton = frame.locator("#btnConfirm");
        await confirmButton.waitFor({ state: "visible" });
        assert.equal(await confirmButton.isDisabled(), false, testCase.name.toUpperCase() + "_CONFIRM_BUTTON_DISABLED");

        const paymentRequestsBeforeSubmit = paymentRequests;
        assert.equal(paymentRequestsBeforeSubmit, 0, testCase.name.toUpperCase() + "_PAYMENT_PROVIDER_REQUEST_OBSERVED_BEFORE_SUBMIT");
        await confirmButton.click();
        await frame.waitForFunction(
            () => Array.isArray(window.__mmBookingRuntimeMessages) && window.__mmBookingRuntimeMessages.length > 0,
            null,
            { timeout: 180000 },
        );

        const message = await frame.evaluate(() => window.__mmBookingRuntimeMessages.at(-1));
        assert.equal(message.sourceIsParent, true, testCase.name.toUpperCase() + "_RESPONSE_NOT_FROM_PARENT");
        assert.equal(message.origin, expectedOrigin, testCase.name.toUpperCase() + "_RESPONSE_ORIGIN_MISMATCH");
        assert.ok(message.messageId, testCase.name.toUpperCase() + "_RESPONSE_MESSAGE_ID_MISSING");
        assert.ok(message.bridgeId, testCase.name.toUpperCase() + "_RESPONSE_BRIDGE_ID_MISSING");
        assert.equal(message.status, "SUCCESS", testCase.name.toUpperCase() + "_BOOKING_FAILED:" + message.errorCode);
        assert.equal(message.isDual, testCase.dual, testCase.name.toUpperCase() + "_BOOKING_TYPE_MISMATCH");
        assert.equal(message.requiresPayment, false, testCase.name.toUpperCase() + "_UNEXPECTED_PAYMENT_REQUIRED; PAYMENT_SIMULATOR_UNAVAILABLE");
        assert.equal(message.channelType, "PRESENCIAL", testCase.name.toUpperCase() + "_CHANNEL_MISMATCH");
        assert.equal(message.bookingIds.length, testCase.dual ? 2 : 1, testCase.name.toUpperCase() + "_BOOKING_COUNT_MISMATCH");
        assert.equal(message.bookingIds[0], message.bookingId, testCase.name.toUpperCase() + "_PRIMARY_BOOKING_ID_MISMATCH");
        assert.ok(message.bookingIds.every((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)),
            testCase.name.toUpperCase() + "_INVALID_BOOKING_ID");
        if (testCase.dual) {
            assert.notEqual(message.bookingIds[0], message.bookingIds[1], testCase.name.toUpperCase() + "_DUPLICATE_PHASE_BOOKING_ID");
        }
        assert.equal(paymentRequests, 0, testCase.name.toUpperCase() + "_PAYMENT_REQUEST_OBSERVED");

        const statusText = (await frame.locator("#bookingStatus").innerText()).replace(/\s+/g, " ").trim();
        assert.match(statusText, /confirmad|creada/i, testCase.name.toUpperCase() + "_SUCCESS_UI_NOT_CONFIRMED");

        const result = {
            name: testCase.name,
            result: "PASS",
            isDual: message.isDual,
            bookingIds: message.bookingIds,
            selectedSlot: selectedSlot.label,
            phase2Detected: selectedSlot.phase2Detected,
            channelType: message.channelType,
            requiresPayment: message.requiresPayment,
            qaMarker: marker,
            qaIdentityVerified: identityMatches,
            confirmationUi: statusText.slice(0, 180),
            paymentRequestsObservedBeforeSubmit: paymentRequestsBeforeSubmit,
            paymentRequestsObservedDuringSubmit: paymentRequests,
        };
        report.cases.push(result);
        report.externalPaymentsObserved = report.cases.some((item) => item.paymentRequestsObservedBeforeSubmit > 0 || item.paymentRequestsObservedDuringSubmit > 0 || item.paymentRequestsObserved > 0);
        await persistReport();
        return result;
    } catch (error) {
        const failure = { name: testCase.name, result: "FAIL", error: safeError(error), qaMarker: marker, paymentRequestsObserved: paymentRequests };
        report.cases.push(failure);
        report.externalPaymentsObserved = report.cases.some((item) => item.paymentRequestsObservedBeforeSubmit > 0 || item.paymentRequestsObservedDuringSubmit > 0 || item.paymentRequestsObserved > 0);
        await persistReport();
        throw error;
    } finally {
        await context.close();
    }
}

let browser;
try {
    browser = await chromium.launch({
        channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
        headless: true,
    });
    const testCases = await discoverBookingRoutes(browser);
    for (const testCase of testCases) {
        await runCase(browser, testCase);
    }
    report.result = "PASS";
    await persistReport();
    console.log("WIX_BOOKING_TEST_SITE_RUNTIME=PASS");
    console.log(JSON.stringify(report, null, 2));
} catch (error) {
    report.result = "FAIL";
    report.error = safeError(error);
    await persistReport();
    console.error("WIX_BOOKING_TEST_SITE_RUNTIME=FAIL", JSON.stringify(report));
    process.exitCode = 1;
} finally {
    if (browser) await browser.close();
}
