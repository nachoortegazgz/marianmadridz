/*=============================================================================
 * SUITE: tpv.complete-workflow
 * Purpose: End-to-end TPV (Punto de Venta) workflow validation using mocks.
 * Runs offline via tests/loader.mjs. Uses only exported functions.
 *=============================================================================*/

import test from 'node:test';
import assert from 'node:assert/strict';
import { wixDataMock } from './loader.mjs';
import * as TPV from 'backend/tpv/tpvSalePreparationCore';
import * as TPVUtils from 'backend/tpv/tpvUtils';

/* Test data constants */
const SERVICE_ID = 'a0a75e2a-e194-437b-b8b3-64225a29b6c3';
const PRODUCT_ID = 'b0a75e2a-e194-437b-b8b3-64225a29b6c3';
const GUID_1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const GUID_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const GUID_3 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

/* Helper: seed a payment test service into the mock catalog */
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
}

/* TEST: Normalize TPV sale line requests with product and service */
test('TPV-WF-01 normalize sale line requests with product and service', () => {
  const result = TPV.normalizeTpvSaleLineRequests([
    { tipoLinea: 'producto', itemId: PRODUCT_ID, varianteId: '1d560c12-fefc-4cdf-b0dc-dd2a96af6919', cantidad: 2 },
    { tipoLinea: 'SERVICIO', itemId: SERVICE_ID, cantidad: 1 },
  ]);

  assert.equal(result.length, 2);
  assert.equal(result[0].tipoLinea, 'PRODUCTO');
  assert.equal(result[0].varianteId, '1d560c12-fefc-4cdf-b0dc-dd2a96af6919');
  assert.equal(result[0].cantidad, 2);
  assert.equal(result[1].tipoLinea, 'SERVICIO');
  assert.ok(result[1].stockAfectado === false || result[1].stockAfectado === undefined,
    'Service line should not affect stock');
});

/* TEST: Assert TPV payment methods supported */
test('TPV-WF-02 payment methods validation - EFECTIVO, TARJETA, BIZUM (single)', () => {
  // EFECTIVO should be supported
  assert.equal(TPV.assertTpvPaymentMethodsSupported([
    { medioPago: 'EFECTIVO', importe: 10, importeCambio: 0 }
  ]), true, 'EFECTIVO should be supported');

  // TARJETA with external reference should be supported
  assert.equal(TPV.assertTpvPaymentMethodsSupported([
    { medioPago: 'TARJETA', importe: 10, importeCambio: 0, externalReference: 'TPV-84721', externalPaymentConfirmed: true }
  ]), true, 'TARJETA with external reference should be supported');

  // BIZUM should be supported
  assert.equal(TPV.assertTpvPaymentMethodsSupported([
    { medioPago: 'BIZUM', importe: 10, importeCambio: 0, externalReference: 'BIZUM-84721', externalPaymentConfirmed: true }
  ]), true, 'BIZUM should be supported');
});

/* TEST: TPV workflow - reject split tender */
test('TPV-WF-03 payment methods validation - split tender rejected', () => {
  assert.throws(
    () => TPV.assertTpvPaymentMethodsSupported([
      { medioPago: 'EFECTIVO', importe: 7, importeCambio: 0 },
      { medioPago: 'TARJETA', importe: 3, importeCambio: 0 },
    ]),
    { code: 'TPV_SPLIT_TENDER_UNSUPPORTED' },
    'Split tender should be rejected'
  );
});

/* TEST: TPV workflow - reject custom lines with unconfigured tax group */
test('TPV-WF-04 reject custom lines with unconfigured tax group', () => {
  assert.throws(
    () => TPV.normalizeTpvSaleLineRequests([
      { tipoLinea: 'PERSONALIZADA', itemId: PRODUCT_ID, cantidad: 1 }
    ]),
    { code: 'TPV_LINE_TAX_CLASSIFICATION_UNSUPPORTED' },
    'PERSONALIZADA line should be rejected without tax group config'
  );
});

/* TEST: TPV workflow - reject client-originated discounts */
test('TPV-WF-05 reject client-originated discounts', () => {
  assert.throws(
    () => TPV.normalizeTpvSaleLineRequests([
      { tipoLinea: 'PRODUCTO', itemId: PRODUCT_ID, cantidad: 1, descuentoImporte: 2 }
    ]),
    { code: 'TPV_DISCOUNT_NOT_CONFIGURED' },
    'Client-originated discounts should be rejected'
  );
});

/* TEST: TPV workflow - build tax calculation lines */
test('TPV-WF-06 build tax calculation lines', () => {
  // Build some test catalog lines first
  const catalogLines = [
    TPV.normalizeTpvSaleLineRequests([
      { tipoLinea: 'producto', itemId: PRODUCT_ID, cantidad: 1 }
    ]) ,
    TPV.normalizeTpvSaleLineRequests([
      { tipoLinea: 'SERVICIO', itemId: SERVICE_ID, cantidad: 1 }
    ]) ,
  ];

  const lines = TPV.buildTpvTaxCalculationLines(catalogLines, false);
  assert.ok(Array.isArray(lines));
  assert.ok(lines.length > 0, 'Should have at least one tax line');
});

/* TEST: TPV workflow - normalize quantity using utils */
test('TPV-WF-07 normalize quantity using utils', () => {
  const result = TPVUtils.toMinorUnits(1000, 'AMOUNT');
  assert.equal(result, 10);

  const result2 = TPVUtils.fromMinorUnits(15.50);
  assert.equal(result2, 1550);
});

/* TEST: TPV workflow - parse TPV amount */
test('TPV-WF-08 parse TPV amount', () => {
  const result = TPVUtils.parseTpvAmount('10,00');
  assert.ok(result > 0);
});

/* TEST: TPV workflow - normalize payment method */
test('TPV-WF-09 normalize payment method', () => {
  const result = TPVUtils.normalizePaymentMethod('TARJETA');
  assert.ok(result);
});

/* TEST: TPV workflow - make request fingerprint */
test('TPV-WF-10 make request fingerprint', () => {
  const result = TPVUtils.makeRequestFingerprint('test-data');
  assert.ok(typeof result === 'string');
});

/* END OF SUITE */
/*=============================================================================*/
