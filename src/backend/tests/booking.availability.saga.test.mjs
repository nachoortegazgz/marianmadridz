/*
=============================================================================
SUITE: booking.utils.availability + saga validation (FASE5)
Purpose: offline coverage of the Wix Bookings availability adapters
  (normalizeSlotShape / normalizeAvailabilitySlot / getResourceIdsFromSlot),
  deterministic staff picking, native Wix Add-On Groups and selection rules, linked-phase F2 duration with cycle guard,
  and the fail-closed validation gates of executeBookingSaga (email/RGPD/
  service/slot dates) plus BookingSagaOrchestrator compensation semantics.
Runs offline via tests/loader.mjs mocks. G10 ASCII strict.
=============================================================================
*/
import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

const { wixDataMock, mocks } = await import('./loader.mjs');
const BU = await import('backend/booking/bookingUtils.js');
const BC = await import('backend/booking/bookingCore.js');
const BS = await import('backend/booking/bookingSaga.js');
const IC = await import('backend/internalConfig');
const MU = await import('public/mmUtils');
const nativePaymentOptions = new Map();
mocks.sdk['@wix/bookings::services'] = {
  getService: async (serviceId) => {
    const paymentOptions = nativePaymentOptions.get(serviceId) || { online: true, inPerson: true };
    const catalogRow = (wixDataMock._store.get("ServiciosCatalogo") || [])
      .find((row) => String(row.serviceId) === String(serviceId));
    const duration = Number(catalogRow?.phase1Duration);
    const nativeDuration = Number.isInteger(duration) && duration > 0 ? duration : 60;
    return {
      _id: serviceId,
      name: "Servicio de prueba",
      schedule: {
        availabilityConstraints: {
          durations: [{ minutes: nativeDuration }],
          sessionDurations: [nativeDuration],
        },
      },
      payment: {
        rateType: "FIXED",
        fixed: { price: { value: "50", currency: "EUR" } },
        options: { online: paymentOptions.online, inPerson: paymentOptions.inPerson },
      },
      onlineBooking: { enabled: true },
    };
  },
};

test('CMS-CONTROL-01 slot lock persists only physical ControlOperativo columns', () => {
  const lock = BC._buildSlotLockControl(
    `slot_svc_${GUID_1}_100_110`,
    'execution-owner',
    60000,
    GUID_2
  );
  assert.equal(lock.controlType, IC.CONTROL_TYPE.SLOT_LOCK);
  assert.equal(lock.resourceId, GUID_1);
  assert.equal(lock.serviceId, GUID_2);
  assert.equal(lock.version, 0);
  assert.ok(lock.expiresAt instanceof Date);
  assert.ok(lock.heartbeatAt instanceof Date);
  assert.equal(lock.payload.lockOwnerId, 'execution-owner');
  assert.ok(lock.payload.lockToken);
  assert.ok(lock.payload.acquiredAt instanceof Date);
  assert.ok(lock.payload.slotStart instanceof Date);
  assert.ok(lock.payload.slotEnd instanceof Date);
  for (const field of ['lockOwnerId', 'lockToken', 'acquiredAt', 'slotStart', 'slotEnd']) {
    assert.ok(!(field in lock), `${field} is not a physical ControlOperativo column`);
  }
});

const STAFF_TYPE = IC.API.STAFF_RESOURCE_TYPE_ID;
const GUID_1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const GUID_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const GUID_3 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const GUID_4 = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
test('BAVAIL-WINDOW-01 backend and frontend expose the same 15-day booking window', () => {
  assert.strictEqual(IC.SLOT_SEARCH.DIAS_LIMITE, 15);
  assert.strictEqual(MU.SLOT_SEARCH.DIAS_LIMITE, 15);
});


// ---------------------------------------------------------------------------
// SLOT SHAPE NORMALIZATION (Wix Bookings Writer V2 devuelve ambas formas)
// ---------------------------------------------------------------------------

test('BUTIL-CONFIG-01 public SLOT_SEARCH mirror matches backend SSOT', () => {
  assert.deepStrictEqual(MU.SLOT_SEARCH, IC.SLOT_SEARCH);
});

test('BUTIL-SLOT-01 normalizeSlotShape flattens nested slot, outer wins', () => {
  const nested = BU.normalizeSlotShape({
    slot: { localStartDate: '2026-10-15T09:00:00', _id: 'S1' },
    resourceId: GUID_1,
  });
  assert.strictEqual(nested.localStartDate, '2026-10-15T09:00:00');
  assert.strictEqual(nested.resourceId, GUID_1);
  const flat = BU.normalizeSlotShape({ localStartDate: 'x' });
  assert.strictEqual(flat.localStartDate, 'x');
  assert.strictEqual(BU.normalizeSlotShape(null), null);
});

test('BUTIL-SLOT-02 normalizeAvailabilitySlot rejects invalid ranges (null)', () => {
  const ok = BU.normalizeAvailabilitySlot({
    localStartDate: '2026-10-15T09:00:00',
    localEndDate: '2026-10-15T10:00:00',
  });
  assert.ok(ok && ok.localStartDate && ok.localEndDate);
  // end <= start -> rango invalido -> null (fail-closed)
  const bad = BU.normalizeAvailabilitySlot({
    localStartDate: '2026-10-15T10:00:00',
    localEndDate: '2026-10-15T09:00:00',
  });
  assert.strictEqual(bad, null);
  assert.strictEqual(BU.normalizeAvailabilitySlot({}), null);
});

