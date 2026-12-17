import { dispatchRawSourceBestEffort } from "backend/exports/rawSourceDispatch";
import { buildRawSourceEventKey } from "backend/rawSource/rawEnvelope";

function validDate(value) {
    if (value instanceof Date) {
        return Number.isFinite(value.getTime()) ? value.toISOString() : null;
    }
    if (typeof value === "number" && Number.isFinite(value)) {
        const date = new Date(value);
        return Number.isFinite(date.getTime()) ? date.toISOString() : null;
    }
    if (typeof value !== "string" || !value.trim()) return null;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function safeText(value, maxLength = 200) {
    return typeof value === "string" && value.trim()
        ? value.trim().slice(0, maxLength)
        : "";
}

function sourceOccurrenceTime(event, booking) {
    // The immutable native event timestamp wins. Older Wix event wrappers may
    // omit eventTime, so fall back only to source-record timestamps, never the
    // worker clock or appointment start time.
    const candidates = [
        event?.metadata?.eventTime,
        event?.eventTime,
        event?.metadata?.createdDate,
        event?.metadata?.timestamp,
        booking?.updatedDate,
        booking?.createdDate,
        booking?._createdDate,
    ];
    for (const candidate of candidates) {
        const occurredAt = validDate(candidate);
        if (occurredAt) return occurredAt;
    }
    return null;
}

/**
 * Captures a minimized, PII-free Bookings V2 lifecycle fact after the native
 * handler has completed. eventType is preserved exactly as Wix delivered it.
 * The writer's outbox key makes retries/replays idempotent.
 */
export async function captureRawBookingLifecycle(eventPayload, {
    eventType,
    traceId = "",
    dispatch = dispatchRawSourceBestEffort,
} = {}) {
    const supportedEventTypes = new Set([
        "BOOKING_CREATED",
        "BOOKING_CONFIRMED",
        "BOOKING_RESCHEDULED",
        "BOOKING_CANCELED",
    ]);
    if (!supportedEventTypes.has(eventType)) {
        return { status: "NOT_QUEUED", errorCode: "RAW_BOOKING_EVENT_TYPE_UNSUPPORTED" };
    }

    const metadata = eventPayload?.metadata || {};
    const booking = eventPayload?.data?.booking || eventPayload?.entity || {};
    const eventId = safeText(metadata.id, 128);
    const bookingId = safeText(booking._id || booking.id, 128);
    const occurredAt = sourceOccurrenceTime(eventPayload, booking);
    if (!eventId || !bookingId || !occurredAt) {
        return { status: "NOT_QUEUED", errorCode: "RAW_BOOKING_SOURCE_METADATA_INVALID" };
    }

    const slot = booking?.bookedEntity?.slot || booking?.bookedEntity?.item?.slot || {};
    const revisionValue = booking.revision;
    const sourceRevision = revisionValue === undefined || revisionValue === null
        ? ""
        : String(revisionValue);
    const slotStart = validDate(booking.startDate || slot.startDate);
    const slotEnd = validDate(booking.endDate || slot.endDate);
    const rawPayload = {
        bookingId,
        revision: sourceRevision,
        bookingStatus: safeText(booking.status, 40),
        serviceId: safeText(slot.serviceId || booking.serviceId, 128),
        resourceId: safeText(slot.resource?._id || slot.resource?.id || booking.resource?._id || booking.resource?.id, 128),
        scheduleId: safeText(slot.scheduleId || slot.resource?.scheduleId, 128),
        slotStart,
        slotEnd,
    };

    return dispatch({
        eventId,
        eventKey: buildRawSourceEventKey({
            sourceSystem: "WIX_BOOKINGS_V2",
            sourceDomain: "bookings",
            eventId,
            sourceRevision,
        }),
        eventType,
        schemaVersion: "1.0.0",
        sourceSystem: "WIX_BOOKINGS_V2",
        sourceDomain: "bookings",
        sourceCollection: "Bookings",
        sourceRecordId: bookingId,
        sourceRevision,
        occurredAt,
        occurredAtSource: "source_event",
        correlationId: bookingId,
        traceId: safeText(traceId, 128),
        rawPayload,
    });
}
