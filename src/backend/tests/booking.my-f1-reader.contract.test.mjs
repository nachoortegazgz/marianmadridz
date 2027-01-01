import test from "node:test";
import assert from "node:assert/strict";

const { mocks } = await import("./loader.mjs");
const { getMyF1Bookings } = await import("backend/citasManager.web.js");

const COLLECTION = "CitasF2";
const MEMBER_ID = "member-f1-owner-001";
const CONTACT_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_MEMBER_ID = "member-f1-other-002";
const OTHER_CONTACT_ID = "33333333-3333-4333-8333-333333333333";

function booking(id, bookingType, owner = {}) {
    const memberId = owner.memberId ?? MEMBER_ID;
    const contactId = owner.contactId ?? CONTACT_ID;
    return {
        _id: id,
        bookingId: id,
        bookingType,
        bookingStatus: "CONFIRMED",
        serviceId: "service-" + id,
        slotStart: "2027-01-15T10:00:00.000Z",
        slotEnd: "2027-01-15T11:00:00.000Z",
        dateYmd: "2027-01-15",
        totalAmount: 45,
        memberId,
        contactId,
        contactDetails: { memberId, contactId, email: "private@example.test" },
        pairToken: "internal-pair-token",
        traceId: "internal-trace-id",
        meta: { bookingType, internalFlag: true },
        resourceId: "44444444-4444-4444-8444-444444444444",
    };
}

function reset(member = {
    _id: MEMBER_ID,
    contactId: CONTACT_ID,
    status: "APPROVED",
}) {
    mocks.wixData._reset();
    mocks.members._current = member;
    mocks.members._error = null;
}

test("getMyF1Bookings returns only SIMPLE and DUAL_F1 for the authenticated member", async () => {
    reset();
    mocks.wixData._seed(COLLECTION, [
        booking("booking-simple", "SIMPLE"),
        booking("booking-f1", "DUAL_F1"),
        booking("booking-f2", "DUAL_F2"),
        booking("booking-other", "SIMPLE", {
            memberId: OTHER_MEMBER_ID,
            contactId: OTHER_CONTACT_ID,
        }),
        // A matching contact ID must not override a conflicting member ID.
        booking("booking-conflicting-owner", "SIMPLE", {
            memberId: OTHER_MEMBER_ID,
            contactId: CONTACT_ID,
        }),
    ]);

    const result = await getMyF1Bookings();
    assert.ok(Array.isArray(result));
    assert.deepEqual(
        result.map((item) => item.bookingId).sort(),
        ["booking-f1", "booking-simple"]
    );
    assert.deepEqual(
        result.map((item) => item.bookingType).sort(),
        ["DUAL_F1", "SIMPLE"]
    );
    for (const item of result) {
        assert.equal(Object.hasOwn(item, "contactDetails"), false);
        assert.equal(Object.hasOwn(item, "pairToken"), false);
        assert.equal(Object.hasOwn(item, "traceId"), false);
        assert.equal(Object.hasOwn(item, "resourceId"), false);
        assert.equal(Object.hasOwn(item, "meta"), false);
    }
});

test("getMyF1Bookings returns an empty array when the member has no bookings", async () => {
    reset();
    mocks.wixData._seed(COLLECTION, [
        booking("booking-other", "SIMPLE", {
            memberId: OTHER_MEMBER_ID,
            contactId: OTHER_CONTACT_ID,
        }),
    ]);

    assert.deepEqual(await getMyF1Bookings(), []);
});

test("getMyF1Bookings rejects calls without an authenticated member session", async () => {
    reset(null);
    const result = await getMyF1Bookings();
    assert.equal(result?.status, "ERROR");
    assert.equal(result?.error?.code, "AUTH_REQUIRED");
    assert.equal(result?.data, null);
});