// ---------------------------------------------------------------------------
// RESOURCE IDS DESDE SLOTS (UTILS-13, fail-closed sin staffResourceTypeId)
// ---------------------------------------------------------------------------

test('BUTIL-RES-01 extracts only STAFF-type group ids, deduped', () => {
  const slot = {
    availableResources: [
      { resourceTypeId: 'room-type-99', resources: [{ id: GUID_3 }] },
      {
        resourceTypeId: STAFF_TYPE,
        resources: [{ _id: GUID_1 }, { _id: GUID_2 }, { _id: 'no-guid' }, GUID_1],
      },
    ],
  };
  const ids = BU.getResourceIdsFromSlot(slot, STAFF_TYPE);
  assert.deepStrictEqual(ids.sort(), [GUID_1, GUID_2].sort());
});

test('BUTIL-RES-02 missing staffResourceTypeId returns empty (never confuses room/staff)', () => {
  const slot = { availableResources: [{ resourceTypeId: STAFF_TYPE, resources: [GUID_1] }] };
  assert.deepStrictEqual(BU.getResourceIdsFromSlot(slot, ''), []);
  assert.deepStrictEqual(BU.getResourceIdsFromSlot(slot, null), []);
});

test('BUTIL-RES-03 flat single-resource slot requires the SDK _id field', () => {
  const ids = BU.getResourceIdsFromSlot({ resource: { _id: GUID_1 } }, STAFF_TYPE);
  assert.deepStrictEqual(ids, [GUID_1]);
  assert.deepStrictEqual(BU.getResourceIdsFromSlot({ resource: { _id: 'basura' } }, STAFF_TYPE), []);
  assert.deepStrictEqual(BU.getResourceIdsFromSlot({ resource: { id: GUID_1 } }, STAFF_TYPE), []);
});

// ---------------------------------------------------------------------------
// ADD-ONS (UTILS-09/10)
// ---------------------------------------------------------------------------

test('BUTIL-ADDON-01 normalizeCatalogAddOn canonical projection + fail-closed', () => {
  const n = BU.normalizeCatalogAddOn({ id: GUID_1, name: 'Cepillado', price: 15, currency: 'EUR', maxQuantity: 1 });
  assert.equal(n.addOnId, GUID_1);
  assert.equal(n.addonId, GUID_1);
  assert.equal(n.groupId, null);
  assert.equal(n.maxQuantity, 1);
  assert.equal(BU.normalizeCatalogAddOn({ _id: GUID_1, addonId: GUID_2, name: 'Cepillado', price: 15, currency: 'EUR', maxQuantity: 1 }), null);
  assert.equal(BU.normalizeCatalogAddOn({ id: GUID_1, name: '', price: 15, currency: 'EUR', maxQuantity: 1 }), null);
  assert.equal(BU.normalizeCatalogAddOn({ id: GUID_1, name: 'X', price: -1, currency: 'EUR', maxQuantity: 1 }), null);
  assert.equal(BU.normalizeCatalogAddOn({ id: 'not-guid', name: 'X', price: 1, currency: 'EUR', maxQuantity: 1 }), null);
  assert.equal(BU.normalizeCatalogAddOn({ id: GUID_1, name: 'Missing type', price: 1, currency: 'EUR' }), null);
  assert.equal(BU.normalizeCatalogAddOn({ id: GUID_1, name: 'Missing currency', price: 1, maxQuantity: 1 }), null);
  assert.equal(BU.normalizeCatalogAddOn({ id: GUID_1, name: 'Both types', price: 1, currency: 'EUR', maxQuantity: 1, durationInMinutes: 10 }), null);
  assert.equal(BU.normalizeCatalogAddOn({ id: GUID_1, name: 'Invalid quantity cap', price: 1, currency: 'EUR', maxQuantity: 0 }), null);
  assert.equal(BU.normalizeCatalogAddOn({
    id: GUID_1, name: 'Hourly product', price: 1, currency: 'EUR',
    chargeUnit: 'PER_HOUR', maxQuantity: 1001, groupMaxNumberOfAddOns: 8,
  })?.chargeUnit, 'PER_HOUR');
  assert.equal(BU.normalizeCatalogAddOn({
    id: GUID_1, name: 'Duration per hour', price: 1, currency: 'EUR',
    chargeUnit: 'PER_HOUR', durationInMinutes: 15,
  }), null);
});

test('BUTIL-ADDON-02 resolveAddOnIds filters foreign ids, dedupes, caps limit', () => {
  const catalog = [
    { addOnId: GUID_1, name: 'A', price: 1, currency: 'EUR', maxQuantity: 1 },
    { addOnId: GUID_2, name: 'B', price: 2, currency: 'EUR', maxQuantity: 1 },
  ];
  const res = BU.resolveAddOnIds(catalog, [GUID_1, GUID_1, GUID_3, GUID_2], 5);
  assert.deepStrictEqual(res.addOnIds, [GUID_1, GUID_2]);
  assert.deepStrictEqual(res.rejectedAddOnIds, [GUID_3]);
  const capped = BU.resolveAddOnIds(catalog, [GUID_1, GUID_2], 1);
  assert.deepStrictEqual(capped.addOnIds, [GUID_1]);
});

