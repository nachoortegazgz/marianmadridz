import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (path) => readFile(resolve(root, path), "utf8");

test("TPV keyboard and assistive-technology contract stays present across modal flows", async () => {
    const html = await read("#htmlTPV.txt");
    const scripts = [...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)]
        .map((match) => match[1]).join("\\n");
    for (const token of [
        'aria-live="polite"', 'aria-modal="true"', "aria-labelledby=",
        "aria-describedby=", ":focus-visible", "prefers-reduced-motion",
        "function handleModalKeydown", "modalReturnFocus",
    ]) assert.ok(html.includes(token), "missing accessibility contract: " + token);
    assert.match(scripts, /addEventListener\\(["']keydown["']/);
    assert.match(scripts, /event\\.key\\s*===\\s*["']Escape["']/);
    // The modal traps Tab using an early-return guard rather than an equality branch.
    assert.match(scripts, /event\\.key\\s*!==\\s*["']Tab["']/);
    assert.match(scripts, /focus\\(\\)/);
    assert.match(html, /min-height:\\s*48px/);
    assert.match(html, /:focus-visible\\s*\\{/);
});

test("TPV bridge has one-to-one allowlist, dispatcher and response contract for business actions", async () => {
    const controller = await read("src/public/tpvPageController.js");
    const bridge = await read("src/public/widgetBridge.js");
    const html = await read("#htmlTPV.txt");
    const allowed = controller.match(/const REQUEST_TYPES = Object\\.freeze\\(\\[([\\s\\S]*?)\\]\\);/);
    assert.ok(allowed, "controller request allowlist is required");
    const types = [...allowed[1].matchAll(/["']([A-Z][A-Z0-9_]+)["']/g)].map((m) => m[1]).sort();
    const cases = [...controller.matchAll(/case ["']([A-Z][A-Z0-9_]+)["']\\s*:/g)].map((m) => m[1]).sort();
    assert.deepEqual(cases, types, "every allowed request has exactly one dispatcher case");
    assert.match(bridge, /MAX_MESSAGE_BYTES/);
    assert.match(bridge, /MAX_PAYLOAD_KEYS/);
    assert.match(bridge, /requireNonce/);
    assert.match(bridge, /requireBridgeId/);
    // FISCAL_BOOK_EXPORT is an internal controller capability, not a visible widget button/action.
    for (const type of types.filter((type) => type !== "FISCAL_BOOK_EXPORT")) {
        assert.ok(html.includes(type), "widget must declare/use " + type);
    }
    assert.ok(types.includes("FISCAL_BOOK_EXPORT"), "controller keeps the guarded fiscal export route");
    assert.ok(!html.includes("FISCAL_BOOK_EXPORT"), "fiscal export remains outside the visible widget surface");
});

test("realistic TPV E2E scenario is synthetic, idempotent and reconciles every persisted ledger reference", async () => {
    const runner = await read("scripts/wix-published-site-tpv-e2e.mjs");
    for (const marker of [
        'executionMode = process.env.WIX_TPV_E2E_MODE || "read-only"',
        '["bridge-smoke", "read-only", "e2e"]',
        "WIX_TPV_CMS_SANDBOX_CONFIRMED", "WIX_TPV_WIX_APP_LIVE_WRITES_ACKNOWLEDGED",
        "WIX_TPV_AUTOMATIONS_GUARDED", "WIX_TPV_NO_CUSTOMER_NOTIFICATIONS",
        "WIX_TPV_FICTITIOUS_TRANSACTIONS", "WIX_TPV_E2E_ALLOW_WRITES",
        "WIX_TPV_QA_WINDOW_RESERVED", "WIX_TPV_EXTERNAL_EFFECTS_GUARDED",
    ]) assert.ok(runner.includes(marker), "missing write safety gate: " + marker);
    for (const marker of [
        "SALE_REGISTER", "SALE_COLLECT_PAYMENT", "CASH_MOVEMENT", "REFUND",
        "TICKET_X", "TICKET_Z", "CASH_MOVEMENTS_EXPORT", "AUDIT_LIST",
        "concurrentIdempotencyVerified", "partialPaymentReplayIdempotent",
        "manualCashRefundReconciled", "ticketZAllPaymentMethodsReconciled",
        "cleanupClosed", "previousRecordHash", "sequenceNumber", "transactionId",
    ]) assert.ok(runner.includes(marker), "missing E2E scenario/assertion: " + marker);
    assert.match(runner, /externalPaymentsInvoked:\\s*0/);
    assert.match(runner, /report\\.externalPaymentsInvoked === 0/);
    assert.match(runner, /assert\\.equal\\(report\\.cleanup\\.closed, true/);
    assert.ok(runner.includes("/^[a-f0-9]{64}$/i"));
    assert.match(runner, /manualOfflinePaymentsReconciled:\\s*true/);
});

test("TPV E2E runner refuses to write to published or shared Test Site targets", async () => {
    const runner = await read("scripts/wix-published-site-tpv-e2e.mjs");
    assert.match(runner, /assert\\.ok\\(!writeMode \\|\\| runtimeTarget === "preview", "TPV_TEST_SITE_TARGET_IS_READ_ONLY"\\)/);
    assert.match(runner, /assert\\.ok\\(!writeMode \\|\\| editorPreviewTarget, "TPV_TEST_SITE_SHARED_CMS_IS_READ_ONLY_ONLY"\\)/);
    assert.match(runner, /assert\\.ok\\(cmsSandboxEnabledConfirmed/);
    assert.match(runner, /assert\\.ok\\(wixAppLiveWritesAcknowledged/);
    assert.match(runner, /assert\\.ok\\(noCustomerNotificationsConfirmed/);
    assert.match(runner, /assert\\.ok\\(fictitiousTransactionsConfirmed/);
});
