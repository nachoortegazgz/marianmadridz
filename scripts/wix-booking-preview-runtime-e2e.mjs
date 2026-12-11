import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";

const reportPath = process.env.WIX_BOOKING_E2E_REPORT || "wix-booking-preview-runtime-report.json";
const runtimeTarget = String(process.env.WIX_BOOKING_TARGET || "").trim();
const executionMode = String(process.env.WIX_BOOKING_E2E_MODE || "").trim();
const simpleUrl = String(process.env.WIX_BOOKING_SIMPLE_URL || "").trim();
const dualUrl = String(process.env.WIX_BOOKING_DUAL_URL || "").trim();
const statePath = String(process.env.WIX_BOOKING_STORAGE_STATE_PATH || "").trim();
const moduleRoot = String(process.env.PLAYWRIGHT_MODULE_ROOT || "").trim();
const customer = {
    name: String(process.env.WIX_BOOKING_QA_CUSTOMER_NAME || "").trim(),
    email: String(process.env.WIX_BOOKING_QA_CUSTOMER_EMAIL || "").trim(),
    phone: String(process.env.WIX_BOOKING_QA_CUSTOMER_PHONE || "").trim(),
};
const runId = String(process.env.GITHUB_RUN_ID || ("local-" + Date.now())).replace(/[^a-zA-Z0-9-]/g, "");

assert.equal(runtimeTarget, "preview", "BOOKING_RUNTIME_TARGET_MUST_BE_PREVIEW");
assert.equal(executionMode, "sandbox-write", "BOOKING_RUNTIME_MODE_MUST_BE_SANDBOX_WRITE");
assert.ok(statePath, "BOOKING_MEMBER_STORAGE_STATE_PATH_REQUIRED");
assert.ok(moduleRoot, "PLAYWRIGHT_MODULE_ROOT_REQUIRED");
assert.ok(customer.name && customer.email && customer.phone, "BOOKING_QA_CUSTOMER_PROFILE_REQUIRED");

const madridDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
}).format(new Date());
assert.ok(madridDate < "2027-01-01", "BOOKING_RUNTIME_EXTERNAL_EFFECTS_CUTOFF_REACHED");

function validatePreviewUrl(value, label) {
    const url = new URL(value);
    assert.equal(url.protocol, "https:", label + "_MUST_USE_HTTPS");
    assert.equal(url.hostname, "www.marianmadrid.es", label + "_HOST_NOT_ALLOWLISTED");
    assert.equal(url.searchParams.get("rc"), "test-site", label + "_MUST_IDENTIFY_PREVIEW_SANDBOX");
    assert.ok(url.pathname !== "/" && url.pathname.length > 1, label + "_SERVICE_ROUTE_REQUIRED");
    return url.toString();
}

const testCases = [
    { name: "simple", url: validatePreviewUrl(simpleUrl, "SIMPLE_BOOKING_URL"), dual: false },
    { name: "dual", url: validatePreviewUrl(dualUrl, "DUAL_BOOKING_URL"), dual: true },
];

const storageState = JSON.parse(await readFile(statePath, "utf8"));
assert.ok(Array.isArray(storageState.cookies) && storageState.cookies.length > 0, "BOOKING_MEMBER_COOKIES_REQUIRED");
assert.ok(Array.isArray(storageState.origins), "BOOKING_MEMBER_ORIGINS_REQUIRED");

const require = createRequire(moduleRoot + "/@playwright/test/index.js");
const { chromium } = require("playwright");

const report = {
    result: "FAIL",
    runtimeTarget: "WIX_EDITOR_PREVIEW_SANDBOX",
    dataEnvironment: "WIX_PREVIEW_SANDBOX",
    executionMode,
    madridDate,
    runId,
    cases: [],
    externalPaymentsInvoked: false,
    onlinePaymentSelected: false,
    participantNotificationsRequested: false,
    smsRemindersRequested: false,
    cleanup: "RETAINED_IN_PREVIEW_SANDBOX_FOR_MANUAL_INSPECTION",
    timestamp: new Date().toISOString(),
};

function safeError(error) {
    return {
        name: String(error?.name || "Error"),
        code: String(error?.code || ""),
        message: String(error?.message || error).replace(/[^\x20-\x7E]/g, " ").slice(0, 500),
    };
}

async function persistReport() {
    report.timestamp = new Date().toISOString();
    await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
}

async function findBookingFrame(page) {
    const deadline = Date.now() + 90000;
    while (Date.now() < deadline) {
        for (const candidate of page.frames()) {
            const found = await candidate.locator("#btnConfirm").count().catch(() => 0);
            if (found) return candidate;
        }
        await page.waitForTimeout(300);
    }
    throw Object.assign(new Error("BOOKING_HTML_COMPONENT_NOT_FOUND"), { code: "BOOKING_HTML_COMPONENT_NOT_FOUND" });
}

