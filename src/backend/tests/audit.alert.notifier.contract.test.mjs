import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const auditSource = readFileSync(new URL("../audit.js", import.meta.url), "utf8");
const cronSource = readFileSync(new URL("../crons.js", import.meta.url), "utf8");

test("operational alerts have one centralized, deduplicated writer", () => {
  assert.match(auditSource, /export async function notifyOperationalAlert/);
  assert.match(auditSource, /getItem as dalGet/);
  assert.match(auditSource, /dedupeKey: id/);
  assert.match(auditSource, /consistentRead: true/);
  assert.match(auditSource, /_summarizeAlertData\(data\)/);
  assert.match(auditSource, /normalizedLevel === "ERROR" \|\| normalizedLevel === "CRITICAL"/);
  assert.match(auditSource, /makeTraceId\("audit-error"\)/);
  assert.match(cronSource, /import \{ notifyOperationalAlert \} from "backend\/audit"/);
  assert.match(cronSource, /await notifyOperationalAlert\(\{/);
  const nightlyJob = cronSource.slice(
    cronSource.indexOf("export async function verifyNightlyZClosing"),
    cronSource.indexOf("// CRON 8: cleanAuditLogs"),
  );
  assert.doesNotMatch(nightlyJob, /dalInsert\(C,/);
});

test("audit entry points share one normalized event handler and persistence path", () => {
  assert.ok(auditSource.includes("async function _persistAuditRecord"));
  assert.ok(auditSource.includes("async function _logAuditEvent("));
  assert.ok(auditSource.includes("await _persistAuditRecord(record, timeoutLabel);"));
  assert.ok(auditSource.includes("return _logAuditEvent({ eventType, level, message, data, traceId, entityId, source });"));
  assert.ok(auditSource.includes('timeoutLabel: "audit_insert",'));
  assert.ok(auditSource.includes("timeoutAlerts: true,"));

  const publicEntries = auditSource.slice(auditSource.indexOf("export async function logAuditEvent("));
  assert.equal(publicEntries.includes("_normalizeLevel("), false);
  assert.equal(publicEntries.includes("_buildControlOperativoRecord("), false);
});


const { wixDataMock } = await import("./loader.mjs");
const auditModule = await import("backend/audit.js");

test("AUDIT-PERSIST-01 DAL write failure rejects with a typed recoverable error", async () => {
  wixDataMock._reset();
  const dalError = Object.assign(new Error("synthetic DAL failure"), { code: "SYNTHETIC_DAL_FAILURE" });
  wixDataMock._insertErrors.set("ControlOperativo", dalError);
  await assert.rejects(
    () => auditModule.logAuditEvent("QA_AUDIT", "INFO", "synthetic audit", {}, "trace-audit-failure"),
    (error) => error?.code === "AUDIT_PERSISTENCE_FAILED"
      && error?.cause === dalError
      && error?.traceId === "trace-audit-failure"
  );
  wixDataMock._reset();
});

test("AUDIT-DATA-01 cyclic audit payload rejects instead of becoming an empty/default object", async () => {
  wixDataMock._reset();
  const cyclic = {};
  cyclic.self = cyclic;
  await assert.rejects(
    () => auditModule.logAuditEvent("QA_AUDIT", "INFO", "synthetic cyclic audit", cyclic, "trace-audit-clone"),
    (error) => error?.code === "AUDIT_DATA_CLONE_FAILED"
  );
});


test("AUDIT-DATA-02 invalid primitive audit payload rejects instead of becoming an empty object", async () => {
  wixDataMock._reset();
  await assert.rejects(
    () => auditModule.logAuditEvent("QA_AUDIT", "INFO", "synthetic primitive audit", "not-an-object", "trace-audit-invalid"),
    (error) => error?.code === "AUDIT_DATA_INVALID"
  );
});


test("AUDIT-DATA-03 explicit null payload rejects instead of becoming an empty object", async () => {
  wixDataMock._reset();
  await assert.rejects(
    () => auditModule.logAuditEvent("QA_AUDIT", "INFO", "synthetic null audit", null, "trace-audit-null"),
    (error) => error?.code === "AUDIT_DATA_INVALID"
  );
});
