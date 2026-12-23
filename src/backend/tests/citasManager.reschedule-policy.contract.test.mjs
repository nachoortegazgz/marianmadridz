import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../citasManager.web.js", import.meta.url), "utf8");
const config = await readFile(new URL("../bookingPolicyConfig.js", import.meta.url), "utf8");

test("Bookings custom reschedule preserves 24-hour policy when native F1/F2 reschedule is disabled", () => {
    assert.match(config, /BOOKING_RESCHEDULE_NOTICE_MINUTES = 1440/);
    assert.match(source, /noticeMs < BOOKING_RESCHEDULE_NOTICE_MINUTES \* 60 \* 1000/);
    assert.match(source, /RESCHEDULE_NOTICE_WINDOW_NOT_MET/);
    assert.match(source, /ignoreReschedulePolicy: true/);
    assert.match(source, /Never set skipAvailabilityValidation/);
    assert.match(source, /_forceStaffInPristineSlot/);
    assert.match(source, /_assertPristineSlotIdContract/);
});
