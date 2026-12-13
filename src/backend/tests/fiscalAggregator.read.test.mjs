/*
=============================================================================
SUITE: fiscalAggregator.read (FASE1-P0 mandatory test)
Purpose: verify _read* adapters return the CANONICAL AEAT value when present
and the historical value with a log.warn when not, and that _getBusinessTaxId no
longer touches the FORBIDDEN ConfiguracionFiscal collection.
Runs offline via tests/loader.mjs mocks. G10 ASCII strict.
=============================================================================
*/
import test from 'node:test';
import assert from 'node:assert';

const { wixDataMock } = await import('./loader.mjs');
// ADR-06 Etapa A: convencion unica backend/<modulo>.web.js (incl. tests)
const FA = await import('backend/fiscalAggregator.web.js');
const D = await import('backend/data');
const IC = await import('backend/internalConfig');
const loggerMod = await import('backend/logger');

const T = FA.__test__;

test('DATA-NUM-01 shared fiscal readers reject absent and malformed ledger numbers', () => {
  for (const [reader, item, field] of [
    [D.readTotalAmount, {}, 'totalAmount'],
    [D.readBaseAmount, {}, 'amount'],
    [D.readTaxBase, {}, 'taxBase'],
    [D.readTaxAmount, { taxAmount: 'not-money' }, 'taxAmount'],
  ]) {
    assert.throws(
      () => reader(item),
      (error) => error.code === 'MOVEMENT_NUMERIC_FIELD_INVALID' &&
        error.meta?.field === field
    );
  }

  assert.equal(D.readTotalAmount({ totalAmount: 0 }), 0);
  assert.equal(D.readTaxBase({ taxBase: 0 }), 0);
  assert.equal(D.readTaxAmount({ taxAmount: 0 }), 0);
  for (const invalid of ["0x10", "1e2"]) {
    assert.throws(
      () => D.readTotalAmount({ totalAmount: invalid }),
      (error) => error.code === "MOVEMENT_NUMERIC_FIELD_INVALID" &&
        error.meta?.field === "totalAmount"
    );
  }
  assert.equal(D.readSurchargeAmount({}), 0);
  assert.throws(
    () => D.readSurchargeAmount({ surchargeAmount: 'invalid' }),
    (error) => error.code === 'MOVEMENT_NUMERIC_FIELD_INVALID' &&
      error.meta?.field === 'surchargeAmount'
  );
});

test('READ-01 taxable amount prefers canonical baseImponibleOImporteNoSujeto', () => {
  const v = T.readTaxableAmount({
    baseImponibleOImporteNoSujeto: 100,
    taxableBaseOrNonSubjectAmount: 90,
    taxableAmount: 80,
  });
  assert.strictEqual(v, 100);
});

test('READ-02 taxable amount falls back to historical with warn', () => {
  const warns = [];
  const origWarn = loggerMod.logger.warn;
  loggerMod.logger.warn = (msg, meta) => { warns.push(msg); };
  try {
    const v = T.readTaxableAmount({ taxableAmount: 80, _id: 'M1' });
    assert.strictEqual(v, 80);
    assert.ok(warns.some((w) => String(w).includes('historical-field-read')), 'expected historical-field-read warning');
  } finally {
    loggerMod.logger.warn = origWarn;
  }
});

test('READ-03 tax amount prefers canonical taxAmount (cuotaTotal es alias historical)', () => {
  // SSOT Apartado 5: la clave fisica canonica es taxAmount; cuotaTotal es
  // alias de lectura para documentos historicos pre-migracion.
  assert.strictEqual(T.readTaxAmount({ taxAmount: 21, cuotaTotal: 20, cuotaIva: 19 }), 21);
});

test('READ-04 tax rate prefers canonical tipoImpositivo', () => {
  assert.strictEqual(T.readTaxRate({ tipoImpositivo: 0.21, taxRate: 0.1, tasaIva: 0.04 }), 0.21);
});

