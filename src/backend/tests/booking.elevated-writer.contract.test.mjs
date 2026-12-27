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
    assert.match(saga, /async function _createBookingElevated\(booking, options, phase\)/);
    assert.match(saga, /createBookingElevated\(safeBooking, safeOptions\)/);
    assert.match(saga, /BOOKING_CREATION_TIMEOUT_MS/);
    assert.equal(saga.split("_createBookingElevated(").length - 1, 3,
        "one helper declaration and exactly two F1/F2 writer calls are expected");
    assert.doesNotMatch(saga, /_createBookingWithSelectiveElevation/);
    assert.doesNotMatch(saga, /bookings\.createBooking\(safeBooking, safeOptions\)/);
    assert.doesNotMatch(saga, /bookingBodyF[12]\.internalBusinessNote\s*=/, "booking creation must not request the separately permissioned internal note field");
});

test("Appointment notes remain in CitasF2 metadata without requesting the native Bookings internal-note permission", () => {
    const start = saga.indexOf("const writerIntentContext = {");
    const end = saga.indexOf("const txResult = await _initTransaction", start);
    assert.ok(start >= 0 && end > start, "writer intent context must be constructed before transaction initialization");
    const writerIntent = saga.slice(start, end);

    assert.doesNotMatch(saga, /internalBusinessNote/,
        "Bookings V2 create payload must not request the separately permissioned internal note field");
    assert.match(writerIntent, /appointmentNote: appointmentNote \|\| null/,
        "appointment note must remain in the durable writer intent");
    const f1Start = writerIntent.indexOf("F1:");
    const f2Start = writerIntent.indexOf("F2:", f1Start + 3);
    const f1MetaStart = writerIntent.indexOf("meta:", f1Start);
    const f2MetaStart = writerIntent.indexOf("meta:", f2Start);
    assert.ok(f1Start >= 0 && f2Start > f1Start, "both F1 and F2 intent projections must exist");
    assert.ok(writerIntent.slice(f1MetaStart, f2Start).includes("appointmentNote: appointmentNote || null"),
        "F1 projection metadata must retain the appointment note");
    assert.ok(writerIntent.slice(f2MetaStart).includes("appointmentNote: appointmentNote || null"),
        "F2 projection metadata must retain the appointment note");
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

test("Bookings V2 create writer disables participant notifications and SMS reminders", () => {
    const start = saga.indexOf("async function _createBookingElevated(");
    const end = saga.indexOf("\n// =============================================================================", start);
    const writer = saga.slice(start, end);
    const config = readFileSync(join(root, "src/backend/internalConfig.js"), "utf8");
    assert.match(config, /export const BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false;/);
    assert.match(writer, /BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED === true/);
    assert.match(writer, /phase === "F1"/);
    assert.doesNotMatch(writer, /isProductionDate|PRODUCTION_CUTOVER_DATE/);
    assert.match(writer, /notifyParticipants: notificationsEnabled/);
    assert.match(writer, /safeOptions\.sendSmsReminder = notificationsEnabled/);
    assert.match(writer, /: \{\};/);
});

test("Dual-booking compensation disables customer cancellation notifications", () => {
    const start = saga.indexOf("async function _compensateCreatedBookings(");
    const end = saga.indexOf("\nasync function ", start + 10);
    const compensation = saga.slice(start, end);
    assert.match(compensation, /cancelBookingElevated\(bookingId, \{[\s\S]*?notifyParticipants: false/);
});

test("Native reschedule disables participant notifications and SMS reminders", () => {
    const manager = readFileSync(join(root, "src/backend/citasManager.web.js"), "utf8");
    const start = manager.indexOf("async function _rescheduleBookingNative(");
    const end = manager.indexOf("\nfunction _selectDualCitas", start);
    const writer = manager.slice(start, end);
    assert.match(writer, /participantNotification:\s*\{\s*notifyParticipants: false/);
    assert.match(writer, /sendSmsReminder: false/);
});
