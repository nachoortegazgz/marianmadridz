import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { wixDataMock, mocks } from "./loader.mjs";
import * as IC from "backend/internalConfig.js";

let activeOrder = null;
let activeOrderTransactions = { orderId: "", payments: [], refunds: [] };
mocks.sdk["@wix/ecom::orderTransactions"] = {
  listTransactionsForSingleOrder: async (orderId) => ({
    orderTransactions: {
      ...activeOrderTransactions,
      orderId: activeOrderTransactions.orderId || orderId,
    },
  }),
};
// The production handler resolves channelInfo from the authoritative native order
// whenever the event snapshot omits it. Existing synthetic orders represent WEB
// checkout unless a test explicitly supplies another native channel.
mocks.sdk["@wix/ecom::orders"] = {
  getOrder: async (orderId) => {
    if (!activeOrder || activeOrder._id !== orderId) {
      throw new Error("SYNTHETIC_NATIVE_ORDER_NOT_FOUND");
    }
    return {
      order: {
        ...activeOrder,
        channelInfo: activeOrder.channelInfo || { type: "WEB" },
      },
    };
  },
};

const events = await import("backend/events.js");
const staffDirectory = await import("backend/staff.js");

function setNativeStaffDirectory(staffMembers) {
  mocks.sdk["bookings::staffMembers"] = {
    queryStaffMembers: async () => ({
      staffMembers,
      pagingMetadata: { hasNext: false, cursors: {} },
    }),
  };
}

function clearNativeStaffDirectory() {
  staffDirectory.invalidateStaffCache();
  delete mocks.sdk["bookings::staffMembers"];
}

const BOOKING_ID = "11111111-1111-4111-8111-111111111111";
const F2_BOOKING_ID = "99999999-9999-4999-8999-999999999999";
const SERVICE_ID = "22222222-2222-4222-8222-222222222222";
const RESOURCE_ID = "33333333-3333-4333-8333-333333333333";
const SCHEDULE_ID = "44444444-4444-4444-8444-444444444444";
const PAIR_TOKEN = "55555555-5555-4555-8555-555555555555";

function nativeBooking(overrides = {}) {
  return {
    id: BOOKING_ID,
    revision: 3,
    status: "CONFIRMED",
    paymentStatus: "UNDEFINED",
    selectedPaymentOption: "OFFLINE",
    internalBusinessNote: "NOTA INTERNA SINTÉTICA EN AGENDA",
    formSubmissionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    startDate: "2026-10-22T09:00:00.000Z",
    endDate: "2026-10-22T09:30:00.000Z",
    bookedEntity: {
      title: "Servicio de prueba",
      slot: {
        serviceId: SERVICE_ID,
        scheduleId: SCHEDULE_ID,
        startDate: "2026-10-22T09:00:00.000Z",
        endDate: "2026-10-22T09:30:00.000Z",
        resource: { id: RESOURCE_ID, name: "Personal de prueba" },
        location: { id: "66666666-6666-4666-8666-666666666666", locationType: "BUSINESS" },
      },
    },
    contactDetails: {
      firstName: "Test",
      lastName: "Native Booking",
      email: "synthetic.native.booking@example.invalid",
      phone: "+34600000000",
      contactId: "77777777-7777-4777-8777-777777777777",
    },
    additionalFields: [
      { id: "88888888-8888-4888-8888-888888888888", label: "Observaciones", value: "NOTA SINTÉTICA: conservar en el registro" },
    ],
    ...overrides,
  };
}

function bookingConfirmedEvent(eventId, booking) {
  return {
    metadata: { id: eventId },
    data: { booking: { ...booking, _id: booking.id } },
  };
}

const nativeBookingStatuses = new Map();
const nativeConfirmationCalls = [];
const nativeCancellationCalls = [];
mocks.sdk["bookings::getBooking"] = async (id) => ({
  booking: {
    id,
    revision: 3,
    status: nativeBookingStatuses.get(id) || "CREATED",
  },
});
mocks.sdk["bookings::cancelBooking"] = async (id, options) => {
  nativeCancellationCalls.push({ id, options });
  nativeBookingStatuses.set(id, "CANCELED");
  return { booking: { id, status: "CANCELED" } };
};
mocks.sdk["@wix/bookings::bookings"] = {
  confirmOrDeclineBooking: async (id, options) => {
    nativeConfirmationCalls.push({ id, options });
    nativeBookingStatuses.set(id, "CONFIRMED");
    return { booking: { id, status: "CONFIRMED" } };
  },
};

function syntheticFiscalSystemConfig() {
  return {
    _id: "CONFIG_SISTEMA_FISCAL",
    recordType: IC.RECORD_TYPE.CONFIG_SISTEMA,
    sistemaInformaticoNombre: "SIF sintético de pruebas",
    idSistemaInformatico: "SYNTHETIC-SIF-001",
    verifactuVersion: "TEST-ONLY-1.0",
    numeroInstalacion: "TEST-1",
    tipoUsoPosibleSoloVerifactu: false,
    tipoUsoPosibleMultiOT: true,
    indicadorMultiplesOT: true,
    taxId: "B12345674",
    legalName: "Titular sintético de pruebas",
    fechaInicioVerifactu: "2027-07-01",
    thirdPartyType: null,
  };
}

function seedCajaPrincipal() {
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CAJA_ACTUAL, [{
    _id: "SINGLE_ITEM_ID",
    singletonKey: "CAJA_PRINCIPAL",
    cashRegisterStatus: "ABIERTA",
    openingCashAmount: 300,
    cashAmount: 300,
    totalInAmount: 300,
    expectedCash: 300,
    cardAmount: 0,

    otherAmount: 0,
    salesCount: 0,
    sequenceCounters: {},
  }]);
}

function seedCita(overrides = {}) {
  return {
    _id: "cita-row-1",
    bookingId: BOOKING_ID,
    serviceId: SERVICE_ID,
    scheduleId: SCHEDULE_ID,
    resourceId: RESOURCE_ID,
    slotStart: new Date("2026-10-22T09:00:00.000Z"),
    slotEnd: new Date("2026-10-22T09:30:00.000Z"),
    bookingType: "DUAL_F1",
    pairToken: PAIR_TOKEN,
    bookingStatus: "PENDING",
    paymentStatus: "NOT_PAID",
    totalAmount: 42,
    contactDetails: { firstName: "Test", email: "synthetic.native.booking@example.invalid" },
    meta: { pairToken: PAIR_TOKEN, customSaga: true },
    traceId: "trace-custom-saga",
    revision: 2,
    ...overrides,
  };
}

test("EVENT-BOOKING-CREATED-01 native creation persists a pending projection and confirmation advances it", async () => {
  wixDataMock._reset();
  const createdBooking = nativeBooking({ status: "CREATED", paymentStatus: "UNDEFINED" });
  const createdResult = await events.wixBookings_onBookingCreated(
    bookingConfirmedEvent("evt-native-created-001", createdBooking)
  );

  assert.equal(createdResult.status, "OK");
  assert.equal(createdResult.ledgerCreated, true);
  let rows = wixDataMock._store.get("CitasF2") || [];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].bookingStatus, "PENDING");
  assert.equal(rows[0].paymentStatus, "NOT_PAID");

  const confirmedResult = await events.wixBookingsV2_onBookingConfirmed(
    bookingConfirmedEvent("evt-native-confirm-after-created-001", nativeBooking({ status: "CONFIRMED" }))
  );
  assert.equal(confirmedResult.status, "OK");
  rows = wixDataMock._store.get("CitasF2") || [];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].bookingStatus, "CONFIRMED");

  const markers = wixDataMock._store.get("ControlOperativo") || [];
  assert.equal(markers.filter(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === "evt-native-created-001").length, 1);
  assert.equal(markers.filter(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === "evt-native-confirm-after-created-001").length, 1);
  const createdMarker = markers.find(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === "evt-native-created-001");
  assert.equal(createdMarker.eventType, "BOOKING_CREATED");
  assert.ok(Number.isFinite(new Date(createdMarker.processedAt).getTime()));
  assert.equal(createdMarker.payload.eventType, createdMarker.eventType);
});

test("EVENT-BOOKING-CREATED-02 late creation delivery never downgrades a custom dual projection", async () => {
  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", [seedCita({
    bookingStatus: "CONFIRMED",
    paymentStatus: "NOT_PAID",
    meta: { pairToken: PAIR_TOKEN, customSaga: true },
  })]);

  const result = await events.wixBookings_onBookingCreated(
    bookingConfirmedEvent("evt-native-created-late-002", nativeBooking({ status: "CREATED" }))
  );

  assert.equal(result.status, "OK");
  assert.equal(result.ledgerCreated, false);
  const rows = wixDataMock._store.get("CitasF2") || [];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].bookingType, "DUAL_F1");
  assert.equal(rows[0].pairToken, PAIR_TOKEN);
  assert.equal(rows[0].bookingStatus, "CONFIRMED");
  assert.equal(rows[0].meta.customSaga, true);
});

test("EVENT-BOOKING-CREATED-03 insertOnly race preserves a concurrent pending dual projection", async () => {
  wixDataMock._reset();
  const originalQuery = wixDataMock.query;
  let citasQueryCount = 0;
  wixDataMock.query = function (collection) {
    const query = originalQuery(collection);
    if (collection !== "CitasF2") return query;
    const originalFind = query.find;
    query.find = async (options) => {
      citasQueryCount += 1;
      if (citasQueryCount === 1) {
        return { items: [], length: 0, total: 0, totalCount: 0 };
      }
      if (citasQueryCount === 2) {
        wixDataMock._store.set("CitasF2", [seedCita({
          bookingStatus: "PENDING",
          paymentStatus: "NOT_PAID",
          meta: { pairToken: PAIR_TOKEN, customSaga: true },
        })]);
      }
      return originalFind(options);
    };
    return query;
  };

  try {
    const result = await events.wixBookings_onBookingCreated(
      bookingConfirmedEvent(
        "evt-native-created-insert-race-004",
        nativeBooking({ status: "CREATED" })
      )
    );

    assert.equal(result.status, "OK");
    assert.equal(result.ledgerCreated, false);
    const rows = wixDataMock._store.get("CitasF2") || [];
    assert.equal(rows.length, 1);
    assert.equal(rows[0].bookingType, "DUAL_F1");
    assert.equal(rows[0].pairToken, PAIR_TOKEN);
    assert.equal(rows[0].bookingStatus, "PENDING");
    assert.equal(rows[0].meta.customSaga, true);
  } finally {
    wixDataMock.query = originalQuery;
  }
});

