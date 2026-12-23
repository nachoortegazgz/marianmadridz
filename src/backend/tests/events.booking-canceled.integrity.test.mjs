import test from 'node:test';
import assert from 'node:assert/strict';

const { wixDataMock, mocks } = await import('./loader.mjs');
const IC = await import('backend/internalConfig.js');
const { wixBookingsV2_onBookingCanceled, buildCancellationRectificationTransactionId } = await import('backend/events.js');

const BOOKING_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const CITA_ID = '22222222-2222-4222-8222-222222222222';
const CITA_COLLECTION = IC.BUSINESS_COLLECTIONS.CITAS_F2;
const CONTROL_COLLECTION = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;

function canceledEvent() {
  return {
    metadata: { id: EVENT_ID },
    data: {
      booking: { id: BOOKING_ID, _id: BOOKING_ID, status: 'CANCELED' },
    },
  };
}

function seedCita() {
  wixDataMock._seed(CITA_COLLECTION, [{
    _id: CITA_ID,
    bookingId: BOOKING_ID,
    scheduleId: '99999999-9999-4999-8999-999999999999',
    traceId: 'trace-test-cita-cancel',
    bookingStatus: IC.CITAS_BOOKING_STATUS.CONFIRMED,
    paymentStatus: IC.CITAS_PAYMENT_STATUS.NOT_PAID,
    meta: {},
  }]);
  wixDataMock._seed(CONTROL_COLLECTION, []);
}

test.beforeEach(() => wixDataMock._reset());
test.afterEach(() => {
  delete mocks.sdk['bookings::getBooking'];
  delete mocks.sdk['bookings::cancelBooking'];
});

test('DUAL-CANCEL-03 native cancellation releases the sibling Wix booking and both CitasF2 rows', async () => {
  const f2 = '99999999-9999-4999-8999-999999999999';
  const pairToken = '33333333-3333-4333-8333-333333333333';
  const nativeStatuses = new Map([
    [BOOKING_ID, 'CANCELED'],
    [f2, 'CONFIRMED'],
  ]);
  const cancelCalls = [];
  wixDataMock._seed(CITA_COLLECTION, [
    {
      _id: 'dual-cita-f1',
      bookingId: BOOKING_ID,
      scheduleId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      pairToken,
      bookingType: IC.BOOKING_TYPE.DUAL_F1,
      bookingStatus: IC.CITAS_BOOKING_STATUS.CONFIRMED,
      paymentStatus: IC.CITAS_PAYMENT_STATUS.NOT_PAID,
      serviceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    },
    {
      _id: 'dual-cita-f2',
      bookingId: f2,
      scheduleId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      pairToken,
      bookingType: IC.BOOKING_TYPE.DUAL_F2,
      bookingStatus: IC.CITAS_BOOKING_STATUS.CONFIRMED,
      paymentStatus: IC.CITAS_PAYMENT_STATUS.NOT_PAID,
      serviceId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    },
  ]);
  wixDataMock._seed(CONTROL_COLLECTION, []);
  mocks.sdk['bookings::getBooking'] = async (id) => ({
    booking: { id, status: nativeStatuses.get(id), revision: '2' },
  });
  mocks.sdk['bookings::cancelBooking'] = async (id, options) => {
    cancelCalls.push({ id, options });
    nativeStatuses.set(id, 'CANCELED');
    return { booking: { id, status: 'CANCELED' } };
  };

  try {
    const result = await wixBookingsV2_onBookingCanceled(canceledEvent());
    assert.equal(result.status, 'OK');
    assert.deepEqual(cancelCalls.map((call) => call.id), [f2]);
    assert.equal(cancelCalls[0].options.participantNotification.notifyParticipants, false);
    assert.equal(cancelCalls[0].options.flowControlSettings.ignoreCancellationPolicy, true);
    const citas = wixDataMock._store.get(CITA_COLLECTION);
    assert.ok(citas.every((row) => row.bookingStatus === IC.CITAS_BOOKING_STATUS.CANCELED));
  } finally {
    delete mocks.sdk['bookings::getBooking'];
    delete mocks.sdk['bookings::cancelBooking'];
  }
});

test('BOOKING_CANCELED persists CitasF2 before marking the webhook processed', async () => {
  seedCita();

  const result = await wixBookingsV2_onBookingCanceled(canceledEvent());

  assert.equal(result.status, 'OK');
  const cita = wixDataMock._store.get(CITA_COLLECTION).find((row) => row.bookingId === BOOKING_ID);
  assert.equal(cita.bookingStatus, IC.CITAS_BOOKING_STATUS.CANCELED);
  const eventRows = wixDataMock._store.get(CONTROL_COLLECTION) || [];
  assert.equal(eventRows.filter((row) => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === EVENT_ID).length, 1);
});

