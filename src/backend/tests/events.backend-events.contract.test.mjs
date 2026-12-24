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

test("EVENTS-VELO-03 refunds use stable Wix order events and authoritative Order Transactions", () => {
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

test("EVENTS-REFUND-01 preserves refund replay recovery and does not mark pending transactions complete", () => {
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
  assert.match(wrapper, /const result = await handler\(eventPayload\)/);
  assert.match(wrapper, /if \(result\?\.pendingRefundTransactions === true\)/);
  assert.ok(wrapper.indexOf("pendingRefundTransactions === true") < wrapper.indexOf("markEventAsProcessed"));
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

test("EVENTS-LEGACY-RAW-01 webhook handlers have no parallel RAW capture or outbox side effects", () => {
  assert.doesNotMatch(source, /RawSourceOutbox|RAW_SOURCE_OUTBOX|dispatchRawSource|captureEcom|captureRawBookingLifecycle|RAW_SOURCE_EVENT_CAPTURE/);
  assert.match(source, /const result = await handler\(eventPayload\)/);
  assert.match(source, /markEventAsProcessed\(eventId, eventType, traceId/);
});

test("EVENTS-TPV-01 routes TPV native orders away from online fiscal handlers", () => {
  const resolverStart = source.indexOf("async function _resolveVerifiedOrderChannel");
  const resolverEnd = source.indexOf("\nasync function _routeNonWebOrderToManualReview", resolverStart);
  const resolver = source.slice(resolverStart, resolverEnd);
  assert.ok(resolver.includes("channelInfo?.externalOrderId"));
  assert.ok(resolver.includes('channelType: "TPV"'));
  assert.ok(source.includes('if (sourceChannelType !== "WEB")'));
  assert.ok(source.includes("_routeNonWebOrderToManualReview("));
  assert.ok(source.includes("export async function wixEcom_onOrderPaymentStatusUpdated"));
  assert.ok(source.includes("export async function wixEcom_onOrderUpdated"));
  assert.ok(!source.includes("export async function wixEcom_onOrderApproved"));
  assert.ok(!source.includes("export async function wixEcom_onOrderTransactionsUpdated"));
});


test("EVENTS-VELO-05 normalizes documented native Wix eCommerce order payload shapes only", () => {
  assert.match(source, /function _getNativeWixOrder\\(event\\)/);
  assert.match(source, /\\[event\\?\\.data\\?\\.order, event\\?\\.entity, event\\?\\.order\\]/);
  assert.match(source, /const order = _getNativeWixOrder\\(event\\) \\|\\| \\{\\};/);
  assert.match(source, /const orderSource = _getNativeWixOrder\\(event\\) \\|\\| \\{\\};/);
  assert.doesNotMatch(source, /event\\?\\.actionEvent\\?\\.body\\?\\.order/);
});
