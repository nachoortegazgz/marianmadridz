import { auth } from "@wix/essentials";
import { orders, orderTransactions, orderBilling, ordersSettings } from "@wix/ecom";
import { buildTpvNativeOrderPayload, assertTpvNativeOrderTaxReadback } from "backend/tpv/tpvNativeOrderPayload";
import { fromMinorUnits, toMinorUnits } from "backend/tpv/tpvUtils";
import { SDK_CONFIG } from "backend/internalConfig";

const createOrderElevated = auth.elevate(orders.createOrder);
const getOrderElevated = auth.elevate(orders.getOrder);
const searchOrdersElevated = auth.elevate(orders.searchOrders);
const cancelOrderElevated = auth.elevate(orders.cancelOrder);
const getOrdersSettingsElevated = auth.elevate(ordersSettings.getOrdersSettings);
const addPaymentsElevated = auth.elevate(orderTransactions.addPayments);
const listTransactionsElevated = auth.elevate(orderTransactions.listTransactionsForSingleOrder);
const getOrderRefundabilityElevated = auth.elevate(orderBilling.getOrderRefundability);
const calculateRefundElevated = auth.elevate(orderBilling.calculateRefund);
const refundPaymentsElevated = auth.elevate(orderBilling.refundPayments);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(code, cause) {
    const error = new Error(code);
    error.code = code;
    if (cause) error.cause = cause;
    throw error;
}

function unwrapOrder(response) {
    return response?.order || response?.data?.order || response?.data || response;
}

function orderIdOf(order) {
    return String(order?._id || order?.id || "");
}

function extractPayments(response) {
    const value = response?.orderTransactions || response?.data?.orderTransactions ||
        response?.data || response;
    return Array.isArray(value?.payments) ? value.payments : [];
}

function paymentMethod(payment) {
    const userDefinedName = payment?.regularPaymentDetails?.paymentMethodName?.userDefinedName;
    return String(
        userDefinedName?.predefined ||
        userDefinedName?.custom ||
        payment?.regularPaymentDetails?.paymentMethodName?.predefined ||
        payment?.regularPaymentDetails?.paymentMethodName?.buyerLanguageName ||
        ""
    ).trim().toUpperCase();
}

function paymentAmountMinor(payment) {
    const amount = payment?.amount?.amount ?? payment?.amount;
    return toMinorUnits(amount, "WIX_ORDER_PAYMENT_AMOUNT");
}

function normalizeOrder(order) {
    const orderId = orderIdOf(order);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)) {
        fail("TPV_WIX_ORDER_ID_INVALID");
    }
    return {
        orderId,
        orderNumber: order.number ?? order.orderNumber ?? null,
        externalOrderId: order.channelInfo?.externalOrderId || null,
        status: order.status || null,
        paymentStatus: order.paymentStatus || null,
        currency: order.currency || null,
        totalMinor: toMinorUnits(order.priceSummary?.total?.amount, "WIX_ORDER_TOTAL"),
        createdDate: order._createdDate || order.createdDate || null,
        raw: order,
    };
}

async function searchOrdersByExternalId({ externalOrderId, startedAt }) {
    const start = new Date(startedAt).getTime();
    if (!Number.isFinite(start)) fail("TPV_ORDER_RECOVERY_START_DATE_INVALID");

    const filterParts = [
        { purchasedDate: { $gte: new Date(start - 15 * 60 * 1000).toISOString() } },
        { purchasedDate: { $lte: new Date(Date.now() + 60 * 1000).toISOString() } },
    ];
    const matches = [];
    let cursor = null;
    let pageCount = 0;
    do {
        const response = await searchOrdersElevated({
            search: {
                filter: { $and: filterParts },
                sort: [{ fieldName: "purchasedDate", order: "DESC" }],
                cursorPaging: {
                    limit: 100,
                    ...(cursor ? { cursor } : {}),
                },
            },
        });
        const page = response?.orders || response?.data?.orders || [];
        for (const order of page) {
            if (order?.channelInfo?.externalOrderId === externalOrderId) matches.push(order);
        }
        cursor = response?.metadata?.cursors?.next ||
            response?.pagingMetadata?.cursors?.next ||
            null;
        pageCount += 1;
        if (pageCount > 100) fail("TPV_ORDER_RECOVERY_PAGE_LIMIT");
    } while (cursor);

    if (matches.length > 1) fail("TPV_WIX_ORDER_EXTERNAL_ID_DUPLICATED");
    return matches[0] || null;
}

