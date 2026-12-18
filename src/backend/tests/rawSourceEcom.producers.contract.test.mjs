import test from "node:test";
import assert from "node:assert/strict";
import { writeRawSourceEvent } from "../exports/rawSourceWriter.js";
import { buildRawSourceEventKey } from "../rawSource/rawEnvelope.js";
import {
  captureEcomOrderCore,
  captureEcomPaymentCore,
  captureEcomRefundsCore,
} from "../exports/rawSourceEcomProducers.js";

const event = {
  metadata: { id: "wix-event-001", createdDate: "2026-12-14T20:00:00.000Z" },
  data: { order: {
    id: "order-001", number: "1001", currency: "EUR", paymentStatus: "PAID",
    fulfillmentStatus: "FULFILLED", priceSummary: {
      subtotal: { amount: "10.00" }, tax: { amount: "2.10" }, total: { amount: "12.10" },
    }, lineItems: [{ id: "line-1" }],
  } },
};

function harness() {
  const events = [];
  return { events, deps: {
    writeEvent: async (record) => { events.push(record); return { status: "CAPTURED_LOCAL" }; },
    log: { warn() {} },
  } };
}

test("orders producer preserves the complete source event and masks prohibited PII", async () => {
  const source = { ...event, data: { ...event.data, order: {
    ...event.data.order, email: "private@example.test", lineItems: [{ id: "line-1", quantity: 2 }],
    paymentDetails: { cardNumber: "4111111111111111", cvv: "123" },
  } } };
  const h = harness();
  const result = await captureEcomOrderCore(source, h.deps);
  assert.equal(result.status, "CAPTURED_LOCAL");
  assert.equal(h.events[0].sourceDomain, "orders");
  assert.equal(h.events[0].eventType, "ORDER_CREATED");
  assert.equal(h.events[0].schemaVersion, "1.0.0");
  assert.deepEqual(h.events[0].rawPayload, {
    ...source, data: { ...source.data, order: {
      ...source.data.order, email: "[REDACTED]",
      paymentDetails: { cardNumber: "[REDACTED]", cvv: "[REDACTED]" },
    } },
  });
  assert.equal(h.events[0].rawPayload.data.order.lineItems[0].quantity, 2);
  assert.equal(h.events[0].occurredAt, "2026-12-14T20:00:00.000Z");
  assert.equal(h.events[0].occurredAtSource, "source_event");
  assert.equal(source.data.order.email, "private@example.test", "source event is not mutated");
});

test("payment-status producer preserves every native order payment transition, including pending", async () => {
  const h = harness();
  const result = await captureEcomPaymentCore(event, h.deps);
  assert.equal(result.status, "CAPTURED_LOCAL");
  assert.equal(h.events[0].sourceDomain, "payments");
  assert.equal(h.events[0].sourceCollection, "Orders");
  assert.equal(h.events[0].eventType, "ORDER_PAYMENT_STATUS_UPDATED");
  assert.equal(h.events[0].eventId, event.metadata.id);
  assert.equal(h.events[0].sourceRecordId, event.data.order.id);
  assert.deepEqual(h.events[0].rawPayload, event);
  assert.equal(h.events[0].occurredAtSource, "source_event");

  const pendingEvent = {
    ...event,
    metadata: { ...event.metadata, id: "wix-event-pending" },
    data: { order: { ...event.data.order, paymentStatus: "PENDING" } },
  };
  const pending = await captureEcomPaymentCore(pendingEvent, h.deps);
  assert.equal(pending.status, "CAPTURED_LOCAL");
  assert.equal(h.events.length, 2);
  assert.equal(h.events[1].eventId, "wix-event-pending");
  assert.equal(h.events[1].rawPayload.data.order.paymentStatus, "PENDING");
});

