import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appendClockingCorrection,
  buildClockingDay,
  exportClockingReport,
  validateClockingRecord,
} from "backend/labor/clockingPolicy";

const base = {
  id: "clock-001",
  workerId: "staff-001",
  workDate: "2026-12-22",
  start: { date: "2026-12-22", time: "09:00" },
  end: { date: "2026-12-22", time: "18:00" },
  breaks: [{ start: { date: "2026-12-22", time: "14:00" }, end: { date: "2026-12-22", time: "15:00" } }],
};

test("CLOCK-01 validates Madrid workday and subtracts non-effective breaks", () => {
  const result = validateClockingRecord(base);
  assert.equal(result.timeZone, "Europe/Madrid");
  assert.equal(result.startAt, "2026-12-22T09:00+01:00");
  assert.equal(result.endAt, "2026-12-22T18:00+01:00");
  assert.equal(result.grossMinutes, 540);
  assert.equal(result.breakMinutes, 60);
  assert.equal(result.effectiveMinutes, 480);
  assert.equal(result.recordType, "ORIGINAL");
});

test("CLOCK-02 rejects invalid, mismatched and overlong work intervals", () => {
  assert.throws(() => validateClockingRecord({ ...base, workDate: "2026-12-21" }), { code: "CLOCKING_WORK_DATE_MISMATCH" });
  assert.throws(() => validateClockingRecord({ ...base, end: { date: "2026-12-22", time: "08:00" } }), { code: "CLOCKING_INTERVAL_INVALID" });
  assert.throws(() => validateClockingRecord({ ...base, end: { date: "2026-12-24", time: "09:00" } }), { code: "CLOCKING_END_DATE_INVALID" });
  assert.throws(() => validateClockingRecord({ ...base, start: { date: "2026-12-22", time: "25:00" } }), { code: "CLOCKING_TIME_INVALID" });
});

test("CLOCK-03 rejects nonexistent and ambiguous Madrid DST local times", () => {
  const springGap = {
    ...base,
    workDate: "2026-03-29",
    start: { date: "2026-03-29", time: "02:30" },
    end: { date: "2026-03-29", time: "04:00" },
    breaks: [],
  };
  const autumnOverlap = {
    ...base,
    workDate: "2026-10-25",
    start: { date: "2026-10-25", time: "02:30" },
    end: { date: "2026-10-25", time: "04:00" },
    breaks: [],
  };
  assert.throws(() => validateClockingRecord(springGap), { code: "CLOCKING_LOCAL_TIME_NONEXISTENT" });
  assert.throws(() => validateClockingRecord(autumnOverlap), { code: "CLOCKING_LOCAL_TIME_AMBIGUOUS" });
});

test("CLOCK-04 rejects overlapping or out-of-shift breaks", () => {
  const overlap = {
    ...base,
    breaks: [
      { start: { date: "2026-12-22", time: "12:00" }, end: { date: "2026-12-22", time: "13:00" } },
      { start: { date: "2026-12-22", time: "12:30" }, end: { date: "2026-12-22", time: "13:30" } },
    ],
  };
  const outside = {
    ...base,
    breaks: [{ start: { date: "2026-12-22", time: "08:00" }, end: { date: "2026-12-22", time: "08:30" } }],
  };
  assert.throws(() => validateClockingRecord(overlap), { code: "CLOCKING_BREAK_OVERLAP" });
  assert.throws(() => validateClockingRecord(outside), { code: "CLOCKING_BREAK_OUTSIDE_SHIFT" });
});

test("CLOCK-05 rejects biometric attributes at any depth", () => {
  assert.throws(() => validateClockingRecord({ ...base, biometricTemplate: "not-stored" }), { code: "CLOCKING_BIOMETRIC_DATA_FORBIDDEN" });
  assert.throws(() => validateClockingRecord({ ...base, metadata: { fingerprintHash: "x" } }), { code: "CLOCKING_BIOMETRIC_DATA_FORBIDDEN" });
  assert.throws(() => validateClockingRecord({ ...base, metadata: { faceEmbedding: "x" } }), { code: "CLOCKING_BIOMETRIC_DATA_FORBIDDEN" });
});

test("CLOCK-06 corrections append a new record and preserve the original", () => {
  const original = validateClockingRecord(base);
  const records = [original];
  const corrected = appendClockingCorrection(records, {
    id: "correction-001",
    previousRecordId: original.id,
    reason: "Ajuste documentado de salida",
    correctedBy: "manager-001",
    correctedAt: "2026-12-23T09:00:00Z",
    replacement: {
      ...base,
      id: "clock-001-corrected",
      end: { date: "2026-12-22", time: "17:30" },
    },
  });
  assert.equal(records.length, 1);
  assert.equal(records[0], original);
  assert.equal(corrected.length, 2);
  assert.equal(corrected[0], original);
  assert.equal(corrected[1].previousRecordId, "clock-001");
  assert.equal(corrected[1].replacement.effectiveMinutes, 450);
  assert.equal(corrected[1].correctedBy, "manager-001");
  const secondCorrection = appendClockingCorrection(corrected, {
    id: "correction-002",
    previousRecordId: "correction-001",
    reason: "Segunda rectificación documentada",
    correctedBy: "manager-002",
    correctedAt: "2026-12-24T09:00:00Z",
    replacement: {
      ...base,
      id: "clock-001-corrected-2",
      end: { date: "2026-12-22", time: "17:00" },
    },
  });
  assert.equal(secondCorrection.length, 3);
  assert.equal(secondCorrection[2].previousRecordId, "correction-001");
  assert.equal(secondCorrection[2].replacement.effectiveMinutes, 420);
});

