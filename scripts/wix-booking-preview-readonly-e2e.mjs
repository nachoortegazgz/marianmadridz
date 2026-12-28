import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { assertPreviewAuthenticationAvailable, isPreviewAuthenticationRequired, collectBookingPreviewLinks, openCatalogNavigation } from "./wix-booking-preview-route-discovery.mjs";

const reportPath = process.env.WIX_BOOKING_READONLY_REPORT || "marian-runtime-booking-readonly-report.json";
const previewRootUrl = String(process.env.WIX_BOOKING_PREVIEW_ROOT_URL || "").trim();
const simpleUrlOverride = String(process.env.WIX_BOOKING_SIMPLE_URL || "").trim();
const dualUrlOverride = String(process.env.WIX_BOOKING_DUAL_URL || "").trim();
const moduleRoot = String(process.env.PLAYWRIGHT_MODULE_ROOT || "").trim();
const storageStatePath = String(process.env.WIX_BOOKING_STORAGE_STATE_PATH || "").trim();
const runId = String(process.env.GITHUB_RUN_ID || "local-run").replace(/[^a-zA-Z0-9-]/g, "");

assert.equal(process.env.WIX_BOOKING_RUNTIME_MODE, "read-only", "BOOKING_RUNTIME_MODE_MUST_BE_READ_ONLY");
assert.ok(moduleRoot, "PLAYWRIGHT_MODULE_ROOT_REQUIRED");

const storageState = storageStatePath ? JSON.parse(await readFile(storageStatePath, "utf8")) : null;
if (storageStatePath) {
    assert.ok(storageState && typeof storageState === "object" && !Array.isArray(storageState),
        "BOOKING_MEMBER_STORAGE_STATE_INVALID");
    assert.ok(Array.isArray(storageState.cookies) && storageState.cookies.length > 0,
        "BOOKING_MEMBER_COOKIES_REQUIRED");
    assert.ok(Array.isArray(storageState.origins), "BOOKING_MEMBER_ORIGINS_REQUIRED");
}

function createBrowserContext(browser) {
    return browser.newContext(storageState ? { storageState: JSON.parse(JSON.stringify(storageState)) } : {});
}

function validateTestSiteUrl(value, label, { allowRoot = false } = {}) {
    let url;
    try {
        url = new URL(value);
    } catch {
        throw new Error(label + "_INVALID_URL");
    }
    assert.equal(url.protocol, "https:", label + "_MUST_USE_HTTPS");
    assert.equal(url.hostname, "www.marianmadrid.es", label + "_HOST_NOT_ALLOWLISTED");
    assert.equal(url.searchParams.get("rc"), "test-site", label + "_MUST_IDENTIFY_TEST_SITE_ROUTE");
    if (!allowRoot) {
        assert.ok(url.pathname !== "/" && url.pathname.length > 1, label + "_SERVICE_ROUTE_REQUIRED");
    }
    url.hash = "";
    return url.toString();
}

const rootUrl = validateTestSiteUrl(previewRootUrl, "WIX_BOOKING_PREVIEW_ROOT_URL", { allowRoot: true });
const simpleOverride = simpleUrlOverride
    ? validateTestSiteUrl(simpleUrlOverride, "WIX_BOOKING_SIMPLE_URL")
    : null;
const dualOverride = dualUrlOverride
    ? validateTestSiteUrl(dualUrlOverride, "WIX_BOOKING_DUAL_URL")
    : null;
assert.ok(!simpleOverride || !dualOverride || simpleOverride !== dualOverride,
    "BOOKING_SIMPLE_AND_DUAL_URLS_MUST_DIFFER");

const require = createRequire(moduleRoot + "/@playwright/test/index.js");
const { chromium } = require("playwright");