test("EVENT-BOOKING-CREATED-04 duplicate delivery is idempotent", async () => {
  wixDataMock._reset();
  const event = bookingConfirmedEvent(
    "evt-native-created-duplicate-003",
    nativeBooking({ status: "CREATED" })
  );

  const first = await events.wixBookings_onBookingCreated(event);
  const replay = await events.wixBookings_onBookingCreated(event);

  assert.equal(first.status, "OK");
  assert.equal(replay.status, "OK");
  assert.equal(replay.duplicate, true);
  assert.equal((wixDataMock._store.get("CitasF2") || []).length, 1);
  assert.equal((wixDataMock._store.get("ControlOperativo") || []).filter(
    row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === "evt-native-created-duplicate-003" && row.payload?.eventType === "BOOKING_CREATED"
  ).length, 1);
});

test("EVENT-BOOKING-01 native confirmation creates a canonical CitasF2 projection", async () => {
  wixDataMock._reset();
  const result = await events.wixBookingsV2_onBookingConfirmed(
    bookingConfirmedEvent("evt-native-confirm-001", nativeBooking())
  );

  assert.equal(result.status, "OK");
  assert.equal(result.ledgerCreated, true);

  const rows = wixDataMock._store.get("CitasF2") || [];
  assert.equal(rows.length, 1);
  const row = rows[0];
  assert.equal(row.bookingId, BOOKING_ID);
  assert.equal(row.serviceId, SERVICE_ID);
  assert.equal(row.scheduleId, SCHEDULE_ID);
  assert.equal(row.resourceId, RESOURCE_ID);
  assert.equal(row.bookingType, "SIMPLE");
  assert.equal(row.bookingStatus, "CONFIRMED");
  assert.equal(row.paymentStatus, "NOT_PAID");
  assert.equal(row.totalAmount, 0);
  assert.equal(row.meta.source, "WIX_BOOKINGS_NATIVE");
  assert.equal(row.meta.selectedPaymentOption, "OFFLINE");
  assert.equal(row.meta.channelType, "PRESENCIAL");
  assert.equal(row.meta.contactId, "77777777-7777-4777-8777-777777777777");
  assert.equal(row.meta.amountReconciliationRequired, true);
  assert.equal(row.meta.appointmentNote, "NOTA INTERNA SINTÉTICA EN AGENDA");
  assert.equal(row.meta.formSubmissionId, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  assert.deepEqual(row.meta.appointmentNotes, [
    { label: "Observaciones", value: "NOTA SINTÉTICA: conservar en el registro" },
  ]);

  const markers = wixDataMock._store.get("ControlOperativo") || [];
  assert.equal(markers.filter(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === "evt-native-confirm-001" && row.payload?.eventType === "BOOKING_CONFIRMED").length, 1);
});

test("EVENT-BOOKING-02 confirmation preserves custom dual row when webhook omits resource", async () => {
  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", [seedCita()]);

  const booking = nativeBooking({
    id: BOOKING_ID,
    status: "CONFIRMED",
    bookedEntity: { title: "Servicio de prueba", slot: { serviceId: SERVICE_ID } },
  });
  const result = await events.wixBookingsV2_onBookingConfirmed(
    bookingConfirmedEvent("evt-native-confirm-002", booking)
  );

  assert.equal(result.status, "OK");
  assert.equal(result.ledgerCreated, false);
  const rows = wixDataMock._store.get("CitasF2") || [];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].bookingType, "DUAL_F1");
  assert.equal(rows[0].pairToken, PAIR_TOKEN);
  assert.equal(rows[0].meta.customSaga, true);
  assert.equal(rows[0].bookingStatus, "CONFIRMED");
});

test("EVENT-BOOKING-03 repairs a processed webhook whose CitasF2 row is missing", async () => {
  wixDataMock._reset();
  wixDataMock._store.set("ControlOperativo", [{
    _id: "webhook-marker-existing",
    controlType: "WEBHOOK_EVENT",
    dedupeKey: "WEBHOOK_evt-native-confirm-003",
    eventId: "evt-native-confirm-003",
    status: "COMPLETED",
    traceId: "trace-old",
    payload: { eventType: "BOOKING_CONFIRMED" },
  }]);

  const result = await events.wixBookingsV2_onBookingConfirmed(
    bookingConfirmedEvent("evt-native-confirm-003", nativeBooking({ id: "99999999-9999-4999-8999-999999999999" }))
  );

  assert.equal(result.status, "OK");
  assert.equal(result.ledgerCreated, true);
  const rows = wixDataMock._store.get("CitasF2") || [];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].bookingId, "99999999-9999-4999-8999-999999999999");
  const markers = wixDataMock._store.get("ControlOperativo") || [];
  assert.equal(markers.filter(row => row.dedupeKey === "WEBHOOK_evt-native-confirm-003").length, 1);
});

test("EVENT-BOOKING-04 paid Cart V2 leaves F2 pending and flags unsupported native confirmation", async () => {
  wixDataMock._reset();
  nativeConfirmationCalls.length = 0;
  nativeBookingStatuses.set(F2_BOOKING_ID, "CREATED");
  wixDataMock._store.set("CitasF2", [
    seedCita({
      bookingStatus: "PENDING",
      paymentStatus: "PENDING_PAYMENT",
      meta: { pairToken: PAIR_TOKEN, customSaga: true, paymentStatus: "PENDING_PAYMENT" },
    }),
    seedCita({
      _id: "cita-row-f2",
      bookingId: F2_BOOKING_ID,
      bookingType: "DUAL_F2",
      bookingStatus: "PENDING",
      paymentStatus: "PENDING_PAYMENT",
      meta: {
        pairToken: PAIR_TOKEN,
        customSaga: true,
        linkedF1BookingId: BOOKING_ID,
        paymentStatus: "PENDING_PAYMENT",
        noFee: true,
      },
    }),
  ]);

  const orderId = "44444444-4444-4444-8444-444444444444";
  activeOrder = {
    _id: orderId,
    paymentStatus: "PAID",
    priceSummary: { total: { amount: "0.00" } },
    lineItems: [{
      catalogReference: {
        appId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
        catalogItemId: BOOKING_ID,
      },
      quantity: 1,
      price: { amount: "0.00" },
    }],
  };
  activeOrderTransactions = { orderId, payments: [], refunds: [] };
  const result = await events.wixEcom_onOrderPaymentStatusUpdated({
    metadata: { id: "evt-order-paid-pending-004" },
    data: { order: activeOrder, previousPaymentStatus: "NOT_PAID" },
  });

  assert.equal(result.status, "OK");
  const rows = wixDataMock._store.get("CitasF2") || [];
  assert.equal(rows.length, 2);
  const f1 = rows.find(row => row.bookingId === BOOKING_ID);
  const f2 = rows.find(row => row.bookingId === F2_BOOKING_ID);
  assert.ok(f1);
  assert.ok(f2);
  assert.equal(f1.bookingStatus, "PENDING", "online payment must not confirm F1 via a booking confirmation endpoint");
  assert.equal(f1.paymentStatus, "PAID");
  assert.equal(f2.bookingStatus, "PENDING", "Wix eCommerce must not use a restricted Bookings confirmation API");
  assert.equal(f2.paymentStatus, "EXEMPT");
  for (const row of [f1, f2]) {
    assert.equal(row.orderId, orderId);
    assert.equal(Object.hasOwn(row.meta, "paymentStatus"), false);
    assert.equal(Object.hasOwn(row.meta, "orderId"), false);
    assert.equal(row.pairToken, PAIR_TOKEN);
  }
  assert.equal(f1.bookingType, "DUAL_F1");
  assert.equal(f2.bookingType, "DUAL_F2");
  assert.equal(f2.meta.noFee, true);
  assert.equal(nativeConfirmationCalls.length, 0, "eCommerce checkout must not invoke Confirm Booking or Confirm Or Decline Booking");
  const lifecycleAlert = (wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [])
    .find(row => row.eventType === "DUAL_F2_NATIVE_LIFECYCLE_REVIEW_REQUIRED");
  assert.ok(lifecycleAlert);
  assert.equal(lifecycleAlert.status, IC.CONTROL_STATUS.OPEN);
  assert.equal(lifecycleAlert.payload.data.reasonCode, "ECOMMERCE_CHECKOUT_CONFIRMATION_API_RESTRICTED");
});


test("EVENT-BOOKING-05 order cancellation matches the Bookings catalog GUID and cancels both dual rows", async () => {
  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", [
    seedCita({
      bookingStatus: "PENDING",
      meta: { pairToken: PAIR_TOKEN, customSaga: true },
    }),
    seedCita({
      _id: "cita-row-f2-cancel",
      bookingId: F2_BOOKING_ID,
      bookingType: "DUAL_F2",
      bookingStatus: "PENDING",
      meta: {
        pairToken: PAIR_TOKEN,
        customSaga: true,
        linkedF1BookingId: BOOKING_ID,
        noFee: true,
      },
    }),
  ]);

  const result = await events.wixEcom_onOrderCanceled({
    metadata: { id: "order-canceled-dual-event-005" },
    order: {
      _id: "order-canceled-dual-005",
      lineItems: [{
        catalogReference: {
          appId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
          catalogItemId: BOOKING_ID,
        },
      }],
    },
  });

  assert.equal(result.status, "OK");
  const rows = wixDataMock._store.get("CitasF2") || [];
  assert.equal(rows.length, 2);
  for (const row of rows) {
    assert.equal(row.bookingStatus, "CANCELED");
    assert.equal(row.pairToken, PAIR_TOKEN);
  }
  assert.deepEqual(nativeCancellationCalls.map((call) => call.id).sort(), [BOOKING_ID, F2_BOOKING_ID].sort());
  assert.ok(nativeCancellationCalls.every((call) =>
    call.options.participantNotification.notifyParticipants === false &&
    call.options.flowControlSettings.ignoreCancellationPolicy === true
  ));
});



const STAFF_MEMBER_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

