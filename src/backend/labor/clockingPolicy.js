const TIME_ZONE = "Europe/Madrid";
const DAY_MS = 24 * 60 * 60 * 1000;
const BIOMETRIC_KEY = /(?:biometr|fingerprint|facial|face(?:id|template|vector|embedding)|iris|retina|voice(?:print|id|vector|embedding)|palm(?:print|geometry)|gait|vein|keystroke)/i;

function fail(code) {
  const error = new Error(code);
  error.code = code;
  throw error;
}

function assertNoBiometricFields(value, path = "$") {
  if (!value || typeof value !== "object") return;
  for (const [key, nested] of Object.entries(value)) {
    if (BIOMETRIC_KEY.test(key)) fail("CLOCKING_BIOMETRIC_DATA_FORBIDDEN");
    assertNoBiometricFields(nested, path + "." + key);
  }
}

function parseDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    fail("CLOCKING_DATE_INVALID");
  }
  const [year, month, day] = date.split("-").map(Number);
  const epoch = Date.UTC(year, month - 1, day);
  if (new Date(epoch).toISOString().slice(0, 10) !== date) fail("CLOCKING_DATE_INVALID");
  return epoch;
}

function parseTime(time) {
  if (typeof time !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    fail("CLOCKING_TIME_INVALID");
  }
  const [hour, minute] = time.split(":").map(Number);
  return { hour, minute };
}

function zonedParts(epochMs, timeZone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(epochMs));
  const result = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)]));
  return result;
}

function offsetMinutesAt(epochMs, timeZone) {
  const parts = zonedParts(epochMs, timeZone);
  const localAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return (localAsUtc - Math.floor(epochMs / 60_000) * 60_000) / 60_000;
}

function sameWallTime(parts, date, time) {
  const [year, month, day] = date.split("-").map(Number);
  const { hour, minute } = parseTime(time);
  return parts.year === year && parts.month === month && parts.day === day &&
    parts.hour === hour && parts.minute === minute;
}

function toInstant(local, timeZone = TIME_ZONE) {
  if (!local || typeof local !== "object" || Array.isArray(local)) fail("CLOCKING_LOCAL_DATETIME_REQUIRED");
  const wall = parseDate(local.date);
  const { hour, minute } = parseTime(local.time);
  const wallEpoch = wall + hour * 3_600_000 + minute * 60_000;
  const samples = [-36, -12, 0, 12, 36].map((hours) => wallEpoch + hours * 3_600_000);
  const offsets = new Set(samples.map((sample) => offsetMinutesAt(sample, timeZone)));
  const matches = [];
  for (const offset of offsets) {
    const candidate = wallEpoch - offset * 60_000;
    if (sameWallTime(zonedParts(candidate, timeZone), local.date, local.time)) matches.push(candidate);
  }
  const unique = [...new Set(matches)].sort((a, b) => a - b);
  if (unique.length === 0) fail("CLOCKING_LOCAL_TIME_NONEXISTENT");
  if (unique.length > 1) fail("CLOCKING_LOCAL_TIME_AMBIGUOUS");
  return unique[0];
}

function offsetText(epochMs, timeZone = TIME_ZONE) {
  const offset = offsetMinutesAt(epochMs, timeZone);
  const sign = offset >= 0 ? "+" : "-";
  const absolute = Math.abs(offset);
  return sign + String(Math.floor(absolute / 60)).padStart(2, "0") + ":" + String(absolute % 60).padStart(2, "0");
}

function localIso(local, epochMs, timeZone = TIME_ZONE) {
  return local.date + "T" + local.time + offsetText(epochMs, timeZone);
}

function requiredText(value, code, maxLength = 200) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) fail(code);
  return value.trim();
}

