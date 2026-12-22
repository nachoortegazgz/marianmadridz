import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appendClockingCorrection,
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
