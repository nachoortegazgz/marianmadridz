import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, '..', 'booking', 'bookingSaga.js'), 'utf8').replace(/\r\n/g, '\n');

test('BOOKING-DOUBLE-01 aborts saga when Wix flags a double-booked slot', () => {
  const guardStart = source.indexOf('function _checkDoubleBookingFlag(');
  const guardEnd = source.indexOf('// BLOCK 8 - GAP VALIDACION', guardStart);
  assert.ok(guardStart >= 0 && guardEnd > guardStart, 'double-booking guard must exist');

  const guard = source.slice(guardStart, guardEnd);
  assert.match(guard, /booking\.doubleBooked\s*===\s*true/);
  assert.match(guard, /throw createBookingError\(/, 'double-booking must abort the saga');
  assert.match(guard, /ERROR_CODES\.BOOKING_CREATION_FAILED/);

  const f1Start = source.indexOf('const bookingF1 = (resF1 && resF1.booking) || resF1;');
  const f1End = source.indexOf('let bookingF2 = null;', f1Start);
  assert.ok(f1Start >= 0 && f1End > f1Start, 'F1 creation block must exist');
  const f1 = source.slice(f1Start, f1End);
  assert.ok(f1.indexOf('createdBookings.push({') < f1.indexOf('_checkDoubleBookingFlag(bookingF1'),
    'F1 must be tracked before the guard can throw so compensation can cancel it');

  const f2Start = source.indexOf('bookingF2 = (resF2 && resF2.booking) || resF2;');
  const f2End = source.indexOf('return {', f2Start);

  assert.ok(f2Start >= 0 && f2End > f2Start, 'F2 creation block must exist');
  const f2 = source.slice(f2Start, f2End);
  assert.ok(f2.indexOf('createdBookings.push({') < f2.indexOf('_checkDoubleBookingFlag(bookingF2'),
    'F2 must be tracked before the guard can throw so compensation can cancel both phases');

  const confirmIndex = source.indexOf('_checkDoubleBookingFlag(confirmedBooking, "CONFIRM_" + booking.phase, traceId);');
  assert.ok(confirmIndex >= 0, 'confirmation result must also be checked for double booking');
  assert.match(source, /async function _compensateCreatedBookings\(/,
    'saga compensation must exist for created bookings');
});


test('COMPENSATION-QUEUE-01 producer matches cron query and lifecycle contract', () => {
  const cron = readFileSync(join(here, '..', 'crons.js'), 'utf8').replace(/\r\n/g, '\n');
  const producerStart = source.indexOf('await elevatedInsert(COMPENSACIONES_COL, {');
  const producerEnd = source.indexOf('\n                });', producerStart);
  assert.ok(producerStart >= 0 && producerEnd > producerStart, 'compensation producer must exist');
  const producer = source.slice(producerStart, producerEnd);
  assert.match(producer, /controlType:\s*CONTROL_TYPE\.COMPENSATION/);
  assert.match(producer, /status:\s*"PENDING"/);
  assert.match(producer, /attempts:\s*0/);
  assert.match(producer, /revision:\s*revisionForQueue/);
  assert.doesNotMatch(producer, /hasValidRevision/);
  assert.match(source, /_getNativeBookingById\(String\(bookingId\), traceId, "getBookingForCompensation"\)/);
  assert.match(source, /currentRevision\s*=\s*Number\(nativeBooking\?\.revision\)/);

  const jobStart = cron.indexOf('export async function runPendingCompensationsJob()');
  const jobEnd = cron.indexOf('// =============================================================================\n// CRON 4:', jobStart);
  assert.ok(jobStart >= 0 && jobEnd > jobStart, 'compensation consumer must exist');
  const job = cron.slice(jobStart, jobEnd);
  assert.match(job, /\.eq\("controlType",\s*CONTROL_TYPE\.COMPENSATION\)/);
  assert.match(job, /\.eq\("status",\s*status\)/);
  assert.match(job, /\.lt\("attempts",\s*MAX_COMPENSATION_ATTEMPTS\)/);
  assert.match(job, /status:\s*COMPENSATION_STATUS\.EXECUTED/);
  assert.match(job, /status:\s*payload\.status/);
  assert.match(job, /attempts,/);
  assert.match(cron, /CANCEL_BOOKING current native revision unavailable/);
  assert.match(cron, /_getNativeBookingById\(bookingId, traceId, "cron:getBookingForCompensation"\)/);
  assert.match(cron, /revision:\s*String\(currentRevision\)/);
  assert.doesNotMatch(cron, /Number\(payload\.revision\s*\|\|\s*comp\?\.revision\)/);
});


test("COMPENSATION-QUEUE-02 transaction intent failure cannot bypass durable queue attempt", () => {
  const compensationCatch = source.indexOf("} catch (cancelErr) {");
  const intentUpdate = source.indexOf("await updateBookingWriterIntent(", compensationCatch);
  const intentCatch = source.indexOf("} catch (intentError) {", intentUpdate);
  const queueInsert = source.indexOf("await elevatedInsert(COMPENSACIONES_COL, {", compensationCatch);
  assert.ok(compensationCatch >= 0);
  assert.ok(intentUpdate > compensationCatch);
  assert.ok(intentCatch > intentUpdate, "writer-intent persistence must be isolated as best-effort");
  assert.ok(queueInsert > intentCatch, "durable compensation queue must still be attempted after intent update failure");
});

test("COMPENSATION-QUEUE-03 pending compensation escalates transaction to REPAIR_REQUIRED", () => {
  const core = readFileSync(join(here, '..', 'booking', 'bookingCore.js'), 'utf8');
  assert.match(source, /const failures = \[\];/);
  assert.match(source, /failures\.push\(\{ phase: booking\.phase \|\| "UNKNOWN", bookingId: String\(bookingId\), queuePersisted: true \}\)/);
  assert.match(source, /error\.recoveryRequired = true/);
  assert.match(source, /_markTransactionRepairRequired\(/);
  assert.match(core, /status: "REPAIR_REQUIRED"/);
  assert.match(core, /TRANSACTION_REPAIR_REQUIRED/);
  assert.match(source, /replay\.state === "REPAIR_REQUIRED"/);
  assert.match(source, /if \(!retainSlotLocksForRepair\)/);
  assert.match(source, /retaining slot locks until lease expiry/);
});

test("COMPENSATION-QUEUE-04 compensation reads native revision through Bookings Reader V2", () => {
  const core = readFileSync(join(here, '..', 'booking', 'bookingCore.js'), 'utf8');
  const cron = readFileSync(join(here, '..', 'crons.js'), 'utf8');
  assert.match(core, /extendedBookings\.queryExtendedBookings/);
  assert.match(core, /filter:\s*\{\s*"booking\.id":\s*id\s*\}/);
  assert.match(core, /cursorPaging:\s*\{\s*limit:\s*2\s*\}/);
  assert.match(source, /_getNativeBookingById\(String\(bookingId\), traceId, "getBookingForCompensation"\)/);
  assert.match(cron, /_getNativeBookingById\(bookingId, traceId, "cron:getBookingForCompensation"\)/);
  assert.doesNotMatch(source, /bookings\.getBooking/);
  assert.match(cron, /const getBookingElevated = auth\.elevate\(bookings\.getBooking\)/);
  const compensationStart = cron.indexOf('if (kind === "CANCEL_BOOKING")');
  const compensationEnd = cron.indexOf('if (kind === "FISCAL_LEDGER" || kind === "RESYNC_LEDGER_ACCOUNTING")', compensationStart);
  assert.ok(compensationStart >= 0 && compensationEnd > compensationStart);
  const compensation = cron.slice(compensationStart, compensationEnd);
  assert.match(compensation, /_getNativeBookingById\(bookingId, traceId, "cron:getBookingForCompensation"\)/);
  assert.doesNotMatch(compensation, /getBookingElevated/);
});


test("COMPENSATION-QUEUE-05 transaction remains blocked until every phase is compensated or definitively not created", () => {
  const core = readFileSync(join(here, '..', 'booking', 'bookingCore.js'), 'utf8');
  const cron = readFileSync(join(here, '..', 'crons.js'), 'utf8');
  assert.match(core, /_markTransactionCompensatedIfSafe/);
  assert.match(core, /_safeTrim\(matchedPhase\?\.bookingId\) !== id/);
  assert.match(core, /\["COMPENSATED", "NOT_CREATED"\]/);
  assert.match(core, /status: "COMPENSATED"/);
  assert.match(core, /duplicateState\?\.status === "COMPENSATED"/);
  assert.match(core, /reopenedAfterCompensationAt/);
  assert.match(source, /_markPhaseNotCreatedForSlotUnavailable\(pairToken, "F2", timeoutErr, traceId\)/);
  assert.match(source, /writerErrorCode: code/);
  assert.match(source, /pairToken: _safeTrim\(pairToken\)/);
  assert.match(source, /replayAfterCompensation\?\.state === "COMPENSATED"/);
  assert.match(cron, /_reconcileBookingCompensationByBookingId\(/);
});
