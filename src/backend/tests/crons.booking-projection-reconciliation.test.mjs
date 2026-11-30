import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { wixDataMock, mocks } from "./loader.mjs";

const bookingsReaderKey = "@wix/bookings::@wix/bookings::extendedBookings::queryExtendedBookings";
let readerCalls = [];
  canceledNativeBookings = [CANCELED_PAID];
  confirmedNativeBookings = [CONFIRMED_VALID, CONFIRMED_NO_RESOURCE, CONFIRMED_PAID, CONFIRMED_EXISTING];
let confirmedPage = 0;
let activeReaderStatus = null;
let malformedReaderResponse = false;

const SERVICE_ID = "11111111-1111-4111-8111-111111111111";
const SCHEDULE_ID = "22222222-2222-4222-8222-222222222222";
const RESOURCE_ID = "33333333-3333-4333-8333-333333333333";

const booking = (id, overrides = {}) => ({
  id,
  revision: 3,
  status: "CONFIRMED",
  paymentStatus: "NOT_PAID",
  selectedPaymentOption: "OFFLINE",
  startDate: "2026-10-22T09:00:00.000Z",
  endDate: "2026-10-22T09:30:00.000Z",
  bookedEntity: {
    title: "QA Booking Reconciliation",
    slot: {
      serviceId: SERVICE_ID,
      scheduleId: SCHEDULE_ID,
      startDate: "2026-10-22T09:00:00.000Z",
      endDate: "2026-10-22T09:30:00.000Z",
      resource: { _id: RESOURCE_ID, name: "QA Staff" },
    },
  },
  contactDetails: {
    firstName: "QA",
    lastName: "Booking",
    email: "qa.booking.reconcile@example.com",
    phone: "+34600000000",
  },
  ...overrides,
});

const CONFIRMED_VALID = booking("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1");
const CONFIRMED_NO_RESOURCE = booking("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2", {
  staffMemberId: null,
  bookedEntity: {
    title: "QA no resource",
    slot: {
      serviceId: SERVICE_ID,
      scheduleId: SCHEDULE_ID,
      startDate: "2026-10-22T09:00:00.000Z",
      endDate: "2026-10-22T09:30:00.000Z",
      resourceSelections: [{ selectionMethod: "NO_SELECTION" }],
    },
  },
});
const CONFIRMED_PAID = booking("cccccccc-cccc-4ccc-8ccc-ccccccccccc3", {
  paymentStatus: "PAID",
});
const CONFIRMED_EXISTING = booking("dddddddd-dddd-4ddd-8ddd-ddddddddddd4");
const CANCELED_PAID = booking("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5", {
  status: "CANCELED",
  paymentStatus: "PAID",
});
const CANCELED_DUAL_F1 = booking("ffffffff-ffff-4fff-8fff-fffffffffff1", {
  status: "CANCELED",
  paymentStatus: "NOT_PAID",
});
const CANCELED_DUAL_F2 = booking("99999999-9999-4999-8999-999999999992", {
  status: "CANCELED",
  paymentStatus: "NOT_PAID",
});
const CONFIRMED_DUAL_F1 = booking("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2", {
  status: "CONFIRMED",
  paymentStatus: "NOT_PAID",
});
let canceledNativeBookings = [CANCELED_PAID];
let confirmedNativeBookings = [CONFIRMED_VALID, CONFIRMED_NO_RESOURCE, CONFIRMED_PAID, CONFIRMED_EXISTING];

mocks.sdk[bookingsReaderKey] = async (...args) => {
  const query = args.find(arg => arg && (arg.filter || arg.cursorPaging)) || args[0];
  readerCalls.push(query);
  if (query?.filter?.status) activeReaderStatus = query.filter.status;
  if (query?.cursorPaging?.cursor) {
    confirmedPage++;
    return {
      extendedBookings: confirmedNativeBookings.slice(2).map((item) => ({ booking: item })),
      pagingMetadata: { cursors: { next: null } },
    };
  }
  const status = query?.filter?.status || activeReaderStatus;
  if (status === "CANCELED") {
    return {
      extendedBookings: malformedReaderResponse ? [] : canceledNativeBookings.map((item) => ({ booking: item })),
      pagingMetadata: { cursors: { next: null } },
    };
  }
  if (status !== "CONFIRMED") {
    throw new Error("Unexpected Bookings Reader filter: " + JSON.stringify(args));
  }
  confirmedPage = 0;
  activeReaderStatus = "CONFIRMED";
  if (malformedReaderResponse) {
    return {
      extendedBookings: [{ booking: booking("not-a-guid") }],
      pagingMetadata: { cursors: { next: null } },
    };
  }
  return {
    extendedBookings: confirmedNativeBookings.slice(0, 2).map((item) => ({ booking: item })),
    pagingMetadata: { cursors: { next: confirmedNativeBookings.length > 2 ? "confirmed-page-2" : null } },
  };
};