test("EVENT-BOOKING-07 maps staffMemberId to resourceId and eventsScheduleId from native Wix Bookings Staff", async () => {
  wixDataMock._reset();
  clearNativeStaffDirectory();
  setNativeStaffDirectory([{
    _id: STAFF_MEMBER_ID,
    resourceId: RESOURCE_ID,
    name: "Native staff test",
    resource: { eventsSchedule: { _id: SCHEDULE_ID } },
  }]);

  const booking = nativeBooking({
    id: "88888888-8888-4888-8888-888888888888",
    staffMemberId: STAFF_MEMBER_ID,
    bookedEntity: {
      title: "synthetic booking mapped staff",
      slot: { serviceId: SERVICE_ID, startDate: "2026-10-22T09:00:00.000Z", endDate: "2026-10-22T09:30:00.000Z" },
    },
  });
  const result = await events.wixBookingsV2_onBookingConfirmed(
    bookingConfirmedEvent("evt-native-confirm-007", booking)
  );

  assert.equal(result.status, "OK");
  assert.equal(result.ledgerCreated, true);
  const row = (wixDataMock._store.get("CitasF2") || [])[0];
  assert.equal(row.resourceId, RESOURCE_ID);
  assert.equal(row.scheduleId, SCHEDULE_ID);
  clearNativeStaffDirectory();
});

test("EVENT-BOOKING-08 fails closed when Wix Bookings returns ambiguous staffMemberId mappings", async () => {
  wixDataMock._reset();
  clearNativeStaffDirectory();
  setNativeStaffDirectory([
    {
      _id: STAFF_MEMBER_ID,
      resourceId: RESOURCE_ID,
      name: "Native staff A",
      resource: { eventsSchedule: { _id: SCHEDULE_ID } },
    },
    {
      _id: STAFF_MEMBER_ID,
      resourceId: "99999999-9999-4999-8999-999999999999",
      name: "Native staff duplicate",
      resource: { eventsSchedule: { _id: SCHEDULE_ID } },
    },
  ]);
  const booking = nativeBooking({
    id: "77777777-7777-4777-8777-777777777777",
    staffMemberId: STAFF_MEMBER_ID,
    bookedEntity: { title: "Synthetic ambiguous mapping", slot: { serviceId: SERVICE_ID } },
  });

  await assert.rejects(
    events.wixBookingsV2_onBookingConfirmed(
      bookingConfirmedEvent("evt-native-confirm-008", booking)
    ),
    /BOOKINGS_STAFF_MEMBER_AMBIGUOUS/
  );
  assert.equal((wixDataMock._store.get("CitasF2") || []).length, 0);
  const controls = wixDataMock._store.get("ControlOperativo") || [];
  assert.equal(controls.filter(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT).length, 0);
  assert.equal(controls.filter(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_CLAIM && row.status === IC.WEBHOOK_CLAIM_STATUS.FAILED_RETRYABLE).length, 1);
  clearNativeStaffDirectory();
});

test("EVENT-BOOKING-06 native Bookings V2 cancellation consumes metadata.id + data.booking._id", async () => {
  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", [
    seedCita({
      bookingType: "SIMPLE",
      pairToken: null,
      bookingStatus: "CONFIRMED",
      paymentStatus: "NOT_PAID",
      meta: { customSaga: true },
    }),
  ]);

  const result = await events.wixBookingsV2_onBookingCanceled({
    metadata: { id: "evt-native-cancel-006" },
    data: {
      booking: {
        id: BOOKING_ID,
        _id: BOOKING_ID,
        status: "CANCELED",
      },
    },
  });

  assert.equal(result.status, "OK");
  assert.equal(result.eventId, "evt-native-cancel-006");

  const rows = wixDataMock._store.get("CitasF2") || [];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].bookingId, BOOKING_ID);
  assert.equal(rows[0].bookingStatus, "CANCELED");

  const markers = wixDataMock._store.get("ControlOperativo") || [];
  assert.equal(markers.filter(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === "evt-native-cancel-006" && row.payload?.eventType === "BOOKING_CANCELED").length, 1);
});


test("EVENT-PAYMENT-09 official Wix eCommerce paid event appends WIX_PAYMENTS ledger and reconciles the full dual booking idempotently", async () => {
  wixDataMock._reset();
  nativeConfirmationCalls.length = 0;
  seedCajaPrincipal();

  const secretState = globalThis.__mmSecretsState || (globalThis.__mmSecretsState = { _map: {}, _default: "mock-secret" });
  secretState._map.MM_FISCAL_ISSUER_CONFIG = JSON.stringify({
    nifEmisor: "B12345674", razonSocial: "Titular sintético de pruebas", domicilioFiscal: "Zaragoza, España",
    softwareName: "MarianMadridSIF", softwareVersion: "TEST-ONLY-1.0", softwareId: "MM", installationNumber: "TEST-1",
    verifactuOnlyUse: false, multiTaxpayerUse: true, multipleTaxpayersIndicator: true,
    fechaInicioVerifactu: "2027-07-01", series: { F1: "F1", F2: "F2" },
  });

  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MAPA_STAFF, [
    syntheticFiscalSystemConfig(),
    {
      _id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      recordType: "TERCERO",
      taxId: "B12345674",
      legalName: "MARIAN MADRID",
      thirdPartyType: "EMISOR",
      address: null,
      schemaVersion: 1,
      traceId: "native-booking-sync-fiscal-fixture",
    },
  ]);

  wixDataMock._seed("CitasF2", [
    seedCita({
      bookingStatus: "PENDING",
      paymentStatus: "PENDING_PAYMENT",
      totalAmount: 45.5,
      meta: { pairToken: PAIR_TOKEN, customSaga: true, paymentStatus: "PENDING_PAYMENT" },
    }),
    seedCita({
      _id: "cita-row-f2-paid",
      bookingId: F2_BOOKING_ID,
      bookingType: "DUAL_F2",
      bookingStatus: "PENDING",
      paymentStatus: "PENDING_PAYMENT",
      totalAmount: 0,
      meta: {
        pairToken: PAIR_TOKEN,
        customSaga: true,
        linkedF1BookingId: BOOKING_ID,
        paymentStatus: "PENDING_PAYMENT",
        noFee: true,
      },
    }),
  ]);

  const orderId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const eventId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const event = {
    metadata: {
      id: eventId,
      entityId: orderId,
      eventTime: "2026-11-09T10:00:00.000Z",
      triggeredByAnonymizeRequest: false,
    },
    data: {
      order: {
        _id: orderId,
        paymentStatus: "PAID",
        currency: "EUR",
        taxIncludedInPrices: true,
        taxInfo: { totalTax: { amount: "7.90" }, taxBreakdown: [] },
        priceSummary: {
          subtotal: { amount: "37.60" },
          tax: { amount: "7.90" },
          total: { amount: "45.50" },
          totalPrice: { amount: "45.50" },
        },
        lineItems: [{
          catalogReference: {
            appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS,
            catalogItemId: BOOKING_ID,
          },
          productName: { original: "Synthetic booking service" },
          quantity: 1,
          price: { amount: "120.00" },
          totalPriceAfterTax: { amount: "45.50" },
          taxInfo: {
            taxableAmount: { amount: "37.60" },
            taxAmount: { amount: "7.90" },
            taxRate: "0.21",
            taxBreakdown: [],
          },
        }],
      },
      previousPaymentStatus: "PENDING",
    },
  };

  activeOrder = event.data.order;
  activeOrderTransactions = {
    orderId,
    payments: [{
      id: "approved-online-full-payment",
      status: "APPROVED",
      amount: { amount: "45.50" },
      regularPaymentDetails: {
        offlinePayment: false,
        gatewayTransactionId: "gateway-online-payment-001",
        paymentMethodName: { siteLanguageName: "Credit/Debit Cards" },
      },
    }],
    refunds: [],
  };
  nativeBookingStatuses.set(F2_BOOKING_ID, "CREATED");
  const result = await events.wixEcom_onOrderPaymentStatusUpdated(event);
  assert.equal(result.status, "OK");

  const movements = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || [];
  assert.equal(movements.length, 1, "paid webhook must append a ledger movement; recovery/control state: " + JSON.stringify(wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || []));
  const movement = movements[0];
  assert.ok(movement.recordTimestamp instanceof Date, "CMS recordTimestamp must be a DateTime value");
  assert.ok(movement.generationTimestamp instanceof Date, "CMS generationTimestamp must be a DateTime value");
  assert.ok(Number.isFinite(movement.recordTimestamp.getTime()));
  assert.ok(Number.isFinite(movement.generationTimestamp.getTime()));
  assert.ok(movement.payloadFiscal?.generationTimestamp && typeof movement.payloadFiscal.generationTimestamp === "object",
    "the fiscal payload keeps its separate generation timestamp structure");
  const cajaRows = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CAJA_ACTUAL) || [];
  assert.equal(cajaRows.length, 1, "fiscal sequence must remain on the only CajaActual item");
  assert.equal(cajaRows[0]._id, "SINGLE_ITEM_ID");
  assert.equal(cajaRows[0].sequenceCounters.seqGlobal, 1);
  assert.equal(movement.transactionId, "ORDER-" + orderId);
  assert.equal(movement.orderId, orderId);
  assert.equal(movement.totalAmount, 45.5, "official priceSummary.totalPrice must take precedence over the line-item fallback");
  assert.equal(movement.taxBase, 37.6);
  assert.equal(movement.taxAmount, 7.9);
  assert.equal(movement.tipoImpositivo, 0.21);
  assert.equal(movement.desgloseDetallado?.[0]?.cuota, 7.9);
  assert.equal(movement.paymentMethod, IC.PAYMENT_METHOD.WIX_PAYMENTS);
  assert.equal(movement.movementType, IC.MOVEMENT_TYPE.VENTA_ONLINE);
  assert.equal(movement.channelType, IC.CHANNEL_TYPE.ONLINE);
  assert.deepEqual(movement.linkedBookingIds, [BOOKING_ID]);
  assert.match(movement.hash, /^[a-f0-9]{64}$/i);

  const citas = wixDataMock._store.get("CitasF2") || [];
  assert.equal(citas.length, 2);
  const f1Cita = citas.find((row) => row.bookingId === BOOKING_ID);
  const f2Cita = citas.find((row) => row.bookingId === F2_BOOKING_ID);
  assert.equal(f1Cita.paymentStatus, IC.PAYMENT_STATUS.PAID);
  assert.equal(f1Cita.bookingStatus, "PENDING", "Cart V2 must not confirm F1 through a booking confirmation API");
  assert.equal(f2Cita.paymentStatus, IC.PAYMENT_STATUS.EXEMPT);
  assert.equal(f2Cita.bookingStatus, "PENDING");
  for (const row of [f1Cita, f2Cita]) {
    assert.equal(row.orderId, orderId);
    assert.equal(Object.hasOwn(row.meta, "paymentStatus"), false);
    assert.equal(Object.hasOwn(row.meta, "orderId"), false);
    assert.equal(row.pairToken, PAIR_TOKEN);
  }

  assert.equal(nativeConfirmationCalls.length, 0);
  const lifecycleAlert = (wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [])
    .find(row => row.eventType === "DUAL_F2_NATIVE_LIFECYCLE_REVIEW_REQUIRED");
  assert.ok(lifecycleAlert);
  assert.equal(lifecycleAlert.payload.data.reasonCode, "ECOMMERCE_CHECKOUT_CONFIRMATION_API_RESTRICTED");

  const controlRows = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  assert.equal(
    controlRows.filter(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === eventId).length,
    1,
    "official metadata.id must be persisted as the webhook idempotency marker"
  );

  const sameEventReplay = await events.wixEcom_onOrderPaymentStatusUpdated(event);
  assert.equal(sameEventReplay.status, "OK");
  assert.equal(sameEventReplay.duplicate, true);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 1);

  const newEventReplay = await events.wixEcom_onOrderPaymentStatusUpdated({
    ...event,
    metadata: { ...event.metadata, id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" },
  });
  assert.equal(newEventReplay.status, "OK");
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 1,
    "stable ORDER-{orderId} transaction id must prevent a second fiscal movement");
});

