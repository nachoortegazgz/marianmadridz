import assert from "node:assert/strict";
import { resolvePreviewUrl } from "./wix-booking-preview-route-discovery.mjs";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";

const moduleRoot = String(process.env.PLAYWRIGHT_MODULE_ROOT || "").trim();
const storageStatePath = String(process.env.WIX_BOOKING_STORAGE_STATE_PATH || "").trim();
const editorPreviewUrl = String(process.env.WIX_BOOKING_QA_EDITOR_PREVIEW_URL || "").trim();
const expectedMemberName = String(process.env.WIX_BOOKING_QA_EXPECTED_MEMBER_NAME || "").trim();
const humanAnnotation = String(process.env.WIX_BOOKING_QA_HUMAN_ANNOTATION || "").trim();
const expectedServiceName = "Balayage Signature (Degradado Natural)";
const expectedF2Name = "F2-Balayage Signature (Degradado Natural)";
const runId = String(process.env.GITHUB_RUN_ID || "local-run").replace(/[^a-zA-Z0-9-]/g, "");
const reportPath = process.env.WIX_BOOKING_QA_REPORT || "marian-runtime-booking-qa-e2e-report.json";

assert.equal(process.env.WIX_BOOKING_RUNTIME_MODE, "qa-write", "BOOKING_QA_RUNTIME_MODE_REQUIRED");
assert.equal(process.env.WIX_BOOKING_QA_WRITE_AUTHORIZED, "true", "BOOKING_SHARED_CMS_WRITE_AUTHORIZATION_REQUIRED");
assert.ok(moduleRoot, "PLAYWRIGHT_MODULE_ROOT_REQUIRED");
assert.ok(storageStatePath, "WIX_BOOKING_STORAGE_STATE_PATH_REQUIRED");
assert.ok(expectedMemberName, "WIX_BOOKING_QA_EXPECTED_MEMBER_NAME_REQUIRED");
assert.ok(!humanAnnotation || (humanAnnotation.length >= 3 && humanAnnotation.length <= 200), "WIX_BOOKING_QA_HUMAN_ANNOTATION_TOO_SHORT_OR_TOO_LONG");

function validateEditorPreviewUrl(value, label) {
    const url = new URL(value);
    assert.equal(url.protocol, "https:", label + "_MUST_USE_HTTPS");
    assert.equal(url.hostname, "nachoortegazgz-marianmadrid.editor.wix.com", label + "_HOST_NOT_ALLOWLISTED");
    assert.equal(
        url.pathname,
        "/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53",
        label + "_DOCUMENT_NOT_ALLOWLISTED",
    );
    assert.equal(url.searchParams.get("metaSiteId"), "188bed94-177c-4bc9-a9f0-35080d874f3e", label + "_METASITE_MISMATCH");
    assert.equal(url.searchParams.get("dsOrigin"), "externalPreview", label + "_NOT_EXTERNAL_PREVIEW");
    assert.equal(url.searchParams.get("configName"), "externalPreview", label + "_CONFIG_MISMATCH");
    url.hash = "";
    return url.toString();
}
const safeEditorPreviewUrl = validateEditorPreviewUrl(editorPreviewUrl, "WIX_BOOKING_QA_EDITOR_PREVIEW_URL");

const storageState = JSON.parse(await readFile(storageStatePath, "utf8"));
assert.ok(Array.isArray(storageState.cookies) && storageState.cookies.length > 0, "BOOKING_MEMBER_COOKIES_REQUIRED");
assert.ok(Array.isArray(storageState.origins), "BOOKING_MEMBER_ORIGINS_REQUIRED");

const require = createRequire(moduleRoot + "/@playwright/test/index.js");
const { chromium } = require("playwright");

