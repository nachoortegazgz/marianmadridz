import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dispatchRawSourceBestEffort } from "../exports/rawSourceDispatch.js";
import { resolveTpvSaleOccurredAt } from "../tpv/rawTpvTimestamp.js";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("TPV occurrence timestamp resolver rejects missing and invalid source time without fallback", () => {
  assert.equal(resolveTpvSaleOccurredAt(undefined), null);
  assert.equal(resolveTpvSaleOccurredAt(null), null);
  assert.equal(resolveTpvSaleOccurredAt(""), null);
  assert.equal(resolveTpvSaleOccurredAt("not-a-date"), null);
  assert.equal(resolveTpvSaleOccurredAt("2026-12-14"), null);
  assert.equal(resolveTpvSaleOccurredAt(new Date("invalid")), null);
  assert.equal(resolveTpvSaleOccurredAt("2026-12-14T22:30:00.123+01:00"), "2026-12-14T21:30:00.123Z");
  assert.equal(resolveTpvSaleOccurredAt(new Date("2026-12-14T21:30:00.123Z")), "2026-12-14T21:30:00.123Z");
});

test("TPV producer dispatches only a new fully paid confirmed native order", async () => {
  const source = await read("../tpv/tpvVentas.web.js");
  assert.match(source, /export async function registrarVentaCore\(input = \{\}, deps = \{\}\)/);
  assert.match(source, /async \(input = \{\}\) => registrarVentaCore\(input\)/);
  assert.match(source, /saved\.status === "CONFIRMADA"[\s\S]*?saved\.requiresReconciliation !== true[\s\S]*?saved\.orderId[\s\S]*?success\?\.status === "SUCCESS"/);
  assert.match(source, /paymentSummary\.paymentPersisted === true && paymentSummary\.ledgerPersisted === true/);
  assert.match(source, /eventId = "evt_tpv_" \+ txId/);
  assert.match(source, /eventType: "TPV_SALE_COMPLETED"/);
  assert.match(source, /sourceSystem: "MARIAN_TPV"/);
  assert.match(source, /sourceDomain: "tpv"/);
  assert.match(source, /sourceCollection: "TransaccionesTPV"/);
  assert.match(source, /const occurredAt = resolveTpvSaleOccurredAt\(saved\.createdAt\)/);
  assert.match(source, /if \(occurredAt\) \{[\s\S]*?occurredAt,[\s\S]*?\} else \{[\s\S]*?TPV_SOURCE_TIMESTAMP_INVALID/);
  assert.doesNotMatch(source, /saved\.createdAt \|\| Date\.now\(\)/);
  for (const field of ["transaccionId", "nativeOrderId", "cajaSessionId", "lineCount", "subtotalMinor", "taxMinor", "totalMinor", "paymentMethod", "status", "traceId"]) {
    assert.match(source, new RegExp("\\b" + field + "\\s*:"));
  }
  const payloadAt = source.indexOf("const rawPayload = {", source.indexOf("const success = await saleSuccessEnvelope"));
  const payloadEnd = source.indexOf("};", payloadAt);
  const payload = source.slice(payloadAt, payloadEnd);
  assert.doesNotMatch(payload, /email|phone|contactId|operatorId|memberId|taxId|legalName|customer/i);
  assert.match(source, /return resumeExistingSale\([\s\S]*?replayed: true/);
  assert.match(source, /status === "CONFIRMADA"/);
  assert.match(source, /return salePendingEnvelope\(saved/);
});

test("booking producer emits only after a completed new saga and excludes replay/uncertain paths", async () => {
  const saga = await read("../booking/bookingSaga.js");
  const web = await read("../citasManager.web.js");
  assert.match(saga, /export async function executeBookingSaga\(unsafePayload, deps = \{\}\)/);
  assert.match(web, /executeBookingSaga\(normalizedPayload\)/);
  assert.doesNotMatch(web, /executeBookingSaga\(normalizedPayload,\s*[^)]/);
  assert.match(saga, /if \(replay\.state === "COMPLETED"\) \{[\s\S]*?idempotent: true[\s\S]*?return \{/);
  assert.match(saga, /if \(txResult && txResult\.success && txResult\.isNew === false\)[\s\S]*?idempotent: true[\s\S]*?return \{/);
  assert.match(saga, /const completeResult = await _completeTransaction\([\s\S]*?if \(!completeResult \|\| !completeResult\.ok\)[\s\S]*?status: "ERROR"/);
  assert.match(saga, /const successResult = \{ status: "SUCCESS", data: finalResult, error: null \}/);
  assert.match(saga, /sourceSystem: "WIX_BOOKINGS_V2"/);
  assert.match(saga, /sourceDomain: "bookings"/);
  assert.match(saga, /eventType: finalResult\.isDual \? "BOOKING_DUAL_CREATED" : "BOOKING_CREATED"/);
  assert.match(saga, /sourceCollection: "Bookings"/);
  assert.doesNotMatch(saga, /sourceCollection: finalResult\.isDual \? "CitasF2"/);
  for (const field of ["bookingId", "f1BookingId", "f2BookingId", "citaF2Id", "serviceId", "staffResourceId", "slotStart", "slotEnd", "bookingMode", "status", "traceId"]) {
    assert.match(saga, new RegExp("\\b" + field + "\\s*:"));
  }
  const payloadAt = saga.indexOf("const rawPayload = {", saga.indexOf("const successResult"));
  const payloadEnd = saga.indexOf("};", payloadAt);
  const payload = saga.slice(payloadAt, payloadEnd);
  assert.doesNotMatch(payload, /email|phone|contactDetails|memberId|contactId|displayName|firstName|lastName/i);
});

test("RAW dispatcher reports DISPATCH_FAILED for synchronous and asynchronous writer failures without throwing", async () => {
  for (const writeEvent of [
    () => { throw Object.assign(new Error("sync"), { code: "SYNC_FAILURE" }); },
    async () => { throw Object.assign(new Error("async"), { code: "ASYNC_FAILURE" }); },
  ]) {
    const result = await dispatchRawSourceBestEffort(
      { traceId: "e12-contract", eventId: "evt-e12" },
      { writeEvent, log: { warn() {} } }
    );
    assert.equal(result.status, "DISPATCH_FAILED");
  }
});

test("RAW disabled response is preserved as NOT_QUEUED", async () => {
  const result = await dispatchRawSourceBestEffort(
    { traceId: "e12-disabled", eventId: "evt-disabled" },
    { writeEvent: async () => ({ status: "NOT_QUEUED", errorCode: "RAW_CAPTURE_DISABLED" }), log: { warn() {} } }
  );
  assert.equal(result.status, "NOT_QUEUED");
});