test("order cancellation is preserved as its own native event before any payment inference", async () => {
  const h = harness();
  const canceledEvent = {
    ...event,
    metadata: { ...event.metadata, id: "wix-event-canceled" },
    data: { order: { ...event.data.order, status: "CANCELED", paymentStatus: "PENDING" } },
  };
  const result = await captureEcomOrderCore(canceledEvent, {
    ...h.deps,
    eventType: "ORDER_CANCELED",
  });
  assert.equal(result.status, "CAPTURED_LOCAL");
  assert.equal(h.events[0].eventId, "wix-event-canceled");
  assert.equal(h.events[0].eventType, "ORDER_CANCELED");
  assert.equal(h.events[0].sourceDomain, "orders");
  assert.equal(h.events[0].rawPayload.data.order.status, "CANCELED");
});

test("official eventTime takes precedence over mutable order timestamps", async () => {
  const h = harness();
  const eventTime = "2026-12-16T08:30:00.000Z";
  await captureEcomOrderCore({
    ...event,
    eventTime,
    data: { order: { ...event.data.order, createdDate: "2026-12-10T09:00:00.000Z" } },
  }, h.deps);
  assert.equal(h.events[0].occurredAt, eventTime);
});

test("refund producer preserves both original event and resolved refund record", async () => {
  const h = harness();
  const refund = {
    refundId: "refund-1", refundAmount: "2.10", transactionId: "REFUND-order-001-refund-1",
    reason: "customer requested refund", createdDate: "2026-12-15T10:00:00Z",
    paymentDetails: { cardNumber: "4111111111111111" },
  };
  await captureEcomRefundsCore(event, { completedRefunds: [refund], ...h.deps });
  assert.equal(h.events[0].sourceDomain, "refunds");
  assert.equal(h.events[0].sourceCollection, "OrderRefunds");
  assert.equal(h.events[0].eventType, "ECOM_REFUND_COMPLETED");
  assert.deepEqual(h.events[0].rawPayload.sourceEvent, event);
  assert.deepEqual(h.events[0].rawPayload.completedRefund, {
    ...refund, paymentDetails: { cardNumber: "[REDACTED]" },
  });
  assert.equal(h.events[0].occurredAt, "2026-12-14T20:00:00.000Z");
});

test("source timestamp is retained exactly and missing occurrence time fails closed", async () => {
  const sourceTimestamp = "2026-12-14T22:30:00.123+01:00";
  const h = harness();
  await captureEcomOrderCore({
    metadata: { id: "wix-event-offset", createdDate: sourceTimestamp },
    data: { order: { id: "order-offset", paymentStatus: "PAID" } },
  }, h.deps);
  assert.equal(h.events[0].occurredAt, sourceTimestamp);
  assert.equal(h.events[0].occurredAtSource, "source_event");

  const missing = harness();
  const result = await captureEcomOrderCore({
    metadata: { id: "wix-event-no-date" },
    data: { order: { id: "order-no-date" } },
  }, missing.deps);
  assert.equal(result.errorCode, "ECOM_EVENT_TIMESTAMP_INVALID");
  assert.equal(missing.events.length, 0, "missing source time must never be replaced by worker time");
});
test("uses the source record timestamp when the Wix event envelope has no timestamp", async () => {
  const h = harness();
  await captureEcomOrderCore({
    metadata: { id: "wix-event-record-date" },
    data: { order: { id: "order-record-date", createdDate: "2026-12-10T09:15:00+01:00" } },
  }, h.deps);
  assert.equal(h.events[0].occurredAt, "2026-12-10T09:15:00+01:00");
  assert.equal(h.events[0].occurredAtSource, "source_record_created_at");
});

test("changed order events prefer the source updatedDate over original createdDate", async () => {
  const h = harness();
  await captureEcomOrderCore({
    metadata: { id: "wix-event-order-updated" },
    data: { order: {
      id: "order-updated",
      createdDate: "2026-12-01T08:00:00.000Z",
      updatedDate: "2026-12-16T12:30:00.000Z",
    } },
  }, { ...h.deps, eventType: "ORDER_UPDATED" });
  assert.equal(h.events[0].occurredAt, "2026-12-16T12:30:00.000Z");
  assert.equal(h.events[0].occurredAtSource, "source_record_updated_at");
});

