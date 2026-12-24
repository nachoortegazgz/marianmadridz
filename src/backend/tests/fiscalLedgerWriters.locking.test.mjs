import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const backend = resolve(here, "..");

async function source(name) {
  return readFile(resolve(backend, name), "utf8");
}

test("FISCAL-CHAIN-01 eventLog acquires the shared lock before reading hash head and sequence", async () => {
  const code = await source("eventLog.js");
  const acquire = code.indexOf("acquireFiscalLedgerLock(traceId)");
  const readHead = code.indexOf("const previous = await _getLastCashEvent()");
  const nextSequence = code.indexOf("seq = await allocateFiscalSequence(ledgerLock, previous)");
  const insert = code.indexOf("cabecera = await dalInsert(MOVIMIENTOS_CAJA_COL, doc)");
  const assertLock = code.indexOf("await assertFiscalLedgerLock(ledgerLock)");

  assert.ok(acquire >= 0);
  assert.ok(readHead > acquire);
  const headReaderStart = code.indexOf("async function _getLastCashEvent()");
  const strongHeadRead = code.indexOf('.find({ consistencyMode: "strong" })', headReaderStart);
  assert.ok(strongHeadRead > headReaderStart);
  assert.ok(nextSequence > acquire);
  assert.ok(assertLock > nextSequence);
  assert.ok(insert > assertLock);
  assert.match(code, /finally\s*\{[\s\S]*releaseFiscalLedgerLock\(ledgerLock\)/);
});

test("FISCAL-CHAIN-02 retired caja compatibility tombstones are absent", async () => {
  const code = await source("cajas.web.js");
  for (const symbol of ["registerManualTransaction", "registerBookingPayment", "_legacyFiscalWriterDisabled", "getMovimientoByBooking"]) {
    assert.ok(!code.includes(symbol), symbol + " must be removed");
  }
  assert.match(code, /export async function queueFiscalRecovery/);
  assert.match(code, /export async function updateCajaActualFromMovement/);
  assert.match(code, /export async function verifyFiscalHashChainIntegrity/);
  const verifier = code.slice(code.indexOf("export async function verifyFiscalHashChainIntegrity"));
  assert.doesNotMatch(verifier, /normalizeMovementKeys/);
  assert.match(verifier, /readMovementField/);
});
test("FISCAL-CHAIN-03 legacy cashier Z writer is retired and Ticket Z is canonical", async () => {
  const [cajas, cierres] = await Promise.all([
    source("cajas.web.js"),
    source("tpv/tpvCierres.web.js"),
  ]);

  assert.doesNotMatch(cajas, /getCashierState|registerZClosingInternal|registerZClosing|_registerZClosing/);
  assert.match(cierres, /insertTpvEvent\(TPV_COLLECTIONS\.TICKET_Z/);
  assert.match(cierres, /generatedAt: closedAt/);
});

test("FISCAL-CHAIN-06 hash audit paginates and cannot report success when pages remain", async () => {
  const code = await source("cajas.web.js");
  const start = code.indexOf("export async function verifyFiscalHashChainIntegrity");
  const pagination = code.indexOf("movements = await movements.next()", start);
  const partial = code.indexOf('"PARTIAL"', pagination);

  assert.ok(pagination > start);
  assert.ok(partial > pagination);
});

test("FISCAL-CHAIN-09 CajaActual projections and TPV Sandbox share the fiscal lock", async () => {
  const [cajas, eventLog, tpv] = await Promise.all([
    source("cajas.web.js"),
    source("eventLog.js"),
    source("tpv/tpvRepository.js"),
  ]);

  const projectionStart = cajas.indexOf("async function _updateCajaActual");
  const projectionEnd = cajas.indexOf("export async function updateCajaActualFromMovement", projectionStart);
  const projection = cajas.slice(projectionStart, projectionEnd);
  const acquire = projection.indexOf("acquireFiscalLedgerLock(traceId)");
  const assertBeforeRead = projection.indexOf("await assertFiscalLedgerLock(projectionLock)");
  const write = projection.indexOf("await dalUpdate(CAJA_ACTUAL_COL, cashRegister)");
  const assertBeforeWrite = projection.lastIndexOf("await assertFiscalLedgerLock(projectionLock)", write);

  assert.ok(projectionStart >= 0);
  assert.ok(acquire >= 0);
  assert.ok(assertBeforeRead > acquire);
  assert.ok(write > assertBeforeRead);
  assert.ok(assertBeforeWrite > assertBeforeRead && assertBeforeWrite < write);
  assert.match(cajas, /updateCajaActualFromMovement\(movement, traceId, sharedLock = null\)/);
  assert.match(eventLog, /_projectMovementAndMarkComplete\(savedMovement, traceId, \{ sharedLock: ledgerLock \}\)/);
  assert.match(eventLog, /_projectMovementAndMarkComplete\(cabecera, traceId, \{ sharedLock: ledgerLock \}\)/);

  assert.match(tpv, /async function withCajaActualProjectionLock\(/);
  assert.match(tpv, /acquireFiscalLedgerLock\(traceId/);
  assert.match(tpv, /await assertFiscalLedgerLock\(lock\);[\s\S]*?await updateItem\(BUSINESS_COLLECTIONS\.CAJA_ACTUAL, next\)/);
  assert.match(tpv, /await updateItem\(BUSINESS_COLLECTIONS\.CAJA_ACTUAL, updated\)/);
  assert.match(tpv, /releaseFiscalLedgerLock\(lock\)/);
});

test("FISCAL-CHAIN-10 shared fiscal lock uses canonical version/expiry CAS for reclaim and release", async () => {
  const [lock, config] = await Promise.all([
    source("fiscalLedgerLock.js"),
    source("internalConfig.js"),
  ]);

  assert.match(lock, /bulkPatchItems\(CONTROL_COL, \[LOCK_ID\], \[modifications\]/);
  assert.doesNotMatch(lock, /dalRemove/);
  assert.match(lock, /lockOwnerId: ownerId/);
  assert.match(lock, /condition\.version = \{ \$eq: currentVersion \}/);
  assert.match(lock, /version: \{ \$eq: expectedVersion \}/);
  assert.match(lock, /expiresAt: \{ \$eq: expiresAt \}/);
  assert.match(lock, /Number\(current\.version\) !== expectedVersion/);
  assert.match(lock, /fieldPath: "version", action: "INCREMENT_FIELD"/);
  assert.doesNotMatch(lock, /ownerToken:/);

  assert.match(config, /allowedConditionFields: Object\.freeze\(\["controlType", "version", "status", "expiresAt"\]\)/);
  assert.match(config, /expiresAt: Object\.freeze\(\["SET_FIELD"\]\)/);
  assert.match(config, /heartbeatAt: Object\.freeze\(\["SET_FIELD"\]\)/);
  assert.match(config, /payload: Object\.freeze\(\["SET_FIELD"\]\)/);
  assert.match(config, /version: Object\.freeze\(\["SET_FIELD", "INCREMENT_FIELD"\]\)/);
});

test("FISCAL-CHAIN-08 no active backend path creates the obsolete CAJA_SEQ singleton", async () => {
  const [cajas, eventLog, config, data, lock] = await Promise.all([
    source("cajas.web.js"),
    source("eventLog.js"),
    source("internalConfig.js"),
    source("data.js"),
    source("fiscalLedgerLock.js"),
  ]);
  for (const code of [cajas, eventLog, config, data, lock]) {
    assert.doesNotMatch(code, /CAJA_SEQ/);
  }
  assert.match(lock, /allocateFiscalSequence/);
  assert.match(lock, /getCashRegisterSingleton/);
});

test("FISCAL-CHAIN-11 TPV ledger movements bypass the legacy CajaActual projection", async () => {
  const [cajas, events, eventLog, config] = await Promise.all([
    import("../cajas.web.js"),
    source("events.js"),
    source("eventLog.js"),
    import("../internalConfig.js"),
  ]);

  const result = await cajas.updateCajaActualFromMovement({
    _id: "tpv-movement-guard",
    recordSource: config.TPV_LEDGER_SOURCE,
    channelType: "PRESENCIAL",
    paymentMethod: "BIZUM",
    amount: 25,
  }, "trace-tpv-projection-guard");

  assert.equal(result.status, "SUCCESS");
  assert.equal(result.skipped, true);
  assert.equal(result.reason, "TPV_LEDGER_OWNED_BY_TPV_REPOSITORY");
  assert.match(events, /updateCajaActualFromMovement\(existingLedgerRes\.items\[0\], traceId\)/);
  assert.match(eventLog, /_projectMovementAndMarkComplete\(savedMovement, traceId, \{ sharedLock: ledgerLock \}\)/);
  assert.match(eventLog, /_projectMovementAndMarkComplete\(cabecera, traceId, \{ sharedLock: ledgerLock \}\)/);
});


test("FISCAL-CHAIN-12 EventLog defaults no-NIF invoices to F2 only through EUR 3,000", async () => {
  const code = await source("eventLog.js");
  assert.match(code, /input\.tipoFactura = !input\.nifDestinatario && Math\.abs\(fiscalAmounts\.totalAmount\) <= 3000[\s\S]*?TIPO_FACTURA\.F2[\s\S]*?TIPO_FACTURA\.F1/);
  assert.match(code, /tipoFactura: _safeTrim\(input\.tipoFactura\) \|\| \(!input\.nifDestinatario && Math\.abs\(fiscalAmounts\.totalAmount\) <= 3000 \? TIPO_FACTURA\.F2 : TIPO_FACTURA\.F1\)/);
  assert.match(code, /nifDestinatario: _safeTrim\(input\.nifDestinatario\)/);
});

test("FISCAL-CHAIN-13 EventLog keeps projection pending until CajaActual succeeds, then CAS-marks OK", async () => {
  const code = await source("eventLog.js");
  const writer = code.slice(
    code.indexOf("export async function registrarEventoEconomico"),
    code.indexOf("export const getEventoPorId")
  );
  assert.match(writer, /projectionStatus: PROJECTION_STATUS\.PENDIENTE/);
  assert.match(writer, /_projectMovementAndMarkComplete\(cabecera, traceId, \{ sharedLock: ledgerLock \}\)/);
  assert.match(code, /fieldPath: "projectionStatus", action: "SET_FIELD", value: PROJECTION_STATUS\.OK/);
  assert.match(code, /projectionStatus: \{ \$eq: PROJECTION_STATUS\.PENDIENTE \}/);
  assert.match(writer, /status: cashProjectionSucceeded \? "SUCCESS" : "PARTIAL"/);
});

test("FISCAL-CHAIN-14 hash audit retains the distinct legacy presencial chain serializer", async () => {
  const code = await source("cajas.web.js");
  assert.match(code, /Legacy presencial movements use this pre-EventLog hash schema/);
  assert.match(code, /isOnlineEventLogMovement[\s\S]*?buildEventLogFiscalChainPayload\(normalizedMovement, generatedAt\)[\s\S]*?: _buildInternalFiscalChainPayload\(normalizedMovement, generatedAt\)/);
});
