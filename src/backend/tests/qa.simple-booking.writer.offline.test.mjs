import test from 'node:test';
import assert from 'node:assert/strict';

const { wixDataMock, mocks } = await import('./loader.mjs');
const IC = await import('backend/internalConfig.js');
const MU = await import('public/mmUtils.js');

const SERVICE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11';
const ONLINE_SERVICE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa12';
const RESOURCE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SCHEDULE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const LOCATION_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const BOOKING_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const QA_START = new Date(Date.now() + 24 * 60 * 60 * 1000);
const SLOT_START = QA_START.toISOString().slice(0, 19);
const SLOT_END = new Date(QA_START.getTime() + 60 * 60 * 1000).toISOString().slice(0, 19);

const writerCalls = [];
const confirmationCalls = [];
const cartCalls = [];
const slotsState = { calls: [], getCalls: [], failAvailability: false };
const staffMember = {
  _id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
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

const slotFixture = {
  localStartDate: SLOT_START,
  localEndDate: SLOT_END,
  bookable: true,
  resourceId: RESOURCE_ID,
  scheduleId: SCHEDULE_ID,
  serviceId: SERVICE_ID,
  location: { _id: LOCATION_ID },
  availableResources: [{
    resourceTypeId: IC.API.STAFF_RESOURCE_TYPE_ID,
    resources: [{ id: RESOURCE_ID, _id: RESOURCE_ID }],
  }],
};

mocks.webMethods.register('@wix/bookings', 'availabilityTimeSlots::listAvailabilityTimeSlots',
  async (payload) => {
    slotsState.calls.push(payload);
    if (slotsState.failAvailability) throw new Error('completed replay must bypass staff availability');
    return { timeSlots: [{ ...slotFixture, serviceId: payload.serviceId || SERVICE_ID }] };
  });
mocks.webMethods.register('@wix/bookings', 'availabilityTimeSlots::getAvailabilityTimeSlot',
  async (...args) => {
    slotsState.getCalls.push(args);
    if (slotsState.failAvailability) throw new Error('completed replay must bypass staff availability');
    const requested = args.flat().find((value) => value && typeof value === 'object' && value.serviceId);
    return { ...slotFixture, serviceId: requested?.serviceId || SERVICE_ID };
  });

mocks.webMethods.register('@wix/bookings', 'extendedBookings::queryExtendedBookings',
  async ({ filter }) => {
    const bookingId = filter?.["booking.id"]?.$eq || filter?.["booking.id"] || filter?.id;
    const writer = writerCalls[0]?.booking || {};
    const slot = writer.bookedEntity?.slot || {};
    return {
      extendedBookings: [{
        booking: {
          id: bookingId || BOOKING_ID,
          revision: "1",
          status: "CREATED",
          paymentStatus: "NOT_PAID",
          selectedPaymentOption: "ONLINE",
          startDate: slot.startDate || SLOT_START,
          endDate: slot.endDate || SLOT_END,
          bookedEntity: writer.bookedEntity || { slot: { serviceId: ONLINE_SERVICE_ID } },
          contactDetails: writer.contactDetails || { contactId: "22222222-2222-4222-8222-222222222222" },
          bookedForSomeoneElse: false,
        },
      }],
    };
  });
mocks.sdk['bookings::staffMembers'] = {
  queryStaffMembers: async () => ({
    staffMembers: [staffMember],
    pagingMetadata: { hasNext: false, cursors: {} },
  }),
};
mocks.sdk['@wix/bookings::bookings'] = {
  createBooking: async (booking, options) => {
    writerCalls.push({ booking, options });
    return {
      booking: {
        id: BOOKING_ID,
        revision: 1,
        status: 'CREATED',
        bookedEntity: { slot: { resource: { _id: RESOURCE_ID } } },
        doubleBooked: false,
      },
    };
  },
  confirmOrDeclineBooking: async (bookingId, options) => {
    confirmationCalls.push({ bookingId, options });
    return { booking: {
      id: bookingId,
      status: 'CONFIRMED',
      bookedEntity: { slot: { resource: { _id: RESOURCE_ID } } },
    } };
  },
};

mocks.sdk['@wix/bookings::services'] = {
  getService: async (serviceId) => {
    const catalogRow = (wixDataMock._store.get("ServiciosCatalogo") || [])
      .find((row) => String(row.serviceId) === String(serviceId));
    const duration = Number(catalogRow?.phase1Duration);
    const nativeDuration = Number.isInteger(duration) && duration > 0 ? duration : 60;
    const nativePrice = Number.isFinite(Number(catalogRow?.price)) ? Number(catalogRow.price) : 50;
    const online = catalogRow?.onlinePayment === true;
    const inPerson = catalogRow?.inPersonPayment === true;
    const requiresDeposit = nativePrice > 100 && online && !inPerson;
    return {
      _id: serviceId,
      name: "QA Corte Simple",
      schedule: {
        availabilityConstraints: {
          durations: [{ minutes: nativeDuration }],
          sessionDurations: [nativeDuration],
        },
      },
      payment: {
        rateType: "FIXED",
        fixed: {
          price: { value: String(nativePrice), currency: "EUR" },
          ...(requiresDeposit ? {
            deposit: { value: (Math.round(nativePrice * 30) / 100).toFixed(2), currency: "EUR" },
            fullUpfrontPaymentAllowed: false,
          } : {}),
        },
        options: { online, inPerson, ...(requiresDeposit ? { deposit: true, pricingPlan: false } : {}) },
      },
      onlineBooking: { enabled: true },
    };
  },
};

const { executeBookingSaga } = await import('backend/booking/bookingSaga.js');

test('QA-SIMPLE-BOOKING-01 resolves real catalogue and staff mocks, creates one Writer V2 booking and persists CitasF2', async () => {
  wixDataMock._reset();
  writerCalls.length = 0;
  confirmationCalls.length = 0;
  slotsState.calls.length = 0;
  slotsState.getCalls.length = 0;

  wixDataMock._seed('ServiciosCatalogo', [{
    _id: SERVICE_ID,
    serviceId: SERVICE_ID,
    slug: 'qa-corte-simple',
    title: 'QA Corte Simple',
    price: 50,
    currency: 'EUR',
    location: 'QA Salon',
    locationId: LOCATION_ID,
    totalDuration: 60,
    phase1Duration: 60,
    phase2Duration: 0,
    exposureDuration: 0,
    allowCombine: false,
    linkedPhases: null,
    clientHidden: false,
    addOnOptions: [],
    onlinePayment: false,
    inPersonPayment: true,
  }]);

  const result = await executeBookingSaga({
    traceId: 'trace-qa-simple-001',
    firstName: 'Cliente',
    lastName: 'QA Simple',
    email: 'qa.simple@example.test',
    memberId: '11111111-1111-4111-8111-111111111111',
    contactId: '22222222-2222-4222-8222-222222222222',
    rgpdConsent: true,
    serviceId: SERVICE_ID,
    channelType: IC.CHANNEL_TYPE.PRESENCIAL,
    appointmentNote: 'Nota interna conservada en CMS QA',
    slotF1: {
      localStartDate: SLOT_START,
      localEndDate: SLOT_END,
    },
  });

  assert.equal(result.status, 'SUCCESS', JSON.stringify(result));
  assert.equal(result.data.isDual, false);
  assert.equal(result.data.bookingId, BOOKING_ID);
  assert.deepEqual(result.data.bookingIds, [BOOKING_ID]);
  assert.equal(result.data.requiresPayment, false);
  assert.equal(writerCalls.length, 1, 'simple booking must call Bookings Writer V2 exactly once');
  const notificationsEnabled = IC.BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED === true;
  assert.equal(writerCalls[0].options.participantNotification.notifyParticipants, notificationsEnabled);
  assert.equal(writerCalls[0].options.sendSmsReminder, notificationsEnabled);
  assert.equal(confirmationCalls.length, 1, 'in-person booking must confirm exactly once');
  assert.equal(confirmationCalls[0].options.participantNotification.notifyParticipants, false);
  assert.equal(confirmationCalls[0].options.sendSmsReminder, false);
  assert.ok(slotsState.calls.length > 0, 'real availability adapter must be consulted');
  assert.ok(slotsState.calls.some((call) => call.serviceId === SERVICE_ID), 'availability must be queried for the selected canonical service');

  const body = writerCalls[0].booking;
  assert.equal(body.contactDetails.email, 'qa.simple@example.test');
  assert.equal(body.bookedEntity.slot.serviceId, SERVICE_ID);
  assert.equal(body.bookedEntity.slot.scheduleId, SCHEDULE_ID);
  assert.equal(body.bookedEntity.slot.resource._id, RESOURCE_ID);
  assert.equal(body.totalParticipants, 1);
  assert.equal(Object.hasOwn(body, 'internalBusinessNote'), false, 'native Bookings Writer must not receive the separately permissioned internal note');

  const citas = wixDataMock._store.get('CitasF2') || [];
  assert.equal(citas.length, 1, 'one Wix booking must produce one CitasF2 record');
  assert.equal(citas[0].bookingId, BOOKING_ID);
  assert.equal(citas[0].serviceId, SERVICE_ID);
  assert.equal(citas[0].resourceId, RESOURCE_ID);
  assert.equal(citas[0].scheduleId, SCHEDULE_ID);
  assert.equal(citas[0].bookingType, IC.BOOKING_TYPE.SIMPLE);
  assert.equal(citas[0].status, undefined, 'legacy status alias must not be persisted');
  assert.match(citas[0].pairToken, /^pt[a-f0-9]{16}$/, 'simple booking uses the stable idempotency token, not a dual F1/F2 pair UUID');
  assert.equal(citas[0].bookingType, IC.BOOKING_TYPE.SIMPLE, 'stable token must not turn a simple booking into a dual booking');
  assert.equal(citas[0].contactDetails.email, 'qa.simple@example.test');
  assert.equal(citas[0].contactDetails.memberId, '11111111-1111-4111-8111-111111111111');
  assert.equal(citas[0].contactDetails.contactId, '22222222-2222-4222-8222-222222222222');
  assert.match(citas[0].meta.appointmentNote, /Nota interna conservada en CMS QA/);

  slotsState.failAvailability = true;
  const replay = await executeBookingSaga({
    traceId: 'trace-qa-simple-001-replay',
    firstName: 'Cliente',
    lastName: 'QA Simple',
    email: 'qa.simple@example.test',
    memberId: '11111111-1111-4111-8111-111111111111',
    contactId: '22222222-2222-4222-8222-222222222222',
    rgpdConsent: true,
    serviceId: SERVICE_ID,
    channelType: IC.CHANNEL_TYPE.PRESENCIAL,
    appointmentNote: 'Nota interna conservada en CMS QA',
    slotF1: {
      localStartDate: SLOT_START,
      localEndDate: SLOT_END,
    },
  });
  assert.equal(replay.status, 'SUCCESS', JSON.stringify(replay));
  assert.equal(replay.idempotent, true, 'same simple booking payload must replay the completed transaction');
  assert.equal(writerCalls.length, 1, 'idempotent replay must not create a second Wix booking');
  assert.equal(confirmationCalls.length, 1, 'idempotent replay must not confirm a second booking');
  assert.equal((wixDataMock._store.get('CitasF2') || []).length, 1, 'idempotent replay must not duplicate CitasF2');
});


test('QA-ONLINE-BOOKING-01 creates Cart V2 checkout and never manually confirms the native booking', async () => {
  wixDataMock._reset();
  writerCalls.length = 0;
  confirmationCalls.length = 0;
  cartCalls.length = 0;
  slotsState.calls.length = 0;
  slotsState.getCalls.length = 0;
  slotsState.failAvailability = false;

  wixDataMock._seed('ServiciosCatalogo', [{
    _id: ONLINE_SERVICE_ID,
    serviceId: ONLINE_SERVICE_ID,
    slug: 'qa-corte-online',
    title: 'QA Corte Online',
    price: 115,
    currency: 'EUR',
    location: 'QA Salon',
    locationId: LOCATION_ID,
    totalDuration: 60,
    phase1Duration: 60,
    phase2Duration: 0,
    exposureDuration: 0,
    allowCombine: false,
    linkedPhases: null,
    clientHidden: false,
    addOnOptions: [],
    onlinePayment: true,
    inPersonPayment: false,
  }]);

  const cartId = '99999999-9999-4999-8999-999999999999';
  mocks.sdk['@wix/ecom::cartV2'] = {
    createCart: async (payload) => {
      cartCalls.push({ method: 'createCart', payload });
      return {
        _id: cartId,
        customerInfo: {
          memberId: '11111111-1111-4111-8111-111111111111',
          contactId: '22222222-2222-4222-8222-222222222222',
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
                catalogItemId: BOOKING_ID,
              },
            },
            status: 'IN_STOCK',
          }],
          businessInfo: { currencyCode: 'EUR' },
        },
        summary: {
          priceSummary: {
            subtotal: { amount: '115.00' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '115.00' },
          },
          paymentSummary: {
            payNow: { amount: '34.50' },
            payLater: { amount: '80.50' },
          },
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

  const result = await executeBookingSaga({
    traceId: 'trace-qa-online-001',
    firstName: 'Cliente',
    lastName: 'QA Online',
    email: 'qa.online@example.test',
    memberId: '11111111-1111-4111-8111-111111111111',
    contactId: '22222222-2222-4222-8222-222222222222',
    rgpdConsent: true,
    serviceId: ONLINE_SERVICE_ID,
    channelType: IC.CHANNEL_TYPE.ONLINE,
    slotF1: {
      localStartDate: SLOT_START,
      localEndDate: SLOT_END,
    },
  });

  assert.equal(result.status, 'SUCCESS', JSON.stringify(result));
  assert.equal(result.data.requiresPayment, true);
  assert.equal(result.data.bookingId, BOOKING_ID);
  assert.deepEqual(result.data.bookingIds, [BOOKING_ID]);
  assert.match(result.data.checkoutUrl, /^https:\/\/checkout\.example\.test\//);
  assert.equal(writerCalls.length, 1);
  assert.equal(writerCalls[0].booking.selectedPaymentOption, 'ONLINE');
  assert.equal(writerCalls[0].booking.depositSelected, true,
    'a high-price online booking must explicitly select the configured 30% deposit');
  assert.equal(confirmationCalls.length, 0, 'Wix eCommerce checkout owns the payment/status transition; no manual confirm call');
  assert.deepEqual(cartCalls.map((call) => call.method), ['createCart', 'calculateCart', 'getCheckoutUrl']);
  assert.equal(writerCalls[0].options.participantNotification.notifyParticipants, false);
  assert.equal(writerCalls[0].options.sendSmsReminder, false);
  const citas = wixDataMock._store.get('CitasF2') || [];
  assert.equal(citas.length, 1);
  assert.notEqual(citas[0].paymentStatus, IC.CITAS_PAYMENT_STATUS.PAID);
});

test('QA-LEGACY-BOOKING-01 blocks a prior same-customer slot before querying staff or creating another booking', async () => {
  wixDataMock._reset();
  writerCalls.length = 0;
  confirmationCalls.length = 0;
  slotsState.calls.length = 0;
  slotsState.getCalls.length = 0;
  slotsState.failAvailability = true;

  wixDataMock._seed('ServiciosCatalogo', [{
    _id: SERVICE_ID,
    serviceId: SERVICE_ID,
    slug: 'qa-corte-simple',
    title: 'QA Corte Simple',
    price: 50,
    currency: 'EUR',
    location: 'QA Salon',
    locationId: LOCATION_ID,
    totalDuration: 60,
    phase1Duration: 60,
    phase2Duration: 0,
    exposureDuration: 0,
    allowCombine: false,
    linkedPhases: null,
    clientHidden: false,
    addOnOptions: [],
    onlinePayment: false,
    inPersonPayment: true,
  }]);
  wixDataMock._seed('CitasF2', [{
    _id: '99999999-9999-4999-8999-999999999999',
    bookingId: '99999999-9999-4999-8999-999999999999',
    serviceId: SERVICE_ID,
    resourceId: RESOURCE_ID,
    scheduleId: SCHEDULE_ID,
    dateYmd: SLOT_START.slice(0, 10),
    slotStart: MU.getUtcDateFromMadridLocal(SLOT_START),
    slotEnd: MU.getUtcDateFromMadridLocal(SLOT_END),
    bookingType: IC.BOOKING_TYPE.SIMPLE,
    bookingStatus: IC.CITAS_BOOKING_STATUS.CONFIRMED,
    paymentStatus: IC.CITAS_PAYMENT_STATUS.NOT_PAID,
    pairToken: 'legacy-resource-dependent-token',
    contactDetails: { email: 'qa.simple@example.test' },
    meta: { channelType: IC.CHANNEL_TYPE.PRESENCIAL },
  }]);

  const result = await executeBookingSaga({
    traceId: 'trace-qa-legacy-slot-001',
    firstName: 'Cliente',
    lastName: 'QA Simple',
    email: 'qa.simple@example.test',
    rgpdConsent: true,
    serviceId: SERVICE_ID,
    channelType: IC.CHANNEL_TYPE.PRESENCIAL,
    slotF1: { localStartDate: SLOT_START, localEndDate: SLOT_END },
  });

  assert.equal(result.status, 'ERROR', JSON.stringify(result));
  assert.equal(result.error.code, 'EXISTING_BOOKING_REQUIRES_RECONCILIATION');
  assert.equal(slotsState.calls.length, 0, 'legacy duplicate must be detected before staff availability');
  assert.equal(writerCalls.length, 0, 'legacy duplicate must not create another Wix booking');
  assert.equal(confirmationCalls.length, 0, 'legacy duplicate must not confirm another booking');
});

test.after(() => {
  mocks.webMethods.clear();
  mocks.sdk['bookings::staffMembers'] = {};
  mocks.sdk['@wix/bookings::bookings'] = {};
  mocks.sdk['@wix/ecom::cartV2'] = {};
});