test('NUM-01 numeric fiscal fields reject missing or invalid values without masking them as zero', () => {
  for (const [reader, value, field] of [
    [T.readTaxableAmount, null, 'taxBase'],
    [T.readTaxAmount, '', 'taxAmount'],
    [T.readTaxRate, 'not-a-number', 'tipoImpositivo'],
    [T.readTaxableAmount, '0x10', 'taxBase'],
    [T.readTaxAmount, '1e2', 'taxAmount'],
  ]) {
    assert.throws(
      () => reader({ taxBase: value, taxAmount: value, tipoImpositivo: value }),
      (error) => error.code === 'FISCAL_LEDGER_NUMERIC_FIELD_INVALID' &&
        error.meta?.field === field
    );
  }
});

test('NUM-02 zero remains a valid fiscal numeric value', () => {
  assert.strictEqual(T.readTaxableAmount({ taxBase: 0 }), 0);
  assert.strictEqual(T.readTaxAmount({ taxAmount: 0 }), 0);
  assert.strictEqual(T.readTaxRate({ tipoImpositivo: 0 }), 0);
});

test('NUM-03 fiscal aggregation rejects a movement without accountingAmount', () => {
  const state = T.initTaxAccumulator(['2026-01']);
  assert.throws(
    () => T.accumulatePage([{
      _id: 'missing-accounting-amount',
      fiscalPeriod: '2026-01',
      movementType: 'VENTA',
      operationNature: 'VENTA',
      paymentMethod: 'EFECTIVO',
      taxBase: 8.26,
      taxAmount: 1.74,
      tipoImpositivo: 0.21,
    }], state),
    (error) => error.code === 'FISCAL_LEDGER_NUMERIC_FIELD_INVALID' &&
      error.meta?.field === 'accountingAmount'
  );
});

test('READ-05 tax rate historical emits warn', () => {
  const warns = [];
  const orig = loggerMod.logger.warn;
  loggerMod.logger.warn = (m) => { warns.push(m); };
  try {
    assert.strictEqual(T.readTaxRate({ tasaIva: 0.04, _id: 'M2' }), 0.04);
    assert.ok(warns.length >= 1, 'expected at least one historical-field-read warning');
  } finally {
    loggerMod.logger.warn = orig;
  }
});

test('READ-06 fiscal aggregator prefers canonical ledger hash over historical aliases', () => {
  assert.strictEqual(
    T.readRecordHash({ hash: 'AAA', currentRecordHash: 'BBB', hashCadena: 'CCC' }),
    'AAA'
  );
});

test('TAXID-01 business tax id reads MapaStaff CONFIG_SISTEMA taxId', async () => {
  wixDataMock._reset();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MAPA_STAFF, [
    { _id: 'CONFIG_SISTEMA_FISCAL', recordType: IC.RECORD_TYPE.CONFIG_SISTEMA, taxId: 'B12345674', legalName: 'Marian Madrid', thirdPartyType: null, schemaVersion: 1, traceId: 'test-config-sistema' },
  ]);
  const id = await T.getBusinessTaxId('trace-taxid-1');
  assert.strictEqual(id, 'B12345674');
  /* FIXTURE-FIX (2026-10-13): fiscalAggregator.web.js resuelve wix-data por la
     via dataAccess (API v2), que el mock registra como op 'query_v2'; el op
     'query' corresponde al builder historical v1. Se aceptan ambos para no
     acoplar la asercion a la capa de acceso. */
  const collectionsQueried = wixDataMock._calls
    .filter((c) => c.op === 'query' || c.op === 'query_v2')
    .map((c) => c.collection);
  assert.ok(collectionsQueried.includes('MapaStaff'), 'must query MapaStaff');
  assert.ok(!collectionsQueried.includes('ConfiguracionFiscal'), 'FORBIDDEN collection must NOT be queried');
});