test("EVENT-REFUND-01 defers incomplete refunds, records successful terminal amounts and replays idempotently", async () => {
  wixDataMock._reset();
  nativeConfirmationCalls.length = 0;
  seedCajaPrincipal();

  const secretState = globalThis.__mmSecretsState || (globalThis.__mmSecretsState = { _map: {}, _default: "mock-secret" });
  secretState._map.FISCAL_NIF_EMISOR = "B12345674";
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MAPA_STAFF, [
    syntheticFiscalSystemConfig(),
    {
      _id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      recordType: "TERCERO",
      taxId: "B12345674",
      legalName: "MARIAN MADRID",
      thirdPartyType: "EMISOR",
      address: null,
    },
  ]);
  wixDataMock._seed("CitasF2", [
    seedCita({
      bookingType: "DUAL_F1",
      bookingStatus: "PENDING",
      paymentStatus: "PENDING_PAYMENT",
      totalAmount: 45.5,
      meta: { pairToken: PAIR_TOKEN, customSaga: true, paymentStatus: "PENDING_PAYMENT" },
    }),
    seedCita({
      _id: "cita-row-refund-f2",
      bookingId: F2_BOOKING_ID,
      bookingType: "DUAL_F2",
      bookingStatus: "PENDING",
      paymentStatus: "PENDING_PAYMENT",
      totalAmount: 0,
      meta: {
        pairToken: PAIR_TOKEN,
        customSaga: true,
        linkedF1BookingId: BOOKING_ID,
        paymentStatus: "PENDING_PAYMENT",
        noFee: true,
      },
    }),
  ]);

  const orderId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const refundId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  activeOrder = {
    _id: orderId,
    paymentStatus: "PAID",
    currency: "EUR",
    taxIncludedInPrices: true,
    taxInfo: { totalTax: { amount: "7.90" }, taxBreakdown: [] },
    priceSummary: {
      subtotal: { amount: "37.60" },
      tax: { amount: "7.90" },
      total: { amount: "45.50" },
      totalPrice: { amount: "45.50" },
    },
    lineItems: [{
      catalogReference: {
        appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS,
        catalogItemId: BOOKING_ID,
      },
      productName: { original: "Synthetic booking service" },
      quantity: 1,
      price: { amount: "120.00" },
      totalPriceAfterTax: { amount: "45.50" },
      taxInfo: {
        taxableAmount: { amount: "37.60" },
        taxAmount: { amount: "7.90" },
        taxRate: "0.21",
        taxBreakdown: [],
      },
    }],
  };
  activeOrderTransactions = {
    orderId,
    payments: [{
      id: "approved-online-refund-origin",
      status: "APPROVED",
      amount: { amount: "45.50" },
      regularPaymentDetails: {
        offlinePayment: false,
        gatewayTransactionId: "gateway-refund-origin-001",
        paymentMethodName: { siteLanguageName: "Credit/Debit Cards" },
      },
    }],
    refunds: [],
  };
  nativeBookingStatuses.set(F2_BOOKING_ID, "CREATED");
  nativeBookingStatuses.set(BOOKING_ID, "CREATED");
  nativeCancellationCalls.length = 0;

  const paid = await events.wixEcom_onOrderPaymentStatusUpdated({
    metadata: { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1" },
    data: { order: activeOrder, previousPaymentStatus: "NOT_PAID" },
  });
  assert.equal(paid.status, "OK");
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 1);

  await assert.rejects(
    events.wixEcom_onOrderPaymentStatusUpdated({
      metadata: { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb7" },
      data: {
        order: { ...activeOrder, currency: "USD", paymentStatus: "PARTIALLY_REFUNDED" },
        previousPaymentStatus: "PAID",
      },
    }),
    /REFUND_CURRENCY_UNSUPPORTED/
  );
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 1,
    "refunds outside the canonical EUR site currency must not append a fiscal correction");

  activeOrderTransactions = {
    orderId,
    payments: [],
    refunds: [{
      id: refundId,
      transactions: [
        { paymentId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", refundStatus: "SUCCEEDED", amount: { amount: "10.00" } },
        { paymentId: "ffffffff-ffff-4fff-8fff-ffffffffffff", refundStatus: "PENDING", amount: { amount: "5.00" } },
      ],
      summary: { refunded: { amount: "10.00" } },
    }],
  };
  await assert.rejects(
    events.wixEcom_onOrderPaymentStatusUpdated({
      metadata: { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2" },
      data: {
        order: { ...activeOrder, paymentStatus: "PARTIALLY_REFUNDED" },
        previousPaymentStatus: "PAID",
      },
    }),
    /REFUND_TRANSACTIONS_PENDING/
  );
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 1,
    "a refund with any unresolved provider transaction must not append a fiscal correction");

  activeOrderTransactions.refunds[0].transactions[1].refundStatus = "FAILED";
  const completed = await events.wixEcom_onOrderUpdated({
    metadata: { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3" },
    data: { order: { ...activeOrder, paymentStatus: "PARTIALLY_REFUNDED" } },
  });
  assert.equal(completed.status, "OK");
  assert.equal(completed.completedRefundCount, 1);

  const movements = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || [];
  assert.equal(movements.length, 2);
  const refundMovement = movements.find(row => row.transactionId === "REFUND-" + orderId + "-" + refundId);
  assert.ok(refundMovement);
  assert.equal(refundMovement.totalAmount, -10);
  assert.equal(refundMovement.taxBase, -8.26);
  assert.equal(refundMovement.taxAmount, -1.74);

  let refundCitas = wixDataMock._store.get("CitasF2") || [];
  let cita = refundCitas.find(row => row.bookingId === BOOKING_ID);
  let f2RefundCita = refundCitas.find(row => row.bookingId === F2_BOOKING_ID);
  assert.equal(cita.paymentStatus, IC.PAYMENT_STATUS.PARTIALLY_REFUNDED);
  assert.equal(cita.bookingStatus, "PENDING");
  assert.equal(f2RefundCita.paymentStatus, IC.PAYMENT_STATUS.EXEMPT);
  assert.equal(f2RefundCita.bookingStatus, "PENDING");

  assert.equal(nativeConfirmationCalls.length, 0);
  const lifecycleAlert = (wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [])
    .find(row => row.eventType === "DUAL_F2_NATIVE_LIFECYCLE_REVIEW_REQUIRED");
  assert.ok(lifecycleAlert);

  const secondRefundId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
  activeOrderTransactions.refunds.push({
    id: secondRefundId,
    transactions: [
      { paymentId: "99999999-9999-4999-8999-999999999999", refundStatus: "SUCCEEDED", amount: { amount: "35.50" } },
    ],
    summary: { refunded: { amount: "35.50" } },
  });
  const fullyRefunded = await events.wixEcom_onOrderUpdated({
    metadata: { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4" },
    data: { order: { ...activeOrder, paymentStatus: "FULLY_REFUNDED" } },
  });
  assert.equal(fullyRefunded.status, "OK");
  assert.equal(fullyRefunded.completedRefundCount, 2);
  let finalMovements = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || [];
  assert.equal(finalMovements.length, 3);
  const finalRefundMovement = finalMovements.find(row => row.transactionId === "REFUND-" + orderId + "-" + secondRefundId);
  assert.ok(finalRefundMovement);
  assert.equal(finalRefundMovement.totalAmount, -35.5);
  assert.equal(finalRefundMovement.taxBase, -29.34);
  assert.equal(finalRefundMovement.taxAmount, -6.16);
  refundCitas = wixDataMock._store.get("CitasF2") || [];
  cita = refundCitas.find(row => row.bookingId === BOOKING_ID);
  f2RefundCita = refundCitas.find(row => row.bookingId === F2_BOOKING_ID);
  assert.equal(cita.paymentStatus, IC.PAYMENT_STATUS.REFUNDED);
  assert.equal(cita.bookingStatus, "CANCELED");
  assert.equal(f2RefundCita.paymentStatus, IC.PAYMENT_STATUS.EXEMPT);
  assert.equal(f2RefundCita.bookingStatus, "CANCELED");
  assert.deepEqual(nativeCancellationCalls.map((call) => call.id).sort(), [BOOKING_ID, F2_BOOKING_ID].sort());
  assert.ok(nativeCancellationCalls.every((call) => call.options.participantNotification.notifyParticipants === false));

  const replay = await events.wixEcom_onOrderUpdated({
    metadata: { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5" },
    data: { order: { ...activeOrder, paymentStatus: "FULLY_REFUNDED" } },
  });
  assert.equal(replay.status, "OK");
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 3,
    "a completed refund replay must not append a second rectification");

  const concurrentResults = await Promise.all([
    events.wixEcom_onOrderUpdated({
      metadata: { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6" },
      data: { order: { ...activeOrder, paymentStatus: "FULLY_REFUNDED" } },
    }),
    events.wixEcom_onOrderUpdated({
      metadata: { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb7" },
      data: { order: { ...activeOrder, paymentStatus: "FULLY_REFUNDED" } },
    }),
  ]);
  assert.equal(concurrentResults.every(result => result.status === "OK"), true);
  finalMovements = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || [];
  assert.equal(finalMovements.length, 3, "concurrent refund events must not duplicate fiscal rectifications");
  assert.equal(finalMovements.filter(row => row.transactionId === "REFUND-" + orderId + "-" + refundId).length, 1);
  assert.equal(finalMovements.filter(row => row.transactionId === "REFUND-" + orderId + "-" + secondRefundId).length, 1);
});

test("EVENT-BOOKING-RESCHEDULE-01 native reschedule updates only the affected CitasF2 phase and flags its dual sibling", async () => {
  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", [
    seedCita({
      revision: 3,
      paymentStatus: "PAID",
      bookingStatus: "CONFIRMED",
      orderId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    }),
    seedCita({
      _id: "cita-row-f2",
      bookingId: F2_BOOKING_ID,
      bookingType: "DUAL_F2",
      revision: 3,
      paymentStatus: "PAID",
      bookingStatus: "CONFIRMED",
      meta: { pairToken: PAIR_TOKEN, customSaga: true, linkedF1BookingId: BOOKING_ID },
    }),
  ]);

  const result = await events.wixBookings_onBookingRescheduled({
    metadata: { id: "native-reschedule-event-01" },
    data: {
      booking: {
        id: BOOKING_ID,
        _id: BOOKING_ID,
        revision: 4,
        startDate: "2026-11-10T10:00:00.000Z",
        endDate: "2026-11-10T10:30:00.000Z",
        bookedEntity: {
          slot: {
            serviceId: SERVICE_ID,
            scheduleId: SCHEDULE_ID,
            startDate: "2026-11-10T11:00:00",
            endDate: "2026-11-10T11:30:00",
            resource: { id: RESOURCE_ID, scheduleId: SCHEDULE_ID },
          },
        },
      },
    },
  });

  assert.equal(result.status, "OK", JSON.stringify(result));
  assert.equal(result.pairRepairRequired, true);
  assert.equal(result.updated, true);
  const rows = wixDataMock._store.get("CitasF2") || [];
  const f1 = rows.find(row => row.bookingId === BOOKING_ID);
  const f2 = rows.find(row => row.bookingId === F2_BOOKING_ID);
  assert.equal(new Date(f1.slotStart).toISOString(), "2026-11-10T10:00:00.000Z");
  assert.equal(new Date(f1.slotEnd).toISOString(), "2026-11-10T10:30:00.000Z");
  assert.equal(f1.dateYmd.toISOString(), "2026-11-10T00:00:00.000Z");
  assert.equal(f1.revision, 4);
  assert.equal(f1.paymentStatus, "PAID");
  assert.equal(f1.bookingStatus, "CONFIRMED");
  assert.equal(f1.orderId, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  assert.equal(new Date(f2.slotStart).toISOString(), "2026-10-22T09:00:00.000Z");
  assert.equal(f2.paymentStatus, "PAID");
  assert.equal(f2.pairToken, PAIR_TOKEN);

  const alerts = (wixDataMock._store.get("ControlOperativo") || []).filter(
    row => row.eventType === "DUAL_BOOKING_NATIVE_RESCHEDULE_MISMATCH"
  );
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].status, "OPEN");
  assert.equal(alerts[0].payload.data.bookingId, BOOKING_ID);
  assert.equal(alerts[0].payload.data.pairedBookingId, F2_BOOKING_ID);
});

test("EVENT-BOOKING-RESCHEDULE-02 duplicate native reschedule event is idempotent", async () => {
  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", [
    seedCita({
      revision: 4,
      slotStart: new Date("2026-11-10T10:00:00.000Z"),
      slotEnd: new Date("2026-11-10T10:30:00.000Z"),
      dateYmd: "2026-11-10",
    }),
    seedCita({
      _id: "cita-row-f2",
      bookingId: F2_BOOKING_ID,
      bookingType: "DUAL_F2",
      meta: { pairToken: PAIR_TOKEN, customSaga: true },
    }),
  ]);
  wixDataMock._store.set("ControlOperativo", [{
    _id: "processed-event-marker",
    controlType: IC.CONTROL_TYPE.WEBHOOK_EVENT,
    dedupeKey: "WEBHOOK_aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02",
    eventId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02",
    status: IC.CONTROL_STATUS.COMPLETED,
    payload: { eventType: "BOOKING_RESCHEDULED" },
  }]);

  const result = await events.wixBookings_onBookingRescheduled({
    metadata: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02" },
    data: {
      booking: {
        id: BOOKING_ID,
        revision: 4,
        startDate: "2026-11-10T10:00:00.000Z",
        endDate: "2026-11-10T10:30:00.000Z",
        bookedEntity: {
          slot: {
            serviceId: SERVICE_ID,
            scheduleId: SCHEDULE_ID,
            resource: { id: RESOURCE_ID, scheduleId: SCHEDULE_ID },
          },
        },
      },
    },
  });

  assert.equal(result.status, "OK", JSON.stringify(result));
  assert.equal(result.updated, false);
  assert.equal((wixDataMock._store.get("ControlOperativo") || []).filter(
    row => row.eventType === "DUAL_BOOKING_NATIVE_RESCHEDULE_MISMATCH"
  ).length, 1);
});

