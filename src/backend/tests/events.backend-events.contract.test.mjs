import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const source = await readFile(
  fileURLToPath(new URL("../events.js", import.meta.url)),
  "utf8"
);

test("EVENTS-VELO-01 consumes Wix-managed event objects without raw webhook verification", () => {
  assert.match(source, /function _readWixBackendEvent\(event, expectedEventType\)/);
  assert.match(source, /WIX_EVENT_OBJECT_REQUIRED/);
  assert.doesNotMatch(source, /webhooks\.process/);
  assert.doesNotMatch(source, /createClient/);
  assert.doesNotMatch(source, /_verifyAndDecodeWebhook/);
  assert.doesNotMatch(source, /rawBody/);
});

test("EVENTS-VELO-02 uses the exact Velo Bookings V2 event handler names", () => {
  assert.match(source, /export async function wixBookings_onBookingCreated/);
  assert.match(source, /export async function wixBookingsV2_onBookingConfirmed/);
  assert.match(source, /export async function wixBookings_onBookingRescheduled/);
  assert.match(source, /export async function wixBookingsV2_onBookingCanceled/);
  assert.doesNotMatch(source, /export async function wixBookingsV2_onBookingCreated/);
  assert.doesNotMatch(source, /export async function wixBookingsV2_onBookingRescheduled/);
});

test("EVENTS-VELO-03 refunds use stable order payment-status and order-updated events", () => {
  assert.match(source, /export async function wixEcom_onOrderPaymentStatusUpdated/);
  assert.match(source, /export async function wixEcom_onOrderUpdated/);
  assert.match(source, /PARTIALLY_REFUNDED/);
  assert.match(source, /FULLY_REFUNDED/);
  assert.match(source, /listTransactionsForSingleOrderElevated/);
  assert.match(source, /resolveCompletedRefunds\(orderTransactionsRecord\)/);
  assert.match(source, /pendingRefundTransactions: hasPendingRefundTransactions/);
  assert.doesNotMatch(source, /export async function wixEcom_onOrderRefunded/);
  assert.doesNotMatch(source, /export async function wixEcom_onOrderTransactionsUpdated/);
});