const report = {
    result: "FAIL",
    runtimeTarget: "WIX_PUBLISHED_SITE_READ_ONLY",
    dataEnvironment: "WIX_LIVE_CMS_SHARED",
    executionMode: "read-only",
    authenticationMode: storageState ? "authenticated-qa-member" : "anonymous",
    runId,
    discoveryDiagnostics: [],
    storageStateDiagnostics: storageState ? {
        cookieCount: storageState.cookies.length,
        cookieDomainCounts: Object.fromEntries(
            [...new Set(storageState.cookies.map((cookie) => String(cookie.domain || "").replace(/^\./, "")))]
                .filter(Boolean)
                .sort()
                .map((domain) => [domain, storageState.cookies.filter((cookie) =>
                    String(cookie.domain || "").replace(/^\./, "") === domain).length])
        ),
        expiredCookieCount: storageState.cookies.filter((cookie) =>
            Number(cookie.expires) > 0 && Number(cookie.expires) <= Date.now() / 1000).length,
        originHosts: storageState.origins.map((entry) => {
            try { return new URL(entry.origin).hostname; } catch { return "INVALID_ORIGIN"; }
        }).sort(),
    } : null,
    discovery: {
        result: "NOT_STARTED",
        visitedPages: 0,
        bookingPagesFound: 0,
        simpleRouteFound: false,
        dualRouteFound: false,
    },
    cases: [],
    qaCoverage: {
        "QA-011": {
            result: "NOT_REACHED",
            catalogDiscovery: "NOT_VERIFIED_BY_UI_AVAILABILITY_PROBE",
            dualAvailability: "NOT_REACHED",
            fullDualLifecycleVerified: false,
        },
        "QA-012": {
            result: "NOT_EXECUTED_READ_ONLY_SCOPE",
            reason: "Concurrency, duplicate-submit, uncertain-timeout and Bookings/CMS recovery require a separate controlled write-capable QA run.",
        },
    },
    bookingSubmissionAttempted: false,
    bookingCreateRequestsObserved: 0,
    bookingWebModuleSubmitMessagesBlocked: 0,
    businessWritesInvoked: false,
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
        diagnostics: error?.diagnostics && typeof error.diagnostics === "object"
            ? error.diagnostics
            : null,
    };
}

async function persistReport() {
    const dualCase = report.cases.find((item) => item.qaId === "QA-011");
    const dualAvailabilityPassed = report.discovery.result === "PASS" && dualCase?.result === "PASS";
    report.qaCoverage["QA-011"] = {
        result: dualAvailabilityPassed ? "PARTIAL_READ_ONLY_AVAILABILITY" : "INCOMPLETE_OR_NOT_REACHED",
        catalogDiscovery: "NOT_VERIFIED_BY_UI_AVAILABILITY_PROBE",
        dualAvailability: dualCase?.result || "NOT_REACHED",
        fullDualLifecycleVerified: false,
    };
    report.qaCoverage["QA-012"] = {
        result: "NOT_EXECUTED_READ_ONLY_SCOPE",
        reason: "Concurrency, duplicate-submit, uncertain-timeout and Bookings/CMS recovery require a separate controlled write-capable QA run.",
    };
    report.timestamp = new Date().toISOString();
    await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
}

function safeRoute(value) {
    try {
        const url = new URL(value);
        return url.pathname.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi, "[ID]");
    } catch {
        return "/";
    }
}

async function inspectPreviewAuthentication(page, requestedUrl, responseStatus, { recordDiagnostics = false } = {}) {
    const finalUrl = page.url() || requestedUrl;
    const pageTitle = await page.title().catch(() => "");
    const frames = page.frames();
    const frameUrls = frames.map((frame) => frame.url());
    const frameTexts = await Promise.all(frames.map((frame) =>
        frame.locator("body").innerText({ timeout: 1500 }).catch(() => "")
    ));
    const bodyText = frameTexts.join(" ").slice(0, 12000);
    const authContext = {
        url: finalUrl,
        frameUrls,
        title: pageTitle,
        text: bodyText,
        status: responseStatus,
    };
    const authRequired = isPreviewAuthenticationRequired(authContext);

    if (recordDiagnostics) {
        let parsedFinalUrl;
        try { parsedFinalUrl = new URL(finalUrl); } catch { parsedFinalUrl = new URL(requestedUrl); }
        report.discoveryDiagnostics.push({
            requestedRoute: safeRoute(requestedUrl),
            finalHost: parsedFinalUrl.hostname,
            finalRoute: safeRoute(parsedFinalUrl.toString()),
            pageTitle: String(pageTitle).replace(/[^\x20-\x7E]/g, " ").slice(0, 120),
            loginPromptDetected: authRequired,
            authRequiredDetected: authRequired,
            frameCount: page.frames().length,
        });
        await persistReport();
    }

    assertPreviewAuthenticationAvailable(authContext);
    return { finalPageUrl: new URL(finalUrl), pageTitle, bodyText };
}

function internalPreviewUrl(href, currentUrl) {
    try {
        const url = new URL(href, currentUrl);
        if (url.protocol !== "https:" || url.hostname !== "www.marianmadrid.es") return null;
        if (url.username || url.password || url.pathname === "/") return null;
        url.search = "";
        url.searchParams.set("rc", "test-site");
        url.hash = "";
        return url.toString();
    } catch {
        return null;
    }
}