test('BUTIL-ADDONGROUP-01 normalizes Wix group prompt, selection cap, quantity and duration', () => {
  const group = BU.normalizeCatalogAddOnGroup({
    groupId: GUID_1,
    groupName: 'Tratamientos',
    prompt: 'Elige los complementos que quieras',
    maxNumberOfAddOns: 1,
    addOns: [
      { addOnId: GUID_2, name: 'Producto', price: { value: '4', currency: 'EUR' }, maxQuantity: 3 },
      { addOnId: GUID_3, name: 'Extra tiempo', price: { value: '10', currency: 'EUR' }, durationInMinutes: 15 },
    ],
  });
  assert.equal(group.groupId, GUID_1);
  assert.equal(group.groupName, 'Tratamientos');
  assert.equal(group.prompt, 'Elige los complementos que quieras');
  assert.equal(group.maxNumberOfAddOns, 1);
  assert.equal(group.addOns.length, 2);
  assert.equal(group.addOns[0].maxQuantity, 3);
  assert.equal(group.addOns[1].durationInMinutes, 15);
});

test('BUTIL-ADDON-03 resolver reports native per-group selection limit violations', () => {
  const catalog = [
    { addOnId: GUID_2, groupId: GUID_1, groupMaxNumberOfAddOns: 1, name: 'A', price: 4, currency: 'EUR', maxQuantity: 3 },
    { addOnId: GUID_3, groupId: GUID_1, groupMaxNumberOfAddOns: 1, name: 'B', price: 5, currency: 'EUR', maxQuantity: 1 },
  ];
  const result = BU.resolveAddOnSelections(catalog, [
    { addOnId: GUID_2, groupId: GUID_1, quantity: 2 },
    { addOnId: GUID_3, groupId: GUID_1 },
  ]);
  assert.deepStrictEqual(result.rejectedAddOnIds, []);
  assert.deepStrictEqual(result.groupLimitViolations, [{ groupId: GUID_1, count: 2, max: 1 }]);
  assert.equal(result.tooMany, false);
});

test('BUTIL-AMOUNT-01 service total is persisted from the canonical catalog price', () => {
  assert.deepStrictEqual(
    BU.calculateBookingAmount({ price: 19, addOnOptions: [] }, []),
    {
      totalAmount: 19,
      amountSource: 'SERVICIOS_CATALOGO',
      amountReconciliationRequired: false,
      missingAddonIds: [],
    }
  );
});

test('BUTIL-AMOUNT-02 selected add-on prices are included exactly once', () => {
  const result = BU.calculateBookingAmount({
    price: 42,
    addOnOptions: [
      { addonId: GUID_1, name: 'Tratamiento', price: 5, currency: 'EUR', maxQuantity: 1 },
      { addonId: GUID_2, name: 'Extra', price: 15, currency: 'EUR', maxQuantity: 1 },
    ],
  }, [GUID_1, GUID_2, GUID_1]);
  assert.equal(result.totalAmount, 62);
  assert.equal(result.amountReconciliationRequired, false);
  assert.deepStrictEqual(result.missingAddonIds, []);
});

test('BUTIL-AMOUNT-03 unknown add-on price is flagged instead of silently undercharging', () => {
  const result = BU.calculateBookingAmount({
    price: 19,
    addOnOptions: [],
  }, [GUID_3]);
  assert.equal(result.totalAmount, 19);
  assert.equal(result.amountReconciliationRequired, true);
  assert.deepStrictEqual(result.missingAddonIds, [GUID_3]);
});

test('BUTIL-AMOUNT-04 missing base price is flagged for reconciliation', () => {
  const result = BU.calculateBookingAmount({ addOnOptions: [] }, []);
  assert.equal(result.totalAmount, 0);
  assert.equal(result.amountReconciliationRequired, true);
});

test('BUTIL-AMOUNT-06 PER_HOUR add-ons require the actual F1 duration for reconciliation', () => {
  const result = BU.calculateBookingAmount({
    price: 42,
    addOnOptions: [{
      addOnId: GUID_2, groupId: GUID_1, name: 'Producto por hora',
      price: 4, currency: 'EUR', chargeUnit: 'PER_HOUR', maxQuantity: 3,
    }],
  }, [{ addOnId: GUID_2, groupId: GUID_1, quantity: 2 }]);
  assert.equal(result.totalAmount, 42);
  assert.equal(result.amountReconciliationRequired, true);
  assert.deepStrictEqual(result.missingAddonIds, [GUID_2]);
});

test('BUTIL-AMOUNT-05 add-on quantities and duration add-ons are priced using the Wix model', () => {
  const result = BU.calculateBookingAmount({
    price: 42,
    phase1Duration: 105,
    addOnOptions: [
      { addOnId: GUID_2, groupId: GUID_1, groupMaxNumberOfAddOns: 7, name: 'Producto', price: 4, currency: 'EUR', chargeUnit: 'PER_HOUR', maxQuantity: 3 },
      { addOnId: GUID_3, groupId: GUID_1, groupMaxNumberOfAddOns: 7, name: 'Tiempo extra', price: 10, currency: 'EUR', durationInMinutes: 15 },
    ],
  }, [
    { addOnId: GUID_2, groupId: GUID_1, quantity: 2 },
    { addOnId: GUID_3, groupId: GUID_1 },
  ]);
  assert.equal(result.totalAmount, 66);
  assert.equal(result.amountSource, 'WIX_BOOKINGS_ADDON_GROUPS');
  assert.equal(result.amountReconciliationRequired, false);
  assert.deepStrictEqual(result.missingAddonIds, []);
});

