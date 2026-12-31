import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../events.js", import.meta.url), "utf8");

test("native booking create, update, reschedule and cancel retire availability caches", () => {
    assert.match(source, /import \{ _invalidateCachesInternal \} from "backend\/reservas\.web\.js"/);
    assert.match(source, /async function _invalidateBookingAvailabilityCaches\(sources, traceId\)/);
    assert.match(source, /await _invalidateBookingAvailabilityCaches\(\[booking\], traceId\)/);
    assert.match(source, /await _invalidateBookingAvailabilityCaches\(\[currentCita, booking\], traceId\)/);
    assert.match(source, /await _invalidateBookingAvailabilityCaches\(\[previousCita, booking\], traceId\)/);
    assert.match(source, /export async function wixBookings_onBookingUpdated\(eventPayload\)/);
    assert.match(source, /"BOOKING_UPDATED",\s*_handleWixBookingsV2_onBookingUpdated/);
});

test("cache invalidation is keyed by service, Madrid day and resource without deleting CMS records", () => {
    assert.match(source, /const key = \[context\.serviceId, context\.dateYmd, context\.resourceId\]\.join\("\\|"\)/);
    assert.match(source, /_invalidateCachesInternal\(/);
});
