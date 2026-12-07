import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const moduleRoot = process.env.PLAYWRIGHT_MODULE_ROOT;
assert.ok(moduleRoot, "PLAYWRIGHT_MODULE_ROOT_REQUIRED");
const require = createRequire(moduleRoot + "/@playwright/test/index.js");
const { chromium } = require("playwright");

const REPORT_FILE = "wix-runtime-site-smoke-report.json";
const MAX_PAGES = 40;
const MAX_DEPTH = 3;
const NAVIGATION_TIMEOUT_MS = 45000;
const BODY_TIMEOUT_MS = 10000;
const SKIP_PATH = /\/(?:logout|signout|cancel|delete|remove|refund|checkout|payment|pay|unsubscribe|tpv|cart)(?:\/|$)/i;
const SENSITIVE_QUERY_KEY = /(?:email|phone|contact.?id|member.?id|order.?id|booking.?id|payment.?id|token|code|state|session.?id|auth|redirect|return.?url)/i;

function redactText(value) {
    return String(value || "")
        .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]")
        .replace(/\+?\d[\d\s().-]{7,}\d/g, "[REDACTED_PHONE]")
        .slice(0, 500);
}

function sameOriginOrMarianAlias(left, right) {
    const a = new URL(left);
    const b = new URL(right);
    if (a.origin === b.origin) return true;
    const isMarianDomain = (hostname) =>
        hostname === "marianmadrid.es" || hostname === "www.marianmadrid.es";
    return isMarianDomain(a.hostname) && isMarianDomain(b.hostname);
}

function safeRoute(value) {
    try {
        const url = new URL(value);
        return redactText(url.pathname || "/")
            .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi, "[ID]")
            .replace(/\/\d{6,}(?=\/|$)/g, "/[ID]");
    } catch {
        return "/";
    }
}