export async function findTpvNativeOrderByExternalId(input = {}) {
    const externalOrderId = String(input.externalOrderId || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(externalOrderId)) {
        fail("TPV_ORDER_EXTERNAL_ID_INVALID");
    }
    const order = await searchOrdersByExternalId({
        externalOrderId,
        startedAt: input.startedAt,
    });
    return order ? normalizeOrder(order) : null;
}

async function verifyCreatedTpvOrder(orderId, externalOrderId, prepared) {
    const expectedTotalMinor = toMinorUnits(prepared?.totalVenta, "TPV_ORDER_EXPECTED_TOTAL");
    const order = await readTpvNativeOrder(orderId);
    if (order.externalOrderId !== externalOrderId ||
        order.status !== "APPROVED" ||
        order.paymentStatus !== "NOT_PAID" ||
        order.totalMinor !== expectedTotalMinor) {
        fail("TPV_WIX_ORDER_READBACK_MISMATCH");
    }
    assertTpvNativeOrderTaxReadback(order.raw, prepared);
    return order;
}

export async function createTpvNativeOrder(prepared, buyer, externalOrderId, startedAt) {
    const inventoryPolicy = await getTpvInventoryCancellationPolicy();
    if (inventoryPolicy.inventoryUpdateTrigger !== "ON_ORDER_PLACED") {
        fail("TPV_WIX_INVENTORY_RESERVATION_NOT_ENABLED");
    }
    const payload = buildTpvNativeOrderPayload(prepared, buyer || {}, externalOrderId);
    let response;
    try {
        response = await createOrderElevated(payload.order, payload.options);
    } catch (error) {
        const recovered = await findTpvNativeOrderByExternalId({
            externalOrderId,
            startedAt,
        });
        if (recovered) {
            return verifyCreatedTpvOrder(
                recovered.orderId,
                externalOrderId,
                prepared
            );
        }
        fail("TPV_WIX_ORDER_CREATE_UNKNOWN", error);
    }

    let order = unwrapOrder(response);
    let normalized;
    try {
        normalized = normalizeOrder(order);
    } catch {
        normalized = null;
    }
    if (!normalized || normalized.externalOrderId !== externalOrderId) {
        const recovered = await findTpvNativeOrderByExternalId({
            externalOrderId,
            startedAt,
            buyer,
        });
        if (!recovered) fail("TPV_WIX_ORDER_CREATE_UNKNOWN");
        normalized = recovered;
    }

    if (normalized.status !== "APPROVED" || normalized.paymentStatus !== "NOT_PAID") {
        fail("TPV_WIX_ORDER_CREATED_WITH_UNEXPECTED_STATE");
    }
    return verifyCreatedTpvOrder(
        normalized.orderId,
        externalOrderId,
        prepared
    );
}

export async function readTpvNativeOrder(orderId) {
    const response = await getOrderElevated(String(orderId));
    return normalizeOrder(unwrapOrder(response));
}

export async function listTpvNativeOrderPayments(orderId) {
    const response = await listTransactionsElevated(String(orderId));
    return extractPayments(response);
}

const TERMINAL_UNSUCCESSFUL_PAYMENT_STATUSES = new Set(["DECLINED", "CANCELED", "VOIDED"]);

function isTerminalUnsuccessfulPayment(payment) {
    return TERMINAL_UNSUCCESSFUL_PAYMENT_STATUSES.has(
        String(payment?.status || payment?.regularPaymentDetails?.status || "").toUpperCase()
    );
}

