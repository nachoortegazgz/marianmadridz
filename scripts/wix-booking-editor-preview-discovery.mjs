import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { validateWixPreviewUrl, isWixEditorPreviewUrl } from "./published-site-url-guard.mjs";
import { isPreviewAuthenticationRequired, collectBookingPreviewLinks, openCatalogNavigation } from "./wix-booking-preview-route-discovery.mjs";

const previewUrl = String(process.env.WIX_BOOKING_EDITOR_PREVIEW_URL || "").trim();
const editorUrl = String(process.env.WIX_BOOKING_EDITOR_URL || "").trim();
const storageStatePath = String(process.env.WIX_BOOKING_EDITOR_STORAGE_STATE_PATH || "").trim();
const moduleRoot = String(process.env.PLAYWRIGHT_MODULE_ROOT || "").trim();
const reportPath = String(process.env.WIX_BOOKING_EDITOR_DISCOVERY_REPORT || "wix-booking-editor-preview-discovery.json");

assert.ok(previewUrl && editorUrl && storageStatePath && moduleRoot, "EDITOR_PREVIEW_DISCOVERY_CONFIGURATION_REQUIRED");
const target = validateWixPreviewUrl(previewUrl);
assert.equal(isWixEditorPreviewUrl(target.href), true, "EDITOR_PREVIEW_TARGET_REQUIRED");

const storageState = JSON.parse(await readFile(storageStatePath, "utf8"));
assert.ok(Array.isArray(storageState.cookies) && storageState.cookies.length > 0, "EDITOR_PREVIEW_STORAGE_STATE_COOKIES_REQUIRED");
assert.ok(Array.isArray(storageState.origins), "EDITOR_PREVIEW_STORAGE_STATE_ORIGINS_REQUIRED");

const require = createRequire(moduleRoot + "/@playwright/test/index.js");
const { chromium } = require("playwright");

function safeText(value) {
    return String(value || "")
        .replace(/\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b/gi, "[REDACTED_EMAIL]")
        .replace(/\\b(?:\\+?\\d[\\d\\s().-]{7,}\\d)\\b/g, "[REDACTED_PHONE]")
        .replace(/Bearer\\s+\\S+/gi, "Bearer [REDACTED]")
        .replace(/[^ \\x20-\\x7E]/g, " ")
        .slice(0, 2500);
}

function safeLink(value) {
    try {
        const url = new URL(value);
        return { host: url.hostname, path: url.pathname.slice(0, 300) };
    } catch {
        return { host: "INVALID", path: "/" };
    }
}

const report = {
    result: "FAIL",
    runtimeTarget: "WIX_EDITOR_EXTERNAL_PREVIEW_READ_ONLY",
    codeCommitSha: process.env.GITHUB_SHA || null,
    dataEnvironment: "OWNER_ATTESTED_CMS_AND_LIBRARY_ISOLATION; NO_WRITES",
    previewHost: target.hostname,
    editorHttpStatus: null,
    editorFinalHost: null,
    editorFinalPath: null,
    editorTitle: null,
    editorAuthenticationRequired: false,
    editorFrameCount: 0,
    editorVisibleText: "",
    editorControls: [],
    editorLinks: [],
    pageHttpStatus: null,
    finalHost: null,
    finalPath: null,
    title: null,
    authenticationRequired: false,
    catalogNavigationOpened: false,
    frameCount: 0,
    frames: [],
    linksBeforeCatalog: [],
    linksAfterCatalog: [],
    bookingRouteCandidates: [],
    visibleText: "",
    timestamp: new Date().toISOString(),
};

