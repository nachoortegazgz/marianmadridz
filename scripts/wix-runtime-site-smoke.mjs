import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const REPORT_FILE = "wix-runtime-site-smoke-report.json";
const MAX_PAGES = 40;
const MAX_DEPTH = 3;
const BODY_TIMEOUT_MS = 10000;
const SKIP_PATH = /\/(?:logout|signout|cancel|delete|remove|refund|checkout|payment|pay|unsubscribe|tpv|cart)(?:\/|$)/i;
const SENSITIVE_QUERY_KEY = /(?:email|phone|contact.?id|member.?id|order.?id|booking.?id|payment.?id|token|code|state|session.?id|auth|redirect|return.?url)/i;

export function redactText(value) {
    return String(value ?? "")
        .replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/-]+=*/gi, "[REDACTED_AUTH]")
        .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]")
        .replace(/\+?\d[\d\s().-]{7,}\d/g, "[REDACTED_PHONE]")
        .replace(/\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9]+\b/gi, "[REDACTED_KEY]")
        .replace(/https?:\/\/[^\s"'<>]+/gi, "[REDACTED_URL]")
        .slice(0, 500);
}

export function hasUnreplacedLegalPlaceholder(visibleText) {
    return /\[(?:Número de Identificación Fiscal|Incluir [^\]]+|RAZ[ÓO]N SOCIAL|NIF\/CIF[^\]]*|NOMBRE[^\]]*|DIRECCI[ÓO]N[^\]]*)\]/i.test(String(visibleText ?? ""));
}