test("EVENT-BOOKING-RESCHEDULE-03 missing CitasF2 projection is retriable and never creates a partial row", async () => {
  wixDataMock._reset();
  await assert.rejects(
    events.wixBookings_onBookingRescheduled({
      metadata: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03" },
      data: {
        booking: {
          id: BOOKING_ID,
          revision: 4,
          startDate: "2026-11-10T10:00:00.000Z",
          endDate: "2026-11-10T10:30:00.000Z",
          bookedEntity: { slot: { serviceId: SERVICE_ID } },
        },
      },
    }),
    /RESCHEDULED_BOOKING_CITASF2_NOT_FOUND/
  );
  assert.equal((wixDataMock._store.get("CitasF2") || []).length, 0);
  const controlRows = wixDataMock._store.get("ControlOperativo") || [];
  assert.equal(controlRows.filter(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT).length, 0);
  assert.equal(controlRows.filter(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_CLAIM && row.status === IC.WEBHOOK_CLAIM_STATUS.FAILED_RETRYABLE).length, 1);
});

test("EVENT-BOOKING-RESCHEDULE-04 older native reschedule revision cannot roll a newer CitasF2 slot back", async () => {
  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", [
    seedCita({
      revision: 5,
      slotStart: new Date("2026-11-12T10:00:00.000Z"),
      slotEnd: new Date("2026-11-12T10:30:00.000Z"),
      dateYmd: "2026-11-12",
    }),
  ]);
  const result = await events.wixBookings_onBookingRescheduled({
    metadata: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa04" },
    data: {
      booking: {
        id: BOOKING_ID,
        revision: 4,
        startDate: "2026-11-10T10:00:00.000Z",
        endDate: "2026-11-10T10:30:00.000Z",
        bookedEntity: {
          slot: {
            serviceId: SERVICE_ID,
            scheduleId: SCHEDULE_ID,
            resource: { id: RESOURCE_ID, scheduleId: SCHEDULE_ID },
          },
        },
      },
    },
  });
  assert.equal(result.status, "OK");
  assert.equal(result.stale, true);
  const row = (wixDataMock._store.get("CitasF2") || [])[0];
  assert.equal(new Date(row.slotStart).toISOString(), "2026-11-12T10:00:00.000Z");
  assert.equal(row.revision, 5);
});


test("EVENT-BOOKING-09 native SDK resource _id is accepted by the CitasF2 projection writer", async () => {
  wixDataMock._reset();
  const booking = nativeBooking({
    id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    bookedEntity: {
      title: "Synthetic booking SDK resource id",
      slot: {
        serviceId: SERVICE_ID,
        scheduleId: SCHEDULE_ID,
        startDate: "2026-10-22T09:00:00.000Z",
        endDate: "2026-10-22T09:30:00.000Z",
        resource: { _id: RESOURCE_ID, name: "Synthetic SDK Staff" },
      },
    },
  });
  const result = await events.wixBookingsV2_onBookingConfirmed(
    bookingConfirmedEvent("evt-native-confirm-009", booking)
  );
  assert.equal(result.status, "OK");
  const row = (wixDataMock._store.get("CitasF2") || [])[0];
  assert.equal(row.resourceId, RESOURCE_ID);
  assert.equal(row.scheduleId, SCHEDULE_ID);
});

test("EVENT-BOOKING-10 controlled reconciliation projects confirmed unpaid bookings and is idempotent", async () => {
  wixDataMock._reset();
  const booking = nativeBooking({
    id: "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff",
    status: "CONFIRMED",
    paymentStatus: "NOT_PAID",
    bookedEntity: {
      title: "Synthetic booking reconciliation",
      slot: {
        serviceId: SERVICE_ID,
        scheduleId: SCHEDULE_ID,
        startDate: "2026-10-22T09:00:00.000Z",
        endDate: "2026-10-22T09:30:00.000Z",
        resource: { _id: RESOURCE_ID, name: "Synthetic SDK Staff" },
      },
    },
  });
  const first = await events.reconcileConfirmedNativeBookingProjectionInternal(booking, "trace-reconcile-booking");
  assert.equal(first.ok, true);
  assert.equal(first.created, true);
  assert.equal(first.amountReconciliationRequired, true);

  const rows = wixDataMock._store.get("CitasF2") || [];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].bookingId, booking.id);
  assert.equal(rows[0].bookingStatus, "CONFIRMED");
  assert.equal(rows[0].paymentStatus, "NOT_PAID");
  assert.equal(rows[0].totalAmount, 0);
  assert.equal(rows[0].meta.amountReconciliationRequired, true);

  const markers = wixDataMock._store.get("ControlOperativo") || [];
  assert.equal(markers.filter(row => row.payload?.eventType === "BOOKING_CONFIRMED_RECONCILED").length, 1);

  const replay = await events.reconcileConfirmedNativeBookingProjectionInternal(booking, "trace-reconcile-booking");
  assert.equal(replay.ok, true);
  assert.equal(replay.created, false);
  assert.equal((wixDataMock._store.get("CitasF2") || []).length, 1);
  assert.equal((wixDataMock._store.get("ControlOperativo") || []).filter(row => row.payload?.eventType === "BOOKING_CONFIRMED_RECONCILED").length, 1);
});

