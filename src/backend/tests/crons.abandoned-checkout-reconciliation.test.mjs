import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { wixDataMock, mocks } from "./loader.mjs";

const CR = await import("backend/crons.js");
const IC = await import("backend/internalConfig.js");
const CRONS_PATH = fileURLToPath(new URL("../crons.js", import.meta.url));

const CART_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const F1_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
const F2_ID = "cccccccc-cccc-4ccc-8ccc-ccccccccccc3";
const ORDER_ID = "dddddddd-dddd-4ddd-8ddd-ddddddddddd4";
const PAIR_TOKEN = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5";
const ABANDONED_ID = "ffffffff-ffff-4fff-8fff-fffffffffff6";

function seedDualPair(overrides = {}) {
  const checkoutStartedAt = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [
    {
      _id: "cita-f1",
      bookingId: F1_ID,
      scheduleId: "11111111-1111-4111-8111-111111111111",
      bookingType: IC.BOOKING_TYPE.DUAL_F1,
      pairToken: PAIR_TOKEN,
      orderId: ORDER_ID,
      bookingStatus: "PENDING_PAYMENT",
      paymentStatus: "PENDING_PAYMENT",
      totalAmount: 55,
      meta: { cartId: CART_ID, checkoutStartedAt },
      ...overrides.f1,
    },
    {
      _id: "cita-f2",
      bookingId: F2_ID,
      scheduleId: "22222222-2222-4222-8222-222222222222",
      bookingType: IC.BOOKING_TYPE.DUAL_F2,
      pairToken: PAIR_TOKEN,
      bookingStatus: "PENDING_PAYMENT",
      paymentStatus: "PENDING_PAYMENT",
      totalAmount: 0,
      meta: { linkedF1BookingId: F1_ID },
      ...overrides.f2,
    },
  ]);
}

function configureMocks({
  abandoned = [{ id: ABANDONED_ID, cartId: CART_ID, status: "ABANDONED", createdDate: new Date().toISOString() }],
  orderPaymentStatus = "NOT_PAID",
  orderError = null,
  bookingStatus = "CREATED",
  bookingPaymentStatus = "NOT_PAID",
} = {}) {
  const abandonedQueries = [];
  let orderReads = 0;
  let bookingReads = 0;
  let cancelCalls = 0;
  const cancelOptions = [];
  const nativeStatuses = new Map([
    [F1_ID, bookingStatus],
    [F2_ID, bookingStatus],
  ]);

  mocks.sdk["@wix/ecom::abandonedCheckouts"] = {
    queryAbandonedCheckouts: async (query) => {
      abandonedQueries.push(query);
      return {
        abandonedCheckouts: abandoned,
        metadata: { cursors: { next: null } },
      };
    },
  };
  mocks.sdk["@wix/ecom::orders"] = {
    getOrder: async (id) => {
      orderReads++;
      if (orderError) throw orderError;
      return { order: { id, paymentStatus: orderPaymentStatus } };
    },
  };
  mocks.sdk["bookings::getBooking"] = async (id) => {
    bookingReads++;
    return {
      booking: {
        id,
        status: nativeStatuses.get(id) || bookingStatus,
        paymentStatus: bookingPaymentStatus,
        revision: "2",
      },
    };
  };
  mocks.sdk["bookings::cancelBooking"] = async (id, options) => {
    cancelCalls++;
    cancelOptions.push({ id, options });
    nativeStatuses.set(id, "CANCELED");
    return { booking: { id, status: "CANCELED" } };
  };

  return {
    abandonedQueries,
    get orderReads() { return orderReads; },
    get bookingReads() { return bookingReads; },
    get cancelCalls() { return cancelCalls; },
    cancelOptions,
    clear() {
      delete mocks.sdk["@wix/ecom::abandonedCheckouts"];
      delete mocks.sdk["@wix/ecom::orders"];
      delete mocks.sdk["bookings::getBooking"];
      delete mocks.sdk["bookings::cancelBooking"];
    },
  };
}