export function summarizeTpvNativeOrderPayments(payments) {
    if (!Array.isArray(payments)) fail("TPV_WIX_ORDER_PAYMENTS_INVALID");
    let totalMinor = 0;
    const normalized = [];
    for (const payment of payments) {
        const status = String(payment?.status || payment?.regularPaymentDetails?.status || "").toUpperCase();
        if (TERMINAL_UNSUCCESSFUL_PAYMENT_STATUSES.has(status)) continue;
        if (!payment?.regularPaymentDetails ||
            typeof payment.regularPaymentDetails.offlinePayment !== "boolean" ||
            status !== "APPROVED") {
            fail("TPV_WIX_ORDER_PAYMENT_NOT_RECONCILED");
        }
        const amountMinor = paymentAmountMinor(payment);
        if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
            fail("TPV_WIX_ORDER_PAYMENT_AMOUNT_INVALID");
        }
        totalMinor += amountMinor;
        if (!Number.isSafeInteger(totalMinor)) fail("TPV_WIX_ORDER_PAYMENT_TOTAL_INVALID");
        normalized.push({
            paymentId: String(payment.id || payment._id || ""),
            amountMinor,
            offlinePayment: payment.regularPaymentDetails.offlinePayment,
            paymentMethod: paymentMethod(payment),
        });
    }
    return { count: normalized.length, totalMinor, payments: normalized };
}

/**
 * Records cash already physically received by the cashier.
 * Wix Add Payments records the tender; it does not collect the cash.
 */
const OFFLINE_PAYMENT_METHODS = Object.freeze({
    EFECTIVO: Object.freeze({ predefined: "CASH", wixName: "CASH" }),
    TARJETA: Object.freeze({ custom: "Tarjeta · TPV externo", wixName: "TARJETA · TPV EXTERNO" }),
    BIZUM: Object.freeze({ custom: "Bizum · externo", wixName: "BIZUM · EXTERNO" }),
});

function paymentCreatedAt(payment) {
    const value = payment?.createdDate || payment?._createdDate || null;
    const timestamp = value ? new Date(value).getTime() : NaN;
    return Number.isFinite(timestamp) ? timestamp : null;
}

function offlinePaymentMatches(payment, method, amountMinor, createdDate) {
    const config = OFFLINE_PAYMENT_METHODS[method];
    const expectedTimestamp = new Date(createdDate).getTime();
    if (!config || !Number.isFinite(expectedTimestamp) ||
        payment?.regularPaymentDetails?.offlinePayment !== true) return false;
    if (paymentMethod(payment) !== config.wixName) return false;
    if (paymentAmountMinor(payment) !== amountMinor) return false;
    return paymentCreatedAt(payment) === expectedTimestamp;
}

async function waitForOfflinePayment(orderId, amountMinor, method, createdDate, attempts = 6) {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
        const payments = await listTpvNativeOrderPayments(orderId);
        const matches = payments.filter((payment) =>
            offlinePaymentMatches(payment, method, amountMinor, createdDate)
        );
        if (matches.length > 1) {
            fail(method === "EFECTIVO"
                ? "TPV_WIX_CASH_PAYMENT_DUPLICATED"
                : "TPV_WIX_OFFLINE_PAYMENT_DUPLICATED");
        }
        if (matches.length === 1) return matches[0];
        if (attempt + 1 < attempts) {
            await new Promise((resolve) => setTimeout(resolve, 400));
        }
    }
    return null;
}

async function waitForOrderPaymentStatus(orderId, expectedStatus, deps = {}) {
    const readOrder = deps.readOrder || readTpvNativeOrder;
    const sleep = deps.sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    let order = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
        order = await readOrder(orderId);
        if (order.paymentStatus === expectedStatus) return order;
        if (!["NOT_PAID", "PARTIALLY_PAID", "PAID"].includes(order.paymentStatus)) {
            fail("TPV_WIX_ORDER_PAYMENT_STATUS_UNEXPECTED");
        }
        if (attempt < 2) await sleep(100);
    }
    return order;
}

/**
 * Adds one already-received offline partial payment to the existing Wix order.
 * This operation does not collect or authorize money; it only records an offline payment already received. A stable createdDate plus the persisted TPV intent
 * lets an uncertain write be read back without creating a duplicate payment.
 */