export function validateClockingRecord(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("CLOCKING_RECORD_INVALID");
  assertNoBiometricFields(input);
  const id = requiredText(input.id, "CLOCKING_RECORD_ID_REQUIRED", 128);
  const workerId = requiredText(input.workerId, "CLOCKING_WORKER_ID_REQUIRED", 128);
  if (input.timeZone !== undefined && input.timeZone !== TIME_ZONE) fail("CLOCKING_TIME_ZONE_INVALID");
  const workDate = input.workDate;
  parseDate(workDate);
  if (!input.start || input.start.date !== workDate) fail("CLOCKING_WORK_DATE_MISMATCH");
  const startMs = toInstant(input.start);
  const endMs = toInstant(input.end);
  const endDay = parseDate(input.end.date);
  if (endDay < parseDate(workDate) || endDay - parseDate(workDate) > DAY_MS) fail("CLOCKING_END_DATE_INVALID");
  if (endMs <= startMs || endMs - startMs > DAY_MS) fail("CLOCKING_INTERVAL_INVALID");

  const breaksInput = input.breaks === undefined ? [] : input.breaks;
  if (!Array.isArray(breaksInput)) fail("CLOCKING_BREAKS_INVALID");
  const breaks = breaksInput.map((item) => {
    if (!item || typeof item !== "object") fail("CLOCKING_BREAK_INVALID");
    const breakStart = toInstant(item.start);
    const breakEnd = toInstant(item.end);
    if (breakEnd <= breakStart || breakStart < startMs || breakEnd > endMs) fail("CLOCKING_BREAK_OUTSIDE_SHIFT");
    return {
      startAt: localIso(item.start, breakStart),
      endAt: localIso(item.end, breakEnd),
      startMs: breakStart,
      endMs: breakEnd,
      minutes: (breakEnd - breakStart) / 60_000,
    };
  }).sort((a, b) => a.startMs - b.startMs);

  for (let index = 1; index < breaks.length; index += 1) {
    if (breaks[index].startMs < breaks[index - 1].endMs) fail("CLOCKING_BREAK_OVERLAP");
  }

  const grossMinutes = (endMs - startMs) / 60_000;
  const breakMinutes = breaks.reduce((sum, item) => sum + item.minutes, 0);
  return Object.freeze({
    id,
    recordType: "ORIGINAL",
    workerId,
    workDate,
    timeZone: TIME_ZONE,
    startAt: localIso(input.start, startMs),
    endAt: localIso(input.end, endMs),
    breaks: Object.freeze(breaks.map(({ startAt, endAt, minutes }) => Object.freeze({ startAt, endAt, minutes }))),
    grossMinutes,
    breakMinutes,
    effectiveMinutes: grossMinutes - breakMinutes,
  });
}

function isIsoDateTime(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  try { parseDate(value.slice(0, 10)); } catch { return false; }
  return !Number.isNaN(Date.parse(value));
}

export function appendClockingCorrection(records, correction) {
  if (!Array.isArray(records) || !correction || typeof correction !== "object") fail("CLOCKING_CORRECTION_INVALID");
  assertNoBiometricFields(correction);
  const id = requiredText(correction.id, "CLOCKING_CORRECTION_ID_REQUIRED", 128);
  const previousRecordId = requiredText(correction.previousRecordId, "CLOCKING_PREVIOUS_RECORD_REQUIRED", 128);
  const reason = requiredText(correction.reason, "CLOCKING_CORRECTION_REASON_REQUIRED", 1000);
  const correctedBy = requiredText(correction.correctedBy, "CLOCKING_CORRECTED_BY_REQUIRED", 128);
  if (!isIsoDateTime(correction.correctedAt)) fail("CLOCKING_CORRECTED_AT_INVALID");
  if (records.some((record) => record?.id === id)) fail("CLOCKING_RECORD_ID_DUPLICATE");
  const previous = records.find((record) => record?.id === previousRecordId);
  if (!previous) fail("CLOCKING_PREVIOUS_RECORD_NOT_FOUND");
  const previousWorkday = previous.recordType === "CORRECTION" ? previous.replacement : previous;
  const replacement = validateClockingRecord(correction.replacement);
  if (records.some((record) => record?.id === replacement.id) || replacement.id === id) fail("CLOCKING_RECORD_ID_DUPLICATE");
  if (replacement.workerId !== previousWorkday.workerId || replacement.workDate !== previousWorkday.workDate) {
    fail("CLOCKING_CORRECTION_IDENTITY_MISMATCH");
  }
  const appended = Object.freeze({
    id,
    recordType: "CORRECTION",
    previousRecordId,
    reason,
    correctedBy,
    correctedAt: correction.correctedAt,
    replacement,
  });
  return Object.freeze([...records, appended]);
}