test("CRON-ABANDONED-01 expired abandoned dual checkout cancels both Wix bookings and both CitasF2 projections", async () => {
  wixDataMock._reset();
  seedDualPair();
  const sdk = configureMocks();

  const first = await CR.reconcileAbandonedBookingCheckouts();
  const second = await CR.reconcileAbandonedBookingCheckouts();

  assert.equal(first.abandonedScanned, 1);
  assert.equal(first.matched, 1);
  assert.equal(first.ttlExpired, 1);
  assert.equal(first.reviewRequired, 0);
  assert.equal(first.cancelled, 2);
  assert.equal(first.failed, 0);
  assert.equal(second.alreadyCancelled, 1);
  assert.equal(sdk.orderReads, 3);
  assert.equal(sdk.bookingReads, 8);
  assert.equal(sdk.cancelCalls, 2);
  assert.ok(sdk.cancelOptions.every((call) =>
    call.options.participantNotification.notifyParticipants === false &&
    call.options.flowControlSettings.ignoreCancellationPolicy === true
  ));

  const alerts = (wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [])
    .filter(row => row.eventType === "BOOKING_ABANDONED_CHECKOUT_REVIEW_REQUIRED");
  assert.equal(alerts.length, 0);

  const citas = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CITAS_F2) || [];
  assert.equal(citas.find(row => row.bookingId === F1_ID).bookingStatus, "CANCELED");
  assert.equal(citas.find(row => row.bookingId === F2_ID).bookingStatus, "CANCELED");
  sdk.clear();
});

test("CRON-ABANDONED-02 paid order is protected and no native cancellation is attempted", async () => {
  wixDataMock._reset();
  seedDualPair();
  const sdk = configureMocks({ orderPaymentStatus: "PAID" });

  const result = await CR.reconcileAbandonedBookingCheckouts();

  assert.equal(result.protectedPaid, 1);
  assert.equal(result.reviewRequired, 1);
  assert.equal(sdk.bookingReads, 0);
  assert.equal(sdk.cancelCalls, 0);
  sdk.clear();
});

test("CRON-ABANDONED-03 missing order identity and failed order reads remain unknown", async () => {
  wixDataMock._reset();
  seedDualPair({ f1: { orderId: null } });
  const missingOrderSdk = configureMocks();

  const missing = await CR.reconcileAbandonedBookingCheckouts();
  assert.equal(missing.unknownPayment, 1);
  assert.equal(missing.reviewRequired, 1);
  assert.equal(missingOrderSdk.orderReads, 0);
  assert.equal(missingOrderSdk.cancelCalls, 0);
  missingOrderSdk.clear();

  wixDataMock._reset();
  seedDualPair();
  const failedOrderSdk = configureMocks({ orderError: new Error("ORDER_READ_UNAVAILABLE") });
  const failed = await CR.reconcileAbandonedBookingCheckouts();
  assert.equal(failed.unknownPayment, 1);
  assert.equal(failed.reviewRequired, 1);
  assert.equal(failedOrderSdk.bookingReads, 0);
  assert.equal(failedOrderSdk.cancelCalls, 0);
  failedOrderSdk.clear();
});

test("CRON-ABANDONED-04 TTL is enforced and unmatched carts do not create booking alerts", async () => {
  wixDataMock._reset();
  seedDualPair({ f1: { meta: { cartId: CART_ID, checkoutStartedAt: new Date().toISOString() } } });
  const sdk = configureMocks();
  const notExpired = await CR.reconcileAbandonedBookingCheckouts();
  assert.equal(notExpired.notExpired, 1);
  assert.equal(notExpired.reviewRequired, 0);
  assert.equal(sdk.orderReads, 0);

  wixDataMock._reset();
  seedDualPair();
  const unmatchedSdk = configureMocks({
    abandoned: [{ id: ABANDONED_ID, cartId: "99999999-9999-4999-8999-999999999999", status: "ABANDONED" }],
  });
  const unmatched = await CR.reconcileAbandonedBookingCheckouts();
  assert.equal(unmatched.unmatched, 1);
  assert.equal(unmatched.reviewRequired, 0);
  assert.equal(unmatchedSdk.orderReads, 0);
  assert.equal(unmatchedSdk.cancelCalls, 0);
  sdk.clear();
  unmatchedSdk.clear();
});

test("CRON-ABANDONED-05 recovered checkouts are excluded by the provider query and never mutate bookings", async () => {
  wixDataMock._reset();
  seedDualPair();
  const sdk = configureMocks({ abandoned: [] });

  const result = await CR.reconcileAbandonedBookingCheckouts();

  assert.equal(result.abandonedScanned, 0);
  assert.equal(result.citasScanned, 0);
  assert.equal(result.reviewRequired, 0);
  assert.equal(sdk.orderReads, 0);
  assert.equal(sdk.bookingReads, 0);
  assert.equal(sdk.cancelCalls, 0);
  assert.equal(sdk.abandonedQueries[0].filter.status, "ABANDONED");
  sdk.clear();
});

