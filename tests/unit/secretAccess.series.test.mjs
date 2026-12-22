import assert from "node:assert/strict";
import { test } from "node:test";
import { createFiscalIssuerConfigReader } from "backend/secretAccess";

const base = {
  nifEmisor: "B12345674",
  razonSocial: "EMPRESA DE PRUEBA SL",
  domicilioFiscal: "Calle de prueba 1, Zaragoza",
  softwareName: "Marian SIF",
  softwareVersion: "1.0.0",
  softwareId: "MM",
  installationNumber: "TEST-001",
  verifactuOnlyUse: false,
  multiTaxpayerUse: false,
  multipleTaxpayersIndicator: false,
  fechaInicioVerifactu: "2026-01-01",
};

function readerFor(series) {
  return createFiscalIssuerConfigReader({
    readSecret: async () => JSON.stringify({ ...base, series }),
    now: () => 1,
    ttlMs: 60_000,
  });
}

test("FISCAL-SERIES-01 preserves existing F1/F2-only configuration", async () => {
  const result = await readerFor({ F1: "F1", F2: "F2" })("series-test");
  assert.deepEqual(result.series, { F1: "F1", F2: "F2" });
  assert.equal(Object.isFrozen(result.series), true);
});

test("FISCAL-SERIES-02 accepts optional rectificative R1-R5 series", async () => {
  const result = await readerFor({
    F1: "F1", F2: "F2", R1: "R1", R2: "R2", R3: "R3", R4: "R4", R5: "R5",
  })("series-test");
  assert.deepEqual(result.series, { F1: "F1", F2: "F2", R1: "R1", R2: "R2", R3: "R3", R4: "R4", R5: "R5" });
});

test("FISCAL-SERIES-03 rectificative series are optional and sparse", async () => {
  const result = await readerFor({ F1: "A", F2: "B", R1: "RECT-1", R4: "RECT-4" })("series-test");
  assert.deepEqual(result.series, { F1: "A", F2: "B", R1: "RECT-1", R4: "RECT-4" });
});

test("FISCAL-SERIES-04 rejects unknown keys, missing F1/F2 and malformed declared values", async () => {
  for (const invalid of [
    { F1: "F1", F2: "F2", F3: "F3" },
    { F1: "F1", R1: "R1" },
    { F1: "F1", F2: "F2", R6: "R6" },
    { F1: "F1", F2: "F2", R3: " " },
    { F1: "F1", F2: "F2", R2: "X".repeat(21) },
  ]) {
    await assert.rejects(readerFor(invalid)("series-test"), { code: "FISCAL_ISSUER_CONFIG_SERIES_INVALID" });
  }
});