test('TAXID-02 TERCERO/EMISOR is never used as a fallback for the business tax identity', async () => {
  wixDataMock._reset();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MAPA_STAFF, [
    { _id: 'legacy-emitter', recordType: IC.RECORD_TYPE.TERCERO, thirdPartyType: 'EMISOR', taxId: 'b99999999' },
  ]);
  await assert.rejects(
    () => T.getBusinessTaxId('trace-taxid-2'),
    /FISCAL_CONFIG_MISSING/
  );
  const configQueries = wixDataMock._calls.filter(
    (call) => (call.op === 'query' || call.op === 'query_v2') &&
      call.collection === IC.BUSINESS_COLLECTIONS.MAPA_STAFF
  );
  assert.equal(configQueries.length, 1, 'only the canonical CONFIG_SISTEMA query is permitted');
});

test('TAXID-04 duplicate CONFIG_SISTEMA records are rejected', async () => {
  wixDataMock._reset();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MAPA_STAFF, [
    { _id: 'CONFIG_SISTEMA_FISCAL', recordType: IC.RECORD_TYPE.CONFIG_SISTEMA, taxId: 'B12345674' },
    { _id: 'duplicate-config', recordType: IC.RECORD_TYPE.CONFIG_SISTEMA, taxId: 'B99999999' },
  ]);
  await assert.rejects(
    () => T.getBusinessTaxId('trace-taxid-4'),
    /FISCAL_CONFIG_NOT_UNIQUE/
  );
});

test('TAXID-05 non-canonical CONFIG_SISTEMA id is rejected', async () => {
  wixDataMock._reset();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MAPA_STAFF, [
    { _id: 'wrong-config-id', recordType: IC.RECORD_TYPE.CONFIG_SISTEMA, taxId: 'B12345674' },
  ]);
  await assert.rejects(
    () => T.getBusinessTaxId('trace-taxid-5'),
    /FISCAL_CONFIG_MISSING/
  );
});

test('TAXID-06 CONFIG_SISTEMA without taxId fails closed', async () => {
  wixDataMock._reset();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MAPA_STAFF, [
    { _id: 'CONFIG_SISTEMA_FISCAL', recordType: IC.RECORD_TYPE.CONFIG_SISTEMA, taxId: '  ' },
  ]);
  await assert.rejects(
    () => T.getBusinessTaxId('trace-taxid-6'),
    /FISCAL_CONFIG_INCOMPLETE/
  );
});

test('TAXID-07 rejects CONFIG_SISTEMA taxId with invalid checksum', async () => {
  wixDataMock._reset();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MAPA_STAFF, [
    {
      _id: 'CONFIG_SISTEMA_FISCAL',
      recordType: IC.RECORD_TYPE.CONFIG_SISTEMA,
      taxId: 'X1234567X',
      legalName: 'Titular de prueba',
      thirdPartyType: null,
      schemaVersion: 1,
      traceId: 'test-config-invalid-taxid',
    },
  ]);
  await assert.rejects(
    () => T.getBusinessTaxId('trace-taxid-invalid'),
    /FISCAL_CONFIG_INVALID_TAX_ID/
  );
});

test('TAXID-03 throws FISCAL_CONFIG_MISSING when nothing found (SSOT v20.1: placeholder BXXXXXXXX ERRADICADO)', async () => {
  wixDataMock._reset();
  // Decision documentada (docs/adr/ADR-08-fiscal-taxid-throw.md): sin NIF real
  // no se publica resumen fiscal -> _getBusinessTaxId LANZA, no devuelve
  // placeholder. El fallback "BXXXXXXXX" quedo erradicado en v20.1.
  await assert.rejects(
    () => T.getBusinessTaxId('trace-taxid-3'),
    /FISCAL_CONFIG_MISSING/
  );
});

test('DEDUPE-01 prepareScheduledManagerPackages removed from aggregator', () => {
  assert.strictEqual(FA.prepareScheduledManagerPackages, undefined);
});


