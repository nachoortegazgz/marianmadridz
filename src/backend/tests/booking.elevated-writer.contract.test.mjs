import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const saga = readFileSync(join(root, "src/backend/booking/bookingSaga.js"), "utf8");

test("Bookings V2 create writer uses one elevated SDK method for F1 and F2", () => {
    assert.match(saga, /const createBookingElevated = auth\.elevate\(bookings\.createBooking\);/);
    assert.match(saga, /async function _createBookingElevated\(booking, options\)/);
    assert.match(saga, /createBookingElevated\(safeBooking, safeOptions\)/);
    assert.match(saga, /BOOKING_CREATION_TIMEOUT_MS/);
    assert.equal(saga.split("_createBookingElevated(").length - 1, 3,
        "one helper declaration and exactly two F1/F2 writer calls are expected");
    assert.doesNotMatch(saga, /_createBookingWithSelectiveElevation/);
    assert.doesNotMatch(saga, /bookings\.createBooking\(safeBooking, safeOptions\)/);
});

test("Dual booking saga forwards the selected slot resource to authoritative staff revalidation", () => {
    const resolverCall = saga.match(/_resolveStaffForSlotInternal\(\{([\s\S]*?)\}\)/);
    assert.ok(resolverCall, "staff resolver call must exist");
    assert.match(
        resolverCall[1],
        /requestedResourceId:\s*_isGuidOrNull\(unsafePayload\?\.resourceId\)/,
        "the selected resourceId must be forwarded as requestedResourceId and revalidated by the backend"
    );
});
