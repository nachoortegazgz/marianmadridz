import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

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
    assert.match(source, /waitForOrderPaymentStatus\(orderId, expectedStatus, \{ sleep: deps\.sleep \}\)/);
    assert.match(source, /allowCreate = true/);
    assert.match(source, /if \(!allowCreate\)[\s\S]*?TPV_WIX_CASH_PAYMENT_NOT_FOUND_AFTER_WRITE/);
});

test("approved online deposit and offline TPV payments are reconciled as prior order payments", async () => {
    const source = await readFile(adapterUrl, "utf8");
    const start = source.indexOf("export function summarizeTpvNativeOrderPayments(");
    const end = source.indexOf("\n}", start) + 2;
    assert.ok(start >= 0 && end > start, "payment summary helper must exist");
    const summarize = runInNewContext(
        "(" + source.slice(start, end).replace("export function ", "function ") + ")",
        {
            fail: (code) => { throw new Error(code); },
            TERMINAL_UNSUCCESSFUL_PAYMENT_STATUSES: new Set(["DECLINED", "CANCELED", "VOIDED"]),
            paymentAmountMinor: (payment) => payment.amountMinor,
            paymentMethod: (payment) => payment.method || "",
            TERMINAL_UNSUCCESSFUL_PAYMENT_STATUSES: new Set(["DECLINED", "CANCELED", "VOIDED"]),
        }
    );

    const result = summarize([
        {
            id: "online-deposit",
            amountMinor: 3450,
            status: "APPROVED",
            regularPaymentDetails: { offlinePayment: false },
            method: "CREDIT CARD",
        },
        {
            id: "prior-cash",
            amountMinor: 2000,
            status: "APPROVED",
            regularPaymentDetails: { offlinePayment: true },
            method: "CASH",
        },
    ]);
    assert.equal(result.count, 2);
    assert.equal(result.totalMinor, 5450);
    assert.equal(result.payments[0].offlinePayment, false);
    assert.equal(result.payments[1].offlinePayment, true);

    for (const invalid of [
        { amountMinor: 3450, status: "PENDING", regularPaymentDetails: { offlinePayment: false } },
        { amountMinor: 3450, status: "APPROVED", regularPaymentDetails: { offlinePayment: null } },
        { amountMinor: 3450, status: "APPROVED", giftcardPaymentDetails: { giftCardPaymentId: "gift-1" } },
        { amountMinor: 0, status: "APPROVED", regularPaymentDetails: { offlinePayment: false } },
    ]) {
        assert.throws(() => summarize([invalid]));
    }
    assert.match(source, /summarizeTpvNativeOrderPayments\(priorPayments\)/);
});

