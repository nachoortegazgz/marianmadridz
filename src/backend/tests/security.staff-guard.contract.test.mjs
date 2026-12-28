import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("STAFF-ACCESS-01 shares Bookings connected identity and structured guard", async () => {
  const security = await read("../security.js");
  const securityWeb = await read("../security.web.js");
  assert.match(securityWeb, /import\s*\{[^}]*_toPublicError[^}]*\}\s*from\s*"backend\/responseUtils"/);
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
  assert.match(security, /isAdmin: roleWebsite === ROL_WEBSITE\.ADMIN/);
  assert.match(security, /isCajero: LEGACY_CASHIER_ROLES\.includes\(roleWebsite\)/);
  assert.match(wrapper, /access\.isAdmin === true/);
  assert.match(wrapper, /access\.isCajero === true/);
  assert.match(wrapper, /_isMarianManagerIdentity\(access, traceId\)/);
  assert.doesNotMatch(wrapper, /members\.getCurrentMember\(\)/);
  assert.doesNotMatch(wrapper, /isAdmin\(traceId\)|isCajero\(traceId\)/);
  assert.doesNotMatch(wrapper, /requireStaffCollaboratorAccess\(traceId\)/);
  assert.match(security, /export async function requireAdminPortalAccess\(traceId/);
  const portalGate = securityWeb.slice(securityWeb.indexOf("export const checkAdminPortalAccess"));
  assert.match(portalGate, /webMethod\(\s*Permissions\.Anyone/);
  assert.match(portalGate, /requireAdminPortalAccess\(traceId\)/);
  const coach = await read("../businessCoach.web.js");
  assert.match(coach, /getBusinessCoachNews = webMethod\(\s*Permissions\.Anyone/);
  assert.match(coach, /getBusinessCoachOverview = webMethod\(\s*Permissions\.Anyone/);
  assert.match(coach, /requireAdminPortalAccess\(traceId\)/);
});

test("STAFF-ACCESS-02 retired caja compatibility endpoints are absent", async () => {
  const caja = await read("../cajas.web.js");
  for (const symbol of ["registerManualTransaction", "registerBookingPayment", "getMovimientoByBooking", "_legacyFiscalWriterDisabled"]) {
    assert.doesNotMatch(caja, new RegExp(symbol));
  }
  assert.doesNotMatch(caja, /requireStaffCollaboratorAccess|LEGACY_FISCAL_WRITES_DISABLED|webMethod|Permissions/);
  assert.match(caja, /export async function updateCajaActualFromMovement/);
  assert.match(caja, /export async function queueFiscalRecovery/);
  assert.match(caja, /export async function verifyFiscalHashChainIntegrity/);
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
