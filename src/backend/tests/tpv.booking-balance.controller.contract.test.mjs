import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = new URL("../../../", import.meta.url);
const repoRootPath = fileURLToPath(repoRoot);
const read = (path) => readFile(
    path.startsWith("#") ? resolve(repoRootPath, path) : new URL(path, repoRoot),
    "utf8"
);

test("TPV booking balance WebMethods are exposed through the authenticated widget controller", async () => {
    const [controller, backend, html] = await Promise.all([
        read("src/public/tpvPageController.js"),
        read("src/backend/tpv/tpvReservas.web.js"),
        read("#htmlTPV.txt"),
    ]);
    assert.match(controller, /from "backend\/tpv\/tpvReservas\.web"/);
    assert.match(controller, /case "BOOKING_BALANCES_LIST":[\s\S]*?return obtenerReservasConSaldoTPV\(\)/);
    assert.match(controller, /case "BOOKING_BALANCE_SETTLE":[\s\S]*?return registrarCobroSaldoReservaTPV\(/);
    assert.match(controller, /paymentIntentId = saleUuidV4Key\(payload\.paymentIntentId\)/);
    assert.match(controller, /sessionId,[\s\S]*?method: method\.toUpperCase\(\)/);
    assert.match(backend, /export const obtenerReservasConSaldoTPV = webMethod\(/);
    assert.match(backend, /export const registrarCobroSaldoReservaTPV = webMethod\(/);
    assert.match(backend, /requireTpvStaffCollaboratorAccess\(traceId\)/);
    assert.match(backend, /withTpvSessionLock\(sessionId, traceId/);
    assert.match(backend, /addTpvNativeOfflinePayment\(orderId, amountMinor/);
    assert.match(backend, /insertTpvEvent\([\s\S]*?TPV_COLLECTIONS\.PAGOS/);
    assert.match(backend, /TPV_BOOKING_BALANCE_INTENT_/);
    assert.match(backend, /TPV_BOOKING_BALANCE_RESULT/);
    assert.match(backend, /TPV_BOOKING_BALANCE_F2_NOT_PAYABLE/);
    assert.match(backend, /ensureOfflineBookingOrder/);
    assert.match(backend, /createTpvNativeOrder/);
    assert.doesNotMatch(backend, /appendAeatFiscalRecord|AEAT|SharePoint/i);
    assert.match(html, /id="bookingBalancesPanel"/);
    assert.match(html, /id="bookingBalancesSearch"/);
    assert.match(html, /paidAmountMinor/);
    assert.match(html, /totalAmountMinor/);
    assert.match(html, /Abonado:/);
    assert.match(html, /card\.dataset\.search/);
    assert.match(html, /call\("BOOKING_BALANCES_LIST"/);
    assert.match(html, /call\("BOOKING_BALANCE_SETTLE"/);
    assert.match(html, /paymentIntentId: settle\.dataset\.paymentIntentId/);
    assert.match(html, /PAID_AWAITING_SYNC/);
    assert.match(html, /No vuelvas a cobrar/);
    assert.match(html, /data-settle-booking/);
});

test("TPV booking balance UI requires explicit cash or external payment confirmation and an open session", async () => {
    const [controller, html] = await Promise.all([
        read("src/public/tpvPageController.js"),
        read("#htmlTPV.txt"),
    ]);
    assert.match(controller, /cashReceivedConfirmed: payload\.cashReceivedConfirmed === true/);
    assert.match(controller, /externalPaymentConfirmed: payload\.externalPaymentConfirmed === true/);
    assert.match(html, /state\.session\?\.sessionId/);
    assert.match(html, /cashReceivedConfirmed: !external/);
    assert.match(html, /externalPaymentConfirmed: external/);
    assert.match(html, /confirmation\.checked !== true/);
    assert.match(html, /amountMinor > maximumAmountMinor/);
    assert.match(html, /pendingIntent && amountMinor !== pendingIntent\.amountMinor/);
    assert.match(html, /pendingIntent\?\.paymentIntentId \|\| bookingBalanceIntentId\(\)/);
    assert.match(html, /amount\.disabled = Boolean\(pendingIntent\)/);
    assert.match(html, /method\.disabled = Boolean\(pendingIntent\)/);
    assert.match(html, /reference\.disabled = Boolean\(pendingIntent\)/);
    assert.match(html, /Recuperar operación pendiente/);
    assert.match(html, /syncBookingBalanceControls\(isOpen\)/);
    assert.doesNotMatch(html, /state\.access|canOperateTpv|hasAccess/);
});