const CR = await import("backend/crons.js");
const IC = await import("backend/internalConfig.js");

function seedExistingProjection() {
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [{
    _id: "cita-existing-confirmed",
    bookingId: CONFIRMED_EXISTING.id,
    serviceId: SERVICE_ID,
    scheduleId: SCHEDULE_ID,
    resourceId: RESOURCE_ID,
    slotStart: new Date("2026-10-22T09:00:00.000Z"),
    slotEnd: new Date("2026-10-22T09:30:00.000Z"),
    bookingType: "SIMPLE",
    bookingStatus: "CONFIRMED",
    paymentStatus: "NOT_PAID",
    totalAmount: 0,
    meta: { source: "WIX_BOOKINGS_NATIVE", amountReconciliationRequired: true },
    traceId: "trace-existing",
  }]);
  wixDataMock._seed(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, [{
    _id: "booking-confirmed-marker-existing",
    controlType: IC.CONTROL_TYPE.WEBHOOK_EVENT,
    dedupeKey: "WEBHOOK_existing-booking-event",
    eventId: "existing-booking-event",
    status: IC.CONTROL_STATUS.COMPLETED,
    traceId: "trace-existing",
    payload: {
      eventType: "BOOKING_CONFIRMED",
      processedAt: new Date().toISOString(),
      metadata: { bookingId: CONFIRMED_EXISTING.id },
    },
  }]);
}

test("CRON-BOOKING-PROJECTION-01 projects only confirmed unpaid bookings with complete resource data", async () => {
  wixDataMock._reset();
  readerCalls = [];
  canceledNativeBookings = [CANCELED_PAID];
  confirmedNativeBookings = [CONFIRMED_VALID, CONFIRMED_NO_RESOURCE, CONFIRMED_PAID, CONFIRMED_EXISTING];
  confirmedPage = 0;
  activeReaderStatus = null;
  malformedReaderResponse = false;
  seedExistingProjection();

  const result = await CR.reconcileMissingConfirmedBookingProjections();
  assert.equal(result.nativeConfirmedRead, 4);
  assert.equal(result.canceledPaidRead, 1);
  assert.equal(result.amountReconciliationRequired, 1);
  assert.equal(result.reconciled, 1);
  assert.equal(result.reviewRequired, 3);
  assert.equal(result.failed, 0);
  assert.ok(readerCalls.length >= 3);
  assert.ok(readerCalls.some(query => query.filter?.status === "CONFIRMED"));
  const cursorQuery = readerCalls.find(query => query.cursorPaging?.cursor);
  assert.ok(cursorQuery, "second page must use a cursor");
  assert.equal(cursorQuery.filter, undefined, "cursor pages must not repeat the first-page filter");
  assert.equal(cursorQuery.cursorPaging.cursor, "confirmed-page-2");

  const citas = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CITAS_F2) || [];
  const projected = citas.find(row => row.bookingId === CONFIRMED_VALID.id);
  assert.ok(projected);
  assert.equal(projected.bookingStatus, "CONFIRMED");
  assert.equal(projected.paymentStatus, "NOT_PAID");
  assert.equal(projected.totalAmount, 0);
  assert.equal(projected.meta.amountReconciliationRequired, true);
  assert.equal(citas.some(row => row.bookingId === CONFIRMED_NO_RESOURCE.id), false);
  assert.equal(citas.some(row => row.bookingId === CONFIRMED_PAID.id), false);
  assert.equal(citas.some(row => row.bookingId === CANCELED_PAID.id), false);

  const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  const marker = controls.find(row => row.payload?.eventType === "BOOKING_CONFIRMED_RECONCILED");
  assert.ok(marker);
  assert.equal(marker.payload.metadata.bookingId, CONFIRMED_VALID.id);
  assert.ok(marker.traceId);

  const alerts = controls.filter(row => row.controlType === IC.CONTROL_TYPE.ALERT && row.eventType);
  assert.equal(alerts.length, 3);
  assert.ok(alerts.some(row => row.eventType === "BOOKING_PROJECTION_RECONCILIATION_REQUIRED"));
  assert.ok(alerts.some(row => row.eventType === "BOOKING_PAID_PROJECTION_REVIEW_REQUIRED"));
  assert.ok(alerts.some(row => row.eventType === "CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED"));

  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE) || []).length, 0);
});

