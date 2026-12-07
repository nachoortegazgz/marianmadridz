import assert from "node:assert/strict";
import { createInterface } from "node:readline/promises";
import { createRequire } from "node:module";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { stdin, stdout, env, platform } from "node:process";

const previewUrlValue = String(env.WIX_PREVIEW_URL || "").trim();
const moduleRoot = String(env.PLAYWRIGHT_MODULE_ROOT || "").trim();
const handshakeRequired = String(env.WIX_TPV_HANDSHAKE_REQUIRED || "").trim().toUpperCase() === "YES";
const browserChannel = String(env.PLAYWRIGHT_CHANNEL || "msedge").trim();
const expectedSiteId = "188bed94-177c-4bc9-a9f0-35080d874f3e";
const allowedHost = (hostname) =>
    hostname === "wix.com" || hostname.endsWith(".wix.com") ||
    hostname === "wixsite.com" || hostname.endsWith(".wixsite.com") ||
    hostname === "wix.to" || hostname.endsWith(".wix.to") ||
    hostname === "marianmadrid.es" || hostname === "www.marianmadrid.es";

function assertAllowedPreviewUrl(value, label) {
    const url = new URL(value);
    assert.ok(url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "wix.to"),
        label + " must use HTTPS, except for Wix CLI documented HTTP wix.to short links.");
    assert.ok(allowedHost(url.hostname), label + " is not an allowed Wix/Marian Madrid host.");
    const siteId = url.searchParams.get("metaSiteId");
    assert.ok(!siteId || siteId === expectedSiteId, label + " belongs to a different Wix site.");
    assert.ok(!/^(login|accounts|manage)\./i.test(url.hostname), label + " resolved to a Wix authentication host.");
    assert.ok(!/\/(login|signin)(\/|$)/i.test(url.pathname), label + " resolved to a login route.");
    return url;
}

assert.ok(previewUrlValue, "Set WIX_PREVIEW_URL to the Wix Preview short URL (HTTP or HTTPS wix.to) or HTTPS Marian Madrid QA URL.");
assert.ok(moduleRoot, "Set PLAYWRIGHT_MODULE_ROOT to the directory containing the Playwright package.");
const previewUrl = assertAllowedPreviewUrl(previewUrlValue, "WIX_PREVIEW_URL");

const require = createRequire(join(moduleRoot, "__wix_playwright_loader__.cjs"));
const { chromium } = require("playwright");
assert.ok(chromium, "Playwright Chromium is unavailable. Install playwright and run its Chromium installer.");

const outputPath = resolve(process.cwd(), ".local", "wix-preview-storage-state.json");
const browser = await chromium.launch({ channel: browserChannel, headless: false });

async function inspectTpvBridge(page, timeoutMs = 15000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        for (const candidate of page.frames()) {
            try {
                const label = candidate.locator("#connLabel");
                if (await label.count()) {
                    const value = (await label.innerText().catch(() => "")).trim();
                    if (/^Conectado/.test(value)) {
                        return { found: true, connected: true, label: value, frameUrl: candidate.url() };
                    }
                    if (value) {
                        return { found: true, connected: false, label: value, frameUrl: candidate.url() };
                    }
                    return { found: true, connected: false, label: "(vacío)", frameUrl: candidate.url() };
                }
            } catch {
                // Wix can replace the HTML Component frame during hydration.
            }
        }
        await new Promise((resolve) => setTimeout(resolve, 300));
    }
    return { found: false, connected: false, label: "NO_RENDERED", frameUrl: null };
}

try {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on("pageerror", (error) => stdout.write("PAGE_ERROR: " + String(error.message).slice(0, 500) + "\n"));
    await page.goto(previewUrl.toString(), { waitUntil: "commit", timeout: 120000 });

    const prompt = createInterface({ input: stdin, output: stdout });
    await prompt.question("Inicia sesión en Wix si hace falta. Cuando la página solicitada esté autenticada, pulsa Enter aquí. ");
    prompt.close();

    // Revisit the exact supplied URL after authentication; never capture an arbitrary login page.
    await page.goto(previewUrl.toString(), { waitUntil: "commit", timeout: 120000 });
    const landingUrl = assertAllowedPreviewUrl(page.url(), "Authenticated Preview");
    assert.equal(landingUrl.protocol, "https:", "Authenticated Preview must resolve to HTTPS.");
    const tpvUrl = new URL("/tpv", landingUrl);
    tpvUrl.search = landingUrl.search;
    assert.equal(tpvUrl.origin, landingUrl.origin, "TPV route must remain on the authenticated Preview origin.");
    await page.goto(tpvUrl.href, { waitUntil: "commit", timeout: 120000 });
    const finalUrl = assertAllowedPreviewUrl(page.url(), "Authenticated TPV Preview");
    assert.equal(finalUrl.protocol, "https:", "Authenticated TPV Preview must resolve to HTTPS.");
    assert.equal(finalUrl.origin, landingUrl.origin, "Authenticated Preview origin must remain unchanged.");
    assert.equal(finalUrl.origin, landingUrl.origin, "TPV route changed the authenticated Preview origin.");

    // Storage-state capture is independent from the TPV bridge. A disconnected widget
    // must not discard a valid authenticated browser session needed to diagnose Runtime.
    await page.waitForTimeout(3000);
    const bridge = await inspectTpvBridge(page);
    if (handshakeRequired && !bridge.connected) {
        throw new Error("TPV_BRIDGE_NOT_CONNECTED: " + bridge.label);
    }

    const state = await context.storageState({ indexedDB: true });
    assert.ok(Array.isArray(state.cookies) && Array.isArray(state.origins), "Playwright returned an invalid storageState.");
    const hasOriginStorage = state.origins.some((origin) =>
        (origin.localStorage?.length || 0) > 0 || (origin.indexedDB?.length || 0) > 0);
    assert.ok(state.cookies.length > 0 || hasOriginStorage,
        "No browser authentication state was captured; refusing to create an empty secret.");

    const capturedOrigins = state.origins.map((origin) => {
        try { return new URL(origin.origin).hostname; } catch { return null; }
    }).filter(Boolean);

    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
    if (platform !== "win32") await chmod(outputPath, 0o600);

    stdout.write("Authenticated storage state saved locally.\n");
    stdout.write("Validated TPV host: " + finalUrl.hostname + "\n");
    stdout.write("TPV bridge: " + (bridge.connected ? bridge.label : "NOT_CONNECTED") + "\n");
    if (bridge.found && !bridge.connected) stdout.write("TPV diagnostic label: " + bridge.label + "\n");
    if (!bridge.found) stdout.write("TPV diagnostic: #connLabel was not rendered in any frame.\n");
    stdout.write("Captured browser origins: " + capturedOrigins.length + "; cookies: " + state.cookies.length + ". Values were not printed.\n");
    stdout.write("The storage state is usable for the separate Runtime E2E diagnostic; bridge status is reported independently.\n");
} finally {
    await browser.close();
}
