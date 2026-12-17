import { dispatchRawSourceBestEffort } from "backend/exports/rawSourceDispatch";

const REDACTED = "[REDACTED]";
const SENSITIVE_FIELD = /(?:e.?mail|phone|mobile|telephone|first.?name|last.?name|full.?name|given.?name|family.?name|address|street|postal.?code|zip.?code|tax.?id|vat.?id|national.?id|passport|birth.?date|date.?of.?birth|credit.?card|card.?number|pan|cvv|cvc|security.?code|payment.?token|access.?token|refresh.?token|authorization|password|secret|bank.?account|iban|contact.?id|customer.?id|member.?id)/i;

function fail(code) {
    return { status: "NOT_QUEUED", errorCode: code };
}

function orderFrom(event) {
    return event?.data?.order || event?.order || event?.actionEvent?.body?.order || event?.entity || {};
}

function cleanText(value, max = 120) {
    const text = String(value ?? "").trim();
    return text ? text.slice(0, max) : null;
}

/**
 * Preserve the complete Wix event structure and value types. Only fields whose
 * names identify prohibited personal/payment credentials are masked; source
 * objects are never mutated.
 */
function preserveSourcePayload(value) {
    if (value === null || typeof value !== "object") return value;
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map(preserveSourcePayload);
    const output = {};
    for (const [key, child] of Object.entries(value)) {
        output[key] = SENSITIVE_FIELD.test(key) ? REDACTED : preserveSourcePayload(child);
    }
    return output;
}

function sourceTimestamp(event, subject) {
    const order = orderFrom(event);
    const candidates = [
        // Native event metadata is authoritative when available.
        ...[
            event?.eventTime,
            event?.metadata?.eventTime,
            event?.metadata?.createdDate,
            event?.metadata?.createdAt,
            event?.metadata?.timestamp,
            event?.createdAt,
            event?.timestamp,
        ].map((value) => ({ value, source: "source_event" })),
        // Entity timestamps are useful source facts, but are not the event time.
        ...[
            subject?.updatedDate,
            subject?.updatedAt,
            order?.updatedDate,
            order?.updatedAt,
        ].map((value) => ({ value, source: "source_record_updated_at" })),
        ...[
            subject?.createdDate,
            subject?.createdAt,
            order?.createdDate,
            order?.createdAt,
        ].map((value) => ({ value, source: "source_record_created_at" })),
    ];
    const candidate = candidates.find(({ value }) =>
        value !== undefined && value !== null && value !== ""
    );
    const value = candidate?.value;
    // Never substitute worker time for source occurrence time: doing so can
    // route a historical event into the wrong year/month and falsify provenance.
    if (value === undefined) {
        return { occurredAt: "", occurredAtSource: "missing", valid: false };
    }
    let occurredAt = "";
    try {
        occurredAt = value instanceof Date
            ? value.toISOString()
            : typeof value === "number"
                ? new Date(value).toISOString()
                : typeof value === "string" ? value : "";
    } catch {
        occurredAt = "";
    }
    const valid = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(occurredAt) &&
        !Number.isNaN(Date.parse(occurredAt));
    return {
        occurredAt,
        occurredAtSource: candidate.source,
        valid,
    };
}

function eventIdentity(event, subject) {
    const eventId = cleanText(event?.metadata?.id || event?.eventId || event?.id, 200);
    const timestamp = sourceTimestamp(event, subject);
    return {
        eventId,
        ...timestamp,
        traceId: cleanText(event?.metadata?.id || event?.traceId, 200) || "WIX_ECOM_EVENT",
    };
}

async function dispatch(record, deps = {}) {
    const send = deps.dispatchRawSourceBestEffort || dispatchRawSourceBestEffort;
    return send(record, {
        ...(deps.writeEvent ? { writeEvent: deps.writeEvent } : {}),
        ...(deps.log ? { log: deps.log } : {}),
    });
}

export async function captureEcomOrderCore(event, deps = {}) {
    const order = orderFrom(event);
    const orderId = cleanText(order?._id || order?.id, 200);
    const identity = eventIdentity(event, order);
    if (!orderId || !identity.eventId) return fail("ECOM_ORDER_IDENTITY_REQUIRED");
    if (!identity.valid) return fail("ECOM_EVENT_TIMESTAMP_INVALID");
    return dispatch({
        schemaVersion: "1.0.0",
        eventId: identity.eventId,
        eventType: deps.eventType || "ORDER_CREATED",
        sourceSystem: "WIX_ECOMMERCE",
        sourceDomain: "orders",
        sourceCollection: "Orders",
        sourceRecordId: orderId,
        occurredAt: identity.occurredAt,
        occurredAtSource: identity.occurredAtSource,
        correlationId: identity.eventId,
        traceId: identity.traceId,
        rawPayload: preserveSourcePayload(event),
    }, deps);
}

export async function captureEcomPaymentCore(event, deps = {}) {
    const order = orderFrom(event);
    const orderId = cleanText(order?._id || order?.id || event?.entityId || event?.data?.entityId, 200);
    const identity = eventIdentity(event, order);
    if (!orderId || !identity.eventId) return fail("ECOM_PAYMENT_EVENT_IDENTITY_REQUIRED");
    if (!identity.valid) return fail("ECOM_EVENT_TIMESTAMP_INVALID");

    // This is the native order payment-status event, not an OrderTransactions
    // record. Preserve every status transition and the native event ID. Actual
    // payment/refund transactions are separate source facts and snapshots.
    return dispatch({
        schemaVersion: "1.0.0",
        eventId: identity.eventId,
        eventType: "ORDER_PAYMENT_STATUS_UPDATED",
        sourceSystem: "WIX_ECOMMERCE",
        sourceDomain: "payments",
        sourceCollection: "Orders",
        sourceRecordId: orderId,
        occurredAt: identity.occurredAt,
        occurredAtSource: identity.occurredAtSource,
        correlationId: identity.eventId,
        traceId: identity.traceId,
        rawPayload: preserveSourcePayload(event),
    }, deps);
}

export async function captureEcomRefundsCore(event, deps = {}) {
    const order = orderFrom(event);
    const orderId = cleanText(order?._id || order?.id || event?.entityId, 200);
    if (!orderId || !eventIdentity(event, order).eventId || !Array.isArray(deps?.completedRefunds)) {
        return fail("ECOM_REFUND_CONTEXT_INVALID");
    }
    const outcomes = [];
    for (const refund of deps.completedRefunds) {
        const refundId = cleanText(refund?.refundId || refund?.id || refund?._id, 200);
        if (!refundId) continue;
        const identity = eventIdentity(event, refund);
        if (!identity.valid) {
            outcomes.push(fail("ECOM_EVENT_TIMESTAMP_INVALID"));
            continue;
        }
        const transactionId = cleanText(refund?.transactionId, 240) || `REFUND-${orderId}-${refundId}`;
        outcomes.push(await dispatch({
            schemaVersion: "1.0.0",
            eventId: `evt_ecom_refund_${refundId}`,
            eventType: "ECOM_REFUND_COMPLETED",
            sourceSystem: "WIX_ECOMMERCE",
            sourceDomain: "refunds",
            sourceCollection: "OrderRefunds",
            sourceRecordId: refundId,
            occurredAt: identity.occurredAt,
            occurredAtSource: identity.occurredAtSource,
            correlationId: identity.eventId,
            traceId: identity.traceId,
            rawPayload: {
                sourceEvent: preserveSourcePayload(event),
                completedRefund: preserveSourcePayload(refund),
            },
        }, deps));
    }
    return outcomes;
}