const report = {
    result: "FAIL",
    runId,
    target: "WIX_EDITOR_EXTERNAL_PREVIEW_OWNER_ATTESTED_QA",
    editorSiteStateAtPreflight: "DRAFT",
    executionMode: "qa-write",
    bookingSubmissionAttempted: false,
    bookingResult: "NOT_STARTED",
    businessWritesInvoked: false,
    externalPaymentRequestsBlocked: 0,
    participantNotificationsRequested: false,
    paymentChannel: null,
    service: expectedServiceName,
    humanAnnotation: humanAnnotation || null,
    selectedAddOnCount: 0,
    selectedDate: null,
    selectedStartTime: null,
    dualSlotPayloadObserved: false,
    f1TitleVisibleInMyBookings: false,
    f2TitleVisibleInMyBookings: false,
    f1StartTimeVisibleInMyBookings: false,
    myBookingsResult: "NOT_REACHED",
    cleanupRequired: false,
    timestamp: new Date().toISOString(),
};

function normalizeText(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
function _maskEmail(value) {
    return String(value || "").replace(/\b[A-Z0-9._%+-]+@([A-Z0-9.-]+\.[A-Z]{2,})\b/gi,
        (_match, domain) => "n***@" + domain);
}
function maskSnapshotPii(value) {
    if (typeof value === "string") {
        return _maskEmail(value)
            .replace(/\b(?:\+?\d[\d\s().-]{7,}\d)\b/g, "[REDACTED_PHONE]")
            .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]");
    }
    if (Array.isArray(value)) return value.map(maskSnapshotPii);
    if (value && typeof value === "object") {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, maskSnapshotPii(item)]));
    }
    return value;
}
function safeError(error) {
    return {
        name: String(error?.name || "Error"),
        code: String(error?.code || ""),
        message: maskSnapshotPii(String(error?.message || error)
            .replace(/https?:\/\/\S+/gi, "[REDACTED_URL]")).slice(0, 2000),
        diagnostics: error?.diagnostics ? maskSnapshotPii(error.diagnostics) : null,
    };
}
async function persistReport() {
    report.timestamp = new Date().toISOString();
    await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
}
function madridDateParts(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(date);
    return Object.fromEntries(parts.filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
}
function parseMonthTitle(title, day) {
    const normalized = normalizeText(title);
    const match = normalized.match(/(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+de\s+(\d{4})/);
    assert.ok(match, "BOOKING_MONTH_TITLE_UNPARSABLE");
    const monthIndex = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"].indexOf(match[1]);
    return Date.UTC(Number(match[2]), monthIndex, Number(day));
}
function dateYmd(timestamp) {
    const d = new Date(timestamp);
    return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
}
async function clickPreviewLinkByPath(page, pathSuffix, label, timeoutMs = 30000) {
    const deadline = Date.now() + timeoutMs;
    let clicked = false;
    while (Date.now() < deadline && !clicked) {
        for (const candidate of page.frames()) {
            try {
                const links = candidate.locator("a").filter({ hasText: label });
                const count = await links.count();
                for (let index = 0; index < count; index += 1) {
                    const link = links.nth(index);
                    if (!await link.isVisible()) continue;
                    const href = await link.getAttribute("href");
                    if (!href) continue;
                    const target = new URL(href, candidate.url());
                    if (!target.pathname.endsWith(pathSuffix)) continue;
                    const popupPromise = page.waitForEvent("popup", { timeout: 2500 }).catch(() => null);
                    await link.click({ timeout: 5000 });
                    const popup = await popupPromise;
                    if (popup) {
                        await popup.waitForLoadState("domcontentloaded", { timeout: 30000 }).catch(() => null);
                        page = popup;
                    }
                    clicked = true;
                    break;
                }
            } catch {
                // Wix may replace the Preview frame while its client-side router hydrates.
            }
            if (clicked) break;
        }
        if (!clicked) await page.waitForTimeout(250);
    }
    assert.ok(clicked, "WIX_PREVIEW_LINK_NOT_FOUND:" + label);
    while (Date.now() < deadline) {
        for (const candidate of page.frames()) {
            try {
                const url = new URL(candidate.url());
                if (url.pathname.endsWith(pathSuffix)) return page;
            } catch {
                // Ignore opaque and detached frames.
            }
        }
        await page.waitForTimeout(250);
    }
    throw Object.assign(new Error("WIX_PREVIEW_LINK_NAVIGATION_NOT_CONFIRMED:" + label), {
        code: "WIX_PREVIEW_LINK_NAVIGATION_NOT_CONFIRMED",
        label,
    });
}

async function clickPreviewText(page, pattern, label, timeoutMs = 30000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const matches = [];
        for (const candidate of page.frames()) {
            for (const role of ["button", "link"]) {
                try {
                    const locator = candidate.getByRole(role, { name: pattern });
                    const count = await locator.count();
                    for (let index = 0; index < count; index += 1) {
                        const item = locator.nth(index);
                        if (await item.isVisible()) matches.push(item);
                    }
                } catch {
                    // Wix replaces preview navigation frames while hydrating.
                }
            }
        }
        if (matches.length === 0) {
            for (const candidate of page.frames()) {
                try {
                    const locator = candidate.getByText(pattern, { exact: false });
                    const count = await locator.count();
                    for (let index = 0; index < count; index += 1) {
                        const item = locator.nth(index);
                        if (await item.isVisible()) matches.push(item);
                    }
                } catch {
                    // A frame may detach during Preview navigation.
                }
            }
        }
        if (matches.length > 1) {
            throw new Error("WIX_PREVIEW_MENU_ITEM_AMBIGUOUS:" + label);
        }
        if (matches.length === 1) {
            const popupPromise = page.waitForEvent("popup", { timeout: 2500 }).catch(() => null);
            await matches[0].click({ timeout: 5000 });
            const popup = await popupPromise;
            if (popup) {
                await popup.waitForLoadState("domcontentloaded", { timeout: 30000 }).catch(() => null);
                await popup.waitForTimeout(1500);
                return popup;
            }
            await page.waitForLoadState("domcontentloaded", { timeout: 10000 }).catch(() => null);
            return page;
        }
        await page.waitForTimeout(250);
    }
    const diagnostics = await Promise.all(page.frames().map(async (candidate) => {
        let host = "unknown";
        let path = "unknown";
        try {
            const url = new URL(candidate.url());
            host = url.hostname;
            path = url.pathname;
        } catch {
            // about:blank and detached frames are represented without URLs.
        }
        let title = "";
        let body = "";
        let links = [];
        let buttons = [];
        try {
            title = await candidate.title();
            body = maskSnapshotPii(normalizeText(await candidate.locator("body").innerText({ timeout: 1500 }))).slice(0, 220);
            links = await candidate.locator("a").evaluateAll((nodes) => nodes
                .filter((node) => {
                    const rect = node.getBoundingClientRect();
                    const style = window.getComputedStyle(node);
                    return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
                })
                .slice(0, 16)
                .map((node) => {
                    let path = "";
                    try { path = new URL(node.href).pathname; } catch { path = ""; }
                    return { text: maskSnapshotPii((node.innerText || node.getAttribute("aria-label") || "").trim()).slice(0, 60), path };
                }));
            buttons = await candidate.locator("button").evaluateAll((nodes) => nodes
                .filter((node) => {
                    const rect = node.getBoundingClientRect();
                    const style = window.getComputedStyle(node);
                    return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
                })
                .slice(0, 12)
                .map((node) => maskSnapshotPii((node.innerText || node.getAttribute("aria-label") || "").trim()).slice(0, 60)));
        } catch {
            // Opaque/detached frames may not expose content.
        }
        return { host, path, title: String(title).slice(0, 100), body, links, buttons };
    }));
    throw Object.assign(new Error("WIX_PREVIEW_MENU_ITEM_NOT_FOUND:" + label + ":" + JSON.stringify(diagnostics).slice(0, 6000)), {
        code: "WIX_PREVIEW_MENU_ITEM_NOT_FOUND",
        label,
    });
}

function buildEditorPreviewPageUrl(rootValue, pagePath) {
    const url = new URL(rootValue);
    const rootPath = url.pathname.replace(/\/+$/, "");
    url.pathname = rootPath + "/" + String(pagePath || "").replace(/^\/+/, "");
    url.hash = "";
    return url.toString();
}

async function navigateEditorPreviewToPage(page, rootUrl, pagePath, label) {
    const targetUrl = buildEditorPreviewPageUrl(rootUrl, pagePath);
    const response = await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
    assert.ok(response && response.status() < 400, label.toUpperCase() + "_EDITOR_PREVIEW_HTTP_ERROR");
    const finalUrl = new URL(page.url());
    assert.equal(finalUrl.protocol, "https:", label.toUpperCase() + "_FINAL_URL_NOT_HTTPS");
    assert.equal(finalUrl.hostname, "nachoortegazgz-marianmadrid.editor.wix.com", label.toUpperCase() + "_EDITOR_HOST_NOT_ALLOWLISTED");
    assert.ok(finalUrl.pathname.includes("/external_preview/document/"), label.toUpperCase() + "_EDITOR_PREVIEW_ROUTE_LOST");
    assert.ok(finalUrl.pathname.endsWith("/" + pagePath), label.toUpperCase() + "_EDITOR_PREVIEW_PAGE_PATH_NOT_RETAINED");
    await page.waitForTimeout(5000);
    const settledUrl = new URL(page.url());
    assert.equal(settledUrl.pathname, finalUrl.pathname, label.toUpperCase() + "_EDITOR_PREVIEW_ROUTE_CHANGED_AFTER_HYDRATION");
    return response;
}

async function waitForServicePageHydration(page, expectedTitle, timeoutMs = 45000) {
    const deadline = Date.now() + timeoutMs;
    const expected = normalizeText(expectedTitle);
    let lastObserved = "";
    while (Date.now() < deadline) {
        for (const candidate of page.frames()) {
            try {
                const body = await candidate.locator("body").innerText({ timeout: 1200 });
                const normalized = normalizeText(body);
                lastObserved = normalized.slice(0, 500);
                if (normalized.includes(expected) && /reservar/i.test(body)) return candidate;
            } catch {
                // Wix can detach or replace preview frames during hydration.
            }
        }
        await page.waitForTimeout(300);
    }
    throw Object.assign(new Error("WIX_PREVIEW_SERVICE_PAGE_NOT_HYDRATED"), {
        code: "WIX_PREVIEW_SERVICE_PAGE_NOT_HYDRATED",
        observed: lastObserved,
    });
}

async function ensureServiceIdInPreviewFrame(page) {
    const frames = page.frames().filter((candidate) => {
        try {
            const url = new URL(candidate.url());
            return url.protocol === "https:" &&
                url.hostname === "www.marianmadrid.es" &&
                /calendario/i.test(url.pathname);
        } catch {
            return false;
        }
    });
    if (frames.length > 1) throw new Error("BOOKING_QA_CALENDAR_PREVIEW_FRAME_AMBIGUOUS");
    if (frames.length === 1) {
        const url = new URL(frames[0].url());
        if (url.searchParams.get("serviceId") !== "35db5fcf-c076-4221-81bf-953481d51079") {
            await frames[0].goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 45000 });
        }
    }
}

