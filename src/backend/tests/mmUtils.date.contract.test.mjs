import test from "node:test";
import assert from "node:assert/strict";
import { _normalizeLocalIsoStr, _readDate, getUtcDateFromMadridLocal, getMadridDateYmd, isDateYmd } from "public/mmUtils";

test("DATE-CALENDAR-01 rejects impossible calendar dates and accepts leap day", () => {
  assert.equal(isDateYmd("2025-02-29"), false);
  assert.equal(_normalizeLocalIsoStr("2025-02-29T12:00:00"), "");
  assert.equal(_readDate("2025-02-29"), null);
  assert.equal(_normalizeLocalIsoStr("2026-01-01T24:00:00"), "");
  assert.equal(_normalizeLocalIsoStr("2026-01-01T10:60:00"), "");
  assert.equal(_normalizeLocalIsoStr("2026-01-01T10:30:60"), "");
  assert.equal(isDateYmd("2024-02-29"), true);
  assert.equal(_readDate("2024-02-29"), "2024-02-29");
});

test("DATE-DST-01 rejects nonexistent Europe/Madrid spring wall-clock times", () => {
  assert.equal(getUtcDateFromMadridLocal("2026-03-29T02:30:00"), null);
});

test("DATE-DST-02 rejects ambiguous Europe/Madrid autumn wall-clock times", () => {
  assert.equal(getUtcDateFromMadridLocal("2026-10-25T02:30:00"), null);
});

test("DATE-OFFSET-01 explicit offset must resolve to the same Madrid wall-clock time", () => {
  const instant = getUtcDateFromMadridLocal("2026-03-29T03:30:00+02:00");
  assert.ok(instant instanceof Date);
  assert.equal(instant.toISOString(), "2026-03-29T01:30:00.000Z");
  assert.equal(getMadridDateYmd(instant), "2026-03-29");
  assert.equal(getUtcDateFromMadridLocal("2026-03-29T02:30:00+01:00"), null);
});

test("DATE-BOUNDARY-01 midnight and year boundary preserve Madrid calendar intent", () => {
  assert.equal(_normalizeLocalIsoStr("2026-01-01T00:00:00"), "2026-01-01T00:00:00");
  assert.equal(_readDate("2026-12-31"), "2026-12-31");
  const instant = getUtcDateFromMadridLocal("2026-12-31T23:30:00");
  assert.ok(instant instanceof Date);
  assert.equal(getMadridDateYmd(instant), "2026-12-31");
});