async function collectBookingComponentDiagnostics(page, responseStatus) {
    const htmlHostSelectorCounts = {};
    for (const selector of ["#html1", "#html2", "#htmlWidgetCustomService"]) {
        htmlHostSelectorCounts[selector] = await page.locator(selector).count().catch(() => 0);
    }
    const iframeHostnames = await page.locator("iframe").evaluateAll((frames) => frames.map((frame) => {
        try { return new URL(frame.getAttribute("src") || "", location.href).hostname; }
        catch { return "INVALID"; }
    })).catch(() => []);
    const iframeElementCount = await page.locator("iframe").count().catch(() => 0);
    const frames = await Promise.all(page.frames().slice(0, 30).map(async (frame) => {
        const selectors = ["#btnConfirm", "#heroServiceTitle", "#calendarGrid", "#slotsContainer"];
        const selectorCounts = {};
        for (const selector of selectors) {
            selectorCounts[selector] = await frame.locator(selector).count().catch(() => 0);
        }
        return {
            isMainFrame: frame === page.mainFrame(),
            selectorCounts,
        };
    }));

    return {
        responseStatus: Number.isInteger(responseStatus) ? responseStatus : null,
        pageUrl: safeRoute(page.url()),
        htmlHostSelectorCounts,
        html1HostCount: htmlHostSelectorCounts["#html1"] || 0,
        iframeElementCount,
        iframeHostnames,
        frameCount: page.frames().length,
        frames,
    };
}
async function findBookingFrame(page, timeoutMs = 60000) {
    const deadline = Date.now() + timeoutMs;
    const html1Host = page.locator("#html1");
    while (Date.now() < deadline) {
        const html1HostCount = await html1Host.count().catch(() => 0);
        if (html1HostCount > 0) {
            for (const candidate of page.frames()) {
                if (candidate === page.mainFrame()) continue;
                const found = await candidate.locator("#btnConfirm").count().catch(() => 0);
                if (found) return candidate;
            }
        }
        await page.waitForTimeout(250);
    }
    return null;
}

async function inspectServiceType(frame) {
    await frame.locator("#heroServiceTitle").waitFor({ state: "visible", timeout: 15000 });
    const days = frame.locator("#calendarGrid .day-cell.available");
    await days.first().waitFor({ state: "visible", timeout: 20000 });
    const dayCount = await days.count();

    for (let dayIndex = 0; dayIndex < Math.min(dayCount, 7); dayIndex += 1) {
        await days.nth(dayIndex).click();
        const slots = frame.locator("#slotsContainer .slot-btn");
        try {
            await slots.first().waitFor({ state: "visible", timeout: 8000 });
        } catch {
            continue;
        }
        const slotCount = await slots.count();
        if (!slotCount) continue;
        const firstSlotHasPhase2 = (await slots.first().locator(".slot-phase2").count()) > 0;
        return {
            serviceTitlePresent: Boolean((await frame.locator("#heroServiceTitle").innerText()).trim()),
            availableDayCount: dayCount,
            visibleSlotCount: slotCount,
            firstSlotHasPhase2,
            detectedType: firstSlotHasPhase2 ? "dual" : "simple",
        };
    }
    throw Object.assign(new Error("BOOKING_AVAILABILITY_SLOTS_NOT_FOUND"), {
        code: "BOOKING_AVAILABILITY_SLOTS_NOT_FOUND",
    });
}

async function navigateWixPage(page, url, { timeout = 60000 } = {}) {
    const response = await page.goto(url, {
        waitUntil: "commit",
        timeout,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 10000 }).catch(() => null);
    // Wix Thunderbolt may hydrate page components after DOMContentLoaded.
    // Wait for the full load event and Wix shell before polling the HTML component.
    await page.waitForLoadState("load", { timeout: 20000 }).catch(() => null);
    await page.locator("#SITE_CONTAINER").waitFor({ state: "attached", timeout: 15000 }).catch(() => null);
    return response;
}