let browser;
try {
    browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();
    const editorResponse = await page.goto(editorUrl, { waitUntil: "domcontentloaded", timeout: 90000 });
    report.editorHttpStatus = editorResponse?.status() ?? null;
    await page.waitForLoadState("load", { timeout: 30000 }).catch(() => null);
    await page.waitForTimeout(5000);
    report.editorFinalHost = (() => { try { return new URL(page.url()).hostname; } catch { return "INVALID"; } })();
    report.editorFinalPath = (() => { try { return new URL(page.url()).pathname; } catch { return "/"; } })();
    report.editorTitle = await page.title().catch(() => "");
    report.editorFrameCount = page.frames().length;
    const editorTexts = await Promise.all(page.frames().slice(0, 20).map((frame) =>
        frame.locator("body").innerText({ timeout: 1500 }).catch(() => "")
    ));
    const editorText = editorTexts.join(" ");
    report.editorVisibleText = safeText(editorText);
    report.editorControls = (await Promise.all(page.frames().slice(0, 20).map((frame) =>
        frame.locator('button, [role="button"], [role="menuitem"], a')
            .evaluateAll((nodes) => nodes.map((node) => String(node.innerText || node.getAttribute("aria-label") || node.title || "").trim())
                .filter(Boolean).slice(0, 40))
            .catch(() => [])
    ))).flat().map((value) => safeText(value)).slice(0, 100);
    report.editorLinks = (await collectBookingPreviewLinks(page)).map(safeLink).slice(0, 100);
    report.editorAuthenticationRequired = isPreviewAuthenticationRequired({
        url: page.url(),
        frameUrls: page.frames().map((frame) => frame.url()),
        title: report.editorTitle,
        text: safeText(editorText),
        status: report.editorHttpStatus,
    });
    const response = await page.goto(target.href, { waitUntil: "domcontentloaded", timeout: 90000 });
    report.pageHttpStatus = response?.status() ?? null;
    await page.waitForLoadState("load", { timeout: 30000 }).catch(() => null);
    await page.waitForTimeout(5000);

    const inspect = async () => {
        report.title = await page.title().catch(() => "");
        report.finalHost = (() => { try { return new URL(page.url()).hostname; } catch { return "INVALID"; } })();
        report.finalPath = (() => { try { return new URL(page.url()).pathname; } catch { return "/"; } })();
        report.frameCount = page.frames().length;
        report.frames = await Promise.all(page.frames().slice(0, 30).map(async (frame) => ({
            ...safeLink(frame.url()),
            name: String(frame.name() || "").slice(0, 100),
            title: await frame.title().catch(() => ""),
        })));
        const texts = await Promise.all(page.frames().slice(0, 20).map((frame) =>
            frame.locator("body").innerText({ timeout: 1500 }).catch(() => "")
        ));
        report.visibleText = safeText(texts.join(" "));
        const links = await collectBookingPreviewLinks(page);
        return links.map(safeLink).slice(0, 100);
    };

    report.linksBeforeCatalog = await inspect();
    const authText = report.visibleText + " " + report.title;
    report.authenticationRequired = isPreviewAuthenticationRequired({
        url: page.url(),
        frameUrls: page.frames().map((frame) => frame.url()),
        title: report.title,
        text: authText,
        status: report.pageHttpStatus,
    });
    if (!report.authenticationRequired) {
        report.catalogNavigationOpened = await openCatalogNavigation(page).catch(() => false);
        if (report.catalogNavigationOpened) await page.waitForTimeout(2500);
        report.linksAfterCatalog = await inspect();
    }
    report.bookingRouteCandidates = [...report.linksBeforeCatalog, ...report.linksAfterCatalog]
        .filter((link) => /booking-calendar|service-page|catalogo|reserva|booking/i.test(link.path))
        .filter((link, index, list) => list.findIndex((item) => item.host === link.host && item.path === link.path) === index);
    report.result = !report.authenticationRequired && !report.editorAuthenticationRequired &&
        Number(report.pageHttpStatus) < 400 && (report.visibleText.trim().length > 0 || report.frameCount > 1 || report.linksBeforeCatalog.length > 0)
        ? "PASS_DISCOVERY" : "BLOCKED_EMPTY_OR_UNAUTHENTICATED_PREVIEW";
    await context.close();
} catch (error) {
    report.error = {
        name: String(error?.name || "Error"),
        code: String(error?.code || ""),
        message: safeText(error?.message || error),
    };
} finally {
    if (browser) await browser.close().catch(() => null);
    report.timestamp = new Date().toISOString();
    await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
}
if (report.result !== "PASS_DISCOVERY") process.exitCode = 1;
console.log("WIX_BOOKING_EDITOR_PREVIEW_DISCOVERY=" + JSON.stringify(report));