test("CRON-ABANDONED-06 cancellation is gated by fresh unpaid order and booking reads", async () => {
  const source = await readFile(CRONS_PATH, "utf8");
  const start = source.indexOf("export async function reconcileAbandonedBookingCheckouts()");
  const handler = source.slice(start);
  assert.ok(start >= 0);
  assert.match(handler, /finalOrderPaymentStatus|finalOrder\?\.paymentStatus/);
  assert.match(handler, /BOOKING_STATUS\.CREATED/);
  assert.match(handler, /PAYMENT_STATUS\.NOT_PAID/);
  assert.match(handler, /cancelBookingElevated\(/);
  assert.match(handler, /participantNotification:\s*\{ notifyParticipants: false \}/);
  assert.match(handler, /_updateCitaSafe\(/);
  assert.doesNotMatch(handler, /refundOrderElevated|cancelOrderElevated/);
});

test("CRON-ABANDONED-07 hourly job is wired to the exported reconciler", async () => {
  const jobsPath = fileURLToPath(new URL("../jobs.config", import.meta.url));
  const jobs = JSON.parse(await readFile(jobsPath, "utf8"));
  const job = jobs.jobs.find(item => item.functionName === "reconcileAbandonedBookingCheckouts");
  assert.ok(job);
  assert.equal(job.functionLocation, "/crons.js");
  assert.equal(job.executionConfig.cronExpression, "32 * * * *"); // Core hourly slot
  assert.equal(typeof CR.reconcileAbandonedBookingCheckouts, "function");
});

test("CRON-ABANDONED-08 native booking states other than CREATED are retained for manual review", async () => {
  wixDataMock._reset();
  seedDualPair();
  const sdk = configureMocks({ bookingStatus: "CONFIRMED" });

  const result = await CR.reconcileAbandonedBookingCheckouts();

  assert.equal(result.unknownPayment, 1);
  assert.equal(result.reviewRequired, 1);
  assert.equal(sdk.bookingReads, 2);
  assert.equal(sdk.cancelCalls, 0);
  sdk.clear();
});

test("CRON-ABANDONED-09 incomplete dual pairs are flagged before reading or mutating Wix bookings", async () => {
  wixDataMock._reset();
  seedDualPair();
  const f1 = (wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CITAS_F2) || [])[0];
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [f1]);
  const sdk = configureMocks();

  const result = await CR.reconcileAbandonedBookingCheckouts();

  assert.equal(result.reviewRequired, 1);
  assert.equal(sdk.orderReads, 0);
  assert.equal(sdk.bookingReads, 0);
  assert.equal(sdk.cancelCalls, 0);
  const alert = (wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [])
    .find(row => row.eventType === "BOOKING_ABANDONED_CHECKOUT_REVIEW_REQUIRED");
  assert.equal(alert.payload.data.reason, "DUAL_PAIR_INTEGRITY_MISMATCH");
  sdk.clear();
});

test("CRON-ABANDONED-10 order id can be recovered from either projection in a valid pair", async () => {
  wixDataMock._reset();
  seedDualPair({ f1: { orderId: null }, f2: { orderId: ORDER_ID } });
  const sdk = configureMocks();

  const result = await CR.reconcileAbandonedBookingCheckouts();

  assert.equal(result.reviewRequired, 0);
  assert.equal(result.cancelled, 2);
  assert.equal(sdk.orderReads, 2);
  assert.equal(sdk.bookingReads, 6);
  assert.equal(sdk.cancelCalls, 2);
  sdk.clear();
});

test("CRON-ABANDONED-11 abandoned checkout without cartId is counted but never guessed against a booking", async () => {
  wixDataMock._reset();
  seedDualPair();
  const sdk = configureMocks({
    abandoned: [{ id: ABANDONED_ID, status: "ABANDONED" }],
  });

  const result = await CR.reconcileAbandonedBookingCheckouts();

  assert.equal(result.unmatched, 1);
  assert.equal(result.matched, 0);
  assert.equal(result.reviewRequired, 0);
  assert.equal(sdk.orderReads, 0);
  assert.equal(sdk.cancelCalls, 0);
  sdk.clear();
});