async function discoverRoutes(browser) {
    if (simpleOverride && dualOverride) {
        report.discovery = {
            result: "PASS",
            visitedPages: 0,
            bookingPagesFound: 2,
            simpleRouteFound: true,
            dualRouteFound: true,
            source: "explicit-inputs",
        };
        return [
            { name: "simple", qaId: "QA-010", url: simpleOverride, expectedType: "simple" },
            { name: "dual", qaId: "QA-011", url: dualOverride, expectedType: "dual" },
        ];
    }

    const context = await createBrowserContext(browser);
    const page = await context.newPage();
    const queue = [rootUrl];
    const visited = new Set();
    const found = {
        simple: simpleOverride,
        dual: dualOverride,
    };

    try {
        while (queue.length && visited.size < 30 && (!found.simple || !found.dual)) {
            const currentUrl = queue.shift();
            if (!currentUrl || visited.has(currentUrl)) continue;
            visited.add(currentUrl);

            let response;
            try {
                response = await navigateWixPage(page, currentUrl, { timeout: 20000 });
            } catch {
                await inspectPreviewAuthentication(page, currentUrl, null, { recordDiagnostics: true });
                continue;
            }

            const pageInspection = await inspectPreviewAuthentication(
                page,
                currentUrl,
                response?.status(),
                { recordDiagnostics: true }
            );
            if (!response || response.status() >= 400) continue;
            const finalPageUrl = pageInspection.finalPageUrl;

            if (finalPageUrl.protocol !== "https:" ||
                finalPageUrl.hostname !== "www.marianmadrid.es" ||
                finalPageUrl.searchParams.get("rc") !== "test-site") continue;

            const frame = await findBookingFrame(page);
            if (frame) {
                const inspected = await inspectServiceType(frame).catch(() => null);
                if (inspected && !found[inspected.detectedType]) {
                    found[inspected.detectedType] = page.url();
                }
                report.discovery.bookingPagesFound += 1;
                await persistReport();
            } else {
                report.discoveryDiagnostics.push({
                    stage: "BOOKING_IFRAME_WAIT_TIMEOUT",
                    ...(await collectBookingComponentDiagnostics(page, response?.status())),
                });
                await persistReport();
            }

            const enqueueLinks = async () => {
                const links = await collectBookingPreviewLinks(page);
                for (const href of links) {
                    const candidate = internalPreviewUrl(href, page.url());
                    if (candidate && !visited.has(candidate) && !queue.includes(candidate)) {
                        queue.push(candidate);
                    }
                }
            };

            await enqueueLinks();

            const catalogOpened = await openCatalogNavigation(page).catch(() => false);
            if (catalogOpened) {
                await page.waitForTimeout(500);
                const catalogRoute = internalPreviewUrl(page.url(), currentUrl);
                if (catalogRoute && !visited.has(catalogRoute) && !queue.includes(catalogRoute)) {
                    queue.push(catalogRoute);
                }
                await enqueueLinks();
            }
        }

        report.discovery = {
            result: found.simple && found.dual ? "PASS" : "INCOMPLETE",
            visitedPages: visited.size,
            bookingPagesFound: report.discovery.bookingPagesFound,
            simpleRouteFound: Boolean(found.simple),
            dualRouteFound: Boolean(found.dual),
            source: "site-crawl",
        };
        await persistReport();

        assert.ok(found.simple, "SIMPLE_BOOKING_ROUTE_NOT_DISCOVERED");
        assert.ok(found.dual, "DUAL_BOOKING_ROUTE_NOT_DISCOVERED");
        assert.notEqual(found.simple, found.dual, "BOOKING_SIMPLE_AND_DUAL_ROUTES_MUST_DIFFER");

        return [
            { name: "simple", qaId: "QA-010", url: found.simple, expectedType: "simple" },
            { name: "dual", qaId: "QA-011", url: found.dual, expectedType: "dual" },
        ];
    } finally {
        await context.close();
    }
}