test("terminal declined attempts are ignored while approved online and offline order payments are reconciled", async () => {
    const source = await readFile(adapterUrl, "utf8");
    const start = source.indexOf("export function summarizeTpvNativeOrderPayments(");
    const end = source.indexOf("\n}", start) + 2;
    assert.ok(start >= 0 && end > start, "payment summary helper must exist");
    const summarize = runInNewContext(
        "(" + source.slice(start, end).replace("export function ", "function ") + ")",
        {
            fail: (code) => { throw new Error(code); },
            TERMINAL_UNSUCCESSFUL_PAYMENT_STATUSES: new Set(["DECLINED", "CANCELED", "VOIDED"]),
            paymentAmountMinor: (payment) => payment.amountMinor,
            paymentMethod: (payment) => payment.method || "",
        }
    );

    const result = summarize([
        {
            id: "online-deposit",
            amountMinor: 3450,
            status: "APPROVED",
            regularPaymentDetails: { offlinePayment: false },
            method: "CREDIT CARD",
        },
        {
            id: "prior-cash",
            amountMinor: 2000,
            status: "APPROVED",
            regularPaymentDetails: { offlinePayment: true },
            method: "CASH",
        },
        {
            id: "declined-attempt",
            amountMinor: 3450,
            status: "DECLINED",
            regularPaymentDetails: { offlinePayment: false },
            method: "CREDIT CARD",
        },
        {
            id: "canceled-attempt",
            amountMinor: 3450,
            status: "CANCELED",
            regularPaymentDetails: { offlinePayment: false },
            method: "CREDIT CARD",
        },
    ]);
    assert.equal(result.count, 2);
    assert.equal(result.totalMinor, 5450);
    assert.equal(result.payments[0].offlinePayment, false);
    assert.equal(result.payments[1].offlinePayment, true);

    for (const invalid of [
        { amountMinor: 3450, status: "PENDING", regularPaymentDetails: { offlinePayment: false } },
        { amountMinor: 3450, status: "APPROVED", regularPaymentDetails: { offlinePayment: null } },
        { amountMinor: 3450, status: "APPROVED", giftcardPaymentDetails: { giftCardPaymentId: "gift-1" } },
        { amountMinor: 0, status: "APPROVED", regularPaymentDetails: { offlinePayment: false } },
    ]) {
        assert.throws(() => summarize([invalid]));
    }
    assert.match(source, /typeof payment\.regularPaymentDetails\.offlinePayment !== "boolean"/);
    assert.match(source, /\.filter\(\(payment\) => !isTerminalUnsuccessfulPayment\(payment\)\)/);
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


test("orders.searchOrders uses the SDK search envelope", async () => {
    const source = await readFile(adapterUrl, "utf8");
    assert.match(source, /searchOrdersElevated\(\{\s*search:\s*\{\s*filter:[\s\S]*?sort:[\s\S]*?cursorPaging:/);
});

test("order payment read-back retries a transient pending state and returns PAID", async () => {
    const source = await readFile(adapterUrl, "utf8");
    const start = source.indexOf("async function waitForOrderPaymentStatus(");
    const end = source.indexOf("\n}\n", start) + 2;
    assert.ok(start >= 0 && end > start, "waitForOrderPaymentStatus must exist");
    const delays = [];
    let reads = 0;
    const waitForOrderPaymentStatus = runInNewContext(
        "(" + source.slice(start, end) + ")",
        {
            readTpvNativeOrder: async () => ({ paymentStatus: ++reads === 1 ? "NOT_PAID" : "PAID" }),
            TERMINAL_UNSUCCESSFUL_PAYMENT_STATUSES: new Set(["DECLINED", "CANCELED", "VOIDED"]),
            setTimeout: (callback, ms) => { delays.push(ms); callback(); return 0; },
            fail: (code) => { throw new Error(code); },
        }
    );
    const result = await waitForOrderPaymentStatus("ORDER-1", "PAID", {
        readOrder: async () => ({ paymentStatus: ++reads === 1 ? "NOT_PAID" : "PAID" }),
        sleep: async (ms) => { delays.push(ms); },
    });
    assert.equal(result?.paymentStatus, "PAID");
    assert.equal(reads, 2);
    assert.deepEqual(delays, [100]);
});

test("created Wix Orders must pass native tax read-back before TPV order acceptance", async () => {
    const source = await readFile(adapterUrl, "utf8");
    assert.match(source, /assertTpvNativeOrderTaxReadback/);
    assert.match(source, /assertTpvNativeOrderTaxReadback\(order\.raw,\s*prepared\)/);
    assert.match(source, /async function verifyCreatedTpvOrder\(orderId,\s*externalOrderId,\s*prepared\)/);
});


test("TPV catalog and commerce adapters use Wix native Apps APIs as their system of record", async () => {
    const catalogSource = await readFile(new URL("../tpv/tpvCatalogo.web.js", import.meta.url), "utf8");
    const commerceSource = await readFile(adapterUrl, "utf8");

    assert.match(catalogSource, /from "@wix\/bookings"/);
    assert.match(catalogSource, /services\.queryServices/);
    assert.match(catalogSource, /from "@wix\/stores"/);
    assert.match(catalogSource, /productsV3\.queryProducts/);
    assert.doesNotMatch(catalogSource, /from "backend\/dataAccess"/);

    assert.match(commerceSource, /from "@wix\/ecom"/);
    assert.match(commerceSource, /orders\.createOrder/);
    assert.match(commerceSource, /orderTransactions\.addPayments/);
    assert.match(commerceSource, /ordersSettings\.getOrdersSettings/);
    assert.match(commerceSource, /orderBilling\.refundPayments/);
    assert.doesNotMatch(commerceSource, /from "backend\/dataAccess"/);
});
