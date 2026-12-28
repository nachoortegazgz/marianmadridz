import test from 'node:test';
import assert from 'node:assert/strict';

const { wixDataMock, mocks } = await import('./loader.mjs');
const IC = await import('backend/internalConfig.js');

const F1_SERVICE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11';
const F2_SERVICE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const HIGH_F1_SERVICE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa12';
const HIGH_F2_SERVICE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc';
const RESOURCE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SCHEDULE_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const LOCATION_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const BOOKING_F1_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const BOOKING_F2_ID = '11111111-1111-4111-8111-111111111112';
const F1_START = '2026-11-10T09:00:00';
const F1_END = '2026-11-10T09:30:00';
const F2_START = '2026-11-10T10:00:00';
const F2_END = '2026-11-10T10:40:00';

const writerCalls = [];
const confirmationCalls = [];
const cancellationCalls = [];
const cartCalls = [];
let failGetBookingForId = null;
const slotsState = { calls: [], failAt: null, failureError: null };

const staffMember = {
  _id: '22222222-2222-4222-8222-222222222222',
  resourceId: RESOURCE_ID,
  name: 'Profesional QA',
  email: 'qa.staff@example.test',
  serviceProvider: true,
  resource: {
    _id: RESOURCE_ID,
    workingHoursSchedules: [{ _id: SCHEDULE_ID }],
    eventsSchedule: { _id: SCHEDULE_ID },
  },
};

const slotF1 = {
  localStartDate: F1_START,
  localEndDate: F1_END,
  bookable: true,
  resourceId: RESOURCE_ID,
  scheduleId: SCHEDULE_ID,
  serviceId: F1_SERVICE_ID,
  location: { _id: LOCATION_ID },
  availableResources: [{
    resourceTypeId: IC.API.STAFF_RESOURCE_TYPE_ID,
    resources: [{ id: RESOURCE_ID, _id: RESOURCE_ID }],
  }],
};

const slotF2 = {
  ...slotF1,
  localStartDate: F2_START,
  localEndDate: F2_END,
  serviceId: F2_SERVICE_ID,
  bookable: false,
  bookingPolicyViolations: {
    bookOnlineDisabled: true,
    tooEarlyToBook: false,
    tooLateToBook: false,
  },
};

mocks.webMethods.register('@wix/bookings', 'availabilityTimeSlots::listAvailabilityTimeSlots',
  async (payload) => {
    slotsState.calls.push(payload);
    const isF2 = [F2_SERVICE_ID, HIGH_F2_SERVICE_ID].includes(String(payload.serviceId));
    const slot = isF2 ? slotF2 : slotF1;
    return { timeSlots: [{ ...slot, serviceId: payload.serviceId }] };
  });
mocks.webMethods.register('@wix/bookings', 'availabilityTimeSlots::getAvailabilityTimeSlot',
  async (...args) => {
    const requested = args.flat().find((value) => value && typeof value === 'object' && value.serviceId);
    const isF2 = [F2_SERVICE_ID, HIGH_F2_SERVICE_ID].includes(String(requested?.serviceId));
    const slot = isF2 ? slotF2 : slotF1;
    return requested?.serviceId ? { ...slot, serviceId: requested.serviceId } : slot;
  });

mocks.sdk['bookings::staffMembers'] = {
  queryStaffMembers: async () => ({
    staffMembers: [staffMember],
    pagingMetadata: { hasNext: false, cursors: {} },
  }),
};

mocks.webMethods.register('@wix/bookings', 'extendedBookings::queryExtendedBookings',
  async ({ filter }) => {
    const bookingFilter = filter?.["booking.id"] ?? filter?.id;
    const bookingId = typeof bookingFilter === "string"
      ? bookingFilter
      : bookingFilter?.$eq ?? bookingFilter?.eq;
    if (failGetBookingForId === bookingId) {
      throw new Error('synthetic native booking read failure');
    }
    return {
      extendedBookings: [{
        booking: {
          id: bookingId,
          revision: 2,
          status: cancellationCalls.some((call) => call.bookingId === bookingId) ? 'CANCELED' : 'CREATED',
        },
      }],
    };
  });