export async function addTpvNativeOfflinePayment(
    orderId,
    amountMinor,
    {
        paymentMethod: requestedMethod = "EFECTIVO",
        externalReference = null,
        createdDate,
        expectedPriorPaymentCount = 0,
        expectedPriorAmountMinor = 0,
        allowCreate = true,
        deps = {},
    } = {}
) {
    const method = String(requestedMethod || "").trim().toUpperCase();
    const config = OFFLINE_PAYMENT_METHODS[method];
    if (!config) fail("TPV_PAYMENT_METHOD_UNSUPPORTED");
    if (method !== "EFECTIVO") {
        const reference = String(externalReference || "").trim();
        if (reference.length < 4 || reference.length > 100) {
            fail("TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED");
        }
    }
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
        fail(method === "EFECTIVO" ? "TPV_CASH_PAYMENT_AMOUNT_INVALID" : "TPV_OFFLINE_PAYMENT_AMOUNT_INVALID");
    }
    if (!UUID.test(String(orderId || ""))) fail("TPV_WIX_ORDER_ID_INVALID");
    const paymentDate = new Date(createdDate);
    if (!createdDate || !Number.isFinite(paymentDate.getTime())) fail("TPV_PAYMENT_CREATED_DATE_INVALID");
    if (!Number.isSafeInteger(expectedPriorPaymentCount) || expectedPriorPaymentCount < 0 ||
        !Number.isSafeInteger(expectedPriorAmountMinor) || expectedPriorAmountMinor < 0) {
        fail("TPV_PAYMENT_PRIOR_TOTAL_INVALID");
    }

    const order = await readTpvNativeOrder(orderId);
    if (!order) fail("TPV_WIX_ORDER_NOT_FOUND");
    if (order.currency !== SDK_CONFIG.CURRENCY_CODE) fail("TPV_WIX_ORDER_CURRENCY_MISMATCH");
    if (order.status !== "APPROVED") fail("TPV_WIX_ORDER_NOT_PAYABLE");
    const cumulativeMinor = expectedPriorAmountMinor + amountMinor;
    if (!Number.isSafeInteger(cumulativeMinor) || cumulativeMinor > order.totalMinor) {
        fail("TPV_OVERPAYMENT");
    }

    const existing = await listTpvNativeOrderPayments(orderId);
    const matchingExisting = existing.filter((payment) =>
        offlinePaymentMatches(payment, method, amountMinor, paymentDate.toISOString())
    );
    if (matchingExisting.length > 1) {
        fail(method === "EFECTIVO"
            ? "TPV_WIX_CASH_PAYMENT_DUPLICATED"
            : "TPV_WIX_OFFLINE_PAYMENT_DUPLICATED");
    }

    const currentPayment = matchingExisting[0] || null;
    const priorPayments = (currentPayment
        ? existing.filter((payment) => payment !== currentPayment)
        : existing).filter((payment) => !isTerminalUnsuccessfulPayment(payment));
    if (priorPayments.length !== expectedPriorPaymentCount) {
        fail("TPV_WIX_ORDER_PAYMENT_COUNT_MISMATCH");
    }
    const priorSummary = summarizeTpvNativeOrderPayments(priorPayments);
    if (priorSummary.count !== expectedPriorPaymentCount) {
        fail("TPV_WIX_ORDER_PAYMENT_COUNT_MISMATCH");
    }
    if (priorSummary.totalMinor !== expectedPriorAmountMinor) {
        fail("TPV_WIX_ORDER_PAYMENT_TOTAL_MISMATCH");
    }

    let payment = currentPayment;
    if (payment) {
        if (String(payment.status || "").toUpperCase() !== "APPROVED") {
            fail(method === "EFECTIVO"
                ? "TPV_WIX_CASH_PAYMENT_NOT_APPROVED"
                : "TPV_WIX_OFFLINE_PAYMENT_NOT_APPROVED");
        }
    } else {
        const expectedPriorStatus = expectedPriorAmountMinor === 0 ? "NOT_PAID" : "PARTIALLY_PAID";
        if (order.paymentStatus !== expectedPriorStatus) {
            fail("TPV_WIX_ORDER_PAYMENT_STATUS_MISMATCH");
        }
        if (!allowCreate) {
            fail(method === "EFECTIVO"
                ? "TPV_WIX_CASH_PAYMENT_NOT_FOUND_AFTER_WRITE"
                : "TPV_WIX_OFFLINE_PAYMENT_NOT_FOUND_AFTER_WRITE");
        }

        const paymentMethodName = config.predefined
            ? { userDefinedName: { predefined: config.predefined } }
            : { userDefinedName: { custom: config.custom } };

        try {
            await addPaymentsElevated(orderId, [{
                createdDate: paymentDate.toISOString(),
                amount: { amount: fromMinorUnits(amountMinor).toFixed(2) },
                refundDisabled: false,
                status: "APPROVED",
                regularPaymentDetails: {
                    offlinePayment: true,
                    paymentMethodName,
                },
            }]);
        } catch (error) {
            payment = await waitForOfflinePayment(orderId, amountMinor, method, paymentDate.toISOString());
            if (!payment) {
                fail(method === "EFECTIVO"
                    ? "TPV_WIX_CASH_PAYMENT_WRITE_UNKNOWN"
                    : "TPV_WIX_OFFLINE_PAYMENT_WRITE_UNKNOWN", error);
            }
        }

        if (!payment) payment = await waitForOfflinePayment(orderId, amountMinor, method, paymentDate.toISOString());
        if (!payment) {
            fail(method === "EFECTIVO"
                ? "TPV_WIX_CASH_PAYMENT_READBACK_PENDING"
                : "TPV_WIX_OFFLINE_PAYMENT_READBACK_PENDING");
        }
        if (String(payment.status || "").toUpperCase() !== "APPROVED") {
            fail(method === "EFECTIVO"
                ? "TPV_WIX_CASH_PAYMENT_NOT_APPROVED"
                : "TPV_WIX_OFFLINE_PAYMENT_NOT_APPROVED");
        }
    }

    const paymentId = String(payment?._id || payment?.id || payment?.paymentId || "");
    if (!UUID.test(paymentId)) {
        fail(method === "EFECTIVO"
            ? "TPV_WIX_CASH_PAYMENT_ID_INVALID"
            : "TPV_WIX_OFFLINE_PAYMENT_ID_INVALID");
    }

    const expectedStatus = cumulativeMinor === order.totalMinor ? "PAID" : "PARTIALLY_PAID";
    const updatedOrder = await waitForOrderPaymentStatus(orderId, expectedStatus, { sleep: deps.sleep });
    if (updatedOrder?.paymentStatus !== expectedStatus) {
        fail("TPV_WIX_ORDER_PAYMENT_STATUS_PENDING");
    }

    return {
        paymentId,
        amountMinor,
        paymentStatus: updatedOrder.paymentStatus,
        paymentRecordStatus: String(payment.status || "").toUpperCase(),
        paymentMethod: method,
        orderId: updatedOrder.orderId,
        amountPaidMinor: cumulativeMinor,
        pendingBalanceMinor: order.totalMinor - cumulativeMinor,
    };
}

