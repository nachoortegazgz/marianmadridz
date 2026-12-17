import test from "node:test";
import assert from "node:assert/strict";
import { captureRawBookingLifecycle } from "../exports/rawBookingLifecycle.js";
import { dispatchRawSourceBestEffort } from "../exports/rawSourceDispatch.js";

const BOOKING_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";

function event(overrides = {}) {
    return {
        metadata: { id: EVENT_ID, eventTime: "2026-12-17T10:15:30.000Z" },
        data: {
            booking: {
                _id: BOOKING_ID,
                revision: 7,
                status: "CANCELED",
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
                ...overrides,
            },
        },
    };
}

for (const [nativeType, rawType] of [
    ["BOOKING_CANCELED", "BOOKING_CANCELLED"],
    ["BOOKING_RESCHEDULED", "BOOKING_RESCHEDULED"],
]) {
    test("RAW Bookings lifecycle captures " + rawType + " using source event time and a PII-free whitelist", async () => {
        let captured = null;
        const result = await captureRawBookingLifecycle(event(), {
            eventType: nativeType,
            traceId: "trace-booking-lifecycle",
            dispatch: async (input) => {
                captured = input;
                return { status: "CAPTURED_LOCAL", eventId: input.eventId };
            },
        });

        assert.equal(result.status, "CAPTURED_LOCAL");
        assert.equal(captured.eventType, rawType);
        assert.equal(captured.sourceDomain, "bookings");
        assert.equal(captured.schemaVersion, "1.0.0");
        assert.equal(captured.occurredAt, "2026-12-17T10:15:30.000Z");
        assert.equal(captured.occurredAtSource, "source_event");
        assert.equal(captured.sourceRecordId, BOOKING_ID);
        assert.equal(captured.sourceRevision, "7");
        assert.deepEqual(Object.keys(captured.rawPayload).sort(), [
            "bookingId", "bookingStatus", "resourceId", "revision",
            "scheduleId", "serviceId", "slotEnd", "slotStart",
        ].sort());
        const serialized = JSON.stringify(captured);
        assert.equal(serialized.includes("PRIVATE"), false);
        assert.equal(serialized.includes("private@example.invalid"), false);
        assert.equal(serialized.includes("+34600000000"), false);
        assert.equal(serialized.includes("contactDetails"), false);
    });
}

test("RAW Bookings dispatch failure is returned as DISPATCH_FAILED and does not throw", async () => {
    const result = await captureRawBookingLifecycle(event(), {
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

test("RAW Bookings capture refuses to invent an event timestamp", async () => {
    let dispatchCount = 0;
    const source = event();
    delete source.metadata.eventTime;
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
