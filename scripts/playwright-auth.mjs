import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createInterface } from "node:readline/promises";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { platform, stdin, stdout, env, argv } from "node:process";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

function readOption(name) {
    const index = argv.indexOf("--" + name);
    return index >= 0 ? String(argv[index + 1] || "").trim() : "";
}

function usage() {
    stdout.write([
        "Playwright generic browser authentication",
        "",
        "Login and save a manual browser session:",
        "  node scripts/playwright-auth.mjs login --profile chatgpt --url https://chatgpt.com",
        "",
        "Reuse the saved session:",
        "  node scripts/playwright-auth.mjs open --profile chatgpt --url https://chatgpt.com",
        "",
        "Options:",
        "  --channel msedge|chrome|chromium  Browser channel (default: msedge)",
        "  --module-root PATH                Directory containing the Playwright package",
        "  --auth-dir PATH                   Session directory (default: ~/.playwright-auth)",
        "",
        "Each service/account must use its own profile. The script never asks for or stores passwords.",
        "",
    ].join("\n"));
}

const command = String(argv[2] || "").trim().toLowerCase();
if (command === "help" || command === "--help" || !command) {
    usage();
    process.exit(0);
}

assert.ok(["login", "open"].includes(command), "Command must be login or open.");
const profile = readOption("profile");
const targetUrlValue = readOption("url");
const channel = readOption("channel") || env.PLAYWRIGHT_CHANNEL || "msedge";
const moduleRoot = readOption("module-root") || env.PLAYWRIGHT_MODULE_ROOT || "";
const authDir = resolve(readOption("auth-dir") || env.PLAYWRIGHT_AUTH_DIR || join(homedir(), ".playwright-auth"));

assert.match(profile, /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/, "Profile must be a simple name (letters, numbers, dot, underscore or hyphen).");
assert.ok(targetUrlValue, "Missing --url.");
const targetUrl = new URL(targetUrlValue);
assert.ok(targetUrl.protocol === "https:" || targetUrl.hostname === "localhost" || targetUrl.hostname === "127.0.0.1",
    "Target URL must use HTTPS (HTTP is allowed only for localhost).");
assert.ok(moduleRoot, "Set PLAYWRIGHT_MODULE_ROOT or pass --module-root (usually: npm root -g).");

const require = createRequire(join(resolve(moduleRoot), "__playwright_auth_loader__.cjs"));
const { chromium } = require(resolve(moduleRoot, "playwright"));
assert.ok(chromium, "Playwright Chromium is unavailable.");
const statePath = join(authDir, profile + ".json");

await mkdir(dirname(statePath), { recursive: true });
const browser = await chromium.launch({ channel, headless: false });

try {
    const context = command === "open"
        ? await browser.newContext({ storageState: statePath })
        : await browser.newContext();
    const page = await context.newPage();

    page.on("pageerror", (error) => {
        stdout.write("PAGE_ERROR: " + String(error.message).slice(0, 300) + "\n");
    });

    await page.goto(targetUrl.href, { waitUntil: "domcontentloaded", timeout: 120000 });

    if (command === "login") {
        const prompt = createInterface({ input: stdin, output: stdout });
        await prompt.question(
            "Completa el inicio de sesión manualmente en el navegador (incluido MFA/CAPTCHA si aparece). " +
            "Cuando hayas llegado a la página autenticada, vuelve aquí y pulsa Enter. "
        );
        prompt.close();

        const currentUrl = new URL(page.url());
        assert.ok(currentUrl.protocol === "https:" || currentUrl.hostname === "localhost" || currentUrl.hostname === "127.0.0.1",
            "The authenticated page must remain on HTTPS.");
        const state = await context.storageState({ indexedDB: true });
        assert.ok(Array.isArray(state.cookies) && Array.isArray(state.origins), "Playwright returned an invalid storage state.");
        const hasOriginStorage = state.origins.some((origin) =>
            (origin.localStorage?.length || 0) > 0 || (origin.indexedDB?.length || 0) > 0);
        assert.ok(state.cookies.length > 0 || hasOriginStorage,
            "No cookies, localStorage or IndexedDB data were captured; refusing to save an empty session.");

        await writeFile(statePath, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
        if (platform !== "win32") await chmod(statePath, 0o600);
        stdout.write("SESSION_SAVED profile=" + profile + "\n");
        stdout.write("SESSION_FILE=" + statePath + "\n");
        stdout.write("COOKIES=" + state.cookies.length + " ORIGINS=" + state.origins.length + " (values not displayed)\n");
    } else {
        stdout.write("SESSION_LOADED profile=" + profile + "\n");
        stdout.write("La sesión puede haber caducado o requerir una nueva verificación del proveedor.\n");
        const prompt = createInterface({ input: stdin, output: stdout });
        await prompt.question("Pulsa Enter para cerrar el navegador cuando termines. ");
        prompt.close();
    }

    await context.close();
} finally {
    await browser.close();
}
