import assert from "node:assert/strict";
import { createInterface } from "node:readline/promises";
import { createRequire } from "node:module";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { stdin, stdout, env, platform } from "node:process";

const previewUrlValue = String(env.WIX_PREVIEW_URL || "").trim();
const moduleRoot = String(env.PLAYWRIGHT_MODULE_ROOT || "").trim();
const expectedSiteId = "188bed94-177c-4bc9-a9f0-35080d874f3e";
const allowedHost = (hostname) =>
    hostname === "wix.com" || hostname.endsWith(".wix.com") ||
    hostname === "wixsite.com" || hostname.endsWith(".wixsite.com") ||
    hostname === "wix.to" || hostname.endsWith(".wix.to") ||
    hostname === "marianmadrid.es" || hostname === "www.marianmadrid.es";

function assertAllowedPreviewUrl(value, label) {
    const url = new URL(value);
    assert.equal(url.protocol, "https:", label + " must use HTTPS.");
    assert.ok(allowedHost(url.hostname), label + " is not an allowed Wix/Marian Madrid host.");
    const siteId = url.searchParams.get("metaSiteId");
    assert.ok(!siteId || siteId === expectedSiteId, label + " belongs to a different Wix site.");
    assert.ok(!/^(login|accounts)\./i.test(url.hostname), label + " resolved to a Wix authentication host.");
    assert.ok(!/\/(login|signin)(\/|$)/i.test(url.pathname), label + " resolved to a login route.");
    return url;
}

assert.ok(previewUrlValue, "Set WIX_PREVIEW_URL to the HTTPS Preview URL opened from Wix Editor.");
assert.ok(moduleRoot, "Set PLAYWRIGHT_MODULE_ROOT to the global npm modules directory.");
const previewUrl = assertAllowedPreviewUrl(previewUrlValue, "WIX_PREVIEW_URL");

const require = createRequire(join(moduleRoot, "__wix_playwright_loader__.cjs"));
const { chromium } = require("playwright");
assert.ok(chromium, "Playwright Chromium is unavailable. Install @playwright/test globally and run playwright install chromium.");

const outputPath = resolve(process.cwd(), ".local", "wix-preview-storage-state.json");
const browser = await chromium.launch({ headless: false });

async function findTpvFrame(page, timeoutMs = 90000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        for (const candidate of page.frames()) {
            try {
                const label = candidate.locator("#connLabel");
                if (await label.count()) return candidate;
            } catch {
                // Wix can replace the HTML Component frame during hydration.
            }
        }
        await new Promise((resolve) => setTimeout(resolve, 300));
    }
    throw new Error("TPV_WIDGET_FRAME_NOT_FOUND: the authenticated Preview did not render #htmlTPV.");
}

try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(previewUrl.toString(), { waitUntil: "domcontentloaded", timeout: 120000 });

    const prompt = createInterface({ input: stdin, output: stdout });
    await prompt.question("Inicia sesión en Wix si hace falta, vuelve al Preview TPV y pulsa Enter aquí. ");
    prompt.close();

    // Revisit the exact supplied Preview URL after authentication; do not capture an arbitrary Wix page.
    await page.goto(previewUrl.toString(), { waitUntil: "domcontentloaded", timeout: 120000 });
    const landingUrl = assertAllowedPreviewUrl(page.url(), "Authenticated Preview");
    const tpvUrl = new URL("/tpv", landingUrl);
    tpvUrl.search = landingUrl.search;
    assert.equal(tpvUrl.origin, landingUrl.origin, "TPV route must remain on the authenticated Preview origin.");
    await page.goto(tpvUrl.href, { waitUntil: "domcontentloaded", timeout: 120000 });
    const finalUrl = assertAllowedPreviewUrl(page.url(), "Authenticated TPV Preview");
    assert.equal(finalUrl.origin, landingUrl.origin, "TPV route changed the authenticated Preview origin.");

    const frame = await findTpvFrame(page);
    const connectionLabel = frame.locator("#connLabel");
    await frame.waitForFunction(
        () => /^Conectado/.test(document.querySelector("#connLabel")?.textContent?.trim() || ""),
        null,
        { timeout: 90000 }
    );
    const connectedLabel = (await connectionLabel.innerText()).trim();
    assert.match(connectedLabel, /^Conectado/, "The TPV HTML Component did not complete its Wix bridge handshake.");

    const state = await context.storageState({ indexedDB: true });
    assert.ok(Array.isArray(state.cookies) && Array.isArray(state.origins), "Playwright returned an invalid storageState.");
    assert.ok(state.cookies.length > 0 || state.origins.some((origin) =>
        origin.localStorage?.length || origin.indexedDB?.length),
        "No browser authentication state was captured; refusing to create an empty secret.");
    const capturedOrigins = state.origins.map((origin) => {
        try { return new URL(origin.origin).origin; } catch { return null; }
    }).filter(Boolean);

    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
    if (platform !== "win32") await chmod(outputPath, 0o600);

    stdout.write("Authenticated storage state saved locally after the TPV bridge connected.\n");
    stdout.write("Validated Preview host: " + finalUrl.hostname + "\n");
    stdout.write("Validated TPV component: " + connectedLabel + "\n");
    stdout.write("Captured browser origins: " + capturedOrigins.length + "; cookies: " + state.cookies.length + ". Values were not printed.\n");
    stdout.write("Next: encode .local/wix-preview-storage-state.json and store it as WIX_STORAGE_STATE_B64 in GitHub Actions.\n");
} finally {
    await browser.close();
}
