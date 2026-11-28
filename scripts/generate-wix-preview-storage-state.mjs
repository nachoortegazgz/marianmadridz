import assert from "node:assert/strict";
import { createInterface } from "node:readline/promises";
import { createRequire } from "node:module";
import { chmod, mkdir } from "node:fs/promises";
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

assert.ok(previewUrlValue, "Set WIX_PREVIEW_URL to the HTTPS Preview URL opened from Wix Editor.");
assert.ok(moduleRoot, "Set PLAYWRIGHT_MODULE_ROOT to the global npm modules directory.");
const previewUrl = new URL(previewUrlValue);
assert.equal(previewUrl.protocol, "https:", "WIX_PREVIEW_URL must use HTTPS.");
assert.ok(allowedHost(previewUrl.hostname), "WIX_PREVIEW_URL is not an allowed Wix/Marian Madrid host.");
const urlSiteId = previewUrl.searchParams.get("metaSiteId");
assert.ok(!urlSiteId || urlSiteId === expectedSiteId, "Preview URL belongs to a different Wix site.");

const require = createRequire(join(moduleRoot, "__wix_playwright_loader__.cjs"));
const { chromium } = require("playwright");
assert.ok(chromium, "Playwright Chromium is unavailable. Install @playwright/test globally and run playwright install chromium.");

const outputPath = resolve(process.cwd(), ".local", "wix-preview-storage-state.json");
const browser = await chromium.launch({ headless: false });

try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(previewUrl.toString(), { waitUntil: "domcontentloaded", timeout: 120000 });

    const prompt = createInterface({ input: stdin, output: stdout });
    await prompt.question("Inicia sesión en Wix si hace falta, vuelve al Preview TPV y pulsa Enter aquí. ");
    prompt.close();

    await page.goto(previewUrl.toString(), { waitUntil: "domcontentloaded", timeout: 120000 });
    const finalUrl = new URL(page.url());
    assert.ok(allowedHost(finalUrl.hostname), "The authenticated browser did not return to the Wix Preview host.");
    assert.ok(!/^(login|accounts)\./i.test(finalUrl.hostname), "The Preview redirected to the Wix login page; authenticate and retry.");
    assert.ok(!/\/(login|signin)(\/|$)/i.test(finalUrl.pathname), "The Preview is still on a login route; authenticate and retry.");

    await mkdir(dirname(outputPath), { recursive: true });
    await context.storageState({ path: outputPath });
    if (platform !== "win32") await chmod(outputPath, 0o600);
    stdout.write("Storage state saved locally. No cookies or storage values were printed.\n");
    stdout.write("Next: encode .local/wix-preview-storage-state.json and store it as WIX_STORAGE_STATE_B64 in GitHub Actions.\n");
} finally {
    await browser.close();
}
