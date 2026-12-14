import test from "node:test";
import assert from "node:assert/strict";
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

test("orders producer writes versioned, minimized order envelope", async () => {
  const h = harness();
  const result = await captureEcomOrderCore(event, h.deps);
  assert.equal(result.status, "CAPTURED_LOCAL");
  assert.equal(h.events[0].sourceDomain, "orders");
  assert.equal(h.events[0].eventType, "ECOM_ORDER_CREATED");
  assert.equal(h.events[0].schemaVersion, "1.0.0");
  assert.deepEqual(Object.keys(h.events[0].rawPayload).sort(), [
    "currency", "fulfillmentStatus", "lineCount", "orderId", "orderNumber",
    "paymentStatus", "subtotalMinor", "taxMinor", "totalMinor", "traceId", "webhookEventId",
  ].sort());
  assert.equal(h.events[0].rawPayload.totalMinor, 1210);
});

test("payments producer is separate and requires confirmed payment", async () => {
  const h = harness();
  const result = await captureEcomPaymentCore(event, {}, h.deps);
  assert.equal(result.status, "CAPTURED_LOCAL");
  assert.equal(h.events[0].sourceDomain, "payments");
  assert.equal(h.events[0].sourceCollection, "OrderTransactions");
  assert.equal(h.events[0].eventType, "ECOM_PAYMENT_UPDATED");
  assert.equal(h.events[0].rawPayload.amountMinor, 1210);
  assert.equal(h.events[0].rawPayload.transactionId, "order-001:wix-event-001");
  const noPay = await captureEcomPaymentCore({ ...event, data: { order: { ...event.data.order, paymentStatus: "PENDING" } } }, {}, h.deps);
  assert.equal(noPay.status, "NOT_QUEUED");
  assert.equal(h.events.length, 1);
});

test("refund producer emits only newly persisted refunds and sanitizes reason", async () => {
  const h = harness();
  await captureEcomRefundsCore(event, { completedRefunds: [{
    refundId: "refund-1", refundAmount: "2.10", transactionId: "REFUND-order-001-refund-1",
    reason: "customer requested refund",
  }] }, h.deps);
  assert.equal(h.events[0].sourceDomain, "refunds");
  assert.equal(h.events[0].sourceCollection, "OrderRefunds");
  assert.equal(h.events[0].eventType, "ECOM_REFUND_COMPLETED");
  assert.equal(h.events[0].rawPayload.reason, "CUSTOMER_REQUESTED_REFUND");
  assert.deepEqual(Object.keys(h.events[0].rawPayload).sort(), [
    "amountMinor", "currency", "orderId", "reason", "refundId", "refundStatus", "traceId", "transactionId",
  ].sort());
});

test("all producer cores preserve disabled capture and swallow sync/async writer failures", async () => {
  const inputs = [
    () => captureEcomOrderCore(event, { writeEvent: async () => ({ status: "NOT_QUEUED" }) }),
    () => captureEcomPaymentCore(event, {}, { writeEvent: () => { throw new Error("sync"); }, log: { warn() {} } }),
    () => captureEcomRefundsCore(event, { completedRefunds: [{ refundId: "refund-2", refundAmount: 1 }] }, {
      writeEvent: async () => { throw new Error("async"); }, log: { warn() {} },
    }),
  ];
  const results = await Promise.all(inputs.map(fn => fn()));
  assert.equal(results[0].status, "NOT_QUEUED");
  assert.equal(results[1].status, "DISPATCH_FAILED");
  assert.equal(results[2][0].status, "DISPATCH_FAILED");
});