// ---------------------------------------------------------------------------
// BOOKING CORE: bookedAddOns body shape (SAGA-14: nivel raiz, no en slot)
// ---------------------------------------------------------------------------

test('BCORE-ADDONBODY-01 _buildBookedAddOns emits Wix BookedAddOn V2 fields', () => {
  const catalog = [
    { addOnId: GUID_2, groupId: GUID_1, name: 'Producto', price: 4, currency: 'EUR', maxQuantity: 3 },
    { addOnId: GUID_3, groupId: GUID_1, name: 'Tiempo extra', price: 10, currency: 'EUR', durationInMinutes: 15 },
    { addOnId: GUID_4, groupId: GUID_1, name: 'Producto con límite alto', price: 1, currency: 'EUR', maxQuantity: 1001 },
  ];
  const built = BC._buildBookedAddOns([
    { addOnId: GUID_2, groupId: GUID_1, quantity: 2 },
    { addOnId: GUID_3, groupId: GUID_1 },
  ], catalog);
  assert.deepStrictEqual(built, [
    { id: GUID_2, groupId: GUID_1, quantity: 2 },
    { id: GUID_3, groupId: GUID_1 },
  ]);
  assert.deepStrictEqual(BC._buildBookedAddOns([]), []);
  assert.deepStrictEqual(BC._buildBookedAddOns(null), []);
  assert.throws(() => BC._buildBookedAddOns([
    { addOnId: GUID_4, groupId: GUID_1, quantity: 1001 },
  ], catalog), (error) => error && error.code === 'BOOKING_ADDON_QUANTITY_INVALID');
});

test('SAGA-ADDON-02 accepts duration add-ons on dual services when native availability receives addOnIds', () => {
  const options = [{ addOnId: GUID_3, groupId: GUID_1, name: 'Tiempo extra', price: 10, currency: 'EUR', durationInMinutes: 15 }];
  assert.deepStrictEqual(BS._detectAddonSelections(
    { addOnSelections: [{ addOnId: GUID_3, groupId: GUID_1 }] },
    {},
    { addOnOptions: options, allowCombine: true },
    'trace-addon-dual-duration'
  ), [{ addOnId: GUID_3, groupId: GUID_1 }]);
});

test('SAGA-ADDON-01 rejects unlisted and malformed add-ons, keeps legacy unique IDs', () => {
  const options = [{ addOnId: GUID_1, groupId: GUID_3, name: 'Tratamiento', price: 0, currency: 'EUR', maxQuantity: 1 }];
  assert.deepStrictEqual(BS._detectAddons({ addOnIds: [] }, {}, { addOnOptions: [] }, 'trace-addon-empty'), []);
  assert.throws(() => BS._detectAddons({ addOnIds: [GUID_1] }, {}, { addOnOptions: [] }, 'trace-addon-no-catalog'),
    (error) => error && error.code === 'INVALID_PAYLOAD');
  assert.deepStrictEqual(BS._detectAddons({ addOnIds: [GUID_1, GUID_1] }, {}, { addOnOptions: options }, 'trace-addon-valid'), [GUID_1]);
  assert.throws(() => BS._detectAddons({ addOnIds: [GUID_2] }, {}, { addOnOptions: options }, 'trace-addon-foreign'),
    (error) => error && error.code === 'INVALID_PAYLOAD');
  assert.throws(() => BS._detectAddons({ addOnIds: ['not-a-guid'] }, {}, { addOnOptions: options }, 'trace-addon-malformed'),
    (error) => error && error.code === 'INVALID_PAYLOAD');
  assert.throws(() => BS._detectAddons({ addOnIds: GUID_1 }, {}, { addOnOptions: options }, 'trace-addon-non-array'),
    (error) => error && error.code === 'INVALID_PAYLOAD');
});

test('SAGA-ADDON-02 preserves group and quantity and rejects native group overflow', () => {
  const options = [
    { addOnId: GUID_2, groupId: GUID_1, groupMaxNumberOfAddOns: 1, name: 'Producto', price: 4, currency: 'EUR', maxQuantity: 3 },
    { addOnId: GUID_3, groupId: GUID_1, groupMaxNumberOfAddOns: 1, name: 'Tiempo', price: 10, currency: 'EUR', durationInMinutes: 15 },
  ];
  assert.deepStrictEqual(
    BS._detectAddonSelections({ addOnSelections: [{ addOnId: GUID_2, groupId: GUID_1, quantity: 2 }] }, {}, { addOnOptions: options }, 'trace-addon-group'),
    [{ addOnId: GUID_2, groupId: GUID_1, quantity: 2 }]
  );
  assert.throws(
    () => BS._detectAddonSelections({ addOnSelections: [
      { addOnId: GUID_2, groupId: GUID_1, quantity: 1 },
      { addOnId: GUID_3, groupId: GUID_1 },
    ] }, {}, { addOnOptions: options }, 'trace-addon-limit'),
    (error) => error && error.code === 'INVALID_PAYLOAD'
  );
});

