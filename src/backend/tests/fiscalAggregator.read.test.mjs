/*
=============================================================================
SUITE: fiscalAggregator.read (FASE1-P0 mandatory test)
Purpose: verify canonical-only fiscal field readers and ensure _getBusinessTaxId
no longer touches the FORBIDDEN ConfiguracionFiscal collection.
Runs offline via tests/loader.mjs mocks. G10 ASCII strict.
=============================================================================
*/
import test from 'node:test';
import assert from 'node:assert';

const { wixDataMock } = await import('./loader.mjs');
// ADR-06 Etapa A: convencion unica backend/<modulo>.web.js (incl. tests)
const FA = await import('backend/fiscalAggregator.web.js');
const D = await import('backend/data');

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

test('READ-01 taxable amount prefers canonical taxBase', () => {
  const v = T.readTaxableAmount({
    taxBase: 100,
    taxableBaseOrNonSubjectAmount: 90,
    taxableAmount: 80,
  });
  assert.strictEqual(v, 100);
});

test('READ-02 rejects historical taxable aliases without canonical taxBase', () => {
  assert.throws(
    () => T.readTaxableAmount({ taxableAmount: 80, _id: 'M1' }),
    (error) => error.code === 'FISCAL_LEDGER_NUMERIC_FIELD_INVALID' &&
      error.meta?.field === 'taxBase'
  );
});
test('READ-03 tax amount uses only canonical taxAmount', () => {
  // SSOT Apartado 5: la clave física canónica es taxAmount; no hay fallback histórico.
  assert.strictEqual(T.readTaxAmount({ taxAmount: 21, cuotaTotal: 20, cuotaIva: 19 }), 21);
  assert.throws(() => T.readTaxAmount({ cuotaIva: 19 }), (error) => error.code === 'FISCAL_LEDGER_NUMERIC_FIELD_INVALID');
});

test('READ-04 tax rate uses only canonical tipoImpositivo', () => {
  assert.strictEqual(T.readTaxRate({ tipoImpositivo: 0.21, taxRate: 0.1, tasaIva: 0.04 }), 0.21);
  assert.throws(() => T.readTaxRate({ tasaIva: 0.04 }), (error) => error.code === 'FISCAL_LEDGER_NUMERIC_FIELD_INVALID');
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

test('READ-05 rejects historical tax-rate aliases without canonical tipoImpositivo', () => {
  assert.throws(
    () => T.readTaxRate({ tasaIva: 0.04, _id: 'M2' }),
    (error) => error.code === 'FISCAL_LEDGER_NUMERIC_FIELD_INVALID' &&
      error.meta?.field === 'tipoImpositivo'
  );
});
test('READ-06 fiscal aggregator reads only canonical ledger hash', () => {
  assert.strictEqual(
    T.readRecordHash({ hash: 'AAA', currentRecordHash: 'BBB', hashCadena: 'CCC' }),
    'AAA'
  );
  assert.equal(T.readRecordHash({ currentRecordHash: 'BBB', hashCadena: 'CCC' }), '');
});

test('TAXID-01 fiscal aggregator delegates issuer identity to the canonical Wix secret resolver', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../fiscalAggregator.web.js', import.meta.url), 'utf8');
  assert.match(source, /import \{ getFiscalIssuerConfig \} from "backend\/secretAccess"/);
  assert.match(source, /getFiscalIssuerConfig\(traceId\)/);
  assert.match(source, /return issuer\.taxId/);
  assert.doesNotMatch(source, /dalQuery\(MAPA_STAFF_COL\)/);
  assert.doesNotMatch(source, /CONFIG_SISTEMA_FISCAL/);
});


test("READ-07 fiscal aggregator resolves physical issuer, recipient and IRPF fields", () => {
  assert.equal(T.readIssuerTaxId({ NIFEmisor: "B12345678" }), "B12345678");
  assert.equal(T.readRecipientTaxId({ NIFDestinatario: "12345678Z" }), "12345678Z");
  assert.equal(T.readIrpfWithholdingRate({ IRPFWithholdingRate: 0.15 }), 0.15);
  assert.equal(T.readIrpfWithholdingAmount({ IRPFWithholdingAmount: 15.25 }), 15.25);
  assert.equal(T.readRecipientTaxId({}), null);
  assert.throws(
    () => T.readIrpfWithholdingRate({ IRPFWithholdingRate: "invalid" }),
    (error) => error.code === "FISCAL_LEDGER_NUMERIC_FIELD_INVALID" &&
      error.meta?.field === "irpfWithholdingRate"
  );
});
