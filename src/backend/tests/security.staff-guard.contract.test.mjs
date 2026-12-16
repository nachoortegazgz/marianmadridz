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

test("STAFF-ACCESS-02 caja compatibility WebMethod preserves SiteMember and Staff guard while retired", async () => {
  const caja = await read("../cajas.web.js");
  assert.match(caja, /registerManualTransaction = webMethod\([\s\n]*Permissions\.SiteMember/);
  assert.match(caja, /requireStaffCollaboratorAccess\(traceId\)/);
  assert.match(caja, /getMovimientoByBooking = webMethod\([\s\S]*?Permissions\.SiteMember/);
  assert.doesNotMatch(caja, /requireCajero|_registerManualTransactionInternal|_computeSignature|_generateVerificationQR/);
  assert.match(caja, /LEGACY_FISCAL_WRITES_DISABLED/);
  assert.match(caja, /accessDenied = err\?\.code === "FORBIDDEN" \|\| err\?\.code === "UNAUTHORIZED"/);
});
test("STAFF-ACCESS-03 booking writer is a fail-closed compatibility tombstone", async () => {
  const caja = await read("../cajas.web.js");
  const start = caja.indexOf("export async function registerBookingPayment");
  const end = caja.indexOf("export async function queueFiscalRecovery", start);
  const internal = caja.slice(start, end);
  assert.match(internal, /_legacyFiscalWriterDisabled\(traceId\)/);
  assert.doesNotMatch(internal, /_registerManualTransactionInternal|requireStaffAccess|dalInsert|_computeSignature|_generateVerificationQR/);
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