test('FISCAL-PAGING-01 truncated quarterly summary is rejected, never returned as a successful partial report', async () => {
  wixDataMock._reset();
  const movements = Array.from({ length: 5001 }, (_, index) => ({
    _id: `fiscal-paging-${index + 1}`,
    fiscalPeriod: '2026-01',
    sequenceNumber: index + 1,
    movementType: 'VENTA',
    accountingAmount: 10,
    taxBase: 8.26,
    taxAmount: 1.74,
    totalAmount: 10,
    paymentMethod: 'EFECTIVO',
    tipoImpositivo: 0.21,
  }));
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, movements);

  const result = await FA.getQuarterlyTaxSummaryInternal(2026, 1, { traceId: 'trace-fiscal-page-cap-001' });

  assert.equal(result.status, 'ERROR');
  assert.equal(result.data, null);
  assert.equal(result.error.code, 'FISCAL_DATASET_LIMIT_EXCEEDED');
});

test('FISCAL-PAGING-02 truncated sales ledger is rejected, never returned as a successful partial export', async () => {
  wixDataMock._reset();
  const movements = Array.from({ length: 5001 }, (_, index) => ({
    _id: `fiscal-ledger-paging-${index + 1}`,
    fiscalPeriod: '2026-01',
    sequenceNumber: index + 1,
    movementType: 'VENTA',
    accountingAmount: 10,
    taxBase: 8.26,
    taxAmount: 1.74,
    totalAmount: 10,
    paymentMethod: 'EFECTIVO',
    tipoImpositivo: 0.21,
  }));
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, movements);

  const result = await FA.getLibroRegistroFacturasExpedidasInternal(2026, 1, { traceId: 'trace-fiscal-page-cap-002' });

  assert.equal(result.status, 'ERROR');
  assert.equal(result.data, null);
  assert.equal(result.error.code, 'FISCAL_DATASET_LIMIT_EXCEEDED');
});


test('FISCAL-SIGN-01 refunds net taxable base and tax by accounting sign', () => {
  const state = T.initTaxAccumulator(['2026-01']);
  T.accumulatePage([{
    _id: 'refund-sign-1',
    fiscalPeriod: '2026-01',
    movementType: 'REEMBOLSO',
    operationNature: 'DEVOLUCION',
    paymentMethod: 'WIX_PAYMENTS',
    accountingAmount: -10,
    accountingSign: -1,
    taxBase: 8.26,
    taxAmount: 1.74,
    tipoImpositivo: 0.21,
  }], state);

  assert.equal(state.totalTaxableAmount, -8.26);
  assert.equal(state.totalTaxAmount, -1.74);
  assert.equal(state.totalInvoiced, -10);
  assert.equal(state.breakdownByPaymentMethod.online, -10);
  assert.equal(state.breakdownByMonth['2026-01'].taxableAmount, -8.26);
});

test('FISCAL-PAYMENT-01 transfer and Wix Payments use distinct payment buckets', () => {
  const state = T.initTaxAccumulator(['2026-01']);
  T.accumulatePage([
    {
      _id: 'transfer-bucket-1',
      fiscalPeriod: '2026-01',
      movementType: 'VENTA',
      operationNature: 'VENTA',
      paymentMethod: 'TRANSFERENCIA',
      accountingAmount: 50,
      accountingSign: 1,
      taxBase: 41.32,
      taxAmount: 8.68,
      tipoImpositivo: 0.21,
    },
    {
      _id: 'wix-payments-bucket-1',
      fiscalPeriod: '2026-01',
      movementType: 'VENTA_ONLINE',
      operationNature: 'VENTA',
      paymentMethod: 'WIX_PAYMENTS',
      accountingAmount: 20,
      accountingSign: 1,
      taxBase: 16.53,
      taxAmount: 3.47,
      tipoImpositivo: 0.21,
    },
  ], state);

  assert.equal(state.breakdownByPaymentMethod.transferencia, 50);
  assert.equal(state.breakdownByPaymentMethod.online, 20);
});