mocks.sdk['@wix/bookings::bookings'] = {
  createBooking: async (booking, options) => {
    writerCalls.push({ booking, options });
    if (slotsState.failAt === writerCalls.length) {
      throw slotsState.failureError || new Error('synthetic F2 Writer failure');
    }
    const bookingId = writerCalls.length === 1 ? BOOKING_F1_ID : BOOKING_F2_ID;
    return {
      booking: {
        id: bookingId,
        revision: 1,
        status: 'CREATED',
        bookedEntity: {
          slot: {
            resource: { _id: RESOURCE_ID },
          },
        },
        doubleBooked: false,
      },
    };
  },
  confirmOrDeclineBooking: async (bookingId, options) => {
    confirmationCalls.push({ bookingId, options });
    return {
      booking: {
        id: bookingId,
        status: 'CONFIRMED',
        bookedEntity: { slot: { resource: { _id: RESOURCE_ID } } },
      },
    };
  },
  getBooking: async (bookingId) => {
    if (failGetBookingForId === bookingId) {
      throw new Error('synthetic native booking read failure');
    }
    return {
      booking: {
        id: bookingId,
        revision: 2,
        status: cancellationCalls.some((call) => call.bookingId === bookingId) ? 'CANCELED' : 'CONFIRMED',
      },
    };
  },
  cancelBooking: async (bookingId, options) => {
    cancellationCalls.push({ bookingId, options });
    return { booking: { id: bookingId, status: 'CANCELED' } };
  },
};

const nativeServiceLookups = [];
mocks.sdk['@wix/bookings::services'] = {
  getService: async (serviceId) => {
    nativeServiceLookups.push(serviceId);
    const catalogRow = (wixDataMock._store.get("ServiciosCatalogo") || [])
      .find((row) => String(row.serviceId) === String(serviceId));
    const duration = Number(catalogRow?.phase1Duration);
    const nativeDuration = Number.isInteger(duration) && duration > 0 ? duration : 60;
    return {
      _id: serviceId,
      name: catalogRow?.title || (serviceId === F1_SERVICE_ID ? "QA Servicio Dual" : "QA Servicio Dual F2"),
      schedule: {
        availabilityConstraints: {
          durations: [{ minutes: nativeDuration }],
          sessionDurations: [nativeDuration],
        },
      },
      payment: {
        rateType: "FIXED",
        fixed: { price: { value: String(catalogRow?.price ?? (serviceId === F1_SERVICE_ID ? 80 : 0)), currency: "EUR" } },
        options: { online: catalogRow?.onlinePayment === true, inPerson: catalogRow?.inPersonPayment === true },
      },
      onlineBooking: { enabled: catalogRow?.onlinePayment === true },
    };
  },
};

const { executeBookingSaga } = await import('backend/booking/bookingSaga.js');

