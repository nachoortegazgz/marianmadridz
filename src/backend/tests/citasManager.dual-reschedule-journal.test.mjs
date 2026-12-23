import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../citasManager.web.js", import.meta.url), "utf8");

test("CM-DRJ-01 stable journal identity is built before live availability revalidation", () => {
    const identityAt = source.indexOf("buildDualRescheduleJournalIdentity({");
    const revalidationAt = source.indexOf("const validation = await _revalidateDualInputSlots(", identityAt);
    assert.ok(identityAt >= 0);
    assert.ok(revalidationAt > identityAt);
    assert.match(source, /status === DUAL_RESCHEDULE_STATUS\.COMPLETED && journal\.payload\?\.result/);
});

test("CM-DRJ-02 journal transitions bracket both native writer calls", () => {
    assert.match(source, /status: DUAL_RESCHEDULE_STATUS\.F1_IN_PROGRESS/);
    assert.match(source, /status: DUAL_RESCHEDULE_STATUS\.F1_DONE/);
    assert.match(source, /status: DUAL_RESCHEDULE_STATUS\.F2_IN_PROGRESS/);
    assert.match(source, /status: DUAL_RESCHEDULE_STATUS\.F2_DONE/);
    assert.match(source, /status: DUAL_RESCHEDULE_STATUS\.CMS_PROJECTED/);
    assert.match(source, /status: DUAL_RESCHEDULE_STATUS\.COMPLETED/);
});

test("CM-DRJ-03 a nonterminal replay fails closed and does not blindly repeat a native writer", () => {
    assert.match(source, /already has a journal and requires reconciliation before retry/);
    assert.match(source, /NONTERMINAL_JOURNAL_REENTRY_REQUIRES_READER_RECONCILIATION/);
    assert.match(source, /F2_NATIVE_RESULT_UNCERTAIN_NO_AUTOMATIC_ROLLBACK/);
    assert.doesNotMatch(source, /_rescheduleBookingNative\(\s*\{\s*\.\.\.f1Cita,\s*revision:\s*liveF1Revision/);
});

test("CM-DRJ-04 dual reschedule locks original and target intervals in canonical order", () => {
    const start = source.indexOf("export const rescheduleDualBookings");
    const nextExport = source.indexOf("\\nexport const ", start + 20);
    const end = nextExport >= 0 ? nextExport : source.length;
    assert.ok(start >= 0 && end > start);
    const handler = source.slice(start, end);

    assert.match(handler, /const lockCandidates = \[/);
    assert.match(handler, /originalF1Slot\.serviceId/);
    assert.match(handler, /originalF2Slot\.serviceId/);
    assert.match(handler, /slotF1Input\.localStartDate/);
    assert.match(handler, /dualF2Slot\.localStartDate/);
    assert.match(handler, /Array\.from\(lockServiceByKey\.keys\(\)\)\.sort\(\)/);
    assert.match(handler, /_lockSlotKeyOrFail\(\s*key,\s*lockOwnerId,\s*300000/);
    assert.match(handler, /lockHeartbeat = _startLockHeartbeat\(/);
    assert.match(handler, /lockTokens: acquiredLockTokens/);
    assert.match(handler, /lockVersions: acquiredLockVersions/);
    assert.match(handler, /lockHeartbeat\.assertHealthy\(\)/);
    assert.match(handler, /for \(let i = acquiredLockKeys\.length - 1; i >= 0; i -= 1\)/);
    assert.match(handler, /expectedVersion: acquiredLockVersions\[lockKey\]/);
    assert.match(handler, /expectedLockToken: acquiredLockTokens\[lockKey\]/);
    assert.match(handler, /monitor\.stop\(\);[\s\S]*await monitor\.wait;[\s\S]*_unlockSlotKey\(lockKey, lockOwnerId/);
});

test("CM-DRJ-05 CMS projection is idempotent and rejects unexpected slot changes", () => {
    assert.match(source, /CITA_SLOT_CHANGED_OUTSIDE_RESCHEDULE_OPERATION/);
    assert.match(source, /projection\?\.reason === "NO_CHANGE" && alreadyProjected/);
    assert.match(source, /CMS projection of the rescheduled booking failed/);
});


test("CM-DUAL-PAIR-01 single booking reschedule rejects any F1/F2 phase", () => {
    const start = source.indexOf("export const rescheduleExistingBooking");
    const end = source.indexOf("export const rescheduleDualBookings", start);
    assert.ok(start >= 0 && end > start);
    const handler = source.slice(start, end);
    assert.match(handler, /DUAL_BOOKING_REQUIRES_PAIRED_RESCHEDULE/);
    assert.match(handler, /cita\?\.\[FIELD_PAIR_TOKEN\] \|\| _getCitaMeta\(cita\)\?\.pairToken/);
});

test("CM-DUAL-PAIR-02 dual reschedule requires exactly two linked phases and one shared resource", () => {
    const start = source.indexOf("export const rescheduleDualBookings");
    const handler = source.slice(start);
    assert.match(handler, /matched\.length !== 2/);
    assert.match(handler, /f1BookingId === f2BookingId/);
    assert.match(handler, /f1ResourceId !== f2ResourceId/);
    assert.match(handler, /DUAL_RESCHEDULE_IDENTITY_INVALID/);
});