async function getVisiblePageText(page) {
    const values = [];
    for (const candidate of page.frames()) {
        try {
            const value = await candidate.locator("body").innerText({ timeout: 3000 });
            if (value) values.push(value);
        } catch {
            // Detached/opaque preview frames are ignored.
        }
    }
    return values.join(" ");
}

async function findBookingFrame(page) {
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
        for (const candidate of page.frames()) {
            if (candidate === page.mainFrame()) continue;
            if (await candidate.locator("#btnConfirm").count().catch(() => 0)) return candidate;
        }
        await page.waitForTimeout(250);
    }
    throw new Error("BOOKING_QA_HTML1_FRAME_NOT_FOUND");
}
async function waitForSlotPayload(frame) {
    // The HTML widget posts MM_AVAIL to its parent Wix page; the listener is installed in every frame.
    const receiver = frame.parentFrame() || frame;
    await receiver.waitForFunction(() => {
        const data = window.__MM_QA_SLOT_DATA__;
        return Array.isArray(data) ? data.length > 0 : Array.isArray(data?.slots) && data.slots.length > 0;
    }, null, { timeout: 20000 });
    return receiver.evaluate(() => {
        const data = window.__MM_QA_SLOT_DATA__;
        return Array.isArray(data) ? data[0] : data.slots[0];
    });
}
async function selectFirstInWindowSlot(frame) {
    const parts = madridDateParts();
    const today = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
    const min = today + 86400000;
    const max = today + 15 * 86400000;

    for (let monthStep = 0; monthStep < 2; monthStep++) {
        const monthTitle = await frame.locator("#monthTitle").innerText();
        const days = frame.locator("#calendarGrid .day-cell.available");
        const count = await days.count();
        for (let index = 0; index < count; index++) {
            const dayText = await days.nth(index).innerText();
            const day = Number(dayText.trim());
            const date = parseMonthTitle(monthTitle, day);
            if (date < min || date > max) continue;

            await days.nth(index).click();
            await frame.waitForFunction(() =>
                document.querySelectorAll("#slotsContainer .slot-btn").length > 0,
            null, { timeout: 12000 }).catch(() => null);
            const slotButtons = frame.locator("#slotsContainer .slot-btn");
            if (!(await slotButtons.count())) continue;

            const payloadSlot = await waitForSlotPayload(frame);
            const f1 = payloadSlot?.slotF1 || payloadSlot;
            const f2 = payloadSlot?.slotF2 || null;
            assert.ok(f1, "BOOKING_QA_F1_SLOT_MISSING");
            assert.ok(f2, "BOOKING_QA_F2_SLOT_MISSING");
            report.dualSlotPayloadObserved = true;

            const first = slotButtons.first();
            const timeLabel = (await first.innerText()).trim();
            assert.ok(timeLabel, "BOOKING_QA_F1_START_TIME_MISSING");
            assert.equal(await first.locator(".slot-phase2").count(), 0, "F2_MUST_NOT_BE_SHOWN_IN_SLOT_LABEL");
            await first.click();
            report.selectedDate = dateYmd(date);
            report.selectedStartTime = timeLabel.split("\n")[0].trim();
            return { date, timeLabel, f1, f2 };
        }
        if (monthStep === 0) {
            const oldTitle = await frame.locator("#monthTitle").innerText();
            await frame.locator("#btnNextMonth").click();
            await frame.waitForFunction((previous) =>
                document.querySelector("#monthTitle")?.innerText !== previous,
            oldTitle, { timeout: 10000 });
            await frame.waitForFunction(() =>
                document.querySelectorAll("#calendarGrid .day-cell.available").length > 0,
            null, { timeout: 15000 }).catch(() => null);
        }
    }
    throw new Error("BOOKING_QA_NO_AVAILABLE_SLOT_IN_15_DAY_WINDOW");
}

