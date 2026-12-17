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
    // The native event timestamp wins. If Wix omits it, retain explicit
    // provenance when falling back to the source record's updated/created date.
    // Never substitute worker time or appointment start time.
    const candidates = [
        { value: event?.metadata?.eventTime, source: "source_event" },
        { value: event?.eventTime, source: "source_event" },
        { value: event?.metadata?.createdDate, source: "source_event" },
        { value: event?.metadata?.timestamp, source: "source_event" },
        { value: booking?.updatedDate, source: "source_record_updated_at" },
        { value: booking?.createdDate || booking?._createdDate, source: "source_record_created_at" },
    ];
    for (const candidate of candidates) {
        const occurredAt = validDate(candidate.value);
        if (occurredAt) return { occurredAt, occurredAtSource: candidate.source };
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
    const occurrence = sourceOccurrenceTime(eventPayload, booking);
    if (!eventId || !bookingId || !occurrence) {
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
        occurredAt: occurrence.occurredAt,
        occurredAtSource: occurrence.occurredAtSource,
        correlationId: bookingId,
        traceId: safeText(traceId, 128),
        rawPayload,
    });
}