test("EVENTS-REFUND-01 preserves refund replay recovery and marks only after RAW capture", () => {
  const paymentStart = source.indexOf("async function _handleWixEcom_onOrderPaymentStatusUpdated");
  const orderUpdatedStart = source.indexOf("async function _handleWixEcom_onOrderUpdated");
  const wrapperStart = source.indexOf("async function _runClaimedWixEvent");
  const wrapperEnd = source.indexOf("\n// Wix Velo's documented module prefix", wrapperStart);
  const paymentHandler = source.slice(paymentStart, orderUpdatedStart);
  const orderUpdatedHandler = source.slice(orderUpdatedStart, wrapperStart);
  const wrapper = source.slice(wrapperStart, wrapperEnd);
  assert.match(paymentHandler, /isEventProcessed\(eventId, "ORDER_PAYMENT_STATUS_UPDATED"\)/);
  assert.match(paymentHandler, /processOrderRefundTransactions\(/);
  assert.match(orderUpdatedHandler, /isEventProcessed\(eventId, "ORDER_UPDATED"\)/);
  assert.match(orderUpdatedHandler, /processOrderRefundTransactions\(/);
  assert.match(wrapper, /captureEcomRefundsCore\(eventPayload, \{ completedRefunds: result\.completedRefunds \}\)/);
  assert.ok(wrapper.indexOf("captureEcomRefundsCore") < wrapper.indexOf("markEventAsProcessed"));
  assert.match(wrapper, /markEventAsProcessed\(eventId, eventType, traceId/);
  assert.doesNotMatch(source, /markEventAsProcessed\(eventId, "ORDER_REFUND_STATUS_UPDATED"/);
  assert.doesNotMatch(source, /markEventAsProcessed\(eventId, "ORDER_REFUND_ORDER_UPDATED"/);
});

test("EVENTS-VELO-04 avoids direct re-exports unsupported in the reserved events.js file", () => {
  assert.doesNotMatch(
    source,
    /^\s*export\s*\{[^}]+\}\s*from\s*["'][^"']+["'];?\s*$/m,
    "events.js must export local wrapper functions, not directly re-export imported functions"
  );
});


test("EVENTS-MONEY-01 booking and refund projections use strict decimal and minor-unit readers", () => {
  assert.match(source, /parseFiniteNumber\(intent\?\.totalAmount\)/);
  assert.match(source, /toMinorUnitsExact\(Math\.abs\(originalAmountValue\), 2, true\)/);
  assert.doesNotMatch(source, /validTotalAmountType|Number\(rawTotalAmount\)/);
});


test("EVENTS-RAW-01 captures every native Bookings lifecycle transition without using the CMS marker as a capture skip", () => {
  const claimStart = source.indexOf("async function _runClaimedWixEvent");
  const claimEnd = source.indexOf("\n// Wix Velo's documented module prefix", claimStart);
  const claimBody = source.slice(claimStart, claimEnd);
  assert.match(claimBody, /"BOOKING_CREATED"/);
  assert.match(claimBody, /"BOOKING_CONFIRMED"/);
  assert.match(claimBody, /"BOOKING_RESCHEDULED"/);
  assert.match(claimBody, /"BOOKING_CANCELED"/);
  assert.match(claimBody, /captureRawBookingLifecycle\(eventPayload, \{ eventType, traceId \}\)/);
  assert.doesNotMatch(claimBody, /bookingEventWasProcessed/);
});

test("EVENTS-RAW-02 retries an event claim when an authorized synthetic capture is not reserved", () => {
  const claimStart = source.indexOf("async function _runClaimedWixEvent");
  const claimEnd = source.indexOf("\n// Wix Velo's documented module prefix", claimStart);
  const claimBody = source.slice(claimStart, claimEnd);
  assert.match(claimBody, /CAPTURE_NON_RETRYABLE_CODES/);
  assert.match(claimBody, /RAW_BOOKING_SOURCE_METADATA_INVALID/);
  assert.match(claimBody, /RAW_SOURCE_EVENT_CAPTURE_RETRY_REQUIRED/);
  assert.match(claimBody, /RAW_SOURCE_CAPTURE_MODE === "qa_synthetic_local"/);
  assert.match(claimBody, /CAPTURED_LOCAL/);
  assert.match(claimBody, /DELIVERED_RECEIPT_UNCONFIRMED/);
});


test("EVENTS-REFUND-02 captures completed sibling refunds before retrying pending PSP events", () => {
  const start = source.indexOf("async function processOrderRefundTransactions(");
  const end = source.indexOf("\nasync function processCompletedEcommerceRefund(", start);
  const processor = source.slice(start, end);
  assert.match(processor, /completedRefunds: sourceRefunds/);
  assert.match(processor, /pendingRefundTransactions: hasPendingRefundTransactions/);
  const wrapperStart = source.indexOf("async function _runClaimedWixEvent");
  const wrapperEnd = source.indexOf("\n// Wix Velo's documented module prefix", wrapperStart);
  const wrapper = source.slice(wrapperStart, wrapperEnd);
  const paymentCaptureIndex = wrapper.indexOf("captureEcomPaymentCore(eventPayload)");
  const handlerIndex = wrapper.indexOf("const result = await handler(eventPayload)");
  const refundCaptureIndex = wrapper.indexOf("captureEcomRefundsCore(eventPayload");
  const pendingRetryIndex = wrapper.indexOf("if (result?.pendingRefundTransactions === true)");
  const markerIndex = wrapper.indexOf("markEventAsProcessed(eventId, eventType");
  assert.ok(paymentCaptureIndex >= 0 && paymentCaptureIndex < handlerIndex,
    "the native order payment event must be captured before refund processing");
  assert.ok(refundCaptureIndex > handlerIndex && refundCaptureIndex < pendingRetryIndex,
    "completed refund facts must be captured before the event claim is released for retry");
  assert.ok(pendingRetryIndex < markerIndex,
    "a pending provider transaction must not receive a completed event marker");
});