test('FISCAL-BOOK-01 tips and adjustments remain visible without fabricated tax zeroes', async () => {
  wixDataMock._reset();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
    {
      _id: 'tip-without-tax-fields',
      fiscalPeriod: '2026-11',
      sequenceNumber: 1,
      movementType: 'PROPINA',
      operationNature: 'PROPINA',
      accountingAmount: 5,
      hash: 'a'.repeat(64),
      previousRecordHash: '0'.repeat(64),
    },
    {
      _id: 'adjustment-without-tax-fields',
      fiscalPeriod: '2026-11',
      sequenceNumber: 2,
      movementType: 'AJUSTE',
      operationNature: 'AJUSTE',
      accountingAmount: -2,
      hash: 'b'.repeat(64),
      previousRecordHash: 'a'.repeat(64),
    },
  ]);

  const result = await FA.getLibroRegistroFacturasExpedidasInternal(2026, 4, {
    traceId: 'trace-fiscal-book-non-tax-001',
  });
  assert.equal(result.status, 'SUCCESS', JSON.stringify(result.error));
  assert.equal(result.data.filas.length, 2);
  assert.equal(result.data.filas[0].taxTreatment, 'PENDIENTE_VALIDACION');
  assert.equal(result.data.filas[0].taxableAmount, null);
  assert.equal(result.data.filas[0].taxRate, null);
  assert.equal(result.data.filas[0].taxAmount, null);
  assert.equal(result.data.filas[1].taxableAmount, null);
  assert.equal(result.data.filas[1].taxAmount, null);
});

test('FISCAL-BOOK-02 issued-sales ledger rejects missing accountingAmount', async () => {
  wixDataMock._reset();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [{
    _id: 'issued-ledger-missing-accounting-amount',
    fiscalPeriod: '2026-11',
    sequenceNumber: 1,
    movementType: 'VENTA',
    operationNature: 'VENTA',
    hash: 'a'.repeat(64),
    previousRecordHash: '0'.repeat(64),
  }]);

  await assert.rejects(
    () => FA.getLibroRegistroFacturasExpedidasInternal(2026, 4, {
      traceId: 'trace-fiscal-book-missing-amount-001',
    }),
    (error) => error.code === 'FISCAL_LEDGER_NUMERIC_FIELD_INVALID' &&
      error.meta?.field === 'accountingAmount'
  );
});

test('FISCAL-SINGLE-01 all sequence-valid movements contribute regardless of smoke or simulation markers', async () => {
  wixDataMock._reset();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MAPA_STAFF, [
    { _id: 'CONFIG_SISTEMA_FISCAL', recordType: IC.RECORD_TYPE.CONFIG_SISTEMA, taxId: 'B12345674', legalName: 'Marian Madrid', thirdPartyType: 'EMISOR' },
  ]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
    {
      _id: 'smoke-movement-001',
      fiscalPeriod: '2026-11',
      sequenceNumber: 2,
      recordSource: 'SMOKE_TEST',
      eventType: 'SIMULATED_PAYMENT',
      movementType: 'VENTA_POS_SIMULADA',
      accountingAmount: 25,
      taxBase: 20.66,
      taxAmount: 4.34,
      totalAmount: 25,
      paymentMethod: 'EFECTIVO',
      tipoImpositivo: 0.21,
      hash: 'b'.repeat(64),
      previousRecordHash: 'a'.repeat(64),
    },
    {
      _id: 'unmarked-simulated-movement-001',
      fiscalPeriod: '2026-11',
      sequenceNumber: 3,
      eventType: 'RESERVA_CONFIRMADA',
      movementType: 'SIMULATED_PAYMENT',
      accountingAmount: 999,
      taxBase: 825.62,
      taxAmount: 173.38,
      totalAmount: 999,
      paymentMethod: 'WIX_PAYMENTS',
      tipoImpositivo: 0.21,
      hash: 'c'.repeat(64),
      previousRecordHash: 'b'.repeat(64),
    },
    {
      _id: 'real-movement-001',
      fiscalPeriod: '2026-11',
      sequenceNumber: 1,
      recordSource: 'INTERNAL',
      eventType: 'VENTA_LINEA',
      movementType: 'VENTA_ONLINE',
      accountingAmount: 27.71,
      taxBase: 22.9,
      taxAmount: 4.81,
      totalAmount: 27.71,
      paymentMethod: 'WIX_PAYMENTS',
      tipoImpositivo: 0.21,
      hash: 'a'.repeat(64),
      previousRecordHash: '0'.repeat(64),
    },
    {
      _id: 'transfer-movement-001',
      fiscalPeriod: '2026-11',
      sequenceNumber: 4,
      recordSource: 'INTERNAL',
      eventType: 'VENTA_LINEA',
      movementType: 'VENTA',
      operationNature: 'VENTA',
      accountingAmount: 5,
      taxBase: 4.13,
      taxAmount: 0.87,
      totalAmount: 5,
      paymentMethod: 'TRANSFERENCIA',
      tipoImpositivo: 0.21,
      hash: 'd'.repeat(64),
      previousRecordHash: 'c'.repeat(64),
    },
  ]);

  const result = await FA.getQuarterlyTaxSummaryInternal(2026, 4, { traceId: 'trace-fiscal-smoke-001' });

  assert.equal(result.status, 'SUCCESS', JSON.stringify(result.error));
  assert.equal(result.data.totalOperaciones, 4);
  assert.equal(result.data.totalOperacionesFiscales, 4);
  assert.equal(result.data.totales.totalVentasBrutas, 1056.71);
  assert.equal(result.data.borradorIva.baseImponibleRegistrada, 873.31);
  assert.equal(result.data.borradorIva.cuotaIvaRegistrada, 183.4);
  assert.equal(result.data.desgloseFormaPago.transferencia, 5);
});