// ---------------------------------------------------------------------------
// SAGA: compuertas de validacion fail-closed (PHASE 0)
// CONTRATO (verificado 2026-10-14): executeBookingSaga NUNCA lanza hacia el
// caller. El catch exterior normaliza cualquier error interno (incluidos los
// createBookingError del Phase 0) y lo devuelve como envelope
// { status:'ERROR', data:null, error:{ code, message } }. Los tests de la
// version inicial asumian throw -> 4 falsos negativos (hallazgo LH-08/T).
// bookingSaga imports the real internal catalog functions from reservas.web.js.
// Seed ServiciosCatalogo and mock only native Wix SDK boundaries; webMethods
// overrides apply to exported webMethod handlers, not ordinary internal exports.
// ---------------------------------------------------------------------------

function seedPaymentTestService(serviceId, overrides = {}) {
  const row = {
    _id: serviceId,
    serviceId,
    slug: null,
    title: 'Servicio de prueba',
    description: null,
    tagLine: null,
    price: 50,
    currency: 'EUR',
    location: 'Zaragoza',
    locationId: GUID_2,
    mainMedia: null,
    totalDuration: 60,
    phase1Duration: 60,
    phase2Duration: 0,
    exposureDuration: 0,
    allowCombine: false,
    linkedPhases: null,
    clientHidden: false,
    addOnOptions: [],
    onlinePayment: true,
    inPersonPayment: true,
    ...overrides,
  };
  wixDataMock._store.set('ServiciosCatalogo', [row]);
  nativePaymentOptions.set(serviceId, {
    online: row.onlinePayment !== false,
    inPerson: row.inPersonPayment !== false,
  });
}

async function sagaEnvelope(payload) {
  // Devuelve el envelope retornado por la saga; falla el test si la
  // produccion cambia a throw sin actualizar este contrato.
  return await BS.executeBookingSaga(payload);
}

function assertRejected(env, expectedCodePart, msg) {
  assert.ok(env && env.status === 'ERROR', msg + ' (status=' + (env && env.status) + ')');
  assert.ok(env.error && env.error.message, msg + ' (falta message)');
  const hay = (env.error.code || '') + ' ' + env.error.message;
  assert.ok(new RegExp(expectedCodePart, 'i').test(hay), msg + ': ' + hay);
}

test('BSAGA-VAL-01 missing email rejected INVALID_PAYLOAD before any SDK call', async () => {
  wixDataMock._reset();
  const env = await sagaEnvelope({ rgpdConsent: true, traceId: 'tr-1' });
  assertRejected(env, 'INVALID_PAYLOAD|email', 'debe rechazar sin email');
  assert.match(env.error.message, /email/i);
});

test('BSAGA-VAL-02 missing RGPD consent rejected (LOPD gate)', async () => {
  wixDataMock._reset();
  const env = await sagaEnvelope({ email: 'a@b.com', traceId: 'tr-2' });
  assertRejected(env, 'rgpd', 'debe rechazar sin consentimiento RGPD');
});

test('BSAGA-VAL-03 unknown service slug rejected SERVICE_NOT_FOUND', async () => {
  wixDataMock._reset();
  const env = await sagaEnvelope({
    email: 'a@b.com', rgpdConsent: true, serviceId: 'slug-inexistente',
    slotF1: { localStartDate: '2026-10-15T09:00:00', localEndDate: '2026-10-15T10:00:00' },
    traceId: 'tr-3',
  });
  assertRejected(env, 'SERVICE_NOT_FOUND', 'debe rechazar servicio inexistente');
});

test('BSAGA-VAL-04 missing service catalog configuration fails closed before date validation', async () => {
  wixDataMock._reset();
  const env = await sagaEnvelope({
    email: 'a@b.com', rgpdConsent: true, serviceId: GUID_1,
    slotF1: { localStartDate: '2026-10-15T10:00:00', localEndDate: '2026-10-15T09:00:00' },
    traceId: 'tr-4',
  });
  assertRejected(env, 'SERVICE_NOT_FOUND', 'sin configuración de catálogo no se evalúa ni crea la reserva');
  assert.match(env.error.message, /ServiciosCatalogo/i);
});

test('BSAGA-VAL-05 contract freeze: saga returns envelope, never throws', async () => {
  wixDataMock._reset();
  // Payload totalmente invalido (null): el contrato exige envelope ERROR,
  // no excepcion. Regresion guard ante refactor que cambie throw-vs-return.
  let threw = false;
  let env = null;
  try {
    env = await BS.executeBookingSaga(null);
  } catch (e) {
    threw = true;
  }
  assert.ok(!threw, 'executeBookingSaga no debe lanzar (contrato envelope)');
  assert.strictEqual(env.status, 'ERROR');
  assert.ok(env.error && env.error.code, 'error.code presente');
});