async function getTpvInventoryCancellationPolicy() {
    let response;
    try {
        response = await getOrdersSettingsElevated();
    } catch (error) {
        fail("TPV_WIX_ORDERS_SETTINGS_READ_FAILED", error);
    }
    const inventoryUpdateTrigger = String(
        response?.ordersSettings?.inventoryUpdateTrigger || ""
    ).toUpperCase();
    if (!["ON_ORDER_PLACED", "ON_ORDER_PAID"].includes(inventoryUpdateTrigger)) {
        fail("TPV_WIX_INVENTORY_UPDATE_TRIGGER_UNSUPPORTED");
    }
    return {
        inventoryUpdateTrigger,
        restockAllItems: inventoryUpdateTrigger === "ON_ORDER_PLACED",
    };
}

export async function cancelTpvNativeOrder(orderId) {
    const order = await readTpvNativeOrder(orderId);
    if (order.status === "CANCELED" && order.paymentStatus === "NOT_PAID") {
        return order;
    }
    if (order.status !== "APPROVED") {
        fail("TPV_WIX_ORDER_NOT_CANCELLABLE");
    }
    if (order.paymentStatus !== "NOT_PAID") {
        fail("TPV_WIX_ORDER_HAS_PAYMENTS_REQUIRES_REFUND");
    }
    const inventoryPolicy = await getTpvInventoryCancellationPolicy();
    await cancelOrderElevated(orderId, {
        sendOrderCanceledEmail: false,
        restockAllItems: inventoryPolicy.restockAllItems,
    });
    const canceled = await readTpvNativeOrder(orderId);
    if (canceled.status !== "CANCELED" || canceled.paymentStatus !== "NOT_PAID") {
        fail("TPV_WIX_ORDER_CANCEL_READBACK_FAILED");
    }
    return {
        ...canceled,
        inventoryUpdateTrigger: inventoryPolicy.inventoryUpdateTrigger,
        inventoryRestocked: inventoryPolicy.restockAllItems,
    };
}