test("CLOCK-07 corrections require complete audit metadata and existing predecessor", () => {
  const original = validateClockingRecord(base);
  const correction = {
    id: "correction-002",
    previousRecordId: original.id,
    reason: "Corrección",
    correctedBy: "manager-001",
    correctedAt: "2026-12-23T09:00:00Z",
    replacement: { ...base, id: "clock-002" },
  };
  assert.throws(() => appendClockingCorrection([original], { ...correction, reason: "" }), { code: "CLOCKING_CORRECTION_REASON_REQUIRED" });
  assert.throws(() => appendClockingCorrection([original], { ...correction, previousRecordId: "missing" }), { code: "CLOCKING_PREVIOUS_RECORD_NOT_FOUND" });
  assert.throws(() => appendClockingCorrection([original], { ...correction, correctedAt: "yesterday" }), { code: "CLOCKING_CORRECTED_AT_INVALID" });
});

test("CLOCK-08 JSON and CSV exports are deterministic and disclose four-year retention", () => {
  const original = validateClockingRecord(base);
  const json = exportClockingReport([original]);
  const parsed = JSON.parse(json);
  assert.equal(parsed.retentionYears, 4);
  assert.equal(parsed.timeZone, "Europe/Madrid");
  assert.equal(exportClockingReport([original]), json);
  const csv = exportClockingReport([original], { format: "csv" });
  assert.match(csv, /"retentionYears"/);
  assert.match(csv, /"4"$/);
  assert.match(csv, /"staff-001"/);
});


test("CLOCK-09 enforces CLOCK_IN, pause pairs and CLOCK_OUT transitions", () => {
  const events = [
    { type: "CLOCK_IN", local: { date: "2026-12-22", time: "09:00" } },
    { type: "PAUSE_START", local: { date: "2026-12-22", time: "13:00" } },
    { type: "PAUSE_END", local: { date: "2026-12-22", time: "14:00" } },
    { type: "CLOCK_OUT", local: { date: "2026-12-22", time: "18:00" } },
  ];
  const day = buildClockingDay(events, { id: "day-001", workerId: "staff-001" });
  assert.equal(day.grossMinutes, 540);
  assert.equal(day.pauseMinutes, 60);
  assert.equal(day.netWorkedMinutes, 480);
  assert.throws(() => buildClockingDay([
    events[0], events[2], events[3],
  ], { id: "day-002", workerId: "staff-001" }), { code: "CLOCKING_TRANSITION_INVALID" });
  assert.throws(() => buildClockingDay([
    events[0], { type: "CLOCK_IN", local: { date: "2026-12-22", time: "10:00" } }, events[3],
  ], { id: "day-003", workerId: "staff-001" }), { code: "CLOCKING_TRANSITION_INVALID" });
});

test("CLOCK-10 rejects incomplete, out-of-order and post-close daily events", () => {
  assert.throws(() => buildClockingDay([
    { type: "CLOCK_IN", local: { date: "2026-12-22", time: "09:00" } },
  ], { id: "day-004", workerId: "staff-001" }), { code: "CLOCKING_DAY_INCOMPLETE" });
  assert.throws(() => buildClockingDay([
    { type: "CLOCK_IN", local: { date: "2026-12-22", time: "09:00" } },
    { type: "CLOCK_OUT", local: { date: "2026-12-22", time: "18:00" } },
    { type: "PAUSE_START", local: { date: "2026-12-22", time: "18:30" } },
  ], { id: "day-005", workerId: "staff-001" }), { code: "CLOCKING_EVENT_AFTER_CLOCK_OUT" });
  assert.throws(() => buildClockingDay([
    { type: "CLOCK_IN", local: { date: "2026-12-22", time: "09:00" } },
    { type: "CLOCK_OUT", local: { date: "2026-12-22", time: "18:00" } },
    { type: "CLOCK_OUT", local: { date: "2026-12-22", time: "17:30" } },
  ], { id: "day-006", workerId: "staff-001" }), { code: "CLOCKING_EVENT_ORDER_INVALID" });
});

test("CLOCK-11 computes elapsed work across CET to CEST and CEST to CET changes", () => {
  const spring = buildClockingDay([
    { type: "CLOCK_IN", local: { date: "2026-03-28", time: "23:00" } },
    { type: "CLOCK_OUT", local: { date: "2026-03-29", time: "04:00" } },
  ], { id: "day-spring", workerId: "staff-001" });
  assert.equal(spring.netWorkedMinutes, 240);
  const autumn = buildClockingDay([
    { type: "CLOCK_IN", local: { date: "2026-10-24", time: "23:00" } },
    { type: "CLOCK_OUT", local: { date: "2026-10-25", time: "04:00" } },
  ], { id: "day-autumn", workerId: "staff-001" });
  assert.equal(autumn.netWorkedMinutes, 360);
});

test("CLOCK-12 neutralizes spreadsheet formulas in CSV fields", () => {
  const csv = exportClockingReport([{
    id: "csv-001",
    recordType: "ORIGINAL",
    workerId: "=HYPERLINK(\"https://evil.example\",\"x\")",
    workDate: "2026-12-22",
    startAt: "+cmd",
    endAt: "-1+1",
    breakMinutes: 0,
    effectiveMinutes: 60,
  }], { format: "csv" });
  assert.match(csv, /"'=HYPERLINK/);
  assert.ok(csv.includes(String.fromCharCode(34,39) + "+cmd" + String.fromCharCode(34)));
  assert.ok(csv.includes(String.fromCharCode(34,39) + "-1+1" + String.fromCharCode(34)));
});