test("invalid source timestamp is rejected instead of silently replaced by worker time", async () => {
  const h = harness();
  const result = await captureEcomOrderCore({
    metadata: { id: "wix-event-bad-date", createdDate: "not-a-date" },
    data: { order: { id: "order-bad-date" } },
  }, h.deps);
  assert.equal(result.errorCode, "ECOM_EVENT_TIMESTAMP_INVALID");
  assert.equal(h.events.length, 0);
});

test("all producer cores preserve disabled capture and swallow sync/async writer failures", async () => {
  const inputs = [
    () => captureEcomOrderCore(event, { writeEvent: async () => ({ status: "NOT_QUEUED" }) }),
    () => captureEcomPaymentCore(event, { writeEvent: () => { throw new Error("sync"); }, log: { warn() {} } }),
    () => captureEcomRefundsCore(event, { completedRefunds: [{ refundId: "refund-2", refundAmount: 1 }],
      writeEvent: async () => { throw new Error("async"); }, log: { warn() {} },
    }),
  ];
  const results = await Promise.all(inputs.map(fn => fn()));
  assert.equal(results[0].status, "NOT_QUEUED");
  assert.equal(results[1].status, "DISPATCH_FAILED");
  assert.equal(results[2][0].status, "DISPATCH_FAILED");
});

test("orders updated producer preserves the native source event type", async () => {
  const h = harness();
  const result = await captureEcomOrderCore(event, { ...h.deps, eventType: "ORDER_UPDATED" });
  assert.equal(result.status, "CAPTURED_LOCAL");
  assert.equal(h.events[0].eventType, "ORDER_UPDATED");
});

test("capture disabled is preserved in orders, payments and refunds domains", async () => {
  const disabled = { writeEvent: async () => ({ status: "NOT_QUEUED", errorCode: "RAW_CAPTURE_DISABLED" }) };
  const results = await Promise.all([
    captureEcomOrderCore(event, disabled),
    captureEcomPaymentCore(event, disabled),
    captureEcomRefundsCore(event, { completedRefunds: [{
      refundId: "refund-disabled", refundAmount: "1.00",
    }], ...disabled }),
  ]);
  assert.equal(results[0].status, "NOT_QUEUED");
  assert.equal(results[1].status, "NOT_QUEUED");
  assert.equal(results[2][0].status, "NOT_QUEUED");
});