function normalizeRefundLineItems(lineItems, refundability) {
    if (!Array.isArray(lineItems) || lineItems.length === 0 || lineItems.length > 300) {
        fail("TPV_REFUND_LINE_ITEMS_INVALID");
    }
    const availableById = new Map(
        (Array.isArray(refundability?.lineItems) ? refundability.lineItems : [])
            .map((item) => [String(item.lineItemId || ""), Number(item.availableRefundQuantity)])
    );
    const seen = new Set();
    return lineItems.map((item) => {
        const lineItemId = String(item?.lineItemId || "").trim();
        const quantity = Number(item?.quantity);
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lineItemId) ||
            !Number.isSafeInteger(quantity) || quantity < 1 || seen.has(lineItemId)) {
            fail("TPV_REFUND_LINE_ITEMS_INVALID");
        }
        const availableQuantity = availableById.get(lineItemId);
        if (!Number.isSafeInteger(availableQuantity) || availableQuantity < quantity) {
            fail("TPV_REFUND_LINE_ITEM_NOT_REFUNDABLE");
        }
        seen.add(lineItemId);
        return { lineItemId, quantity };
    });
}

export async function getTpvNativeOrderRefundability(orderId) {
    const normalizedOrderId = String(orderId || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(normalizedOrderId)) {
        fail("TPV_WIX_ORDER_ID_INVALID");
    }
    return getOrderRefundabilityElevated(normalizedOrderId);
}

/**
 * Calculates a partial refund from Wix order line items and current Wix tax/discount data.
 * Client-supplied amounts are never accepted.
 */
async function calculateTpvNativeCashRefundCore({ orderId, paymentId, lineItems } = {}) {
    const order = await readTpvNativeOrder(orderId);
    if (!order) fail("TPV_WIX_ORDER_NOT_FOUND");
    if (order.currency !== SDK_CONFIG.CURRENCY_CODE) fail("TPV_WIX_ORDER_CURRENCY_MISMATCH");

    const paymentIdValue = String(paymentId || "").trim();
    if (!UUID.test(paymentIdValue)) fail("TPV_WIX_PAYMENT_ID_INVALID");

    const nativePayments = await listTpvNativeOrderPayments(order.orderId);
    const nativePayment = nativePayments.find((entry) =>
        String(entry?._id || entry?.id || entry?.paymentId || "") === paymentIdValue
    ) || null;
    const nativePaymentId = String(nativePayment?._id || nativePayment?.id || nativePayment?.paymentId || "");
    const paymentMethodName = paymentMethod(nativePayment);
    const method = Object.keys(OFFLINE_PAYMENT_METHODS).find((key) =>
        OFFLINE_PAYMENT_METHODS[key].wixName === paymentMethodName
    );
    if (nativePaymentId !== paymentIdValue ||
        nativePayment?.regularPaymentDetails?.offlinePayment !== true ||
        paymentMethod(nativePayment) !== "CASH" ||
        !method || method !== "EFECTIVO") {
        fail("TPV_WIX_CASH_PAYMENT_NOT_VERIFIED");
    }

    const refundability = await getTpvNativeOrderRefundability(order.orderId);
    const paymentState = (Array.isArray(refundability?.payments) ? refundability.payments : [])
        .find((entry) => String(entry?.payment?.paymentId || "") === paymentIdValue);
    if (!paymentState || paymentState.payment?.offlinePayment !== true ||
        paymentState.manuallyRefundable?.reason !== "OFFLINE") {
        fail("TPV_WIX_OFFLINE_PAYMENT_NOT_MANUALLY_REFUNDABLE");
    }

    const maxRefundMinor = toMinorUnits(
        refundability?.paymentsSummary?.monetary?.maxRefund?.amount,
        "TPV_WIX_MAX_REFUND"
    );
    if (!Number.isSafeInteger(maxRefundMinor) || maxRefundMinor <= 0) {
        fail("TPV_WIX_REFUNDABLE_AMOUNT_UNAVAILABLE");
    }

    const normalizedLineItems = normalizeRefundLineItems(lineItems, refundability);
    const calculated = await calculateRefundElevated(order.orderId, {
        refundItems: { lineItems: normalizedLineItems },
    });
    if (calculated?.available !== true || !calculated?.summary?.total?.amount) {
        fail("TPV_WIX_REFUND_ITEMS_NOT_AVAILABLE");
    }
    const amountMinor = toMinorUnits(calculated.summary.total.amount, "TPV_WIX_REFUND_AMOUNT");
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || amountMinor > maxRefundMinor) {
        fail("TPV_WIX_REFUND_AMOUNT_OUT_OF_RANGE");
    }

    return {
        orderId: order.orderId,
        paymentId: paymentIdValue,
        paymentMethod: method,
        currency: order.currency,
        amountMinor,
        maxRefundMinor,
        lineItems: normalizedLineItems,
        summary: calculated.summary,
    };
}

