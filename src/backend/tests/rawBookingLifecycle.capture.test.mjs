import test from "node:test";
import assert from "node:assert/strict";
import { captureRawBookingLifecycle } from "../exports/rawBookingLifecycle.js";
import { dispatchRawSourceBestEffort } from "../exports/rawSourceDispatch.js";

const BOOKING_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";

function event({ status = "CONFIRMED", metadata = {}, booking = {} } = {}) {
    return {
        metadata: { id: EVENT_ID, eventTime: "2026-12-17T10:15:30.000Z", ...metadata },
        data: {
            booking: {
                _id: BOOKING_ID,
                revision: 7,
                status,
                startDate: "2026-12-18T09:00:00.000Z",
                endDate: "2026-12-18T09:30:00.000Z",
                bookedEntity: {
                    slot: {
                        serviceId: "33333333-3333-4333-8333-333333333333",
                        scheduleId: "44444444-4444-4444-8444-444444444444",
                        resource: { _id: "55555555-5555-4555-8555-555555555555" },
                    },
                },
                contactDetails: {
                    firstName: "PRIVATE",
                    email: "private@example.invalid",
                    phone: "+34600000000",
                },
                ...booking,
            },
        },
    };
}

test("RAW Bookings captures every supported native lifecycle event without renaming Wix event types", async () => {
    const cases = [
        ["BOOKING_CREATED", "CREATED"],
        ["BOOKING_CONFIRMED", "CONFIRMED"],
        ["BOOKING_RESCHEDULED", "CONFIRMED"],
        ["BOOKING_CANCELED", "CANCELED"],
    ];
    for (const [eventType, status] of cases) {
        let captured;
        const result = await captureRawBookingLifecycle(event({ status }), {
            eventType,
            traceId: "booking-lifecycle-test",
            dispatch: async (input) => {
                captured = input;
                return { status: "CAPTURED_LOCAL" };
            },
        });
        assert.deepEqual(result, { status: "CAPTURED_LOCAL" });
        assert.equal(captured.eventType, eventType);
        assert.equal(captured.sourceSystem, "WIX_BOOKINGS_V2");
        assert.equal(captured.sourceDomain, "bookings");
        assert.equal(captured.sourceCollection, "Bookings");
        assert.equal(captured.sourceRecordId, BOOKING_ID);
        assert.equal(captured.sourceRevision, "7");
        assert.equal(captured.occurredAt, "2026-12-17T10:15:30.000Z");
        assert.equal(captured.occurredAtSource, "source_event");
        assert.equal(captured.eventKey.includes("WIX_BOOKINGS_V2"), true);
        assert.equal(captured.rawPayload.bookingId, BOOKING_ID);
        assert.equal(captured.rawPayload.bookingStatus, status);
        const serialized = JSON.stringify(captured.rawPayload);
        assert.equal(serialized.includes("PRIVATE"), false);
        assert.equal(serialized.includes("private@example.invalid"), false);
        assert.equal(serialized.includes("+34600000000"), false);
        assert.equal(serialized.includes("contactDetails"), false);
    }
});

test("RAW Bookings uses a native source-record timestamp when eventTime is omitted", async () => {
    let captured;
    const source = event({
        metadata: { eventTime: undefined },
        booking: { updatedDate: "2026-12-17T10:20:00.000Z" },
    });
    const result = await captureRawBookingLifecycle(source, {
        eventType: "BOOKING_CONFIRMED",
        dispatch: async (input) => {
            captured = input;
            return { status: "CAPTURED_LOCAL" };
        },
    });
    assert.equal(result.status, "CAPTURED_LOCAL");
    assert.equal(captured.occurredAt, "2026-12-17T10:20:00.000Z");
    assert.equal(captured.occurredAtSource, "source_record_updated_at");
});

test("RAW Bookings dispatch failure is returned as DISPATCH_FAILED and does not throw", async () => {
    const result = await captureRawBookingLifecycle(event({ status: "CANCELED" }), {
        eventType: "BOOKING_CANCELED",
        dispatch: (input) => dispatchRawSourceBestEffort(input, {
            writeEvent: async () => {
                throw Object.assign(new Error("CMS unavailable"), { code: "CMS_UNAVAILABLE" });
            },
            log: { warn: () => undefined },
        }),
    });
    assert.deepEqual(result, {
        status: "DISPATCH_FAILED",
        errorCode: "CMS_UNAVAILABLE",
    });
});

test("RAW Bookings capture refuses to invent an event or record timestamp", async () => {
    let dispatchCount = 0;
    const source = event({
        metadata: { eventTime: undefined },
        booking: { updatedDate: undefined, createdDate: undefined, _createdDate: undefined },
    });
    delete source.eventTime;
    const result = await captureRawBookingLifecycle(source, {
        eventType: "BOOKING_RESCHEDULED",
        dispatch: async () => { dispatchCount += 1; },
    });
    assert.deepEqual(result, {
        status: "NOT_QUEUED",
        errorCode: "RAW_BOOKING_SOURCE_METADATA_INVALID",
    });
    assert.equal(dispatchCount, 0);
});

test("RAW Bookings rejects event types outside the installed native lifecycle contract", async () => {
    let dispatchCount = 0;
    const result = await captureRawBookingLifecycle(event(), {
        eventType: "BOOKING_WAITLISTED",
        dispatch: async () => { dispatchCount += 1; },
    });
    assert.deepEqual(result, {
        status: "NOT_QUEUED",
        errorCode: "RAW_BOOKING_EVENT_TYPE_UNSUPPORTED",
    });
    assert.equal(dispatchCount, 0);
});