test('BOOKING_CANCELED does not mark the event processed when CitasF2 is missing', async () => {
  wixDataMock._seed(CITA_COLLECTION, []);
  wixDataMock._seed(CONTROL_COLLECTION, []);

  await assert.rejects(
    wixBookingsV2_onBookingCanceled(canceledEvent()),
    /CITASF2_CANCEL_SYNC_FAILED:NOT_FOUND/,
  );
  assert.equal((wixDataMock._store.get(CONTROL_COLLECTION) || []).some((row) => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === EVENT_ID), false);
});

test('BOOKING_CANCELED propagates CitasF2 read failures instead of treating them as missing', async () => {
  seedCita();
  wixDataMock._findErrors.set(CITA_COLLECTION, new Error('CMS_READ_UNAVAILABLE'));

  await assert.rejects(
    wixBookingsV2_onBookingCanceled(canceledEvent()),
    /CMS_READ_UNAVAILABLE/,
  );
  assert.equal((wixDataMock._store.get(CONTROL_COLLECTION) || []).some((row) => row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT && row.eventId === EVENT_ID), false);
});


test('BOOKING_CANCELED replay reconciles a stale CitasF2 row even when the event marker already exists', async () => {
  seedCita();
  wixDataMock._store.set(CONTROL_COLLECTION, [{
    _id: 'existing-webhook-marker',
    controlType: IC.CONTROL_TYPE.WEBHOOK_EVENT,
    dedupeKey: `WEBHOOK_${EVENT_ID}`,
    eventId: EVENT_ID,
    status: IC.CONTROL_STATUS.COMPLETED,
    payload: { eventType: 'BOOKING_CANCELED' },
  }]);

  const result = await wixBookingsV2_onBookingCanceled(canceledEvent());

  assert.equal(result.status, 'OK');
  const cita = wixDataMock._store.get(CITA_COLLECTION).find((row) => row.bookingId === BOOKING_ID);
  assert.equal(cita.bookingStatus, IC.CITAS_BOOKING_STATUS.CANCELED);
});


test('BOOKING_CANCELED paid SIMPLE booking without a unique source ledger queues manual recovery before the event marker', async () => {
  seedCita();
  const cita = wixDataMock._store.get(CITA_COLLECTION).find((row) => row.bookingId === BOOKING_ID);
  cita.paymentStatus = IC.CITAS_PAYMENT_STATUS.PAID;
  cita.orderId = '33333333-3333-4333-8333-333333333333';
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, []);

  const result = await wixBookingsV2_onBookingCanceled(canceledEvent());

  assert.equal(result.status, 'OK');
  assert.equal(result.dualFiscalStatus, 'RECOVERY_QUEUED');
  const controls = wixDataMock._store.get(CONTROL_COLLECTION) || [];
  const recovery = controls.find((row) => row.controlType === IC.CONTROL_TYPE.COMPENSATION);
  assert.ok(recovery, 'missing source ledger must create a durable compensation');
  assert.equal(recovery.status, 'PENDING_RECOVERY');
  assert.equal(recovery.transactionId, `RECT-${BOOKING_ID}`);
  assert.equal(recovery.orderId, cita.orderId);
  assert.equal(recovery.totalAmount, undefined, 'do not invent amount without source ledger');
  assert.equal(recovery.lastError, 'ORIGINAL_BOOKING_LEDGER_MISSING_OR_AMBIGUOUS');
  assert.equal(recovery.payload.recoveryProcessor, 'MANUAL');
  assert.deepEqual(recovery.payload.bookingIds, [BOOKING_ID]);
  assert.equal(controls.filter((row) =>
    row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT &&
    row.eventId === EVENT_ID
  ).length, 1, 'event is marked only after recovery is durably queued');
  const movements = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || [];
  assert.equal(movements.length, 0, 'no fiscal ledger movement is fabricated');
});