function seedCatalog({ f1ServiceId = F1_SERVICE_ID, f2ServiceId = F2_SERVICE_ID, f1Price = 80 } = {}) {
  wixDataMock._reset();
  writerCalls.length = 0;
  confirmationCalls.length = 0;
  cancellationCalls.length = 0;
  cartCalls.length = 0;
  failGetBookingForId = null;
  slotsState.calls.length = 0;
  slotsState.failAt = null;
  slotsState.failureError = null;
  nativeServiceLookups.length = 0;

  wixDataMock._seed('ServiciosCatalogo', [
    {
      _id: f1ServiceId,
      serviceId: f1ServiceId,
      slug: f1ServiceId === F1_SERVICE_ID ? 'qa-servicio-dual' : 'qa-servicio-dual-high',
      title: 'QA Servicio Dual',
      serviceType: 'APPOINTMENT',
      price: f1Price,
      currency: 'EUR',
      location: 'QA Salon',
      locationId: LOCATION_ID,
      totalDuration: 100,
      phase1Duration: 30,
      exposureDuration: 30,
      phase2Duration: 40,
      allowCombine: true,
      linkedPhases: f2ServiceId,
      clientHidden: false,
      addOnOptions: [],
      onlinePayment: true,
      inPersonPayment: true,
    },
    {
      _id: f2ServiceId,
      serviceId: f2ServiceId,
      slug: f2ServiceId === F2_SERVICE_ID ? 'qa-servicio-dual-f2' : 'qa-servicio-dual-f2-high',
      title: 'QA Servicio Dual F2',
      serviceType: 'APPOINTMENT',
      price: 0,
      currency: 'EUR',
      location: 'QA Salon',
      locationId: LOCATION_ID,
      totalDuration: 40,
      phase1Duration: 40,
      phase2Duration: 0,
      exposureDuration: 0,
      allowCombine: false,
      linkedPhases: null,
      clientHidden: true,
      addOnOptions: [],
      onlinePayment: false,
      inPersonPayment: true,
    },
  ]);
}

function bookingPayload(traceId, { serviceId = F1_SERVICE_ID } = {}) {
  return {
    traceId,
    firstName: 'Cliente',
    lastName: 'QA Dual',
    email: 'qa.dual@example.test',
    phone: '+34000000000',
    memberId: '33333333-3333-4333-8333-333333333333',
    contactId: '44444444-4444-4444-8444-444444444444',
    rgpdConsent: true,
    serviceId,
    channelType: IC.CHANNEL_TYPE.PRESENCIAL,
    appointmentNote: 'Nota dual conservada en CMS QA',
    slotF1: { localStartDate: F1_START, localEndDate: F1_END },
    slotF2: { localStartDate: F2_START, localEndDate: F2_END },
  };
}