test('BSAGA-BOOK-01 native onlineBooking=false blocks the public booking writer', async () => {
  wixDataMock._reset();
  const serviceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10';
  seedPaymentTestService(serviceId);
  let nativeLookupCalls = 0;
  let writerCalls = 0;
  const previousServicesMock = mocks.sdk['@wix/bookings::services'];
  const previousBookingsMock = mocks.sdk['@wix/bookings::bookings'];
  mocks.sdk['@wix/bookings::services'] = {
    getService: async (requestedId) => {
      nativeLookupCalls += 1;
      assert.equal(requestedId, serviceId);
      return {
        id: serviceId,
        schedule: {
          availabilityConstraints: {
            durations: [{ minutes: 60 }],
            sessionDurations: [60],
          },
        },
        onlineBooking: { enabled: false },
      };
    },
  };
  mocks.sdk['@wix/bookings::bookings'] = {
    createBooking: async () => {
      writerCalls += 1;
      throw new Error('Writer must not be called when native online booking is disabled');
    },
  };
  try {
    const env = await sagaEnvelope({
      email: 'client@example.com',
      rgpdConsent: true,
      serviceId,
      channelType: IC.CHANNEL_TYPE.PRESENCIAL,
      slotF1: {
        localStartDate: '2026-10-15T09:00:00',
        localEndDate: '2026-10-15T10:00:00',
      },
      traceId: 'tr-native-booking-disabled',
    });
    assertRejected(env, 'INVALID_PAYLOAD|online booking is disabled',
      'onlineBooking nativo desactivado debe bloquear la reserva');
    assert.equal(nativeLookupCalls, 1, 'consulta la configuración nativa una vez');
    assert.equal(writerCalls, 0, 'no invoca el Writer V2');
  } finally {
    mocks.sdk['@wix/bookings::services'] = previousServicesMock;
    mocks.sdk['@wix/bookings::bookings'] = previousBookingsMock;
  }
});

test('BSAGA-PAY-01 online channel is rejected when service disables online payment', async () => {
  wixDataMock._reset();
  const serviceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01';
  seedPaymentTestService(serviceId, { onlinePayment: false });
  const env = await sagaEnvelope({
    email: 'client@example.com',
    rgpdConsent: true,
    serviceId,
    channelType: IC.CHANNEL_TYPE.ONLINE,
    slotF1: { localStartDate: '2026-10-15T09:00:00', localEndDate: '2026-10-15T10:00:00' },
    traceId: 'tr-pay-1',
  });
  assertRejected(env, 'INVALID_PAYLOAD|online payment is disabled', 'online desactivado debe rechazarse');
});

test('BSAGA-PAY-02 in-person channel is rejected when service disables in-person payment', async () => {
  wixDataMock._reset();
  const serviceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02';
  seedPaymentTestService(serviceId , { inPersonPayment: false });
  const env = await sagaEnvelope({
    email: 'client@example.com',
    rgpdConsent: true,
    serviceId,
    channelType: IC.CHANNEL_TYPE.PRESENCIAL,
    slotF1: { localStartDate: '2026-10-15T09:00:00', localEndDate: '2026-10-15T10:00:00' },
    traceId: 'tr-pay-2',
  });
  assertRejected(env, 'INVALID_PAYLOAD|in-person payment is disabled', 'presencial desactivado debe rechazarse');
});

test('BSAGA-PAY-03 rejects unknown channel values instead of treating them as in-person', async () => {
  wixDataMock._reset();
  const serviceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03';
  seedPaymentTestService(serviceId);
  const env = await sagaEnvelope({
    email: 'client@example.com',
    rgpdConsent: true,
    serviceId,
    channelType: 'WIX_PAYMENTS',
    slotF1: { localStartDate: '2026-10-15T09:00:00', localEndDate: '2026-10-15T10:00:00' },
    traceId: 'tr-pay-3',
  });
  assertRejected(env, 'INVALID_PAYLOAD|invalid payment channel', 'canal desconocido debe rechazarse');
});

// ---------------------------------------------------------------------------
// SAGA ORCHESTRATOR: compensacion LIFO, tolerante a fallos del compensador
// ---------------------------------------------------------------------------

test('BSAGA-ORCH-01 success path returns ordered results, no compensation', async () => {
  const trail = [];
  const o = new BS.BookingSagaOrchestrator('tr-o1');
  o.addStep('A', async () => { trail.push('execA'); return 1; }, async () => trail.push('compA'));
  o.addStep('B', async () => { trail.push('execB'); return 2; }, async () => trail.push('compB'));
  const results = await o.execute();
  assert.deepStrictEqual(results, [1, 2]);
  assert.deepStrictEqual(trail, ['execA', 'execB']);
});

test('BSAGA-ORCH-02 failing step is compensated before completed steps in reverse order', async () => {
  const trail = [];
  const o = new BS.BookingSagaOrchestrator('tr-o2');
  o.addStep('Lock', async () => 'L', async (r) => trail.push('un:' + r));
  o.addStep('CreateF1', async () => 'F1', async (r) => trail.push('cancel:' + r));
  o.addStep('CreateF2', async () => {
    trail.push('create:F1');
    throw new Error('fallo F2');
  }, async () => trail.push('compensate:partial-F2-step'));
  await assert.rejects(() => o.execute(), /fallo F2/);
  assert.deepStrictEqual(
    trail,
    ['create:F1', 'compensate:partial-F2-step', 'cancel:F1', 'un:L'],
    'la compensacion del paso parcial precede a los pasos completados (LIFO)'
  );
});