async function runCase(browser, testCase) {
    const context = await createBrowserContext(browser);
    const page = await context.newPage();
    let blockedBookingMessages = 0;
    let blockedBookingMessagesRecorded = false;

    await page.addInitScript(() => {
        const guard = { blocked: 0 };
        Object.defineProperty(window, "__MM_BOOKING_READONLY_GUARD__", {
            value: guard,
            configurable: false,
            enumerable: false,
            writable: false,
        });
        window.addEventListener("message", (event) => {
            const message = event && event.data;
            if (message && typeof message === "object" && message.type === "MM_BOOK") {
                guard.blocked += 1;
                event.stopImmediatePropagation();
            }
        }, true);
    });

    const recordBlockedBookingMessages = async () => {
        if (blockedBookingMessagesRecorded) return blockedBookingMessages;
        const state = await page.evaluate(() => {
            const guard = window.__MM_BOOKING_READONLY_GUARD__;
            return {
                installed: Boolean(guard),
                blocked: guard && Number.isFinite(guard.blocked) ? guard.blocked : 0,
            };
        }).catch(() => ({ installed: false, blocked: 0 }));
        assert.ok(state.installed, "READONLY_BOOKING_MESSAGE_GUARD_NOT_INSTALLED");
        blockedBookingMessages = state.blocked;
        report.bookingWebModuleSubmitMessagesBlocked += blockedBookingMessages;
        if (blockedBookingMessages > 0) report.bookingSubmissionAttempted = true;
        blockedBookingMessagesRecorded = true;
        return blockedBookingMessages;
    };

    await page.route("**/bookings-service/v2/bookings**", async (route) => {
        if (route.request().method().toUpperCase() === "POST") {
            report.bookingCreateRequestsObserved += 1;
            await route.abort("blockedbyclient");
            return;
        }
        await route.continue();
    });

    try {
        const response = await navigateWixPage(page, testCase.url, { timeout: 60000 });
        await inspectPreviewAuthentication(page, testCase.url, response?.status());
        assert.ok(response && response.status() < 400,
            testCase.name.toUpperCase() + "_PREVIEW_PAGE_HTTP_ERROR");

        const finalUrl = new URL(page.url());
        assert.equal(finalUrl.protocol, "https:", testCase.name.toUpperCase() + "_FINAL_URL_NOT_HTTPS");
        assert.equal(finalUrl.hostname, "www.marianmadrid.es",
            testCase.name.toUpperCase() + "_FINAL_HOST_NOT_ALLOWLISTED");
        assert.equal(finalUrl.searchParams.get("rc"), "test-site",
            testCase.name.toUpperCase() + "_PREVIEW_MARKER_LOST");

        const frame = await findBookingFrame(page, 60000);
        if (!frame) {
            const error = new Error(testCase.name.toUpperCase() + "_BOOKING_HTML_COMPONENT_NOT_FOUND");
            error.code = testCase.name.toUpperCase() + "_BOOKING_HTML_COMPONENT_NOT_FOUND";
            error.diagnostics = await collectBookingComponentDiagnostics(page, response?.status());
            throw error;
        }

        const inspected = await inspectServiceType(frame);
        assert.equal(inspected.detectedType, testCase.expectedType,
            testCase.name.toUpperCase() + "_BOOKING_TYPE_MISMATCH");
        const blockedMessages = await recordBlockedBookingMessages();
        assert.equal(blockedMessages, 0,
            testCase.name.toUpperCase() + "_BOOKING_WEBMODULE_SUBMIT_MESSAGE_OBSERVED");
        assert.equal(report.bookingCreateRequestsObserved, 0,
            testCase.name.toUpperCase() + "_UNEXPECTED_BOOKING_CREATE_REQUEST");

        const result = {
            qaId: testCase.qaId,
            name: testCase.name,
            result: "PASS",
            route: safeRoute(page.url()),
            detectedType: inspected.detectedType,
            serviceTitlePresent: inspected.serviceTitlePresent,
            availableDayCount: inspected.availableDayCount,
            visibleSlotCount: inspected.visibleSlotCount,
            firstSlotHasPhase2: inspected.firstSlotHasPhase2,
            bookingSubmissionAttempted: blockedMessages > 0,
            bookingWebModuleSubmitMessagesBlocked: blockedMessages,
            bookingCreateRequestsObserved: report.bookingCreateRequestsObserved,
        };
        report.cases.push(result);
        await persistReport();
        return result;
    } catch (error) {
        await recordBlockedBookingMessages().catch(() => 0);
        report.cases.push({
            qaId: testCase.qaId,
            name: testCase.name,
            result: "FAIL",
            route: safeRoute(page.url()),
            error: safeError(error),
            diagnostics: error?.diagnostics && typeof error.diagnostics === "object"
                ? error.diagnostics
                : null,
            bookingSubmissionAttempted: blockedBookingMessages > 0,
            bookingWebModuleSubmitMessagesBlocked: blockedBookingMessages,
        });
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
    const testCases = await discoverRoutes(browser);
    for (const testCase of testCases) {
        await runCase(browser, testCase);
    }
    assert.equal(report.bookingCreateRequestsObserved, 0, "BOOKING_CREATE_REQUEST_OBSERVED");
    assert.equal(report.bookingSubmissionAttempted, false, "BOOKING_SUBMISSION_MUST_NOT_BE_ATTEMPTED");
    report.result = "PASS_READ_ONLY";
    report.businessWritesInvoked = false;
    await persistReport();
    console.log("WIX_BOOKING_PREVIEW_READONLY_RUNTIME=PASS");
    console.log(JSON.stringify(report, null, 2));
} catch (error) {
    report.result = "FAIL";
    report.error = safeError(error);
    report.businessWritesInvoked = false;
    await persistReport();
    console.error("WIX_BOOKING_PREVIEW_READONLY_RUNTIME=FAIL", JSON.stringify(report));
    process.exitCode = 1;
} finally {
    if (browser) await browser.close();
}