async function chooseSlot(frame, dual) {
    const buttons = frame.locator(".slot-btn");
    await buttons.first().waitFor({ state: "visible", timeout: 60000 });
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
    throw Object.assign(
        new Error(dual ? "DUAL_SLOT_WITH_PHASE_2_NOT_AVAILABLE" : "SIMPLE_SLOT_WITHOUT_PHASE_2_NOT_AVAILABLE"),
        { code: "EXPECTED_BOOKING_SLOT_NOT_AVAILABLE" },
    );
}

async function runCase(browser, testCase) {
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();
    const marker = ("PRUEBA-RUNTIME-" + runId + "-" + testCase.name).slice(0, 120);

    await page.addInitScript(() => {
        window.__mmBookingRuntimeMessages = [];
        window.addEventListener("message", (event) => {
            const message = event?.data;
            if (!message || message.type !== "MM_BOOK") return;
            const payload = message.payload && typeof message.payload === "object" ? message.payload : {};
            const data = payload.data && typeof payload.data === "object" ? payload.data : {};
            window.__mmBookingRuntimeMessages.push({
                status: String(payload.status || ""),
                errorCode: String(payload.error?.code || ""),
                bookingId: String(data.bookingId || ""),
                bookingIds: Array.isArray(data.bookingIds) ? data.bookingIds.map(String) : [],
                isDual: data.isDual === true,
                requiresPayment: data.requiresPayment === true,
                channelType: String(data.channelType || ""),
            });
        });
    });

    try {
        const response = await page.goto(testCase.url, { waitUntil: "domcontentloaded", timeout: 60000 });
        assert.ok(response && response.status() < 400, testCase.name.toUpperCase() + "_PREVIEW_PAGE_HTTP_ERROR");
        const frame = await findBookingFrame(page);

        await frame.locator("#heroServiceTitle").waitFor({ state: "visible", timeout: 60000 });
        await frame.locator("#inputName").fill(customer.name);
        await frame.locator("#inputEmail").fill(customer.email);
        await frame.locator("#inputPhone").fill(customer.phone);
        await frame.locator("#inputPreferences").fill(marker);
        await frame.locator('input[name="channelType"][value="PRESENCIAL"]').check();
        await frame.locator("#inputRGPD").check();

        const availableDay = frame.locator(".day-cell.available").first();
        await availableDay.waitFor({ state: "visible", timeout: 60000 });
        await availableDay.click();

        const selectedSlot = await chooseSlot(frame, testCase.dual);
        const confirmButton = frame.locator("#btnConfirm");
        await confirmButton.waitFor({ state: "visible" });
        await page.waitForTimeout(250);
        assert.equal(await confirmButton.isDisabled(), false, testCase.name.toUpperCase() + "_CONFIRM_BUTTON_DISABLED");

        await confirmButton.click();
        await frame.waitForFunction(
            () => Array.isArray(window.__mmBookingRuntimeMessages) && window.__mmBookingRuntimeMessages.length > 0,
            null,
            { timeout: 180000 },
        );

        const message = await frame.evaluate(() => window.__mmBookingRuntimeMessages.at(-1));
        assert.equal(message.status, "SUCCESS", testCase.name.toUpperCase() + "_BOOKING_FAILED:" + message.errorCode);
        assert.equal(message.isDual, testCase.dual, testCase.name.toUpperCase() + "_BOOKING_TYPE_MISMATCH");
        assert.equal(message.requiresPayment, false, testCase.name.toUpperCase() + "_UNEXPECTED_PAYMENT_REQUIRED");
        assert.equal(message.channelType, "PRESENCIAL", testCase.name.toUpperCase() + "_CHANNEL_MISMATCH");
        assert.equal(message.bookingIds.length, testCase.dual ? 2 : 1, testCase.name.toUpperCase() + "_BOOKING_COUNT_MISMATCH");
        assert.equal(message.bookingIds[0], message.bookingId, testCase.name.toUpperCase() + "_PRIMARY_BOOKING_ID_MISMATCH");
        assert.ok(message.bookingIds.every((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)),
            testCase.name.toUpperCase() + "_INVALID_BOOKING_ID");
        assert.notEqual(message.bookingIds[0], message.bookingIds[1], testCase.name.toUpperCase() + "_DUPLICATE_PHASE_BOOKING_ID");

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
            confirmationUi: statusText.slice(0, 180),
        };
        report.cases.push(result);
        await persistReport();
        return result;
    } catch (error) {
        const failure = { name: testCase.name, result: "FAIL", error: safeError(error), qaMarker: marker };
        report.cases.push(failure);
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
    for (const testCase of testCases) {
        await runCase(browser, testCase);
    }
    report.result = "PASS";
    await persistReport();
    console.log("WIX_BOOKING_PREVIEW_RUNTIME=PASS");
    console.log(JSON.stringify(report, null, 2));
} catch (error) {
    report.result = "FAIL";
    report.error = safeError(error);
    await persistReport();
    console.error("WIX_BOOKING_PREVIEW_RUNTIME=FAIL", JSON.stringify(report));
    process.exitCode = 1;
} finally {
    if (browser) await browser.close();
}