let browser;
let context;
try {
    browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
    context = await browser.newContext({ storageState });
    let page = await context.newPage();

    await context.addInitScript(() => {
        Object.defineProperty(window, "__MM_QA_SLOT_DATA__", { value: null, configurable: true, writable: true });
        window.addEventListener("message", (event) => {
            const message = event?.data;
            if (message && typeof message === "object" && message.type === "MM_AVAIL" &&
                message.payload && message.payload.action === "slots") {
                window.__MM_QA_SLOT_DATA__ = message.payload.data ?? null;
            }
        }, true);
    });

    await context.route("**/*", async (route) => {
        const request = route.request();
        const url = request.url();
        if (request.method().toUpperCase() === "POST" && /(?:checkout(?:\/|$)|payment-intents|ecom\/v[0-9]+\/checkouts)/i.test(url)) {
            report.externalPaymentRequestsBlocked += 1;
            await route.abort("blockedbyclient");
            return;
        }
        await route.continue();
    });

    const previewResponse = await page.goto(safeEditorPreviewUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
    assert.ok(previewResponse && previewResponse.status() < 400, "EDITOR_PREVIEW_HOME_HTTP_ERROR");
    await page.waitForTimeout(3000);
    // Follow the exact catalog anchor exposed by the Preview shell. Direct
    // navigation to Wix Preview subroutes can return an HTTP error before the
    // client-side router has initialized.
    page = await clickPreviewLinkByPath(page, "/reserva-online", /cat[aá]logo|reserva\s*online|reservar/i, 30000).catch(async () => {
        await navigateEditorPreviewToPage(page, safeEditorPreviewUrl, "reserva-online", "catalog");
        return page;
    });
    await page.waitForTimeout(3000);
    page = await clickPreviewLinkByPath(page, "/service-page/balayage-signature-degradado-natural", "Leer más", 30000);
    await waitForServicePageHydration(page, expectedServiceName, 45000);
    page = await clickPreviewText(page, /cat[aá]logo|reserva\s*online|reservar/i, "Reserva online", 25000);
    await page.waitForTimeout(4000);
    await ensureServiceIdInPreviewFrame(page);
    const frame = await findBookingFrame(page);
    assert.ok(frame, "BOOKING_QA_HTML_COMPONENT_NOT_FOUND");
    await frame.locator("#heroServiceTitle").waitFor({ state: "visible", timeout: 20000 });
    const serviceTitle = await frame.locator("#heroServiceTitle").innerText();
    assert.ok(normalizeText(serviceTitle).includes(normalizeText(expectedServiceName)), "BOOKING_QA_WRONG_SERVICE");

    await frame.waitForFunction(() => {
        const name = document.querySelector("#inputName")?.value || "";
        const email = document.querySelector("#inputEmail")?.value || "";
        const phone = document.querySelector("#inputPhone")?.value || "";
        return Boolean(name.trim() && email.trim() && phone.trim());
    }, null, { timeout: 20000 });

    const memberName = await frame.locator("#inputName").inputValue();
    assert.equal(normalizeText(memberName), normalizeText(expectedMemberName), "BOOKING_QA_MEMBER_IDENTITY_MISMATCH");
    const emailValue = await frame.locator("#inputEmail").inputValue();
    const phoneValue = await frame.locator("#inputPhone").inputValue();
    assert.ok(emailValue.includes("@"), "BOOKING_QA_MEMBER_EMAIL_MISSING");
    assert.ok(phoneValue.trim().length >= 6, "BOOKING_QA_MEMBER_PHONE_MISSING");

    if (humanAnnotation) {
        const preferences = frame.locator("#inputPreferences");
        assert.equal(await preferences.count(), 1, "BOOKING_QA_HUMAN_ANNOTATION_FIELD_MISSING");
        await preferences.fill(humanAnnotation);
        assert.equal(await preferences.inputValue(), humanAnnotation, "BOOKING_QA_HUMAN_ANNOTATION_NOT_RETAINED");
    }

    const payment = frame.locator("input[name='channelType']:checked");
    report.paymentChannel = await payment.getAttribute("value");
    assert.equal(report.paymentChannel, "PRESENCIAL", "BOOKING_QA_PRESENCIAL_MUST_BE_DEFAULT");

    const addOnBoxes = frame.locator("#addonsTopContainer .addon-item input[type='checkbox']");
    const addOnCount = await addOnBoxes.count();
    assert.equal(addOnCount, 3, "BOOKING_QA_EXPECTED_THREE_ADDONS_FOR_DUAL_SERVICE");
    const addOnCopy = normalizeText(await frame.locator("#addonsTopContainer").innerText());
    assert.ok(addOnCopy.includes("hasta 3 extras"), "BOOKING_QA_ADDON_PROMPT_MUST_SAY_THREE");
    for (let index = 0; index < 3; index++) {
        await frame.locator("#addonsTopContainer .addon-item input[type='checkbox']").nth(index).check();
    }
    const selectedCount = await frame.locator("#addonsTopContainer .addon-item input[type='checkbox']:checked").count();
    report.selectedAddOnCount = selectedCount;
    assert.equal(selectedCount, 3, "BOOKING_QA_THREE_ADDONS_NOT_SELECTED");

    const slot = await selectFirstInWindowSlot(frame);
    const todayParts = madridDateParts();
    const todayUtc = Date.UTC(Number(todayParts.year), Number(todayParts.month) - 1, Number(todayParts.day));
    assert.ok(slot.date > todayUtc && slot.date <= todayUtc + 15 * 86400000, "BOOKING_QA_SLOT_OUTSIDE_15_DAY_WINDOW");

    await frame.locator("#inputRGPD").check();
    await frame.locator("#btnConfirm").waitFor({ state: "visible", timeout: 10000 });
    assert.equal(await frame.locator("#btnConfirm").isDisabled(), false, "BOOKING_QA_CONFIRM_BUTTON_DISABLED");

    report.bookingSubmissionAttempted = true;
    report.businessWritesInvoked = true;
    report.bookingResult = "SUBMISSION_IN_PROGRESS";
    report.cleanupRequired = true;
    await persistReport();

    await frame.locator("#btnConfirm").click();
    await frame.waitForFunction(() => {
        const status = document.querySelector("#bookingStatus")?.innerText || "";
        const button = document.querySelector("#btnConfirm")?.innerText || "";
        return /confirmad/i.test(status) || /confirmad/i.test(button);
    }, null, { timeout: 120000 });

    report.bookingResult = "CONFIRMED_UI";
    await page.waitForTimeout(5000);

    await navigateEditorPreviewToPage(page, safeEditorPreviewUrl, "my-bookings", "my-bookings");
    await page.waitForTimeout(4000);
    const body = normalizeText(await getVisiblePageText(page));
    report.f1TitleVisibleInMyBookings = body.includes(normalizeText(expectedServiceName));
    report.f2TitleVisibleInMyBookings = body.includes(normalizeText(expectedF2Name));
    report.f1StartTimeVisibleInMyBookings = body.includes(normalizeText(report.selectedStartTime));
    report.myBookingsResult = report.f1TitleVisibleInMyBookings &&
        report.f1StartTimeVisibleInMyBookings && !report.f2TitleVisibleInMyBookings
        ? "PASS_F1_ONLY"
        : "FAIL_F1_F2_PRESENTATION";
    assert.equal(report.myBookingsResult, "PASS_F1_ONLY", "MY_BOOKINGS_MUST_SHOW_F1_NAME_AND_START_ONLY");
    assert.equal(report.externalPaymentRequestsBlocked, 0, "UNEXPECTED_EXTERNAL_PAYMENT_REQUEST_BLOCKED");

    report.result = "PASS_E2E_BOOKING_CREATED_PENDING_RECONCILIATION_AND_CLEANUP";
    report.cleanupRequired = true;
    await persistReport();
    console.log("WIX_BOOKING_QA_E2E=PASS_UI_PENDING_CMS_AND_BOOKINGS_READBACK");
    console.log(JSON.stringify(report, null, 2));
} catch (error) {
    report.result = "FAIL";
    report.error = safeError(error);
    await persistReport();
    console.error("WIX_BOOKING_QA_E2E=FAIL", JSON.stringify(report));
    process.exitCode = 1;
} finally {
    if (context) await context.close().catch(() => null);
    if (browser) await browser.close().catch(() => null);
}