function csvCell(value) {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[\s]*[=+\-@]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function exportClockingReport(records, { format = "json" } = {}) {
  if (!Array.isArray(records)) fail("CLOCKING_EXPORT_RECORDS_INVALID");
  assertNoBiometricFields(records);
  if (format === "json") {
    return JSON.stringify({ schemaVersion: "1.0", timeZone: TIME_ZONE, retentionYears: 4, records }, null, 2);
  }
  if (format !== "csv") fail("CLOCKING_EXPORT_FORMAT_INVALID");
  const columns = [
    "id", "recordType", "workerId", "workDate", "startAt", "endAt",
    "breakMinutes", "effectiveMinutes", "previousRecordId", "reason",
    "correctedBy", "correctedAt", "retentionYears",
  ];
  const rows = records.map((record) => {
    const source = record?.recordType === "CORRECTION" ? record.replacement : record;
    return [
      record?.id,
      record?.recordType ?? "ORIGINAL",
      source?.workerId,
      source?.workDate,
      source?.startAt,
      source?.endAt,
      source?.breakMinutes,
      source?.effectiveMinutes,
      record?.previousRecordId,
      record?.reason,
      record?.correctedBy,
      record?.correctedAt,
      4,
    ].map(csvCell).join(",");
  });
  return [columns.map(csvCell).join(","), ...rows].join("\r\n");
}

export const CLOCKING_POLICY = Object.freeze({ timeZone: TIME_ZONE, retentionYears: 4 });


/** Build one append-only local workday from an ordered event stream. */
export function buildClockingDay(events, { id, workerId } = {}) {
  if (!Array.isArray(events) || events.length === 0) fail("CLOCKING_EVENTS_REQUIRED");
  const recordId = requiredText(id, "CLOCKING_RECORD_ID_REQUIRED", 128);
  const staffId = requiredText(workerId, "CLOCKING_WORKER_ID_REQUIRED", 128);
  assertNoBiometricFields(events);
  let state = "OFF";
  let clockIn = null;
  let clockOut = null;
  let pauseStart = null;
  let pauseMinutes = 0;
  let previousMs = null;
  const normalized = [];
  const workDate = events[0]?.local?.date;
  parseDate(workDate);
  for (const event of events) {
    if (!event || typeof event !== "object" || !event.local || event.local.date < workDate) {
      fail("CLOCKING_EVENT_INVALID");
    }
    const type = event.type;
    const instant = toInstant(event.local);
    if (previousMs !== null && instant <= previousMs) fail("CLOCKING_EVENT_ORDER_INVALID");
    if (instant - toInstant({ date: workDate, time: "00:00" }) > 48 * 60 * 60 * 1000) {
      fail("CLOCKING_EVENT_DATE_OUT_OF_RANGE");
    }
    if (type === "CLOCK_IN") {
      if (state !== "OFF" || normalized.length !== 0 || event.local.date !== workDate) fail("CLOCKING_TRANSITION_INVALID");
      clockIn = instant;
      state = "WORKING";
    } else if (type === "PAUSE_START") {
      if (state !== "WORKING") fail("CLOCKING_TRANSITION_INVALID");
      pauseStart = instant;
      state = "PAUSED";
    } else if (type === "PAUSE_END") {
      if (state !== "PAUSED" || pauseStart === null) fail("CLOCKING_TRANSITION_INVALID");
      pauseMinutes += (instant - pauseStart) / 60_000;
      pauseStart = null;
      state = "WORKING";
    } else if (type === "CLOCK_OUT") {
      if (state !== "WORKING" || clockIn === null) fail("CLOCKING_TRANSITION_INVALID");
      clockOut = instant;
      state = "CLOSED";
    } else {
      fail("CLOCKING_EVENT_TYPE_INVALID");
    }
    normalized.push(Object.freeze({
      type,
      at: localIso(event.local, instant),
    }));
    previousMs = instant;
    if (state === "CLOSED" && event !== events[events.length - 1]) fail("CLOCKING_EVENT_AFTER_CLOCK_OUT");
  }
  if (state !== "CLOSED" || clockIn === null || clockOut === null) fail("CLOCKING_DAY_INCOMPLETE");
  const grossMinutes = (clockOut - clockIn) / 60_000;
  const netWorkedMinutes = grossMinutes - pauseMinutes;
  if (!Number.isSafeInteger(grossMinutes) || !Number.isSafeInteger(pauseMinutes) ||
      !Number.isSafeInteger(netWorkedMinutes) || netWorkedMinutes < 0 || grossMinutes > 24 * 60) {
    fail("CLOCKING_INTERVAL_INVALID");
  }
  return Object.freeze({
    id: recordId,
    recordType: "DAILY",
    workerId: staffId,
    workDate,
    timeZone: TIME_ZONE,
    events: Object.freeze(normalized),
    grossMinutes,
    pauseMinutes,
    netWorkedMinutes,
  });
}
