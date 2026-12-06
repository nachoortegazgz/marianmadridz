import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const adapterUrl = new URL("../tpv/tpvNativeCommerce.js", import.meta.url);

test("native commerce adapter elevates Wix order and transaction operations", async () => {
    const source = await readFile(adapterUrl, "utf8");
    for (const expression of [
        /auth\.elevate\(orders\.createOrder\)/,
        /auth\.elevate\(orders\.getOrder\)/,
        /auth\.elevate\(orders\.searchOrders\)/,
        /auth\.elevate\(orders\.cancelOrder\)/,
        /auth\.elevate\(ordersSettings\.getOrdersSettings\)/,
        /auth\.elevate\(orderTransactions\.addPayments\)/,
        /auth\.elevate\(orderTransactions\.listTransactionsForSingleOrder\)/,
    ]) assert.match(source, expression);
});

test("uncertain Create Order is recovered by externalOrderId, never blindly retried", async () => {
    const source = await readFile(adapterUrl, "utf8");
    assert.match(source, /channelInfo\?\.externalOrderId === externalOrderId/);
    assert.match(source, /getTpvInventoryCancellationPolicy\(\)[\s\S]*?inventoryUpdateTrigger !== "ON_ORDER_PLACED"[\s\S]*?TPV_WIX_INVENTORY_RESERVATION_NOT_ENABLED/);
    assert.match(source, /TPV_WIX_ORDER_CREATE_UNKNOWN/);
    assert.match(source, /searchOrdersByExternalId/);
    assert.doesNotMatch(source, /createOrderElevated\([^\n]*\)\s*;\s*createOrderElevated/);
});

test("offline cash, card and Bizum payments are recorded in Wix and read back", async () => {
    const source = await readFile(adapterUrl, "utf8");
    assert.match(source, /offlinePayment: true/);
    assert.match(source, /predefined: "CASH"/);
    assert.match(source, /custom: "Tarjeta · TPV externo"/);
    assert.match(source, /custom: "Bizum · externo"/);
    assert.match(source, /export async function addTpvNativeOfflinePayment/);
    assert.match(source, /reference.length < 4/);
    assert.match(source, /status: "APPROVED"/);
    assert.match(source, /listTpvNativeOrderPayments/);
    assert.match(source, /waitForOrderPaymentStatus\(orderId, expectedStatus\)/);
    assert.match(source, /allowCreate = true/);
    assert.match(source, /if \(!allowCreate\)[\s\S]*?TPV_WIX_CASH_PAYMENT_NOT_FOUND_AFTER_WRITE/);
});

test("unpaid native order cancellation follows Wix inventory trigger and refuses paid orders", async () => {
    const source = await readFile(adapterUrl, "utf8");
    assert.match(source, /TPV_WIX_ORDER_HAS_PAYMENTS_REQUIRES_REFUND/);
    assert.match(source, /getOrdersSettingsElevated\(\)/);
    assert.match(source, /inventoryUpdateTrigger === "ON_ORDER_PLACED"/);
    assert.match(source, /restockAllItems: inventoryPolicy\.restockAllItems/);
    assert.doesNotMatch(source, /restockAllItems: false/);
    assert.match(source, /sendOrderCanceledEmail: false/);
    assert.match(source, /TPV_WIX_ORDER_CANCEL_READBACK_FAILED/);
    assert.match(source, /order\.status === "CANCELED" && order\.paymentStatus === "NOT_PAID"\)[\s\S]*?return order/);
    assert.match(source, /canceled\.paymentStatus !== "NOT_PAID"/);
});


test("cash refund adapter checks Wix refundability, calculates amounts server-side and uses externalRefund", async () => {
    const source = await readFile(adapterUrl, "utf8");
    for (const expression of [
        /auth\.elevate\(orderBilling\.getOrderRefundability\)/,
        /auth\.elevate\(orderBilling\.calculateRefund\)/,
        /auth\.elevate\(orderBilling\.refundPayments\)/,
        /nativePayments\.find\(\(entry\) =>/,
        /paymentMethod\(nativePayment\) !== "CASH"/,
        /paymentState\.payment\?\.offlinePayment !== true/,
        /paymentState\.manuallyRefundable\?\.reason !== "OFFLINE"/,
        /calculateRefundElevated\(order\.orderId/,
        /externalRefund: true/,
        /TPV_WIX_REFUND_AMOUNT_MISMATCH/,
        /refundStatus !== "SUCCEEDED"/,
    ]) assert.match(source, expression);
    assert.match(source, /export async function listTpvNativeOrderRefunds/);
});

test("cash refund SDK contract remains external and never triggers automatic provider refund", async () => {
    const source = await readFile(adapterUrl, "utf8");
    assert.match(source, /externalRefund: true/);
    assert.doesNotMatch(source, /externalRefund: false/);
    assert.match(source, /cash has been\s+physically returned/);
});