test("EVENT-BOOKING-11 controlled reconciliation refuses PAID bookings without ledger proof", async () => {
  wixDataMock._reset();
  const booking = nativeBooking({
    id: "cccccccc-dddd-4eee-8fff-aaaaaaaaaaaa",
    status: "CONFIRMED",
    paymentStatus: "PAID",
  });
  const result = await events.reconcileConfirmedNativeBookingProjectionInternal(booking, "trace-paid-booking");
  assert.equal(result.ok, false);
  assert.equal(result.reason, "NATIVE_BOOKING_PAYMENT_REQUIRES_LEDGER_RECONCILIATION");
  assert.equal((wixDataMock._store.get("CitasF2") || []).length, 0);
  assert.equal((wixDataMock._store.get("ControlOperativo") || []).length, 0);
});


test("EVENT-ORDER-NATIVE-STOCK-10 order-created marks mixed Wix catalog orders without custom stock writes", async () => {
  wixDataMock._reset();
  const orderId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const eventId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const event = {
    metadata: { id: eventId },
    data: {
      order: {
        _id: orderId,
        status: "APPROVED",
        paymentStatus: "NOT_PAID",
        lineItems: [
          {
            catalogReference: {
              appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS,
              catalogItemId: BOOKING_ID,
            },
          },
          {
            catalogReference: {
              appId: IC.WIX_CATALOG_APP_IDS.STORES,
              catalogItemId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
            },
          },
        ],
      },
    },
  };

  const first = await events.wixEcom_onOrderCreated(event);
  const replay = await events.wixEcom_onOrderCreated(event);

  assert.equal(first.status, "OK");
  assert.equal(first.inventoryManagedBy, "WIX_NATIVE");
  assert.equal(replay.status, "OK");
  assert.equal(replay.duplicate, true);

  const markers = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  const marker = markers.find(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === eventId);
  assert.ok(marker);
  assert.equal(marker.payload?.metadata?.inventoryAuthority, "WIX_CATALOG_OWNER");
  assert.equal(marker.payload?.metadata?.inventoryAction, "NO_CUSTOM_STOCK_WRITE");
});


test("EVENT-PAYMENT-13 offline cash tender is never attributed to WIX_PAYMENTS", async () => {
  wixDataMock._reset();
  const orderId = "12121212-1212-4121-8121-121212121212";
  const order = {
    _id: orderId,
    paymentStatus: "PAID",
    channelInfo: { type: "WEB" },
    currency: "EUR",
    priceSummary: { total: { amount: "45.50" }, totalPrice: { amount: "45.50" } },
    lineItems: [{
      catalogReference: { appId: IC.WIX_CATALOG_APP_IDS.STORES, catalogItemId: "23232323-2323-4232-8232-232323232323" },
      quantity: 1,
      totalPriceAfterTax: { amount: "45.50" },
    }],
  };
  activeOrder = order;
  activeOrderTransactions = {
    orderId,
    payments: [{
      id: "offline-cash-payment",
      status: "APPROVED",
      amount: { amount: "45.50" },
      regularPaymentDetails: {
        offlinePayment: true,
        paymentMethodName: { userDefinedName: { predefined: "CASH" } },
      },
    }],
    refunds: [],
  };

  const result = await events.wixEcom_onOrderPaymentStatusUpdated({
    metadata: { id: "evt-offline-cash-tender-013" },
    data: { order, previousPaymentStatus: "PARTIALLY_PAID" },
  });

  assert.equal(result.fiscalStatus, "MANUAL_REVIEW_REQUIRED");
  assert.equal(result.automaticFiscalWrite, false);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
  const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  assert.ok(controls.some(row => row.eventType === "ECOM_ORDER_TENDER_FISCAL_REVIEW_REQUIRED"));
  assert.ok(controls.some(row => row.eventId === "evt-offline-cash-tender-013"));
});

test("EVENT-PAYMENT-14 mixed online deposit and offline Bizum balance require review without a WIX_PAYMENTS total", async () => {
  wixDataMock._reset();
  wixDataMock._seed("CitasF2", [seedCita()]);
  const orderId = "34343434-3434-4434-8434-343434343434";
  const order = {
    _id: orderId,
    paymentStatus: "PAID",
    channelInfo: { type: "WEB" },
    currency: "EUR",
    priceSummary: { total: { amount: "45.50" }, totalPrice: { amount: "45.50" } },
    lineItems: [{
      catalogReference: { appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS, catalogItemId: BOOKING_ID },
      quantity: 1,
      totalPriceAfterTax: { amount: "45.50" },
    }],
  };
  activeOrder = order;
  activeOrderTransactions = {
    orderId,
    payments: [
      {
        id: "online-deposit",
        status: "APPROVED",
        amount: { amount: "13.65" },
        regularPaymentDetails: {
          offlinePayment: false,
          gatewayTransactionId: "gateway-online-deposit-014",
          paymentMethodName: { siteLanguageName: "Credit/Debit Cards" },
        },
      },
      {
        id: "offline-bizum-balance",
        status: "APPROVED",
        amount: { amount: "31.85" },
        regularPaymentDetails: {
          offlinePayment: true,
          paymentMethodName: { userDefinedName: { custom: "Bizum · externo" } },
        },
      },
    ],
    refunds: [],
  };

  const result = await events.wixEcom_onOrderPaymentStatusUpdated({
    metadata: { id: "evt-mixed-bizum-tender-014" },
    data: { order, previousPaymentStatus: "PARTIALLY_PAID" },
  });

  assert.equal(result.fiscalStatus, "MANUAL_REVIEW_REQUIRED");
  assert.equal(result.automaticFiscalWrite, false);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
  const cita = (wixDataMock._store.get("CitasF2") || []).find(row => row.bookingId === BOOKING_ID);
  assert.equal(cita.paymentStatus, IC.PAYMENT_STATUS.PAID);
  assert.equal(cita.meta.fiscalLedgerStatus, "MANUAL_REVIEW_REQUIRED");
  const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  assert.ok(controls.some(row => row.eventType === "ECOM_ORDER_TENDER_FISCAL_REVIEW_REQUIRED"));
  const marker = controls.find(row =>
    row.controlType === "WEBHOOK_EVENT" &&
    row.eventId === "evt-mixed-bizum-tender-014"
  );
  assert.equal(marker.payload?.metadata?.automaticFiscalWrite, false);
});

test("EVENT-PAYMENT-15 transaction snapshot order identity mismatch fails closed", async () => {
  wixDataMock._reset();
  const orderId = "45454545-4545-4454-8454-454545454545";
  const order = {
    _id: orderId,
    paymentStatus: "PAID",
    channelInfo: { type: "WEB" },
    currency: "EUR",
    priceSummary: { total: { amount: "20.00" }, totalPrice: { amount: "20.00" } },
    lineItems: [{
      catalogReference: { appId: IC.WIX_CATALOG_APP_IDS.STORES, catalogItemId: "56565656-5656-4565-8565-565656565656" },
      quantity: 1,
      totalPriceAfterTax: { amount: "20.00" },
    }],
  };
  activeOrder = order;
  activeOrderTransactions = {
    orderId: "67676767-6767-4676-8676-676767676767",
    payments: [{
      id: "foreign-order-payment",
      status: "APPROVED",
      amount: { amount: "20.00" },
      regularPaymentDetails: {
        offlinePayment: false,
        gatewayTransactionId: "gateway-foreign-order-015",
      },
    }],
    refunds: [],
  };

  const result = await events.wixEcom_onOrderPaymentStatusUpdated({
    metadata: { id: "evt-transaction-order-mismatch-015" },
    data: { order, previousPaymentStatus: "PARTIALLY_PAID" },
  });

  assert.equal(result.fiscalStatus, "MANUAL_REVIEW_REQUIRED");
  assert.equal(result.automaticFiscalWrite, false);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
});

test("EVENT-PAYMENT-10 a failed strong ledger preflight read fails closed and never appends a second movement", async () => {
  wixDataMock._reset();
  seedCajaPrincipal();

  const secretState = globalThis.__mmSecretsState || (globalThis.__mmSecretsState = { _map: {}, _default: "mock-secret" });
  secretState._map.FISCAL_NIF_EMISOR = "B12345674";
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MAPA_STAFF, [{
    _id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    recordType: "TERCERO",
    taxId: "B12345674",
    legalName: "MARIAN MADRID",
    thirdPartyType: "EMISOR",
    address: null,
  }]);

  const orderId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
  const eventId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
  const order = {
    _id: orderId,
    paymentStatus: "PAID",
    currency: "EUR",
    taxIncludedInPrices: true,
    taxInfo: { totalTax: { amount: "7.90" }, taxBreakdown: [] },
    priceSummary: {
      subtotal: { amount: "37.60" },
      tax: { amount: "7.90" },
      total: { amount: "45.50" },
      totalPrice: { amount: "45.50" },
    },
    lineItems: [{
      catalogReference: {
        appId: IC.WIX_CATALOG_APP_IDS.STORES,
        catalogItemId: "11111111-1111-4111-8111-111111111111",
      },
      productName: { original: "Synthetic store item" },
      quantity: 1,
      totalPriceAfterTax: { amount: "45.50" },
      taxInfo: {
        taxableAmount: { amount: "37.60" },
        taxAmount: { amount: "7.90" },
        taxRate: "0.21",
        taxBreakdown: [],
      },
    }],
  };
  activeOrder = order;
  activeOrderTransactions = { orderId, payments: [], refunds: [] };

  const preflightError = new Error("SYNTHETIC_LEDGER_READ_FAILURE");
  // dataAccess captures the elevated query function at module initialization;
  // the harness exposes _findErrors specifically for deterministic late faults.
  wixDataMock._findErrors.set(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, preflightError);

  try {
    await assert.rejects(
      events.wixEcom_onOrderPaymentStatusUpdated({
        metadata: { id: eventId },
        data: { order, previousPaymentStatus: "PENDING" },
      }),
      /SYNTHETIC_LEDGER_READ_FAILURE/
    );
  } finally {
    wixDataMock._findErrors.delete(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA);
  }

  assert.equal(
    wixDataMock._calls.some(call => call.op === "query" && call.collection === IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA),
    true,
    "the injected failure must hit the existing-ledger strong read"
  );
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0,
    "a read failure must not be interpreted as an empty ledger");
  const claims = (wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [])
    .filter(row => row.controlType === IC.CONTROL_TYPE.WEBHOOK_CLAIM);
  assert.equal(claims.length, 1);
  assert.equal(claims[0].status, IC.WEBHOOK_CLAIM_STATUS.FAILED_RETRYABLE,
    "the failed event claim must remain retryable");
});


