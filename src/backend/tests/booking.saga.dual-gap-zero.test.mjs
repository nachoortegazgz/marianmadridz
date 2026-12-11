import test from 'node:test';
import assert from 'node:assert/strict';

const BU = await import('backend/booking/bookingUtils.js');

test('SAGA-GAP-01 matches only the exact non-negative catalog exposure duration', () => {
  const cases = [
    { actual: 0, exposure: 0, expected: true },
    { actual: 20, exposure: 20, expected: true },
    { actual: 40, exposure: 40, expected: true },
    { actual: 20, exposure: 0, expected: false },
    { actual: 0, exposure: 20, expected: false },
    { actual: 40, exposure: 20, expected: false },
    { actual: 20, exposure: null, expected: false },
    { actual: 20, exposure: undefined, expected: false },
    { actual: 20, exposure: '', expected: false },
    { actual: 20, exposure: ' ', expected: false },
    { actual: 20, exposure: 'invalid', expected: false },
    { actual: 20, exposure: -1, expected: false },
    { actual: 20, exposure: Infinity, expected: false },
    { actual: NaN, exposure: 20, expected: false },
    { actual: Infinity, exposure: 20, expected: false },
  ];

  for (const item of cases) {
    assert.equal(
      BU.exposureGapMatches(item.actual, item.exposure),
      item.expected,
      'actual=' + String(item.actual) + ', exposure=' + String(item.exposure),
    );
  }
});

test('SAGA-GAP-02 normalizes numeric strings but never converts invalid exposure to zero', () => {
  assert.equal(BU.normalizeExposureDurationMinutes('0'), 0);
  assert.equal(BU.exposureGapMatches(0, '0'), true);
  for (const invalid of [null, undefined, '', ' ', 'invalid', -1, Infinity, NaN, true, {}]) {
    assert.equal(BU.normalizeExposureDurationMinutes(invalid), null);
    assert.equal(BU.exposureGapMatches(0, invalid), false);
  }
});