test("CRON-BOOKING-PROJECTION-02 replay is idempotent and does not duplicate projections or alerts", async () => {
  wixDataMock._reset();
  readerCalls = [];
  canceledNativeBookings = [CANCELED_PAID];
  confirmedNativeBookings = [CONFIRMED_VALID, CONFIRMED_NO_RESOURCE, CONFIRMED_PAID, CONFIRMED_EXISTING];
  confirmedPage = 0;
  activeReaderStatus = null;
  seedExistingProjection();

  await CR.reconcileMissingConfirmedBookingProjections();
  const firstRows = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CITAS_F2) || [];
  const firstControls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  const firstProjectionCount = firstRows.filter(row => row.bookingId === CONFIRMED_VALID.id).length;
  const firstAlertCount = firstControls.filter(row => row.controlType === IC.CONTROL_TYPE.ALERT && row.eventType).length;

  readerCalls = [];
  canceledNativeBookings = [CANCELED_PAID];
  confirmedNativeBookings = [CONFIRMED_VALID, CONFIRMED_NO_RESOURCE, CONFIRMED_PAID, CONFIRMED_EXISTING];
  confirmedPage = 0;
  const replay = await CR.reconcileMissingConfirmedBookingProjections();
  const rowsAfterReplay = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CITAS_F2) || [];
  const controlsAfterReplay = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  assert.equal(replay.reconciled, 0);
  assert.equal(replay.skipped, 2);
  assert.equal(rowsAfterReplay.filter(row => row.bookingId === CONFIRMED_VALID.id).length, firstProjectionCount);
  assert.equal(controlsAfterReplay.filter(row => row.controlType === IC.CONTROL_TYPE.ALERT && row.eventType).length, firstAlertCount);
});

test("CRON-BOOKING-PROJECTION-03 rejects malformed native booking identifiers", async () => {
  wixDataMock._reset();
  activeReaderStatus = null;
  malformedReaderResponse = true;
  await assert.rejects(
    CR.reconcileMissingConfirmedBookingProjections(),
    /NATIVE_BOOKING_ID_INVALID_IN_READER/
  );
});

test("CRON-BOOKING-PROJECTION-04 reconciles a paid canceled booking projection without writing a fiscal movement", async () => {
  wixDataMock._reset();
  readerCalls = [];
  canceledNativeBookings = [CANCELED_PAID];
  confirmedNativeBookings = [];
  confirmedPage = 0;
  activeReaderStatus = null;
  malformedReaderResponse = false;
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [{
    _id: "cita-canceled-paid",
    bookingId: CANCELED_PAID.id,
    bookingType: "SIMPLE",
    bookingStatus: "CONFIRMED",
    paymentStatus: "PAID",
    orderId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5",
    totalAmount: 0,
    meta: { source: "WIX_BOOKINGS_NATIVE" },
    traceId: "trace-canceled-paid",
  }]);
  wixDataMock._seed(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, []);

  const result = await CR.reconcileMissingConfirmedBookingProjections();

  assert.equal(result.canceledNativeRead, 1);
  assert.equal(result.canceledPaidRead, 1);
  assert.equal(result.canceledProjectionReconciled, 1);
  assert.equal(result.reviewRequired, 1);
  const cita = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CITAS_F2)[0];
  assert.equal(cita.bookingStatus, "CANCELED");
  assert.equal(cita.paymentStatus, "PAID", "payment state remains independent of booking status");
  assert.equal(cita.meta.nativeStatusReconciliation.source, "BOOKINGS_READER_V2");
  const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  assert.ok(controls.some(row => row.eventType === "CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED"));
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE) || []).length, 0);
});