function normalizeInternalLink(href, currentUrl, previewOrigin) {
    let url;
    try {
        url = new URL(href, currentUrl);
    } catch {
        return null;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const currentHost = new URL(previewOrigin).hostname;
    const currentIsMarianDomain = currentHost === "marianmadrid.es" || currentHost === "www.marianmadrid.es";
    const targetIsMarianDomain = url.hostname === "marianmadrid.es" || url.hostname === "www.marianmadrid.es";
    if (url.hostname !== currentHost) {
        if (currentIsMarianDomain && targetIsMarianDomain) {
            url = new URL(url.pathname + url.search + url.hash, previewOrigin);
        } else {
            return null;
        }
    }
    if (SKIP_PATH.test(url.pathname)) return null;
    for (const key of [...url.searchParams.keys()]) {
        if (SENSITIVE_QUERY_KEY.test(key)) url.searchParams.delete(key);
    }
    url.hash = "";
    return url.toString();
}

async function main() {
    const baseURLValue = String(process.env.WIX_RUNTIME_URL || process.env.WIX_PREVIEW_URL || "").trim();
    assert.ok(baseURLValue, "WIX_PREVIEW_URL_REQUIRED");
    const baseURL = new URL(baseURLValue);
    assert.equal(baseURL.protocol, "https:", "WIX_RUNTIME_URL_MUST_BE_HTTPS");
    const isPublishedSite = ["marianmadrid.es", "www.marianmadrid.es"].includes(baseURL.hostname);
    assert.ok(isPublishedSite || baseURL.hostname === "wix.to", "WIX_RUNTIME_URL_HOST_NOT_ALLOWED");
    if (!isPublishedSite) {
        assert.match(baseURL.pathname, /^\/[A-Za-z0-9]+$/, "WIX_PREVIEW_URL_INVALID_SHORT_PATH");
    } else {
        assert.equal(baseURL.pathname, "/", "WIX_PUBLISHED_SITE_URL_MUST_BE_ROOT");
        assert.ok(!baseURL.search && !baseURL.hash && !baseURL.username && !baseURL.password,
            "WIX_PUBLISHED_SITE_URL_MUST_NOT_CONTAIN_QUERY_OR_CREDENTIALS");
    }
    assert.ok(!baseURL.username && !baseURL.password && !baseURL.search && !baseURL.hash,
        "WIX_PREVIEW_URL_MUST_NOT_CONTAIN_CREDENTIALS_OR_QUERY");
    if (isPublishedSite) {
        assert.equal(process.env.WIX_TPV_E2E_MODE, "read-only", "LIVE_SITE_SMOKE_MUST_BE_READ_ONLY");
    }

    const storageStatePath = String(process.env.WIX_STORAGE_STATE_PATH || "").trim();
    assert.ok(storageStatePath || isPublishedSite, "WIX_STORAGE_STATE_PATH_REQUIRED_FOR_PREVIEW");
    const report = {
        result: "RUNNING",
        startedAt: new Date().toISOString(),
        previewHost: baseURL.hostname,
        mode: "READ_ONLY",
        runtimeTarget: isPublishedSite ? "PUBLISHED_SITE_READ_ONLY" : "WIX_EDITOR_PREVIEW",
        pageCount: 0,
        routes: [],
        pageErrors: [],
        bookingWidgetChecks: [],
        bookingFailures: [],
        navigationFailures: [],
        resourceFailures: [],
        consoleErrors: [],
        skippedCrossOriginLinks: 0,
        truncated: false,
    };

    const browser = await chromium.launch({
        channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
        headless: true,
    });
    try {
        const contextOptions = {
            viewport: { width: 1440, height: 1000 },
        };
        if (storageStatePath) contextOptions.storageState = storageStatePath;
        const context = await browser.newContext(contextOptions);
        const page = await context.newPage();
        let activeRoute = "/";
        let previewOrigin = baseURL.origin;
        let previewOriginLocked = false;

        page.on("pageerror", (error) => {
            report.pageErrors.push({
                route: activeRoute,
                message: redactText(error?.message || error),
            });
        });
        page.on("console", (message) => {
            if (message.type() !== "error") return;
            if (report.consoleErrors.length >= 100) return;
            report.consoleErrors.push({
                route: activeRoute,
                message: redactText(message.text()),
                source: safeRoute(message.location()?.url || ""),
            });
        });
        page.on("response", (response) => {
            if (response.status() < 400 || response.request().isNavigationRequest()) return;
            try {
                const resourceUrl = new URL(response.url());
                const currentOrigin = new URL(previewOrigin);
                if (!sameOriginOrMarianAlias(resourceUrl.origin, currentOrigin.origin)) return;
                report.resourceFailures.push({
                    route: activeRoute,
                    resource: safeRoute(resourceUrl.toString()),
                    status: response.status(),
                });
            } catch {
                // Invalid resource URLs are not added to the report.
            }
        });

        const queue = [{ url: baseURL.toString(), depth: 0 }];
        const visited = new Set();

        while (queue.length && report.pageCount < MAX_PAGES) {
            const item = queue.shift();
            const normalized = item.depth === 0 && report.pageCount === 0
                ? item.url
                : normalizeInternalLink(item.url, item.url, previewOrigin);
            const target = normalized || item.url;
            const key = new URL(target).origin + new URL(target).pathname + new URL(target).search;
            if (visited.has(key)) continue;
            visited.add(key);
            activeRoute = safeRoute(target);

            let response;
            try {
                response = await page.goto(target, {
                    waitUntil: isPublishedSite ? "load" : "commit",
                    timeout: isPublishedSite ? 60000 : NAVIGATION_TIMEOUT_MS,
                });
                await page.locator("body").waitFor({ state: "visible", timeout: BODY_TIMEOUT_MS });
                if (isPublishedSite) {
                    await page.waitForFunction(
                        () => Boolean(document.body && (
                            document.body.innerText.trim().length > 0 ||
                            document.querySelector("#SITE_CONTAINER, #PAGES_CONTAINER")
                        )),
                        null,
                        { timeout: 20000 }
                    ).catch((error) => {
                        report.navigationFailures.push({
                            route: activeRoute,
                            message: "PUBLISHED_DOM_RENDER_TIMEOUT:" + redactText(error?.message || error),
                        });
                    });
                }
                await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
            } catch (error) {
                report.navigationFailures.push({
                    route: activeRoute,
                    message: redactText(error?.message || error),
                });
                continue;
            }

            const finalUrl = new URL(page.url());
            if (!isPublishedSite && ["marianmadrid.es", "www.marianmadrid.es"].includes(finalUrl.hostname)) {
                report.navigationFailures.push({
                    route: activeRoute,
                    message: "WIX_PREVIEW_REDIRECTED_TO_PUBLISHED_SITE",
                });
                continue;
            }
            if (isPublishedSite && !["marianmadrid.es", "www.marianmadrid.es"].includes(finalUrl.hostname)) {
                report.navigationFailures.push({ route: activeRoute, message: "PUBLISHED_SITE_REDIRECTED_TO_UNTRUSTED_HOST:" + finalUrl.hostname });
                continue;
            }
            if (!isPublishedSite && !(/(^|\\.)wix\\.com$|(^|\\.)wixsite\\.com$/i.test(finalUrl.hostname))) {
                report.navigationFailures.push({ route: activeRoute, message: "WIX_PREVIEW_RESOLVED_TO_UNTRUSTED_HOST:" + finalUrl.hostname });
                continue;
            }
            if (!previewOriginLocked) {
                previewOrigin = finalUrl.origin;
                report.previewHost = finalUrl.hostname;
                previewOriginLocked = true;
            } else if (!sameOriginOrMarianAlias(finalUrl.origin, previewOrigin)) {
                report.navigationFailures.push({
                    route: activeRoute,
                    message: "CROSS_ORIGIN_REDIRECT:" + finalUrl.hostname,
                });
                continue;
            } else {
                previewOrigin = finalUrl.origin;
            }
            if (!isPublishedSite && /^(?:accounts|login|manage)\.wix\.com$/i.test(finalUrl.hostname)) {
                report.navigationFailures.push({
                    route: activeRoute,
                    message: "AUTHENTICATION_REDIRECT",
                });
                continue;
            }
            const status = response?.status() ?? null;
            const title = await page.title().catch(() => "");
            const bodyTextLength = await page.locator("body").innerText().then((value) => value.trim().length).catch(() => 0);
            const visibleElementCount = await page.locator("body *:visible").count().catch(() => 0);
            const routeRecord = {
                route: safeRoute(page.url()),
                status,
                titlePresent: Boolean(String(title || "").trim()),
                bodyTextLength,
                bodyHtmlLength: await page.locator("body").evaluate((element) => element.innerHTML.length).catch(() => 0),
                documentReadyState: await page.evaluate(() => document.readyState).catch(() => "unknown"),
                wixSiteContainerCount: await page.locator("#SITE_CONTAINER").count().catch(() => 0),
                wixPagesContainerCount: await page.locator("#PAGES_CONTAINER").count().catch(() => 0),
                visibleElementCount,
                depth: item.depth,
            };
            report.routes.push(routeRecord);
            report.pageCount += 1;

            if (status !== null && status >= 400) {
                report.navigationFailures.push({
                    route: routeRecord.route,
                    message: "HTTP_" + status,
                });
            }
            if (bodyTextLength === 0 && visibleElementCount === 0) {
                report.navigationFailures.push({
                    route: routeRecord.route,
                    message: "EMPTY_PAGE_BODY",
                });
            }

            let bookingWidgetFound = false;
            if (await page.locator("#html1").count().catch(() => 0)) {
                try {
                    await page.frameLocator("#html1").locator("#btnConfirm").waitFor({
                        state: "attached",
                        timeout: 8000,
                    });
                    bookingWidgetFound = true;
                } catch {
                    bookingWidgetFound = false;
                }
            }
            if (bookingWidgetFound) {
                try {
                    const bookingFrame = page.frameLocator("#html1");
                    await bookingFrame.locator("#heroServiceTitle").waitFor({
                        state: "visible",
                        timeout: 20000,
                    });
                    await bookingFrame.locator("#monthTitle").waitFor({
                        state: "visible",
                        timeout: 20000,
                    });
                    const serviceTitle = (await bookingFrame.locator("#heroServiceTitle").innerText()).trim();
                    const monthTitle = (await bookingFrame.locator("#monthTitle").innerText()).trim();
                    const errorText = (await bookingFrame.locator("#errorBanner").innerText()).trim();
                    const calendarCellCount = await bookingFrame.locator("#calendarGrid .day-cell").count();
                    const availableDayCount = await bookingFrame.locator("#calendarGrid .day-cell.available").count();
                    const confirmDisabled = await bookingFrame.locator("#btnConfirm").isDisabled();
                    const check = {
                        route: routeRecord.route,
                        serviceContextReady: Boolean(serviceTitle) && serviceTitle !== "Cargando servicio...",
                        calendarReady: Boolean(monthTitle) && monthTitle !== "Cargando calendario...",
                        calendarCellCount,
                        availableDayCount,
                        confirmDisabled,
                    };
                    report.bookingWidgetChecks.push(check);
                    if (
                        !check.serviceContextReady ||
                        !check.calendarReady ||
                        calendarCellCount === 0 ||
                        errorText ||
                        confirmDisabled !== true
                    ) {
                        report.bookingFailures.push({
                            route: routeRecord.route,
                            reason: "BOOKING_WIDGET_NOT_READY",
                            check,
                            errorPresent: Boolean(errorText),
                        });
                    }
                } catch (error) {
                    report.bookingFailures.push({
                        route: routeRecord.route,
                        reason: "BOOKING_WIDGET_CHECK_FAILED",
                        message: redactText(error?.message || error),
                    });
                }
            }

            if (item.depth >= MAX_DEPTH) continue;
            const hrefs = await page.locator("a[href]").evaluateAll((anchors) =>
                anchors.map((anchor) => anchor.href).filter(Boolean)
            ).catch(() => []);
            for (const href of hrefs) {
                const normalizedHref = normalizeInternalLink(href, page.url(), previewOrigin);
                if (!normalizedHref) {
                    try {
                        const candidate = new URL(href, page.url());
                        if ((candidate.protocol === "https:" || candidate.protocol === "http:") &&
                            candidate.hostname !== new URL(page.url()).hostname) {
                            report.skippedCrossOriginLinks += 1;
                        }
                    } catch {
                        // Invalid or non-navigation links are ignored.
                    }
                    continue;
                }
                if (!visited.has(normalizedHref) && queue.length + report.pageCount < MAX_PAGES) {
                    queue.push({ url: normalizedHref, depth: item.depth + 1 });
                }
            }
        }

        report.truncated = queue.length > 0;
        report.result = report.pageCount > 0 &&
            report.pageErrors.length === 0 &&
            (!isPublishedSite || report.bookingWidgetChecks.length > 0) &&
            report.bookingFailures.length === 0 &&
            report.navigationFailures.length === 0 &&
            report.resourceFailures.length === 0
            ? "PASS_SITE_SMOKE"
            : "FAIL_SITE_SMOKE";
        report.completedAt = new Date().toISOString();
        await writeFile(REPORT_FILE, JSON.stringify(report, null, 2) + "\n", "utf8");
        console.log(JSON.stringify({
            result: report.result,
            pageCount: report.pageCount,
            pageErrors: report.pageErrors.length,
            bookingWidgets: report.bookingWidgetChecks.length,
            bookingFailures: report.bookingFailures.length,
            navigationFailures: report.navigationFailures.length,
            resourceFailures: report.resourceFailures.length,
            consoleErrors: report.consoleErrors.length,
            skippedCrossOriginLinks: report.skippedCrossOriginLinks,
            truncated: report.truncated,
        }));
        assert.equal(report.result, "PASS_SITE_SMOKE", "WIX_SITE_WIDE_RUNTIME_SMOKE_FAILED");
    } finally {
        await browser.close();
    }
}

main().catch((error) => {
    console.error("WIX_SITE_WIDE_RUNTIME_SMOKE_FAILED:", redactText(error?.message || error));
    process.exitCode = 1;
});