export function sameOriginOrMarianAlias(left, right) {
    const a = new URL(left);
    const b = new URL(right);
    const allowedHosts = new Set(["marianmadrid.es", "www.marianmadrid.es"]);
    const trusted = (url) =>
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        url.port === "" &&
        allowedHosts.has(url.hostname);
    return trusted(a) && trusted(b);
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

export function normalizeInternalLink(href, currentUrl, runtimeOrigin) {
    let url;
    try {
        url = new URL(href, currentUrl);
    } catch {
        return null;
    }
    if (url.username || url.password) return null;
    if (!sameOriginOrMarianAlias(url.origin, runtimeOrigin)) return null;
    if (SKIP_PATH.test(url.pathname)) return null;
    for (const key of [...url.searchParams.keys()]) {
        if (SENSITIVE_QUERY_KEY.test(key)) url.searchParams.delete(key);
    }
    url.hash = "";
    const runtime = new URL(runtimeOrigin);
    if (url.hostname !== runtime.hostname) {
        return new URL(url.pathname + url.search, runtimeOrigin).toString();
    }
    return url.toString();
}

export function deriveSmokeOutcome(report) {
    const bookingWidgetStatus = report.bookingFailures.length > 0
        ? "FAIL"
        : report.bookingWidgetChecks.length === 0
            ? "NOT_DETECTED"
            : "READY";
    const siteSmokePassed = report.pageCount > 0 &&
        report.pageErrors.length === 0 &&
        report.navigationFailures.length === 0 &&
        report.resourceFailures.length === 0 &&
        (!Array.isArray(report.legalPlaceholderFailures) || report.legalPlaceholderFailures.length === 0);
    return {
        result: siteSmokePassed && bookingWidgetStatus !== "FAIL"
            ? "PASS_SITE_SMOKE"
            : "FAIL_SITE_SMOKE",
        bookingWidgetStatus,
    };
}

async function main() {
    const moduleRoot = process.env.PLAYWRIGHT_MODULE_ROOT;
    assert.ok(moduleRoot, "PLAYWRIGHT_MODULE_ROOT_REQUIRED");
    const require = createRequire(moduleRoot + "/@playwright/test/index.js");
    const { chromium } = require("playwright");
    const baseURLValue = String(process.env.WIX_RUNTIME_URL || "").trim();
    assert.ok(baseURLValue, "WIX_RUNTIME_URL_REQUIRED");
    const baseURL = new URL(baseURLValue);
    assert.equal(baseURL.protocol, "https:", "WIX_RUNTIME_URL_MUST_BE_HTTPS");
    assert.ok(["marianmadrid.es", "www.marianmadrid.es"].includes(baseURL.hostname),
        "WIX_RUNTIME_URL_HOST_NOT_ALLOWED");
    assert.equal(baseURL.port, "", "WIX_RUNTIME_URL_PORT_NOT_ALLOWED");
    assert.equal(baseURL.pathname, "/", "WIX_RUNTIME_URL_MUST_BE_ROOT");
    assert.ok(!baseURL.search && !baseURL.hash && !baseURL.username && !baseURL.password,
        "WIX_RUNTIME_URL_MUST_NOT_CONTAIN_QUERY_OR_CREDENTIALS");
    const runtimeTarget = String(process.env.WIX_TPV_TARGET || "published").trim();
    assert.equal(runtimeTarget, "published", "PUBLISHED_SITE_SMOKE_TARGET_MUST_BE_PUBLISHED");
    assert.equal(process.env.WIX_TPV_E2E_MODE, "read-only", "LIVE_SITE_SMOKE_MUST_BE_READ_ONLY");

    const storageStatePath = String(process.env.WIX_STORAGE_STATE_PATH || "").trim();
    assert.equal(storageStatePath, "", "PUBLISHED_SITE_SMOKE_MUST_NOT_USE_AUTHENTICATED_STORAGE_STATE");
    const report = {
        result: "RUNNING",
        bookingWidgetStatus: "NOT_CHECKED",
        startedAt: new Date().toISOString(),
        runtimeHost: baseURL.hostname,
        mode: "READ_ONLY",
        runtimeTarget: "PUBLISHED_SITE_READ_ONLY",
        pageCount: 0,
        routes: [],
        pageErrors: [],
        bookingWidgetChecks: [],
        bookingFailures: [],
        navigationFailures: [],
        resourceFailures: [],
        legalPlaceholderFailures: [],
        consoleErrors: [],
        skippedCrossOriginLinks: 0,
        truncated: false,
    };

    const browser = await chromium.launch({
        channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
        headless: true,
    });
    try {
        const context = await browser.newContext({
            viewport: { width: 1440, height: 1000 },
        });
        const page = await context.newPage();
        let activeRoute = "/";
        let runtimeOrigin = baseURL.origin;
        let runtimeOriginLocked = false;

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
                const currentOrigin = new URL(runtimeOrigin);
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
                : normalizeInternalLink(item.url, item.url, runtimeOrigin);
            const target = normalized || item.url;
            const key = new URL(target).origin + new URL(target).pathname + new URL(target).search;
            if (visited.has(key)) continue;
            visited.add(key);
            activeRoute = safeRoute(target);

            let response;
            try {
                response = await page.goto(target, {
                    waitUntil: "load",
                    timeout: 60000,
                });
                await page.locator("body").waitFor({ state: "visible", timeout: BODY_TIMEOUT_MS });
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
                await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
            } catch (error) {
                report.navigationFailures.push({
                    route: activeRoute,
                    message: redactText(error?.message || error),
                });
                continue;
            }

            const finalUrl = new URL(page.url());
            if (!sameOriginOrMarianAlias(finalUrl.origin, runtimeOrigin)) {
                report.navigationFailures.push({
                    route: activeRoute,
                    message: "PUBLISHED_SITE_REDIRECTED_TO_UNTRUSTED_ORIGIN",
                });
                continue;
            }
            if (!runtimeOriginLocked) {
                runtimeOrigin = finalUrl.origin;
                report.runtimeHost = finalUrl.hostname;
                runtimeOriginLocked = true;
            } else if (!sameOriginOrMarianAlias(finalUrl.origin, runtimeOrigin)) {
                report.navigationFailures.push({
                    route: activeRoute,
                    message: "CROSS_ORIGIN_REDIRECT:" + finalUrl.hostname,
                });
                continue;
            } else {
                runtimeOrigin = finalUrl.origin;
            }
            const status = response?.status() ?? null;
            const title = await page.title().catch(() => "");
            const visibleBodyText = await page.locator("body").innerText().catch(() => "");
            const bodyTextLength = visibleBodyText.trim().length;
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
            if (hasUnreplacedLegalPlaceholder(visibleBodyText)) {
                report.legalPlaceholderFailures.push({
                    route: routeRecord.route,
                    code: "UNREPLACED_LEGAL_PLACEHOLDER",
                });
            }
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
                const normalizedHref = normalizeInternalLink(href, page.url(), runtimeOrigin);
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
        const outcome = deriveSmokeOutcome(report);
        report.result = outcome.result;
        report.bookingWidgetStatus = outcome.bookingWidgetStatus;
        report.completedAt = new Date().toISOString();
        await writeFile(REPORT_FILE, JSON.stringify(report, null, 2) + "\n", "utf8");
        console.log(JSON.stringify({
            result: report.result,
            pageCount: report.pageCount,
            pageErrors: report.pageErrors.length,
            bookingWidgets: report.bookingWidgetChecks.length,
            bookingWidgetStatus: report.bookingWidgetStatus,
            bookingFailures: report.bookingFailures.length,
            navigationFailures: report.navigationFailures.length,
            resourceFailures: report.resourceFailures.length,
            legalPlaceholderFailures: report.legalPlaceholderFailures.length,
            consoleErrors: report.consoleErrors.length,
            skippedCrossOriginLinks: report.skippedCrossOriginLinks,
            truncated: report.truncated,
        }));
        assert.equal(report.result, "PASS_SITE_SMOKE", "WIX_SITE_WIDE_RUNTIME_SMOKE_FAILED");
    } finally {
        await browser.close();
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((error) => {
        console.error("WIX_SITE_WIDE_RUNTIME_SMOKE_FAILED:", redactText(error?.message || error));
        process.exitCode = 1;
    });
}
