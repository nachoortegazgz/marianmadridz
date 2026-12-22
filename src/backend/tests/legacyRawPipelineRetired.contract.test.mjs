import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const backend = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, backend), "utf8");

const files = await Promise.all([
  read("internalConfig.js"),
  read("dataAccessPolicy.js"),
  read("jobs.config"),
  read("crons.js"),
  read("events.js"),
  read("booking/bookingSaga.js"),
  read("horario.web.js"),
  read("tpv/tpvVentas.web.js"),
  read("tpv/tpvCierres.web.js"),
  read("exports/exportService.web.js"),
  read("../pages/ZONA MARIAN.gn7mx.js"),
  read("exports/sharePointGraph.js"),
  read("../../%23htmlAdmin.txt"),
  read("exports/rawSharePointRouting.js"),
]);

test("LEGACY-RAW-01 RawSourceOutbox and its producer/recovery graph are absent", () => {
  const combined = files.join("\n");
  assert.doesNotMatch(combined, /RawSourceOutbox|RAW_SOURCE_OUTBOX|rawSourceOutbox/);
  assert.doesNotMatch(combined, /dispatchRawSourceBestEffort|captureRawBookingLifecycle|captureEcom(Order|Payment|Refunds)Core/);
  assert.doesNotMatch(combined, /recoverRawSourceOutboxJob|runRawSourceRecoveryFromConsole|getRawSourceOutboxMetrics|verifyRawSourceParity/);
  assert.doesNotMatch(combined, /uploadAndVerifyRawSourceArtifact|uploadAndVerifyRawSourceBinaryArtifact|verifySharePointDriveItemParity/);
});

test("LEGACY-RAW-02 scheduled jobs and admin surfaces no longer expose RAW recovery", () => {
  assert.doesNotMatch(files[2], /recoverRawSourceOutboxJob/);
  assert.doesNotMatch(files[3], /recoverRawSourceOutboxJob|rawSourceRecovery/);
  assert.doesNotMatch(files[9], /getRawSourceOutboxMetrics|runRawSourceRecoveryFromConsole|verifyRawSourceParity/);
  assert.doesNotMatch(files[10], /RAW_METRICS|RAW_PARITY|RAW_RECOVER/);
  assert.doesNotMatch(files[12], /RAW_METRICS|RAW_PARITY|RAW_RECOVER|btnRaw|Fuentes RAW/);
  assert.match(files[13], /export function resolveRawSourceMonthPath/);
  assert.doesNotMatch(files[13], /wix-fetch|wix-data|fetch\(|upload|insertItem|Graph|RawSourceOutbox/);
});

test("LEGACY-RAW-03 native source persistence remains in the business writers", () => {
  assert.match(files[4], /const result = await handler\(eventPayload\)/);
  assert.match(files[5], /const successResult = \{ status: "SUCCESS", data: finalResult, error: null \}/);
  assert.match(files[6], /insertRecord\(REGISTROS_COL, record\)/);
  assert.match(files[7], /insertTpvEvent\(/);
  assert.match(files[8], /persistTpvSessionClose\(/);
  assert.match(files[8], /appendTpvAudit\(/);
});

test("LEGACY-RAW-04 original source collections are not replaced by an outbox", () => {
  assert.match(files[0], /CAJA_ACTUAL: "CajaActual"/);
  assert.match(files[0], /MOVIMIENTOS_CAJA: "MovimientosCaja"/);
  assert.match(files[0], /TRANSACCIONES_TPV: "TransaccionesTPV"/);
  assert.match(files[0], /LIBRO_ASIENTOS_CONTABLES_DETALLE: "LibroAsientosContablesDetalle"/);
  assert.doesNotMatch(files[0], /RawSourceOutbox|RAW_SOURCE_OUTBOX/);
});
