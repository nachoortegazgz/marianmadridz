import { dispatchRawSourceBestEffort } from "backend/exports/rawSourceDispatch";
import { buildRawSourceEventKey } from "backend/rawSource/rawEnvelope";

function validDate(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function safeText(value, maxLength = 200) {
    return typeof value === "string" && value.trim()
        ? value.trim().slice(0, maxLength)
        : "";
}

/**
 * Captures only technical Bookings lifecycle metadata after the native event
 * handler has completed successfully. Never forwards Wix's raw event object.
 */
export async function captureRawBookingLifecycle(eventPayload, {
    eventType,
    traceId = "",
    dispatch = dispatchRawSourceBestEffort,
} = {}) {
    const rawEventType = eventType === "BOOKING_CANCELED"
        ? "BOOKING_CANCELLED"
        : eventType === "BOOKING_RESCHEDULED"
            ? "BOOKING_RESCHEDULED"
            : "";
    if (!rawEventType) {
        return { status: "NOT_QUEUED", errorCode: "RAW_BOOKING_EVENT_TYPE_UNSUPPORTED" };
    }

    const metadata = eventPayload?.metadata || {};
    const booking = eventPayload?.data?.booking || eventPayload?.entity || {};
    const eventId = safeText(metadata.id, 128);
    const bookingId = safeText(booking._id || booking.id, 128);
    const occurredAt = validDate(metadata.eventTime);
    if (!eventId || !bookingId || !occurredAt) {
        return { status: "NOT_QUEUED", errorCode: "RAW_BOOKING_SOURCE_METADATA_INVALID" };
    }

    const slot = booking?.bookedEntity?.slot || {};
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
            sourceSystem: "wix-bookings-v2",
            sourceDomain: "bookings",
            eventId,
            sourceRevision,
        }),
        eventType: rawEventType,
        schemaVersion: "1.0.0",
        sourceSystem: "wix-bookings-v2",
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