export async function calculateTpvNativeCashRefund(args = {}) {
    const calculated = await calculateTpvNativeCashRefundCore(args);
    if (calculated.paymentMethod !== "EFECTIVO") fail("TPV_WIX_CASH_PAYMENT_NOT_VERIFIED");
    return calculated;
}

async function markTpvNativeOfflineRefund({
    orderId,
    paymentId,
    amountMinor,
    lineItems,
    customerReason = "",
    expectedMethod = null,
} = {}) {
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
        fail("TPV_WIX_REFUND_AMOUNT_INVALID");
    }
    const calculated = await calculateTpvNativeCashRefundCore({ orderId, paymentId, lineItems });
    if (expectedMethod && calculated.paymentMethod !== expectedMethod) {
        fail("TPV_WIX_CASH_PAYMENT_NOT_VERIFIED");
    }
    if (calculated.amountMinor !== amountMinor) {
        fail("TPV_WIX_REFUND_AMOUNT_MISMATCH");
    }
    const reason = String(customerReason || "").trim().slice(0, 200);
    const response = await refundPaymentsElevated(calculated.orderId, {
        paymentRefunds: [{
            paymentId: calculated.paymentId,
            amount: { amount: fromMinorUnits(amountMinor).toFixed(2) },
            externalRefund: true,
        }],
        refundItems: { lineItems: calculated.lineItems },
        ...(reason ? { customerReason: reason } : {}),
    });
    const refund = response?.refund || response?.data?.refund;
    const refundId = String(refund?.id || refund?._id || "");
    if (!UUID.test(refundId)) fail("TPV_WIX_REFUND_READBACK_PENDING");
    const transactions = Array.isArray(refund?.transactions) ? refund.transactions : [];
    const matching = transactions.filter((transaction) =>
        String(transaction?.paymentId || "") === calculated.paymentId &&
        transaction?.externalRefund === true &&
        toMinorUnits(transaction?.amount?.amount, "TPV_WIX_REFUND_TRANSACTION_AMOUNT") === amountMinor
    );
    if (matching.length !== 1 || matching[0]?.refundStatus !== "SUCCEEDED") {
        fail("TPV_WIX_REFUND_READBACK_PENDING");
    }
    return {
        refundId,
        orderId: calculated.orderId,
        paymentId: calculated.paymentId,
        paymentMethod: calculated.paymentMethod,
        amountMinor,
        currency: calculated.currency,
        lineItems: calculated.lineItems,
        status: matching[0].refundStatus,
    };
}

/**
 * The cash has been physically returned before this record is written.
 * Wix records the external refund; it does not move cash or call a provider.
 */
export async function markTpvNativeCashRefundExternally(args = {}) {
    return markTpvNativeOfflineRefund({ ...args, expectedMethod: "EFECTIVO" });
}

export async function listTpvNativeOrderRefunds(orderId) {
    const normalizedOrderId = String(orderId || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(normalizedOrderId)) {
        fail("TPV_WIX_ORDER_ID_INVALID");
    }
    const response = await listTransactionsElevated(normalizedOrderId);
    const transactions = response?.orderTransactions || response?.data?.orderTransactions || response?.data || response;
    return Array.isArray(transactions?.refunds) ? transactions.refunds : [];
}