test('FISCAL-SINGLE-02 issued-sales ledger includes sequence-valid movements regardless of marker labels', async () => {
  wixDataMock._reset();
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
    {
      _id: 'unmarked-simulated-ledger-001',
      fiscalPeriod: '2026-11',
      sequenceNumber: 5,
      recordSource: '',
      eventType: 'RESERVA_CONFIRMADA',
      movementType: 'SIMULATED_PAYMENT',
      accountingAmount: 999,
      taxBase: 825.62,
      taxAmount: 173.38,
      tipoImpositivo: 0.21,
      hash: 'b'.repeat(64),
      previousRecordHash: 'a'.repeat(64),
    },
    {
      _id: 'spanish-simulated-ledger-001',
      fiscalPeriod: '2026-11',
      sequenceNumber: 6,
      recordSource: '',
      eventType: 'RESERVA_CONFIRMADA',
      movementType: 'VENTA_POS_SIMULADA',
      accountingAmount: 250,
      taxBase: 206.61,
      taxAmount: 43.39,
      tipoImpositivo: 0.21,
      hash: 'c'.repeat(64),
      previousRecordHash: 'b'.repeat(64),
    },
    {
      _id: 'real-sales-ledger-001',
      fiscalPeriod: '2026-11',
      sequenceNumber: 1,
      recordSource: 'INTERNAL',
      eventType: 'VENTA_LINEA',
      movementType: 'VENTA_ONLINE',
      accountingAmount: 27.71,
      taxBase: 22.9,
      taxAmount: 4.81,
      tipoImpositivo: 0.21,
      hash: 'a'.repeat(64),
      previousRecordHash: '0'.repeat(64),
    },
  ]);

  const result = await FA.getLibroRegistroFacturasExpedidasInternal(2026, 4, {
    traceId: 'trace-fiscal-sales-ledger-simulation-001',
  });

  assert.equal(result.status, 'SUCCESS', JSON.stringify(result.error));
  assert.equal(result.data.totalRegistros, 3);
  assert.equal(result.data.filas.length, 3);
  assert.deepEqual(
    result.data.filas.map((row) => row.movementType),
    ['VENTA_ONLINE', 'SIMULATED_PAYMENT', 'VENTA_POS_SIMULADA']
  );
  assert.deepEqual(
    result.data.filas.map((row) => row.totalAmount),
    [27.71, 999, 250]
  );
});