test("EVENT-PAYMENT-11 pending and failed PSP outcomes never create fiscal movements", async () => {
  const orderId = "22222222-2222-4222-8222-222222222222";
  const outcomes = ["PENDING", "NOT_PAID", "FAILED", "CANCELED"];

  for (const [index, paymentStatus] of outcomes.entries()) {
    wixDataMock._reset();
    wixDataMock._seed("CitasF2", [seedCita({
      bookingStatus: "PENDING",
      paymentStatus: "PENDING_PAYMENT",
      meta: { pairToken: PAIR_TOKEN, customSaga: true, paymentStatus: "PENDING_PAYMENT" },
    })]);
    const order = {
      _id: orderId,
      status: "PENDING",
      paymentStatus,
      currency: "EUR",
      priceSummary: { total: { amount: "45.50" } },
      lineItems: [{
        catalogReference: {
          appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS,
          catalogItemId: BOOKING_ID,
        },
        quantity: 1,
        price: { amount: "45.50" },
      }],
    };
    activeOrder = order;
    activeOrderTransactions = { orderId, payments: [], refunds: [] };

    const result = await events.wixEcom_onOrderPaymentStatusUpdated({
      metadata: { id: "psp-outcome-" + index + "-" + paymentStatus },
      data: { order, previousPaymentStatus: "PENDING" },
    });

    assert.equal(result.status, "OK", paymentStatus);
    assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0,
      paymentStatus + " must not append a sale movement");
    const cita = (wixDataMock._store.get("CitasF2") || []).find(row => row.bookingId === BOOKING_ID);
    assert.equal(cita.paymentStatus, "PENDING_PAYMENT", paymentStatus + " must not mark the booking paid");
  }
});


test("EVENT-PAYMENT-12 approved online deposit projects partial F1 balance and exempt F2 without fiscal writes", async () => {
  wixDataMock._reset();
  wixDataMock._seed("CitasF2", [
    seedCita({
      bookingStatus: "PENDING",
      paymentStatus: "PENDING_PAYMENT",
      meta: { pairToken: PAIR_TOKEN, customSaga: true, paymentStatus: "PENDING_PAYMENT" },
    }),
    seedCita({
      _id: "cita-row-f2",
      bookingId: F2_BOOKING_ID,
      bookingType: "DUAL_F2",
      bookingStatus: "PENDING",
      paymentStatus: "EXEMPT",
      meta: { pairToken: PAIR_TOKEN, customSaga: true, linkedF1BookingId: BOOKING_ID },
    }),
  ]);

  const orderId = "22222222-2222-4222-8222-222222222223";
  const order = {
    _id: orderId,
    status: "APPROVED",
    paymentStatus: "PARTIALLY_PAID",
    currency: "EUR",
    priceSummary: { total: { amount: "45.50" } },
    lineItems: [{
      catalogReference: {
        appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS,
        catalogItemId: BOOKING_ID,
      },
      quantity: 1,
      price: { amount: "45.50" },
      totalPriceAfterTax: { amount: "45.50" },
    }],
  };
  activeOrder = order;
  activeOrderTransactions = {
    orderId,
    payments: [{
      id: "approved-online-deposit",
      status: "APPROVED",
      amount: { amount: "13.65" },
      regularPaymentDetails: { offlinePayment: false },
    }],
    refunds: [],
  };

  const result = await events.wixEcom_onOrderPaymentStatusUpdated({
    metadata: { id: "partial-deposit-event-12" },
    data: { order, previousPaymentStatus: "NOT_PAID" },
  });

  assert.equal(result.status, "OK");
  assert.equal(result.paymentStatus, "PARTIALLY_PAID");
  const rows = wixDataMock._store.get("CitasF2") || [];
  const f1 = rows.find(row => row.bookingId === BOOKING_ID);
  const f2 = rows.find(row => row.bookingId === F2_BOOKING_ID);
  assert.ok(f1);
  assert.ok(f2);
  assert.equal(f1.paymentStatus, "PARTIALLY_PAID");
  assert.equal(f1[IC.BOOKING_FIELDS.ORDER_ID], orderId);
  assert.equal(f1.meta.partialPayment.amountPaidMinor, 1365);
  assert.equal(f1.meta.partialPayment.balanceDueMinor, 3185);
  assert.equal(f1.totalAmount, 42, "the canonical booking service amount remains unchanged; the order total includes tax");
  assert.equal(f2.paymentStatus, "EXEMPT");
  assert.equal(f2[IC.BOOKING_FIELDS.ORDER_ID], orderId);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0,
    "partial deposit projection must not write a fiscal/TPV sale movement");
});



test("FISCAL-P0-POS-01 POS paid and refunded orders never reach online fiscal writers", async () => {
  const orderId = "77777777-7777-4777-8777-777777777777";
  for (const [index, paymentStatus] of ["PAID", "PARTIALLY_REFUNDED"].entries()) {
    wixDataMock._reset();
    const order = {
      _id: orderId,
      paymentStatus,
      currency: "EUR",
      channelInfo: { type: "POS" },
      lineItems: [{
        catalogReference: {
          appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS,
          catalogItemId: BOOKING_ID,
        },
        quantity: 1,
      }],
    };
    activeOrder = order;
    activeOrderTransactions = {
      orderId,
      payments: [],
      refunds: [{ id: "pos-refund-" + index, transactions: [{ refundStatus: "SUCCEEDED" }] }],
    };

    const event = {
      metadata: { id: "pos-channel-event-" + index },
      data: { order, previousPaymentStatus: "PAID" },
    };
    const result = await events.wixEcom_onOrderPaymentStatusUpdated(event);
    assert.equal(result.fiscalStatus, "MANUAL_REVIEW_REQUIRED");
    assert.equal(result.sourceChannelType, "POS");
    assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
  }

  wixDataMock._reset();
  const refundedPosOrder = {
    _id: orderId,
    paymentStatus: "FULLY_REFUNDED",
    currency: "EUR",
    channelInfo: { type: "POS" },
    lineItems: [],
  };
  activeOrder = refundedPosOrder;
  const refundResult = await events.wixEcom_onOrderUpdated({
    metadata: { id: "pos-order-updated-refund-event" },
    data: { order: refundedPosOrder },
  });
  assert.equal(refundResult.fiscalStatus, "MANUAL_REVIEW_REQUIRED");
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
  const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  assert.ok(controls.some(row => row.eventType === "ECOM_NON_WEB_ORDER_FISCAL_REVIEW_REQUIRED"));
});

test("EVENT-WEBHOOK-CLAIM-01 successful no-op eCommerce delivery still writes an append-only event marker", async () => {
  wixDataMock._reset();
  const eventId = "evt-ecom-order-updated-noop-marker-001";
  const orderId = "99999999-9999-4999-8999-999999999991";

  const result = await events.wixEcom_onOrderUpdated({
    metadata: { id: eventId },
    data: {
      order: {
        id: orderId,
        paymentStatus: "PAID",
      },
    },
  });

  assert.deepEqual(result, { status: "OK", skipped: "ORDER_NOT_REFUNDED" });
  const rows = wixDataMock._store.get("ControlOperativo") || [];
  const markers = rows.filter(row =>
    row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT &&
    row.eventId === eventId
  );
  const claims = rows.filter(row =>
    row.controlType === IC.CONTROL_TYPE.WEBHOOK_CLAIM &&
    row.eventId === eventId
  );

  assert.equal(markers.length, 1);
  assert.equal(markers[0].eventType, "ORDER_UPDATED");
  assert.equal(markers[0].status, "COMPLETED");
  assert.equal(markers[0].payload.eventType, "ORDER_UPDATED");
  assert.equal(markers[0].payload.metadata.outcome, "OK");
  assert.equal(markers[0].payload.metadata.reasonCode, "ORDER_NOT_REFUNDED");
  assert.equal(markers[0].payload.metadata.orderId, orderId);
  assert.equal(markers[0].payload.metadata.markerFallback, true);
  assert.equal(claims.length, 1);
  assert.equal(claims[0].status, "COMPLETED");

  const replay = await events.wixEcom_onOrderUpdated({
    metadata: { id: eventId },
    data: { order: { id: orderId, paymentStatus: "PAID" } },
  });
  assert.deepEqual(replay, { status: "OK", duplicate: true });
  assert.equal(
    (wixDataMock._store.get("ControlOperativo") || []).filter(row =>
      row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === eventId
    ).length,
    1
  );
});



test("EVENT-PAYMENT-16 manual Cash and Other Payment Method labels never become WIX_PAYMENTS when offlinePayment is false", async () => {
  const labels = ["Cash", "Other Payment Method"];

  for (const [index, label] of labels.entries()) {
    wixDataMock._reset();
    const orderId = "78787878-7878-4787-8787-78787878787" + index;
    const eventId = "evt-online-manual-tender-label-016-" + index;
    const order = {
      _id: orderId,
      paymentStatus: "PAID",
      channelInfo: { type: "WEB" },
      currency: "EUR",
      priceSummary: { total: { amount: "45.50" }, totalPrice: { amount: "45.50" } },
      lineItems: [{
        catalogReference: {
          appId: IC.WIX_CATALOG_APP_IDS.STORES,
          catalogItemId: "89898989-8989-4898-8989-898989898989",
        },
        quantity: 1,
        totalPriceAfterTax: { amount: "45.50" },
      }],
    };
    activeOrder = order;
    activeOrderTransactions = {
      orderId,
      payments: [{
        id: "manual-labelled-online-payment-" + index,
        status: "APPROVED",
        amount: { amount: "45.50" },
        regularPaymentDetails: {
          offlinePayment: false,
          paymentMethod: label,
          paymentMethodName: {
            siteLanguageName: label,
            buyerLanguageName: label,
          },
          gatewayTransactionId: "gateway-manual-label-" + index,
        },
      }],
      refunds: [],
    };

    const result = await events.wixEcom_onOrderPaymentStatusUpdated({
      metadata: { id: eventId },
      data: { order, previousPaymentStatus: "PARTIALLY_PAID" },
    });

    assert.equal(result.fiscalStatus, "MANUAL_REVIEW_REQUIRED");
    assert.equal(result.automaticFiscalWrite, false);
    assert.equal(result.tenderReviewRequired, true);
    assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
    const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
    const alert = controls.find(row => row.eventType === "ECOM_ORDER_TENDER_FISCAL_REVIEW_REQUIRED");
    assert.ok(alert);
    assert.equal(alert.payload?.data?.reasonCode, "ORDER_ONLINE_MANUAL_TENDER_LABEL_CONFLICT");
  }
});