test('QA-DUAL-BOOKING-01 creates two independent Bookings V2 appointments and two linked CitasF2 rows', async () => {
  seedCatalog();

  const result = await executeBookingSaga(bookingPayload('trace-qa-dual-success-001'));

  assert.equal(result.status, 'SUCCESS', JSON.stringify(result));
  assert.equal(result.data.isDual, true);
  assert.equal(result.data.bookingId, BOOKING_F1_ID);
  assert.deepEqual(result.data.bookingIds, [BOOKING_F1_ID, BOOKING_F2_ID]);
  assert.equal(writerCalls.length, 2, 'dual booking must create two independent native bookings');
  assert.equal(confirmationCalls.length, 2, 'both independent bookings must be confirmed');
  assert.ok(confirmationCalls.every((call) => call.options.participantNotification.notifyParticipants === false));
  assert.ok(confirmationCalls.every((call) => call.options.sendSmsReminder === false));
  assert.ok(slotsState.calls.some((call) => call.serviceId === F1_SERVICE_ID), 'F1 native availability must be queried');
  assert.ok(slotsState.calls.some((call) => call.serviceId === F2_SERVICE_ID), 'F2 native availability must be queried');

  const bodyF1 = writerCalls[0].booking;
  const bodyF2 = writerCalls[1].booking;
  assert.equal(bodyF1.bookedEntity.slot.serviceId, F1_SERVICE_ID);
  assert.equal(bodyF2.bookedEntity.slot.serviceId, F2_SERVICE_ID);
  assert.equal(bodyF1.bookedEntity.slot.resource.id || bodyF1.bookedEntity.slot.resource._id, RESOURCE_ID);
  assert.equal(bodyF2.bookedEntity.slot.resource.id || bodyF2.bookedEntity.slot.resource._id, RESOURCE_ID);
  assert.equal(bodyF2.selectedPaymentOption, 'OFFLINE');
  assert.equal(Object.hasOwn(bodyF1, 'internalBusinessNote'), false, 'F1 must not request the separately permissioned internal note');
  assert.equal(Object.hasOwn(bodyF2, 'internalBusinessNote'), false, 'F2 must not request the separately permissioned internal note');
  assert.equal(writerCalls[0].options.participantNotification.notifyParticipants, IC.BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED === true,
    'F1 notifications follow the explicit feature flag and phase');
  assert.equal(writerCalls[0].options.sendSmsReminder, IC.BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED === true,
    'F1 native SMS reminders follow the explicit feature flag and phase');
  assert.equal(writerCalls[1].options.participantNotification.notifyParticipants, false,
    'F2 creation must suppress customer notifications');
  assert.equal(writerCalls[1].options.sendSmsReminder, false,
    'F2 creation must suppress native SMS reminders');
  assert.notEqual(writerCalls[1].options.flowControlSettings?.skipAvailabilityValidation, true,
    'native availability validation remains enabled for F2');
  assert.deepEqual(nativeServiceLookups, [F2_SERVICE_ID, F1_SERVICE_ID],
    'native metadata is loaded for linked F2 before the public parent F1');
  assert.equal(nativeServiceLookups.includes(F2_SERVICE_ID), true,
    'F2 native metadata is loaded without treating its disabled onlineBooking flag as the parent booking gate');

  const citas = wixDataMock._store.get('CitasF2') || [];
  assert.equal(citas.length, 2, 'two independent native bookings must produce two CitasF2 rows');
  const citaF1 = citas.find((item) => item.bookingType === IC.BOOKING_TYPE.DUAL_F1);
  const citaF2 = citas.find((item) => item.bookingType === IC.BOOKING_TYPE.DUAL_F2);
  assert.ok(citaF1);
  assert.ok(citaF2);
  assert.equal(citaF1.bookingId, BOOKING_F1_ID);
  assert.equal(citaF2.bookingId, BOOKING_F2_ID);
  assert.equal(citaF1.serviceId, F1_SERVICE_ID);
  assert.equal(citaF2.serviceId, F2_SERVICE_ID);
  assert.equal(citaF1.pairToken, result.data.pairToken);
  assert.equal(citaF2.pairToken, result.data.pairToken);
  assert.equal(citaF1.resourceId, RESOURCE_ID);
  assert.equal(citaF2.resourceId, RESOURCE_ID);
  assert.equal(citaF1.totalAmount, 185);
  assert.equal(citaF2.totalAmount, 0);
  assert.match(citaF1.meta.appointmentNote, /Nota dual conservada en CMS QA/);
  assert.match(citaF2.meta.appointmentNote, /Nota dual conservada en CMS QA/);
  assert.equal(citaF1.bookingStatus, IC.CITAS_BOOKING_STATUS.CONFIRMED);
  assert.equal(citaF2.bookingStatus, IC.CITAS_BOOKING_STATUS.CONFIRMED);
  assert.equal(cancellationCalls.length, 0);
});

