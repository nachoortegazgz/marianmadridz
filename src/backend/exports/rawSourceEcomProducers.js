import { dispatchRawSourceBestEffort } from "backend/exports/rawSourceDispatch";
import { buildRawSourceEventKey } from "backend/rawSource/rawEnvelope";
import { toMinorUnitsExact } from "public/mmUtils";

function fail(code) {
    return { status: "NOT_QUEUED", errorCode: code };
}

function orderFrom(event) {
    return event?.data?.order || event?.order || event?.actionEvent?.body?.order || event?.entity || {};
}

function minor(value) {
    if (value && typeof value === "object") value = value.amount;
    return toMinorUnitsExact(value, 2, true);
}

function cleanText(value, max = 120) {
    const text = String(value ?? "").trim();
    return text ? text.slice(0, max) : null;
}

function safeReason(value) {
    // Free-text refund reasons may contain customer data. Persist only a tiny
    // controlled vocabulary; never copy the provider's original description.
    const reason = String(value ?? "").trim().toUpperCase();
    if (/CUSTOMER.*REQUEST|REQUEST.*CUSTOMER/.test(reason)) return "CUSTOMER_REQUESTED_REFUND";
    if (/DUPLICATE/.test(reason)) return "DUPLICATE";
    if (/DAMAGED|DEFECT/.test(reason)) return "DAMAGED_OR_DEFECTIVE";
    if (/CANCEL/.test(reason)) return "ORDER_CANCELLED";
    if (/OTHER/.test(reason)) return "OTHER";
    return "UNSPECIFIED";
}

async function dispatch(record, deps = {}) {
    const send = deps.dispatchRawSourceBestEffort || dispatchRawSourceBestEffort;
    return send(record, {
        ...(deps.writeEvent ? { writeEvent: deps.writeEvent } : {}),
        ...(deps.log ? { log: deps.log } : {}),
    });
}

function eventIdentity(event) {
    const eventId = cleanText(event?.metadata?.id || event?.eventId || event?.id, 200);
    return {
        eventId,
        occurredAt: (() => {
            const value = event?.metadata?.createdDate || event?.metadata?.createdAt || event?.createdAt;
            const date = value ? new Date(value) : new Date();
            return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
        })(),
        traceId: cleanText(event?.metadata?.id || event?.traceId, 200) || "WIX_ECOM_EVENT",
    };
}

export async function captureEcomOrderCore(event, deps = {}, options = {}) {
    const order = orderFrom(event);
    const orderId = cleanText(order?._id || order?.id, 200);
    const identity = eventIdentity(event);
    if (!orderId || !identity.eventId) return fail("ECOM_ORDER_IDENTITY_REQUIRED");
    const amount = (value) => minor(value);
    const rawPayload = {
        orderId,
        orderNumber: cleanText(order?.number || order?.orderNumber, 80),
        currency: cleanText(order?.currency, 3),
        paymentStatus: cleanText(order?.paymentStatus, 40),
        fulfillmentStatus: cleanText(order?.fulfillmentStatus, 40),
        subtotalMinor: amount(order?.priceSummary?.subtotal || order?.subtotal),
        taxMinor: amount(order?.priceSummary?.tax || order?.taxSummary?.total || order?.tax),
        totalMinor: amount(order?.priceSummary?.total || order?.totalPrice || order?.total),
        lineCount: Array.isArray(order?.lineItems) ? order.lineItems.length : 0,
        webhookEventId: identity.eventId,
        traceId: identity.traceId,
    };
    const sourceDomain = "orders";
    const eventId = identity.eventId;
    return dispatch({
        schemaVersion: "1.0.0",
        eventId,
        eventKey: buildRawSourceEventKey({ sourceSystem: "wix-ecom", sourceDomain, eventId }),
        eventType: options.eventType || "ECOM_ORDER_CREATED",
        sourceSystem: "wix-ecom",
        sourceDomain,
        sourceCollection: "Orders",
        sourceRecordId: orderId,
        occurredAt: identity.occurredAt,
        correlationId: identity.eventId,
        traceId: identity.traceId,
        rawPayload,
    }, deps);
}

