import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isProductionDate } from "backend/internalConfig";

test("EXTERNAL-EFFECTS-01 cutover uses Europe/Madrid local date", () => {
  assert.equal(isProductionDate(new Date("2026-12-31T22:59:59.999Z")), false);
  assert.equal(isProductionDate(new Date("2026-12-31T23:00:00.000Z")), true);
  assert.equal(isProductionDate(new Date("2027-01-01T12:00:00.000Z")), true);
  assert.equal(isProductionDate(new Date("invalid")), false);
});

test("BOOKING-NOTIFICATIONS-01 only F1 enables notifications after cutover", async () => {
  const source = await readFile(new URL("../booking/bookingSaga.js", import.meta.url), "utf8");
  const start = source.indexOf("async function _createBookingElevated(");
  const end = source.indexOf("// =============================================================================", start + 40);
  assert.ok(start >= 0 && end > start);
  const writer = source.slice(start, end);
  const config = await readFile(new URL("../internalConfig.js", import.meta.url), "utf8");
  assert.match(config, /export const BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false;/);
  assert.match(writer, /BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED === true/);
  assert.match(writer, /phase === "F1"/);
  assert.match(writer, /isProductionDate\(\)/);
  assert.match(writer, /notifyParticipants: notificationsEnabled/);
  assert.match(writer, /safeOptions\.sendSmsReminder = notificationsEnabled/);
  assert.match(source, /bookingBodyF1,[\s\S]{0,80}"F1"/);
  assert.match(source, /bookingBodyF2,[\s\S]{0,80}"F2"/);
});