test("CRON-BOOKING-PROJECTION-05 reconciles both phases only when both native dual bookings are canceled", async () => {
  wixDataMock._reset();
  readerCalls = [];
  canceledNativeBookings = [CANCELED_DUAL_F1, CANCELED_DUAL_F2];
  confirmedNativeBookings = [];
  confirmedPage = 0;
  activeReaderStatus = null;
  malformedReaderResponse = false;
  const pairToken = "cccccccc-cccc-4ccc-8ccc-ccccccccccc5";
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [
    {
      _id: "cita-dual-f1", bookingId: CANCELED_DUAL_F1.id, bookingType: "DUAL_F1",
      pairToken, bookingStatus: "CONFIRMED", paymentStatus: "NOT_PAID", totalAmount: 99,
      meta: {}, traceId: "trace-dual-f1",
    },
    {
      _id: "cita-dual-f2", bookingId: CANCELED_DUAL_F2.id, bookingType: "DUAL_F2",
      pairToken, bookingStatus: "CONFIRMED", paymentStatus: "NOT_PAID", totalAmount: 0,
      meta: {}, traceId: "trace-dual-f2",
    },
  ]);
  wixDataMock._seed(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, []);

  const result = await CR.reconcileMissingConfirmedBookingProjections();

  assert.equal(result.canceledProjectionReconciled, 2);
  const citas = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CITAS_F2) || [];
  assert.equal(citas.find(row => row.bookingId === CANCELED_DUAL_F1.id).bookingStatus, "CANCELED");
  assert.equal(citas.find(row => row.bookingId === CANCELED_DUAL_F2.id).bookingStatus, "CANCELED");
  const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  assert.equal(controls.some(row => row.eventType === "DUAL_BOOKING_CANCELLATION_SIBLING_REVIEW_REQUIRED"), false);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
});

test("CRON-BOOKING-PROJECTION-06 does not cancel the sibling phase when only one native dual booking is canceled", async () => {
  wixDataMock._reset();
  readerCalls = [];
  canceledNativeBookings = [CANCELED_DUAL_F2];
  confirmedNativeBookings = [CONFIRMED_DUAL_F1];
  confirmedPage = 0;
  activeReaderStatus = null;
  malformedReaderResponse = false;
  const pairToken = "dddddddd-dddd-4ddd-8ddd-ddddddddddd6";
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [
    {
      _id: "cita-dual-f1", bookingId: CONFIRMED_DUAL_F1.id, bookingType: "DUAL_F1",
      pairToken, bookingStatus: "CONFIRMED", paymentStatus: "NOT_PAID", totalAmount: 99,
      meta: {}, traceId: "trace-dual-f1",
    },
    {
      _id: "cita-dual-f2", bookingId: CANCELED_DUAL_F2.id, bookingType: "DUAL_F2",
      pairToken, bookingStatus: "CONFIRMED", paymentStatus: "NOT_PAID", totalAmount: 0,
      meta: {}, traceId: "trace-dual-f2",
    },
  ]);
  wixDataMock._seed(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, [{
    _id: "confirmed-sibling-marker",
    controlType: IC.CONTROL_TYPE.WEBHOOK_EVENT,
    dedupeKey: "WEBHOOK_confirmed-sibling",
    eventId: "confirmed-sibling",
    status: IC.CONTROL_STATUS.COMPLETED,
    payload: { eventType: "BOOKING_CONFIRMED", metadata: { bookingId: CONFIRMED_DUAL_F1.id } },
  }]);

  const result = await CR.reconcileMissingConfirmedBookingProjections();

  assert.equal(result.canceledProjectionReconciled, 1);
  const citas = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CITAS_F2) || [];
  assert.equal(citas.find(row => row.bookingId === CANCELED_DUAL_F2.id).bookingStatus, "CANCELED");
  assert.equal(citas.find(row => row.bookingId === CONFIRMED_DUAL_F1.id).bookingStatus, "CONFIRMED");
  const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  assert.ok(controls.some(row => row.eventType === "DUAL_BOOKING_CANCELLATION_SIBLING_REVIEW_REQUIRED"));
});

const cronsSource = await readFile(
  fileURLToPath(new URL("../crons.js", import.meta.url)),
  "utf8"
);

test("CRON-RECONCILIATION scans every ControlOperativo page", () => {
  assert.match(cronsSource, /CONTROL_RECONCILIATION_PAGE_SIZE = 100/);
  assert.match(cronsSource, /\.skip\(offset\)/);
  assert.match(cronsSource, /\.ascending\("_createdDate"\)/);
  assert.match(cronsSource, /CRON_CONTROL_SCAN_LIMIT_REACHED/);
  for (const name of [
    "reconcileUnknownTransactions",
    "reconcileInconsistentDualPairs",
    "retryCompletionRequired",
  ]) {
    const start = cronsSource.indexOf(`export async function ${name}()`);
    const next = cronsSource.indexOf("\n// =============================================================================", start + 1);
    const handler = cronsSource.slice(start, next < 0 ? cronsSource.length : next);
    assert.ok(start >= 0, name + " exists");
    assert.match(handler, /_queryAllControlItems\(/, name + " uses paginated query");
    assert.doesNotMatch(handler, /\.limit\(50\)/, name + " must not starve records after first page");
  }
});