export async function captureEcomPaymentCore(event, result = {}, deps = {}) {
    const order = orderFrom(event);
    const orderId = cleanText(order?._id || order?.id || event?.entityId || event?.data?.entityId, 200);
    const identity = eventIdentity(event);
    const paymentStatus = cleanText(order?.paymentStatus, 40)?.toUpperCase();
    if (!orderId || !identity.eventId || !["PAID", "FULLY_PAID", "PAID_FULL"].includes(paymentStatus)) {
        return fail("ECOM_PAYMENT_NOT_CONFIRMED");
    }
    const transaction = event?.data?.transaction || event?.transaction || event?.payment || {};
    const transactionId = cleanText(transaction?.id || transaction?._id || transaction?.transactionId ||
        order?.paymentDetails?.transactionId, 200) || `${orderId}:${identity.eventId}`;
    const amountMinor = minor(transaction?.amount || transaction?.total || order?.priceSummary?.total || order?.totalPrice || order?.total);
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) return fail("ECOM_PAYMENT_AMOUNT_UNAVAILABLE");
    const eventId = `evt_ecom_payment_${identity.eventId}`;
    const sourceDomain = "payments";
    return dispatch({
        schemaVersion: "1.0.0",
        eventId,
        eventKey: buildRawSourceEventKey({ sourceSystem: "wix-ecom", sourceDomain, eventId }),
        eventType: "ECOM_PAYMENT_UPDATED",
        sourceSystem: "wix-ecom",
        sourceDomain,
        sourceCollection: "OrderTransactions",
        sourceRecordId: transactionId,
        occurredAt: identity.occurredAt,
        correlationId: identity.eventId,
        traceId: identity.traceId,
        rawPayload: {
            orderId,
            transactionId,
            paymentStatus,
            amountMinor,
            currency: cleanText(order?.currency, 3),
            webhookEventId: identity.eventId,
            traceId: identity.traceId,
        },
    }, deps);
}

export async function captureEcomRefundsCore(event, result = {}, deps = {}) {
    const order = orderFrom(event);
    const orderId = cleanText(order?._id || order?.id || event?.entityId, 200);
    const identity = eventIdentity(event);
    if (!orderId || !identity.eventId || !Array.isArray(result?.completedRefunds)) return fail("ECOM_REFUND_CONTEXT_INVALID");
    const outcomes = [];
    for (const refund of result.completedRefunds) {
        const refundId = cleanText(refund?.refundId, 200);
        const amountMinor = minor(refund?.refundAmount);
        if (!refundId || !Number.isSafeInteger(amountMinor) || amountMinor <= 0) continue;
        const transactionId = cleanText(refund?.transactionId, 240) || `REFUND-${orderId}-${refundId}`;
        const eventId = `evt_ecom_refund_${refundId}`;
        outcomes.push(await dispatch({
            schemaVersion: "1.0.0",
            eventId,
            eventKey: buildRawSourceEventKey({ sourceSystem: "wix-ecom", sourceDomain: "refunds", eventId }),
            eventType: "ECOM_REFUND_COMPLETED",
            sourceSystem: "wix-ecom",
            sourceDomain: "refunds",
            sourceCollection: "OrderRefunds",
            sourceRecordId: refundId,
            occurredAt: identity.occurredAt,
            correlationId: identity.eventId,
            traceId: identity.traceId,
            rawPayload: {
                orderId,
                refundId,
                transactionId,
                refundStatus: "COMPLETED",
                amountMinor,
                currency: cleanText(order?.currency, 3),
                reason: safeReason(refund?.reason),
                traceId: identity.traceId,
            },
        }, deps));
    }
    return outcomes;
}