test('BSAGA-ORCH-04 failing-step compensation errors do not mask the original failure or stop prior compensation', async () => {
  const trail = [];
  const o = new BS.BookingSagaOrchestrator('tr-o4');
  o.addStep('Lock', async () => 'L', async () => trail.push('unlock'));
  o.addStep('PersistPartial', async () => {
    trail.push('persist:F1');
    throw new Error('persist failed');
  }, async () => {
    trail.push('compensate:persist');
    throw new Error('compensation failed');
  });
  await assert.rejects(() => o.execute(), /persist failed/);
  assert.deepStrictEqual(trail, ['persist:F1', 'compensate:persist', 'unlock']);
});

test('BSAGA-ORCH-03 compensation failure exposes recovery metadata without masking the original error', async () => {
  const o = new BS.BookingSagaOrchestrator('tr-o3');
  o.addStep('A', async () => 'ok', async () => { throw new Error('comp boom'); });
  o.addStep('B', async () => { throw new Error('orig'); });
  await assert.rejects(
    () => o.execute(),
    (error) => error?.message === 'orig'
      && error?.recoveryRequired === true
      && error?.recovery?.failedCompensations?.some((failure) => failure.step === 'A'),
    'el error original y el estado de recuperación propagan'
  );
});

test('BSAGA-ORCH-RECOVERY-01 _compensate returns structured failures for the caller', async () => {
  const o = new BS.BookingSagaOrchestrator('tr-recovery-return');
  o.addStep('A', async () => 'done', async () => { throw Object.assign(new Error('undo failed'), { code: 'UNDO_FAILED' }); });
  await o.execute();
  const failures = await o._compensate();
  assert.ok(Array.isArray(failures));
  assert.equal(failures.length, 1);
  assert.equal(failures[0].step, 'A');
  assert.equal(failures[0].code, 'UNDO_FAILED');
});


// ---------------------------------------------------------------------------
// META normalization (persisted meta string/object robustez)
// ---------------------------------------------------------------------------

test('BSAGA-META-01 _normalizePersistedMeta accepts JSON string, object, garbage', () => {
  assert.deepStrictEqual(BS._normalizePersistedMeta('{"pairToken":"p1"}'), { pairToken: 'p1' });
  assert.deepStrictEqual(BS._normalizePersistedMeta({ a: 1 }), { a: 1 });
  assert.deepStrictEqual(BS._normalizePersistedMeta('{no-json'), {});
  assert.deepStrictEqual(BS._normalizePersistedMeta('[1,2]'), {});
  assert.deepStrictEqual(BS._normalizePersistedMeta(null), {});
});


// ---------------------------------------------------------------------------
// LOAD RANKING AND GAP LOCK CONTRACT
// ---------------------------------------------------------------------------

test('PAIR-IDEMPOTENCY-01 auto-balanced staff changes do not change the dual pair fingerprint', () => {
  const base = {
    serviceId: GUID_1,
    linkedPhases: GUID_2,
    dateYmd: '2026-10-20',
    f1Start: '2026-10-20T09:00:00',
    f1End: '2026-10-20T09:30:00',
    f2Start: '2026-10-20T10:00:00',
    f2End: '2026-10-20T10:40:00',
    customerKey: 'customer-a-hash',
  };
  const first = BU._buildPairFingerprint({ ...base, resourceId: GUID_1 });
  const retry = BU._buildPairFingerprint({ ...base, resourceId: GUID_2 });
  assert.strictEqual(first, retry, 'automatic staff balancing must not fork idempotency');
  assert.strictEqual(
    BU._buildPairTokenDeterministic({ ...base, resourceId: GUID_1 }),
    BU._buildPairTokenDeterministic({ ...base, resourceId: GUID_2 }),
  );
  assert.notStrictEqual(
    BU._buildPairTokenDeterministic({ ...base, customerKey: 'customer-b-hash' }),
    BU._buildPairTokenDeterministic({ ...base, customerKey: 'customer-a-hash' }),
    'different customers must not share an idempotency token',
  );
});

test('BUTIL-RANK-01 shared ranking sorts by booked minutes then stable staff name', () => {
  const ranked = BU._rankResourcesByLoad(
    [GUID_1, GUID_2, GUID_3],
    { [GUID_1]: 90, [GUID_2]: 30, [GUID_3]: 30 },
    { [GUID_1]: 'Ana', [GUID_2]: 'Zoe', [GUID_3]: 'Bea' },
  );
  assert.deepStrictEqual(ranked, [GUID_3, GUID_2, GUID_1]);

  const invalidLoad = BU._rankResourcesByLoad(
    [GUID_1, GUID_2],
    { [GUID_1]: NaN, [GUID_2]: 30 },
    { [GUID_1]: 'Ana', [GUID_2]: 'Zoe' },
  );
  assert.deepStrictEqual(invalidLoad, [GUID_2, GUID_1], 'unknown load must rank last');
});