test('DUAL-CANCEL-01 canceling F1 cancels its unpaid F2 sibling and resolves both projections', async () => {
  const pairToken = '33333333-3333-4333-8333-333333333333';
  const f1 = '44444444-4444-4444-8444-444444444444';
  const f2 = '55555555-5555-4555-8555-555555555555';
  const orderId = '66666666-6666-4666-8666-666666666666';
  wixDataMock._seed(CITA_COLLECTION, [
    {
      _id: 'dual-cita-f1',
      bookingId: f1,
      scheduleId: '77777777-7777-4777-8777-777777777771',
      traceId: 'trace-test-dual-f1',
      pairToken,
      orderId,
      bookingStatus: IC.CITAS_BOOKING_STATUS.CONFIRMED,
      paymentStatus: IC.CITAS_PAYMENT_STATUS.NOT_PAID,
      serviceId: '77777777-7777-4777-8777-777777777777',
    },
    {
      _id: 'dual-cita-f2',
      bookingId: f2,
      scheduleId: '88888888-8888-4888-8888-888888888881',
      traceId: 'trace-test-dual-f2',
      pairToken,
      orderId,
      bookingStatus: IC.CITAS_BOOKING_STATUS.CONFIRMED,
      paymentStatus: IC.CITAS_PAYMENT_STATUS.NOT_PAID,
      serviceId: '88888888-8888-4888-8888-888888888888',
    },
  ]);
  wixDataMock._seed(CONTROL_COLLECTION, []);
  const nativeStatuses = new Map([[f1, 'CANCELED'], [f2, 'CONFIRMED']]);
  const cancelCalls = [];
  mocks.sdk['bookings::getBooking'] = async (id) => ({
    booking: { id, status: nativeStatuses.get(id), revision: '2' },
  });
  mocks.sdk['bookings::cancelBooking'] = async (id, options) => {
    cancelCalls.push({ id, options });
    nativeStatuses.set(id, 'CANCELED');
    return { booking: { id, status: 'CANCELED' } };
  };

  const result = await wixBookingsV2_onBookingCanceled({
    metadata: { id: '99999999-9999-4999-8999-999999999991' },
    data: { booking: { _id: f1, id: f1, status: 'CANCELED' } },
  });

  assert.equal(result.status, 'OK');
  assert.equal(result.dualCancellationState, 'RESOLVED');
  assert.equal(result.dualFiscalStatus, 'NOT_REQUIRED');
  assert.deepEqual(cancelCalls.map((call) => call.id), [f2]);
  assert.equal(cancelCalls[0].options.participantNotification.notifyParticipants, false);
  const citas = wixDataMock._store.get(CITA_COLLECTION) || [];
  assert.ok(citas.every((row) => row.bookingStatus === IC.CITAS_BOOKING_STATUS.CANCELED));
  delete mocks.sdk['bookings::getBooking'];
  delete mocks.sdk['bookings::cancelBooking'];
});

test('DUAL-CANCEL-02 the second phase resolves the pair and uses a stable pair-level rectification key', async () => {
  const pairToken = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
  const f1 = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
  const f2 = 'cccccccc-3333-4333-8333-cccccccccccc';
  const orderId = 'dddddddd-4444-4444-8444-dddddddddddd';
  wixDataMock._seed(CITA_COLLECTION, [
    {
      _id: 'dual-cita-f1',
      bookingId: f1,
      scheduleId: '77777777-7777-4777-8777-777777777772',
      traceId: 'trace-test-dual-f1-second',
      pairToken,
      orderId,
      bookingStatus: IC.CITAS_BOOKING_STATUS.CANCELED,
      paymentStatus: IC.CITAS_PAYMENT_STATUS.NOT_PAID,
      serviceId: 'eeeeeeee-5555-4555-8555-eeeeeeeeeeee',
    },
    {
      _id: 'dual-cita-f2',
      bookingId: f2,
      scheduleId: '88888888-8888-4888-8888-888888888882',
      traceId: 'trace-test-dual-f2-second',
      pairToken,
      orderId,
      bookingStatus: IC.CITAS_BOOKING_STATUS.CONFIRMED,
      paymentStatus: IC.CITAS_PAYMENT_STATUS.NOT_PAID,
      serviceId: 'ffffffff-6666-4666-8666-ffffffffffff',
    },
  ]);
  wixDataMock._seed(CONTROL_COLLECTION, []);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, []);
  const nativeStatuses = new Map([[f1, 'CANCELED'], [f2, 'CONFIRMED']]);
  const cancelCalls = [];
  mocks.sdk['bookings::getBooking'] = async (id) => ({
    booking: { id, status: nativeStatuses.get(id), revision: '2' },
  });
  mocks.sdk['bookings::cancelBooking'] = async (id, options) => {
    cancelCalls.push({ id, options });
    nativeStatuses.set(id, 'CANCELED');
    return { booking: { id, status: 'CANCELED' } };
  };

  const result = await wixBookingsV2_onBookingCanceled({
    metadata: { id: '99999999-9999-4999-8999-999999999992' },
    data: { booking: { _id: f2, id: f2, status: 'CANCELED' } },
  });

  assert.equal(result.status, 'OK');
  assert.equal(result.dualCancellationState, 'RESOLVED');
  assert.deepEqual(cancelCalls.map((call) => call.id), [f2]);
  assert.equal(cancelCalls[0].options.participantNotification.notifyParticipants, false);
  delete mocks.sdk['bookings::getBooking'];
  delete mocks.sdk['bookings::cancelBooking'];
  assert.equal(buildCancellationRectificationTransactionId(pairToken, f2), `RECT-PAIR-${pairToken}`);
  assert.equal(buildCancellationRectificationTransactionId(null, f2), `RECT-${f2}`);
  const flag = (wixDataMock._store.get(CONTROL_COLLECTION) || []).find((row) =>
    row.eventType === 'DUAL_BOOKING_CANCELLATION_MISMATCH'
  );
  assert.equal(flag.status, 'RESOLVED');
  assert.equal(flag.payload.fiscalStatus, 'NOT_REQUIRED');
});