test('QA-DUAL-ONLINE-BOOKING-01 charges only the 30% F1 deposit through Cart V2 and keeps F2 non-payable', async () => {
  seedCatalog({ f1ServiceId: HIGH_F1_SERVICE_ID, f2ServiceId: HIGH_F2_SERVICE_ID, f1Price: 185 });
  const cartId = '99999999-9999-4999-8999-999999999999';
  mocks.sdk['@wix/ecom::cartV2'] = {
    createCart: async (payload) => {
      cartCalls.push({ method: 'createCart', payload });
      return {
        _id: cartId,
        customerInfo: {
          memberId: '33333333-3333-4333-8333-333333333333',
          contactId: '44444444-4444-4444-8444-444444444444',
          openAccess: false,
        },
      };
    },
    calculateCart: async (requestedCartId, options) => {
      cartCalls.push({ method: 'calculateCart', cartId: requestedCartId, options });
      return {
        cart: {
          _id: requestedCartId,
          lineItems: [{
            source: {
              catalogReference: {
                appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS,
                catalogItemId: BOOKING_F1_ID,
              },
            },
            status: 'IN_STOCK',
          }],
          businessInfo: { currencyCode: 'EUR' },
        },
        summary: {
          priceSummary: { total: { amount: '55.50' } },
          violations: [],
        },
      };
    },
    getCheckoutUrl: async (requestedCartId) => {
      cartCalls.push({ method: 'getCheckoutUrl', cartId: requestedCartId });
      return { checkoutUrl: 'https://checkout.example.test/' + requestedCartId };
    },
    deleteCart: async (requestedCartId) => {
      cartCalls.push({ method: 'deleteCart', cartId: requestedCartId });
      return { deleted: true };
    },
  };

  const payload = bookingPayload('trace-qa-dual-online-success-001', { serviceId: HIGH_F1_SERVICE_ID });
  payload.channelType = IC.CHANNEL_TYPE.ONLINE;
  const result = await executeBookingSaga(payload);

  assert.equal(result.status, 'SUCCESS', JSON.stringify(result));
  assert.equal(result.data.isDual, true);
  assert.equal(result.data.requiresPayment, true);
  assert.equal(result.data.checkoutTotalAmount, '55.50');
  assert.deepEqual(result.data.bookingIds, [BOOKING_F1_ID, BOOKING_F2_ID]);
  assert.match(result.data.checkoutUrl, /^https:\/\/checkout\.example\.test\//);
  assert.equal(writerCalls.length, 2);
  assert.equal(writerCalls[0].booking.selectedPaymentOption, 'ONLINE');
  assert.equal(writerCalls[1].booking.selectedPaymentOption, 'OFFLINE',
    'F2 is internal and must not create a second payable item');
  assert.equal(confirmationCalls.length, 0,
    'Cart V2 owns the online payment/status transition; the saga must not manually confirm either phase');
  assert.deepEqual(cartCalls.map((call) => call.method), ['createCart', 'calculateCart', 'getCheckoutUrl']);
  assert.equal(cartCalls[0].payload.catalogItems.length, 1);
  assert.equal(cartCalls[0].payload.catalogItems[0].catalogReference.catalogItemId, BOOKING_F1_ID,
    'the only checkout item must be the customer-visible F1 booking');
  const citas = wixDataMock._store.get('CitasF2') || [];
  const citaF1 = citas.find((item) => item.bookingType === IC.BOOKING_TYPE.DUAL_F1);
  const citaF2 = citas.find((item) => item.bookingType === IC.BOOKING_TYPE.DUAL_F2);
  assert.ok(citaF1 && citaF2);
  assert.equal(citaF1.totalAmount, 185);
  assert.equal(citaF2.totalAmount, 0);
  assert.equal(citaF1.pairToken, citaF2.pairToken);
  assert.notEqual(citaF1.paymentStatus, IC.CITAS_PAYMENT_STATUS.PAID);
  assert.notEqual(citaF2.paymentStatus, IC.CITAS_PAYMENT_STATUS.PAID);
});

test('QA-DUAL-ONLINE-DEPOSIT-GUARD-01 rejects full-price checkout when 30 percent deposit is required', async () => {
  seedCatalog({ f1ServiceId: HIGH_F1_SERVICE_ID, f2ServiceId: HIGH_F2_SERVICE_ID, f1Price: 185 });
  const cartId = '88888888-8888-4888-8888-888888888888';
  mocks.sdk['@wix/ecom::cartV2'] = {
    createCart: async () => ({
      _id: cartId,
      customerInfo: {
        memberId: '33333333-3333-4333-8333-333333333333',
        contactId: '44444444-4444-4444-8444-444444444444',
        openAccess: false,
      },
    }),
    calculateCart: async (requestedCartId) => ({
      cart: {
        _id: requestedCartId,
        lineItems: [{
          source: {
            catalogReference: {
              appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS,
              catalogItemId: BOOKING_F1_ID,
            },
          },
          status: 'IN_STOCK',
        }],
        businessInfo: { currencyCode: 'EUR' },
      },
      summary: {
        priceSummary: { total: { amount: '185.00' } },
        violations: [],
      },
    }),
    getCheckoutUrl: async () => ({ checkoutUrl: 'https://checkout.example.test/full-price' }),
    deleteCart: async (requestedCartId) => {
      cartCalls.push({ method: 'deleteCart', cartId: requestedCartId });
      return { deleted: true };
    },
  };

  const payload = bookingPayload('trace-qa-dual-online-full-price-blocked', { serviceId: HIGH_F1_SERVICE_ID });
  payload.channelType = IC.CHANNEL_TYPE.ONLINE;
  const result = await executeBookingSaga(payload);

  assert.equal(result.status, 'ERROR', JSON.stringify(result));
  assert.equal(result.error?.code, 'CHECKOUT_FAILED');
  assert.match(result.error?.message || '', /30% deposit/i);
  assert.equal(cartCalls.some((call) => call.method === 'deleteCart' && call.cartId === cartId), true);
  assert.equal(cancellationCalls.length, 2, 'both F1 and internal F2 must be compensated after a wrong checkout amount');
});

test('QA-DUAL-BOOKING-02 F2 Writer failure compensates the already-created F1 booking', async () => {
  seedCatalog();
  slotsState.failAt = 2;

  const result = await executeBookingSaga(bookingPayload('trace-qa-dual-f2-failure-001'));

  assert.equal(result.status, 'ERROR');
  assert.equal(writerCalls.length, 2, 'F1 succeeds and F2 is attempted once');
  assert.equal(confirmationCalls.length, 0, 'confirmation must not run after F2 creation fails');
  assert.equal(cancellationCalls.length, 1, 'partial saga must compensate F1');
  assert.equal(cancellationCalls[0].bookingId, BOOKING_F1_ID);
  assert.equal(cancellationCalls[0].options.revision, '2', 'compensation uses the freshly-read native revision');
  assert.equal((wixDataMock._store.get('CitasF2') || []).length, 0, 'persistence is not reached when F2 Writer fails');

  const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  const locks = controls.filter((row) => row.controlType === IC.CONTROL_TYPE.SLOT_LOCK);
  assert.equal(locks.length, 2, 'both F1 and F2 slot locks must have been acquired');
  assert.ok(locks.every((row) =>
    row.payload?.lockStatus === 'ACTIVE' && row.expiresAt instanceof Date && row.expiresAt.getTime() > Date.now()
  ), 'slot locks must remain leased while the transaction requires reconciliation');

  const transactions = controls.filter((row) => row.controlType === IC.CONTROL_TYPE.IDEMPOTENCY);
  assert.equal(transactions.length, 1, 'one durable transaction claim must be retained');
  const transaction = transactions[0];
  assert.equal(transaction.payload?.status, 'REPAIR_REQUIRED');
  assert.equal(transaction.payload?.ownerTraceId, 'trace-qa-dual-f2-failure-001');
  assert.equal(transaction.payload?.writerIntent?.phases?.F1?.status, 'COMPENSATED');
  assert.equal(transaction.payload?.writerIntent?.phases?.F2?.status, 'INTENT');
  assert.ok(slotsState.calls.some((call) => call.serviceId === F1_SERVICE_ID));
  assert.ok(slotsState.calls.some((call) => call.serviceId === F2_SERVICE_ID));
});

test('QA-DUAL-BOOKING-03 partial CitasF2 persistence marks the written projection compensated and cancels both bookings', async () => {
  seedCatalog();
  const originalInsert = wixDataMock.insert;
  let citaInsertCount = 0;
  wixDataMock.insert = async (collection, item) => {
    if (collection === 'CitasF2') {
      citaInsertCount += 1;
      if (citaInsertCount === 2) {
        throw new Error('synthetic second CitasF2 insert failure');
      }
    }
    return originalInsert(collection, item);
  };

  let result;
  try {
    result = await executeBookingSaga(bookingPayload('trace-qa-dual-cms-partial-001'));
  } finally {
    wixDataMock.insert = originalInsert;
  }

  assert.equal(result.status, 'ERROR');
  assert.equal(writerCalls.length, 2, 'both native bookings were created before CMS persistence');
  assert.equal(confirmationCalls.length, 2, 'both native bookings were confirmed before CMS persistence');
  assert.equal(cancellationCalls.length, 2, 'partial persistence must compensate both native bookings');
  assert.deepEqual(
    cancellationCalls.map((call) => call.bookingId).sort(),
    [BOOKING_F1_ID, BOOKING_F2_ID].sort()
  );

  const citas = wixDataMock._store.get('CitasF2') || [];
  assert.equal(citas.length, 1, 'the first insert remains as an auditable projection, not an active orphan');
  assert.equal(citas[0].bookingId, BOOKING_F1_ID);
  assert.equal(citas[0].bookingStatus, IC.CITAS_BOOKING_STATUS.CANCELED);
  assert.equal(citas[0].meta.compensated, true);
  assert.equal(citas[0].meta.compensationTraceId, 'trace-qa-dual-cms-partial-001');
});



test('QA-DUAL-BOOKING-04 failed native cancellation queues recovery without masking the original F2 Writer failure', async () => {
  seedCatalog();
  slotsState.failAt = 2;
  failGetBookingForId = BOOKING_F1_ID;

  let result;
  try {
    result = await executeBookingSaga(bookingPayload('trace-qa-dual-compensation-pending-001'));
  } finally {
    failGetBookingForId = null;
  }

  assert.equal(result.status, 'ERROR');
  assert.ok(result.error?.code, 'the original booking failure remains a structured error');
  assert.match(result.error?.message || '', /synthetic F2 Writer failure/,
    'the compensation read failure must not replace the original F2 Writer error');
  assert.equal(writerCalls.length, 2);
  assert.equal(cancellationCalls.length, 0, 'native cancellation is not attempted without a fresh booking read');
  assert.equal((wixDataMock._store.get('CitasF2') || []).length, 0,
    'no active projection is fabricated when F2 creation failed and F1 cancellation is unverified');

  const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  const queued = controls.find((row) =>
    row.controlType === IC.CONTROL_TYPE.COMPENSATION &&
    row.bookingId === BOOKING_F1_ID &&
    row.kind === IC.COMPENSATION_KIND.CANCEL_BOOKING
  );
  assert.ok(queued, 'failed compensation must be durably queued for recovery');
  assert.equal(queued.status, 'PENDING');
  assert.match(queued.payload?.lastError || '', /synthetic native booking read failure/);

  const transaction = controls.find((row) => row.controlType === IC.CONTROL_TYPE.IDEMPOTENCY);
  assert.equal(transaction?.payload?.status, 'REPAIR_REQUIRED',
    'the transaction must block replay until native compensation and all phases are reconciled');
  assert.equal(transaction?.payload?.writerIntent?.phases?.F1?.status, 'COMPENSATION_PENDING',
    'writer intent must expose the unresolved F1 compensation');
  const locks = controls.filter((row) => row.controlType === IC.CONTROL_TYPE.SLOT_LOCK);
  assert.equal(locks.length, 2);
  assert.ok(locks.every((row) =>
    row.payload?.lockStatus === 'ACTIVE' && row.expiresAt instanceof Date && row.expiresAt.getTime() > Date.now()
  ), 'slot locks must remain leased while native compensation needs recovery');
});


test('QA-DUAL-BOOKING-08 nested Wix SLOT_NOT_AVAILABLE marks F2 NOT_CREATED and permits safe compensation', async () => {
  seedCatalog();
  slotsState.failAt = 2;
  slotsState.failureError = new Error(JSON.stringify({
    message: 'No available slot',
    details: {
      applicationError: {
        code: 'SLOT_NOT_AVAILABLE',
        description: 'No available slot',
        data: {}
      }
    }
  }));

  const result = await executeBookingSaga(bookingPayload('trace-qa-dual-slot-not-available-008'));

  assert.equal(result.status, 'ERROR');
  assert.equal(writerCalls.length, 2);
  assert.equal(cancellationCalls.length, 1, 'created F1 must be compensated');
  assert.equal(cancellationCalls[0].bookingId, BOOKING_F1_ID);
  assert.equal((wixDataMock._store.get('CitasF2') || []).length, 0);

  const controls = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  const transaction = controls.find((row) => row.controlType === IC.CONTROL_TYPE.IDEMPOTENCY);
  assert.equal(transaction?.payload?.status, 'COMPENSATED');
  assert.equal(transaction?.payload?.writerIntent?.phases?.F1?.status, 'COMPENSATED');
  assert.equal(transaction?.payload?.writerIntent?.phases?.F2?.status, 'NOT_CREATED');
  assert.equal(transaction?.payload?.writerIntent?.phases?.F2?.writerErrorCode, 'SLOT_NOT_AVAILABLE');
  assert.equal(controls.filter((row) => row.controlType === IC.CONTROL_TYPE.COMPENSATION).length, 0);
});

test('QA-DUAL-BOOKING-05 derives the internal F2 slot from F1 end plus exposureDuration when the client supplies only F1', async () => {
  seedCatalog();
  const payload = bookingPayload('trace-qa-dual-auto-f2-001');
  delete payload.slotF2;

  const result = await executeBookingSaga(payload);

  assert.equal(result.status, 'SUCCESS', JSON.stringify(result));
  assert.equal(result.data.isDual, true);
  assert.deepEqual(result.data.bookingIds, [BOOKING_F1_ID, BOOKING_F2_ID]);
  assert.equal(writerCalls.length, 2, 'the server must create F1 and its linked F2');
  assert.equal(writerCalls[0].booking.bookedEntity.slot.serviceId, F1_SERVICE_ID);
  assert.equal(writerCalls[1].booking.bookedEntity.slot.serviceId, F2_SERVICE_ID);
  assert.equal(writerCalls[1].booking.selectedPaymentOption, 'OFFLINE',
    'the internal F2 phase must not create a second online charge');
  const citas = wixDataMock._store.get('CitasF2') || [];
  const citaF1 = citas.find((item) => item.bookingType === IC.BOOKING_TYPE.DUAL_F1);
  const citaF2 = citas.find((item) => item.bookingType === IC.BOOKING_TYPE.DUAL_F2);
  assert.ok(citaF1 && citaF2, 'both phase projections must be persisted');
  assert.equal(citaF1.totalAmount, 80);
  assert.equal(citaF2.totalAmount, 0);
  assert.equal(citaF1.pairToken, citaF2.pairToken);
});

test('QA-DUAL-BOOKING-06 rejects an F2 start that differs from the configured exposureDuration', async () => {
  seedCatalog();
  const payload = bookingPayload('trace-qa-dual-gap-mismatch-001');
  payload.slotF2.localStartDate = '2026-11-10T10:01:00';

  const result = await executeBookingSaga(payload);

  assert.equal(result.status, 'ERROR');
  assert.equal(result.error?.code, 'INVALID_PAYLOAD');
  assert.equal(writerCalls.length, 0, 'no native booking may be created for an invalid exposure gap');
  assert.equal(confirmationCalls.length, 0);
  assert.equal((wixDataMock._store.get('CitasF2') || []).length, 0);
});


test('QA-DUAL-BOOKING-07 rejects a partial client-supplied F2 interval', async () => {
  seedCatalog();
  const payload = bookingPayload('trace-qa-dual-partial-f2-001');
  payload.slotF2 = { localEndDate: F2_END };

  const result = await executeBookingSaga(payload);

  assert.equal(result.status, 'ERROR');
  assert.equal(result.error?.code, 'INVALID_PAYLOAD');
  assert.equal(result.error?.message, 'Dual booking requires both F2 slot boundaries or neither');
  assert.equal(writerCalls.length, 0, 'incomplete F2 input must fail before native writes');
});