test('GAP-LOCK-01 saga mutex locks only F1 and F2, not the exposure interval', () => {
  const phases = [
    {
      rawSlot: { serviceId: GUID_1 },
      localStart: '2026-10-20T09:00:00',
      localEnd: '2026-10-20T09:30:00',
    },
    {
      rawSlot: { serviceId: GUID_2 },
      localStart: '2026-10-20T10:00:00',
      localEnd: '2026-10-20T10:40:00',
    },
  ];
  const keys = BC._buildLockKeys(phases, GUID_3);
  const expected = [
    BC.generateSlotKey(GUID_1, GUID_3, phases[0].localStart, phases[0].localEnd),
    BC.generateSlotKey(GUID_2, GUID_3, phases[1].localStart, phases[1].localEnd),
  ].sort();

  assert.deepStrictEqual(keys, expected);
  assert.strictEqual(keys.length, 2, 'must create locks for the two occupied phases only');
  assert.ok(!keys.some((key) => key.includes('2026-10-20T09:30:00') || key.includes('2026-10-20T10:00:00_')), 'no third lock for gap');
});

test("BOOKING-LOCK-UNLOCK-01 compensation clears released lock keys before outer finally", () => {
  const sagaSource = readFileSync(new URL("../booking/bookingSaga.js", import.meta.url), "utf8");
  const lockStepStart = sagaSource.indexOf('saga.addStep(\n            "LockSlots"');
  const stepTwo = sagaSource.indexOf("// STEP 2", lockStepStart);
  const lockStep = sagaSource.slice(lockStepStart, stepTwo);
  assert.match(lockStep, /monitor\.stop\(\)/);
  assert.doesNotMatch(lockStep, /_bestEffortUnlockAll\(lockKeys/);
  assert.match(sagaSource.slice(sagaSource.lastIndexOf("finally {")), /_bestEffortUnlockAll\(lockKeys/);
});

test("BOOKING-AVAILABILITY-01 bounds each availability attempt to thirty seconds", () => {
  const calendarSource = readFileSync(new URL("../../pages/Calendario de reservas 2.q39h6.js", import.meta.url), "utf8");
  assert.match(calendarSource, /AVAILABILITY_ATTEMPT_TIMEOUT_MS = 30000/);
});


test("BUTIL-EXPOSURE-01 exposureDuration accepts non-negative minutes and rejects missing or invalid values", () => {
  assert.strictEqual(BU.normalizeExposureDurationMinutes(30), 30);
  assert.strictEqual(BU.normalizeExposureDurationMinutes("30"), 30);
  assert.strictEqual(BU.normalizeExposureDurationMinutes(0), 0);
  for (const invalid of [null, undefined, "", " ", "invalid", -1, Infinity, NaN, true, {}]) {
    assert.strictEqual(BU.normalizeExposureDurationMinutes(invalid), null);
  }
});



test("BSAGA-EXPOSURE-02 missing F1 exposureDuration fails closed before any Bookings writer call", async () => {
  wixDataMock._reset();

  const f1ServiceId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const f2ServiceId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
  const locationId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
  wixDataMock._seed("ServiciosCatalogo", [{
    _id: "qa-f1-missing-exposure-gap",
    serviceId: f1ServiceId,
    slug: "qa-dual-missing-exposure-gap",
    title: "QA dual missing exposure gap",
    locationId,
    clientHidden: false,
    allowCombine: true,
    linkedPhases: f2ServiceId,
    phase1Duration: 30,
    exposureDuration: undefined,
    phase2Duration: 40,
    totalDuration: 100,
    onlinePayment: true,
    inPersonPayment: true,
  }]);

  let writerCalls = 0;
  const previousBookingsMock = mocks.sdk["@wix/bookings::bookings"];
  mocks.sdk["@wix/bookings::bookings"] = {
    createBooking: async () => {
      writerCalls += 1;
      throw new Error("Bookings Writer must not run when F1 exposureDuration is missing");
    },
  };

  try {
    const env = await sagaEnvelope({
      email: "qa@example.invalid",
      rgpdConsent: true,
      serviceId: f1ServiceId,
      channelType: IC.CHANNEL_TYPE.PRESENCIAL,
      slotF1: {
        localStartDate: "2026-10-15T09:00:00",
        localEndDate: "2026-10-15T09:30:00",
      },
      slotF2: {
        localStartDate: "2026-10-15T10:00:00",
        localEndDate: "2026-10-15T10:40:00",
      },
      traceId: "tr-dual-gap-missing",
    });

    assert.equal(env.status, "ERROR", "missing dual service configuration must fail closed");
    assert.equal(env.error?.code, "DATABASE_ERROR");
    assert.match(env.error?.message || "", /configuration.*ServiciosCatalogo/i);
    assert.equal(writerCalls, 0, "no debe invocar Bookings Writer V2");
  } finally {
    mocks.sdk["@wix/bookings::bookings"] = previousBookingsMock;

  }
});






test("BOOKING-LOCK-02 saga preserves storage outages instead of reporting slot busy", () => {
  const sagaSource = readFileSync(new URL("../booking/bookingSaga.js", import.meta.url), "utf8");
  const lockStepStart = sagaSource.indexOf('saga.addStep(\n            "LockSlots"');
  const stepTwo = sagaSource.indexOf("// STEP 2", lockStepStart);
  const lockStep = sagaSource.slice(lockStepStart, stepTwo);
  assert.match(lockStep, /lockResult\?\.message === ERROR_CODES\.DATABASE_ERROR/);
  assert.match(lockStep, /createBookingError\(\s*lockFailureCode/);
  assert.match(lockStep, /lockErrorCode:\s*lockResult\?\.errorCode/);
});