test("EVENT-BOOKING-RESCHEDULE-05 controlled dual-reschedule journal suppresses the native mismatch alert", async () => {
  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", [
    seedCita({
      revision: 3,
      paymentStatus: "PAID",
      bookingStatus: "CONFIRMED",
      meta: { pairToken: PAIR_TOKEN, customSaga: true },
    }),
    seedCita({
      _id: "cita-row-f2",
      bookingId: F2_BOOKING_ID,
      bookingType: "DUAL_F2",
      revision: 3,
      paymentStatus: "PAID",
      bookingStatus: "CONFIRMED",
      meta: { pairToken: PAIR_TOKEN, customSaga: true, linkedF1BookingId: BOOKING_ID },
    }),
  ]);
  wixDataMock._store.set("ControlOperativo", [{
    _id: "dual-reschedule-journal-active",
    controlType: IC.CONTROL_TYPE.SYSTEM_FLAG,
    eventType: "DUAL_RESCHEDULE_JOURNAL",
    status: "OPEN",
    payload: {
      operationType: "DUAL_RESCHEDULE",
      pairToken: PAIR_TOKEN,
      f1BookingId: BOOKING_ID,
      f2BookingId: F2_BOOKING_ID,
      selectedResourceId: RESOURCE_ID,
      targetF1: { serviceId: SERVICE_ID, localStartDate: "2026-11-10T11:00:00+01:00", localEndDate: "2026-11-10T11:30:00+01:00" },
      targetF2: { serviceId: SERVICE_ID, localStartDate: "2026-11-10T11:50:00", localEndDate: "2026-11-10T12:20:00" },
      status: "F1_IN_PROGRESS",
    },
  }]);

  const result = await events.wixBookings_onBookingRescheduled({
    metadata: { id: "controlled-dual-reschedule-event-05" },
    data: {
      booking: {
        id: BOOKING_ID,
        _id: BOOKING_ID,
        revision: 4,
        startDate: "2026-11-10T10:00:00.000Z",
        endDate: "2026-11-10T10:30:00.000Z",
        bookedEntity: {
          slot: {
            serviceId: SERVICE_ID,
            scheduleId: SCHEDULE_ID,
            startDate: "2026-11-10T11:00:00",
            endDate: "2026-11-10T11:30:00",
            resource: { id: RESOURCE_ID, scheduleId: SCHEDULE_ID },
          },
        },
      },
    },
  });

  assert.equal(result.status, "OK", JSON.stringify(result));
  assert.equal(result.pairRepairRequired, false);
  assert.equal(result.controlledDualReschedule, true);
  assert.equal(result.dualRescheduleJournalId, "dual-reschedule-journal-active");
  const alerts = (wixDataMock._store.get("ControlOperativo") || []).filter(
    row => row.eventType === "DUAL_BOOKING_NATIVE_RESCHEDULE_MISMATCH"
  );
  assert.equal(alerts.length, 0);
  const f1 = (wixDataMock._store.get("CitasF2") || []).find(row => row.bookingId === BOOKING_ID);
  assert.equal(f1.revision, 4);
});

test("EVENT-BOOKING-RESCHEDULE-06 completed dual-reschedule journal suppresses only its exact slot", async () => {
  const seedPair = () => [
    seedCita({
      revision: 3,
      paymentStatus: "PAID",
      bookingStatus: "CONFIRMED",
      meta: { pairToken: PAIR_TOKEN, customSaga: true },
    }),
    seedCita({
      _id: "cita-row-f2",
      bookingId: F2_BOOKING_ID,
      bookingType: "DUAL_F2",
      revision: 3,
      paymentStatus: "PAID",
      bookingStatus: "CONFIRMED",
      meta: { pairToken: PAIR_TOKEN, customSaga: true, linkedF1BookingId: BOOKING_ID },
    }),
  ];
  const completedJournal = {
    _id: "dual-reschedule-journal-completed",
    controlType: IC.CONTROL_TYPE.SYSTEM_FLAG,
    eventType: "DUAL_RESCHEDULE_JOURNAL",
    status: "OPEN",
    payload: {
      operationType: "DUAL_RESCHEDULE",
      pairToken: PAIR_TOKEN,
      f1BookingId: BOOKING_ID,
      f2BookingId: F2_BOOKING_ID,
      selectedResourceId: RESOURCE_ID,
      targetF1: { serviceId: SERVICE_ID, localStartDate: "2026-11-10T11:00:00", localEndDate: "2026-11-10T11:30:00" },
      targetF2: { serviceId: SERVICE_ID, localStartDate: "2026-11-10T11:50:00", localEndDate: "2026-11-10T12:20:00" },
      status: "COMPLETED",
      result: {
        f1: { bookingId: BOOKING_ID, slotStart: "2026-11-10T10:00:00.000Z", slotEnd: "2026-11-10T10:30:00.000Z" },
        f2: { bookingId: F2_BOOKING_ID, slotStart: "2026-11-10T10:50:00.000Z", slotEnd: "2026-11-10T11:20:00.000Z" },
      },
    },
  };

  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", seedPair());
  wixDataMock._store.set("ControlOperativo", [completedJournal]);
  const matching = await events.wixBookings_onBookingRescheduled({
    metadata: { id: "controlled-dual-reschedule-event-06a" },
    data: {
      booking: {
        id: BOOKING_ID,
        revision: 4,
        startDate: "2026-11-10T10:00:00.000Z",
        endDate: "2026-11-10T10:30:00.000Z",
        bookedEntity: { slot: { serviceId: SERVICE_ID, scheduleId: SCHEDULE_ID, resource: { id: RESOURCE_ID, scheduleId: SCHEDULE_ID } } },
      },
    },
  });
  assert.equal(matching.controlledDualReschedule, true);
  assert.equal((wixDataMock._store.get("ControlOperativo") || []).filter(
    row => row.eventType === "DUAL_BOOKING_NATIVE_RESCHEDULE_MISMATCH"
  ).length, 0);

  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", seedPair());
  wixDataMock._store.set("ControlOperativo", [completedJournal]);
  const laterNativeChange = await events.wixBookings_onBookingRescheduled({
    metadata: { id: "native-reschedule-after-completed-dual-event-06b" },
    data: {
      booking: {
        id: BOOKING_ID,
        revision: 4,
        startDate: "2026-11-10T10:00:00.000Z",
        endDate: "2026-11-10T10:30:00.000Z",
        bookedEntity: { slot: { serviceId: SERVICE_ID, scheduleId: SCHEDULE_ID, resource: { id: "22222222-2222-4222-8222-222222222222", scheduleId: SCHEDULE_ID } } },
      },
    },
  });
  assert.equal(laterNativeChange.controlledDualReschedule, false);
  assert.equal(laterNativeChange.pairRepairRequired, true);
  assert.equal((wixDataMock._store.get("ControlOperativo") || []).filter(
    row => row.eventType === "DUAL_BOOKING_NATIVE_RESCHEDULE_MISMATCH"
  ).length, 1);
});


test("EVENT-BOOKING-RESCHEDULE-07 active dual journal does not suppress a phase outside its exact target", async () => {
  wixDataMock._reset();
  wixDataMock._store.set("CitasF2", [
    seedCita({
      revision: 3,
      paymentStatus: "PAID",
      bookingStatus: "CONFIRMED",
      meta: { pairToken: PAIR_TOKEN, customSaga: true },
    }),
    seedCita({
      _id: "cita-row-f2",
      bookingId: F2_BOOKING_ID,
      bookingType: "DUAL_F2",
      revision: 3,
      paymentStatus: "PAID",
      bookingStatus: "CONFIRMED",
      meta: { pairToken: PAIR_TOKEN, customSaga: true, linkedF1BookingId: BOOKING_ID },
    }),
  ]);
  wixDataMock._store.set("ControlOperativo", [{
    _id: "dual-reschedule-journal-active-mismatched-target",
    controlType: IC.CONTROL_TYPE.SYSTEM_FLAG,
    eventType: "DUAL_RESCHEDULE_JOURNAL",
    status: "OPEN",
    payload: {
      operationType: "DUAL_RESCHEDULE",
      pairToken: PAIR_TOKEN,
      f1BookingId: BOOKING_ID,
      f2BookingId: F2_BOOKING_ID,
      selectedResourceId: RESOURCE_ID,
      targetF1: { serviceId: SERVICE_ID, localStartDate: "2026-11-10T12:00:00", localEndDate: "2026-11-10T12:30:00" },
      targetF2: { serviceId: SERVICE_ID, localStartDate: "2026-11-10T12:50:00", localEndDate: "2026-11-10T13:20:00" },
      status: "F1_IN_PROGRESS",
    },
  }]);

  const result = await events.wixBookings_onBookingRescheduled({
    metadata: { id: "native-reschedule-during-dual-journal-event-07" },
    data: {
      booking: {
        id: BOOKING_ID,
        _id: BOOKING_ID,
        revision: 4,
        startDate: "2026-11-10T10:00:00.000Z",
        endDate: "2026-11-10T10:30:00.000Z",
        bookedEntity: {
          slot: {
            serviceId: SERVICE_ID,
            scheduleId: SCHEDULE_ID,
            startDate: "2026-11-10T11:00:00",
            endDate: "2026-11-10T11:30:00",
            resource: { id: RESOURCE_ID, scheduleId: SCHEDULE_ID },
          },
        },
      },
    },
  });

  assert.equal(result.status, "OK", JSON.stringify(result));
  assert.equal(result.controlledDualReschedule, false);
  assert.equal(result.pairRepairRequired, true);
  const alerts = (wixDataMock._store.get("ControlOperativo") || []).filter(
    row => row.eventType === "DUAL_BOOKING_NATIVE_RESCHEDULE_MISMATCH"
  );
  assert.equal(alerts.length, 1);
});