test("Wix eCommerce capture is invoked only inside the acquired event-claim callback", async () => {
  const source = await (await import("node:fs/promises")).readFile(
    new URL("../events.js", import.meta.url), "utf8"
  );
  const claimStart = source.indexOf("async function _runClaimedWixEvent");
  const claimEnd = source.indexOf("\n// Wix Velo's documented module prefix", claimStart);
  const claimBody = source.slice(claimStart, claimEnd);
  assert.match(claimBody, /return runWithWebhookEventClaim\([\s\S]*?handler:\s*async\s*\(\)\s*=>/);
  const handlerAt = claimBody.indexOf("const result = await handler(eventPayload)");
  const orderCaptureAt = claimBody.indexOf("captureEcomOrderCore(eventPayload");
  const paymentCaptureAt = claimBody.indexOf("captureEcomPaymentCore(eventPayload");
  const refundCaptureAt = claimBody.indexOf("captureEcomRefundsCore(eventPayload");
  assert.ok(orderCaptureAt >= 0 && orderCaptureAt < handlerAt, "orders must be captured before business handling");
  assert.ok(paymentCaptureAt >= 0 && paymentCaptureAt < handlerAt, "payment status must be captured before business handling");
  assert.ok(refundCaptureAt > handlerAt, "resolved transaction snapshots remain post-handler");
  assert.match(claimBody, /\["ORDER_CREATED",\s*"ORDER_UPDATED",\s*"ORDER_CANCELED"\]/);
  assert.match(claimBody, /captureNonBlocking/);
});

test("authorized capture uses the real envelope writer and reserves three distinct approved domains", async () => {
  const reserved = [];
  const adapters = {
    resolveCaptureContext: async (input) => {
      assert.equal(Object.hasOwn(input, "environment"), false);
      return { authorized: true, environment: "synthetic-qa" };
    },
    outbox: {
      reserveEvent: async (record) => {
        reserved.push(record);
        return { created: true, item: record };
      },
    },
  };
  const writeEvent = (record) => writeRawSourceEvent(record, adapters);
  const eventWithPii = {
    ...event,
    data: { ...event.data, order: { ...event.data.order, email: "private@example.test" } },
  };
  await captureEcomOrderCore(eventWithPii, { writeEvent });
  await captureEcomPaymentCore(event, { writeEvent });
  await captureEcomRefundsCore(event, {
    completedRefunds: [{ refundId: "refund-writer-1", refundAmount: "2.10", reason: "customer request" }],
    writeEvent,
  });

  assert.equal(reserved.length, 3);
  assert.deepEqual(reserved.map((record) => record.sourceDomain), ["orders", "payments", "refunds"]);
  assert.deepEqual(reserved.map((record) => JSON.parse(record.serialized).sourceCollection), ["Orders", "Orders", "OrderRefunds"]);
  for (const record of reserved) {
    const envelope = JSON.parse(record.serialized);
    assert.equal(envelope.schemaVersion, "1.0.0");
    assert.equal(envelope.sourceSystem, "WIX_ECOMMERCE");
    assert.equal(envelope.sourceDomain, record.sourceDomain);
    assert.equal(envelope.environment, "synthetic-qa");
    assert.equal(envelope.occurredAtSource, "source_event");
    assert.equal(record.eventKey, buildRawSourceEventKey({
      sourceSystem: "WIX_ECOMMERCE",
      sourceDomain: record.sourceDomain,
      eventId: envelope.eventId,
    }));
    assert.equal(record.status, "PENDING");
  }
  assert.equal(JSON.parse(reserved[0].serialized).rawPayload.data.order.email, "[REDACTED]");
  assert.equal(JSON.parse(reserved[1].serialized).eventType, "ORDER_PAYMENT_STATUS_UPDATED");
  assert.deepEqual(JSON.parse(reserved[1].serialized).rawPayload, event);
  assert.deepEqual(JSON.parse(reserved[2].serialized).rawPayload.completedRefund, {
    refundId: "refund-writer-1", refundAmount: "2.10", reason: "customer request",
  });
});

test("real writer adapter keeps all three eCommerce domains NOT_QUEUED when capture authorization is disabled", async () => {
  let reservations = 0;
  const adapters = {
    resolveCaptureContext: async () => ({ authorized: false, errorCode: "RAW_CAPTURE_DISABLED" }),
    outbox: { reserveEvent: async () => { reservations++; return { created: true }; } },
  };
  const writeEvent = (record) => writeRawSourceEvent(record, adapters);
  const results = await Promise.all([
    captureEcomOrderCore(event, { writeEvent }),
    captureEcomPaymentCore(event, { writeEvent }),
    captureEcomRefundsCore(event, {
      completedRefunds: [{ refundId: "refund-disabled-writer", refundAmount: "1.00" }],
      writeEvent,
    }),
  ]);
  assert.equal(results[0].status, "NOT_QUEUED");
  assert.equal(results[1].status, "NOT_QUEUED");
  assert.equal(results[2][0].status, "NOT_QUEUED");
  assert.equal(reservations, 0);
});


test("payments and refunds fail closed when no source occurrence timestamp exists", async () => {
  const missingEvent = {
    metadata: { id: "wix-event-no-occurrence" },
    data: { order: { id: "order-no-occurrence", paymentStatus: "PAID" } },
  };
  const paymentHarness = harness();
  const payment = await captureEcomPaymentCore(missingEvent, paymentHarness.deps);
  assert.equal(payment.errorCode, "ECOM_EVENT_TIMESTAMP_INVALID");
  assert.equal(paymentHarness.events.length, 0);

  const refundHarness = harness();
  const refunds = await captureEcomRefundsCore(missingEvent, {
    completedRefunds: [{ refundId: "refund-without-source-time", refundAmount: "1.00" }],
    ...refundHarness.deps,
  });
  assert.equal(refunds[0].errorCode, "ECOM_EVENT_TIMESTAMP_INVALID");
  assert.equal(refundHarness.events.length, 0);
});
