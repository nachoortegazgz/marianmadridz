import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("STAFF-ACCESS-01 shares Bookings connected identity and structured guard", async () => {
  const security = await read("../security.js");
  const securityWeb = await read("../security.web.js");
  assert.match(security, /export async function requireStaffCollaboratorAccess\(traceId/);
  assert.match(security, /error\.code = code/);
  assert.match(security, /_createStaffCollaboratorAccessError\("UNAUTHORIZED", traceId\)/);
  assert.match(security, /_createStaffCollaboratorAccessError\("FORBIDDEN", traceId\)/);
  assert.match(security, /error\.traceId = traceId/);
  assert.match(security, /memberInfo\.memberId/);
  assert.match(security, /candidate\.memberId !== currentMemberId/);
  assert.match(security, /findStaffByContactId\(contactId, traceId\)/);
  assert.doesNotMatch(security, /export async function requireCajero/);
  const wrapper = securityWeb.slice(securityWeb.indexOf("export const checkStaffCollaboratorAccess"));
  assert.match(wrapper, /getStaffCollaboratorAccessContext\(traceId\)/);
  assert.doesNotMatch(wrapper, /requireStaffCollaboratorAccess\(traceId\)/);
});

test("STAFF-ACCESS-02 caja WebMethods require SiteMember and shared staff guard", async () => {
  const caja = await read("../cajas.web.js");
  assert.match(caja, /registerManualTransaction = webMethod\([\s\n]*Permissions\.SiteMember/);
  assert.match(caja, /getMovimientoByBooking = webMethod\([\s\S]*?Permissions\.SiteMember/);
  assert.match(caja, /requireStaffCollaboratorAccess\(traceId\)/);
  assert.doesNotMatch(caja, /requireCajero/);
  assert.match(caja, /AEAT_TPV_FISCAL_WRITES_ENABLED/);
  assert.match(caja, /resolveAeatEnvironment\("TEST_EXTERNAL"\)/);
  const writerStart = caja.indexOf("async function _registerManualTransactionInternal");
  const gateIndex = caja.indexOf("if (AEAT_TPV_FISCAL_WRITES_ENABLED !== true)", writerStart);
  assert.ok(gateIndex > writerStart);
  assert.ok(gateIndex < caja.indexOf("const ledgerLock = await acquireFiscalLedgerLock(traceId)", writerStart));
  assert.ok(gateIndex < caja.indexOf("digitalSignature = await _computeSignature", writerStart));
  assert.ok(gateIndex < caja.indexOf("const verificationQR = _generateVerificationQR", writerStart));
  assert.match(caja, /LEDGER_RESULT_UNKNOWN/);
  assert.match(caja, /LEDGER_REPAIR_REQUIRED/);
  assert.match(caja, /_queueCompensation/);
  assert.match(caja, /_matchesManualTransactionReplay/);
  assert.match(caja, /export async function updateCajaActualFromMovement/);
  assert.match(caja, /accessDenied = err\?\.code === "FORBIDDEN" \|\| err\?\.code === "UNAUTHORIZED"/);
});

test("STAFF-ACCESS-03 internal booking writer stays non-WebMethod and uses guarded core only at public boundary", async () => {
  const caja = await read("../cajas.web.js");
  const internal = caja.slice(caja.indexOf("export async function registerBookingPayment"));
  assert.match(internal, /_registerManualTransactionInternal\(/);
  assert.match(internal, /requireStaffAccess: false/);
  assert.doesNotMatch(internal, /(?<!_)registerManualTransaction\(/);
  assert.match(caja, /registerManualTransaction = webMethod\([\s\n]*Permissions\.SiteMember/);
});

test("STAFF-ACCESS-04 fiscal report wrappers require staff; internal export readers remain available", async () => {
  const fiscal = await read("../fiscalAggregator.web.js");
  assert.doesNotMatch(fiscal, /requireCajero/);
  assert.match(fiscal, /getQuarterlyTaxSummary = webMethod\(Permissions\.SiteMember/);
  assert.match(fiscal, /getLibroRegistroFacturasExpedidas = webMethod\(Permissions\.SiteMember/);
  assert.match(fiscal, /requireStaffCollaboratorAccess\(traceId\)/);
  assert.match(fiscal, /requireMarianManager\(traceId\)/);
  assert.match(fiscal, /export async function getQuarterlyTaxSummaryInternal/);
  assert.match(fiscal, /export async function getLibroRegistroFacturasExpedidasInternal/);
});
