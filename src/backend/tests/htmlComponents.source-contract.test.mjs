import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (name) => readFileSync(join(root, name), "utf8");

function extractInlineScripts(html, label) {
  const scripts = Array.from(
    html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi),
    (match) => match[1],
  );
  assert.ok(scripts.length > 0, label + " must contain an inline script");
  return scripts;
}

const serviceHtml = read("#htmlWidgetCustomService.txt");
const tpvHtml = read("#htmlTPV.txt");
const confirmationHtml = read("#html2.txt");
const calendarHtml = read("#html1.txt");
const adminHtml = read("#htmlAdmin.txt");
const bridge = read("src/public/widgetBridge.js");
const adminPage = read("src/pages/ZONA MARIAN.gn7mx.js");
const calendarPage = read("src/pages/Calendario de reservas 2.q39h6.js");
const confirmationPage = read("src/pages/ConfirmacionReserva.q5vps.js");
const bookingDisplayBackend = read("src/backend/reservas.web.js");
const bookingSaga = read("src/backend/booking/bookingSaga.js");
const bookingCore = read("src/backend/booking/bookingCore.js");
const bookingUtils = read("src/backend/booking/bookingUtils.js");
const servicePage = read("src/pages/Pagina de servicio 2.xnfr4.js");
const cashierBackend = read("src/backend/tpv/tpvCaja.web.js");


test("published booking widgets contain no opt-in developer panels", () => {
  for (const [label, html] of [
    ["booking calendar", calendarHtml],
    ["booking confirmation", confirmationHtml],
    ["service widget", serviceHtml],
    ["admin widget", adminHtml],
  ]) {
    assert.doesNotMatch(
      html,
      /widgetDeveloperPanel|widgetDevRun|widgetDevRetry|widgetDevCopy|widget-developer-panel|installWidgetDeveloperTools|__dev/,
      label + " must not ship development-only diagnostics",
    );
  }
});

test("HTML component snapshots contain syntactically valid JavaScript", () => {
  for (const [label, html] of [
    ["service widget", serviceHtml],
    ["booking calendar", calendarHtml],
    ["confirmation widget", confirmationHtml],
    ["admin widget", adminHtml],
    ["TPV cashier", tpvHtml],
  ]) {
    for (const [index, source] of extractInlineScripts(html, label).entries()) {
      assert.doesNotThrow(
        () => new vm.Script(source, { filename: label + "-" + index + ".js" }),
        label + " inline script " + (index + 1) + " must parse",
      );
    }
  }
});

test("confirmation widget fails closed when its parent origin is not trusted", () => {
  assert.match(confirmationHtml, /function resolveParentOrigin\(\)/);
  assert.match(confirmationHtml, /window\.parent\.postMessage\([\s\S]*?parentOrigin/);
  assert.doesNotMatch(confirmationHtml, /postMessage\([\s\S]*?["']\*["']/);
  assert.match(confirmationHtml, /event\.source !== window\.parent/);
  assert.match(confirmationHtml, /event\.origin !== parentOrigin/);
  assert.match(confirmationHtml, /msg\.bridgeId !== BRIDGE_ID/);
  assert.match(confirmationHtml, /msg\.payload\.nonce !== HANDSHAKE_NONCE/);
  assert.doesNotMatch(confirmationHtml, /parentOrigin\.toLowerCase\(\)/);
});

test("service and calendar HTML widgets use the Velo bridge protocol version", () => {
  assert.match(bridge, /export const PROTOCOL_VERSION = 1;/);
  for (const [label, html, types] of [
    ["service widget", serviceHtml, ["READY", "CONTEXT", "BOOK", "NAV"]],
    ["booking calendar", calendarHtml, ["READY", "CONTEXT", "AVAIL", "BOOK", "NAV"]],
  ]) {
    assert.match(html, /PROTOCOL_VERSION:\s*1|version:\s*1/,
      label + " must use protocol version 1");
    for (const type of types) {
      const mapping = type + ':"MM_' + type + '"';
      const spacedMapping = type + ': "MM_' + type + '"';
      assert.ok(
        html.includes(mapping) || html.includes(spacedMapping),
        label + " must implement MM_" + type,
      );
      assert.ok(
        bridge.includes(mapping) || bridge.includes(spacedMapping),
        "Velo bridge must implement MM_" + type,
      );
    }
  }
});

test("calendar boot renders the current month before waiting for service context", () => {
  const renderStart = calendarHtml.indexOf("function renderCalendar()");
  const initStart = calendarHtml.indexOf("function init()");
  assert.notEqual(renderStart, -1, "calendar renderer must exist");
  assert.notEqual(initStart, -1, "calendar initializer must exist");

  const renderer = calendarHtml.slice(renderStart, calendarHtml.indexOf("\nfunction ", renderStart + 10));
  const initializer = calendarHtml.slice(initStart, calendarHtml.indexOf("\ndocument.readyState", initStart));

  assert.match(renderer, /monthTitle/);
  assert.match(initializer, /renderCalendar\(\)/);
  assert.match(initializer, /startHandshake\(\)/);
  assert.ok(
    initializer.indexOf("renderCalendar()") < initializer.indexOf("startHandshake()"),
    "calendar shell must render before the MM_READY handshake",
  );
});

test("booking calendar exposes only the server-authorized payment channel", () => {
  assert.match(calendarHtml, /function isSelectedPaymentChannelAllowed\(\)/);
  assert.match(calendarHtml, /function applyPaymentOptions\(\)/);
  assert.match(calendarHtml, /state\.service\?\.onlinePayment === true/);
  assert.match(calendarHtml, /state\.service\?\.inPersonPayment === true/);
  assert.match(calendarHtml, /const hasAllowedPaymentChannel = onlineAllowed \|\| inPersonAllowed/);
  assert.doesNotMatch(calendarHtml, /onlineAllowed === inPersonAllowed\) return false/);
  assert.match(calendarHtml, /onlineInput\.disabled = !onlineAllowed/);
  assert.match(calendarHtml, /inPersonInput\.disabled = !inPersonAllowed/);
  assert.match(calendarHtml, /onlineLabel\.hidden = !onlineAllowed/);
  assert.match(calendarHtml, /inPersonLabel\.hidden = !inPersonAllowed/);
  assert.match(calendarHtml, /isSelectedPaymentChannelAllowed\(\)/);
  assert.match(calendarHtml, /paymentOptions\.hidden = !hasAllowedPaymentChannel/);
  assert.match(calendarHtml, /function isSelectedPaymentChannelAllowed\(\)[\s\S]*?selected === "ONLINE" \? onlineAllowed : selected === "PRESENCIAL" \? inPersonAllowed/);
});

test("dual booking watchdog is bounded and keeps uncertain outcomes non-retryable", () => {
  assert.match(calendarPage, /BOOKING_STATUS_UNCERTAIN/);
  assert.match(calendarPage, /55000/);
  assert.match(calendarPage, /processDualBooking/);
});

test("booking calendar reports malformed availability slots instead of silently treating them as no availability", () => {
  assert.match(calendarHtml, /const invalidCount=normalized\.filter\(slot=>!slot\)\.length/);
  assert.match(calendarHtml, /La disponibilidad devolvió/);
  assert.match(calendarHtml, /Las demás horas siguen disponibles/);
  assert.match(calendarHtml, /No hay horas disponibles para este día/);
});

test("calendar addon and slot hints render through DOM text, not innerHTML", () => {
  assert.doesNotMatch(calendarHtml, /\.innerHTML\s*=/);
  assert.match(calendarHtml, /hint\.textContent="Este servicio no tiene complementos configurados\."/);
  assert.match(calendarHtml, /hint\.textContent=m/);
  assert.match(calendarHtml, /replaceChildren\(hint\)/);
});

test("confirmation widget renders only the F1 service and its start", () => {
  const scripts = extractInlineScripts(confirmationHtml, "confirmation widget");
  for (const [index, source] of scripts.entries()) {
    assert.doesNotThrow(
      () => new vm.Script(source, { filename: "confirmation-widget-" + index + ".js" }),
      "confirmation inline script " + (index + 1) + " must parse",
    );
  }
  assert.match(confirmationHtml, /Servicio F1:/);
  assert.match(confirmationHtml, /Inicio F1:/);
  assert.doesNotMatch(confirmationHtml, /Fase 2|Servicio F2|Inicio F2|slotF2Start|slotF2End|horaF2|bookingIdF2/);
  assert.doesNotMatch(confirmationHtml, /Importe total estimado|Importe aproximado|Complementos|Duración aprox/);
  assert.doesNotMatch(confirmationPage, /phase2Label|dualNote|slotF2Start|slotF2End|horaF2|bookingIdF2/);
});


test("confirmation page supports direct query return with server-side booking authorization", () => {
  assert.match(confirmationPage, /try\s*\{\s*context = await lightbox\.getContext\(\)/);
  assert.match(confirmationPage, /typeof location\.query === "function"[\s\S]*?await location\.query\(\)/);
  assert.match(confirmationPage, /const displayToken = _safeTrim\(query\?\.displayToken/);
  assert.match(confirmationPage, /getConfirmedBookingForDisplay\(\{ bookingId, displayToken \}\)/);
  assert.match(confirmationPage, /buildConfirmationWidgetPayload\(\s*displayContext/);
  assert.match(confirmationPage, /displayData\?\.bookingId/);
  assert.match(confirmationPage, /slotStart: data && data\.slotStart/);
  assert.match(confirmationPage, /slotEnd: data && data\.slotEnd/);
  assert.match(confirmationPage, /displayData\?\.slotStart/);
  assert.match(confirmationPage, /displayData\?\.slotEnd/);
  assert.match(confirmationPage, /booking\.slotF1\?\.localStartDate \|\| booking\.slotStart/);
  assert.match(confirmationPage, /booking\.slotF1\?\.localEndDate \|\| booking\.slotEnd/);
  const contextMapper = confirmationPage.match(/function mapContextToUI\([\s\S]*?\n\}/)?.[0] || "";
  const backendMapper = confirmationPage.match(/function mapBackendResultToUI\([\s\S]*?\n\}/)?.[0] || "";
  assert.doesNotMatch(contextMapper, /totalAmount|status/);
  assert.doesNotMatch(backendMapper, /totalAmount|status/);
  assert.doesNotMatch(confirmationPage, /bookingIdsArr\[0\]/);
  assert.match(bookingDisplayBackend, /\["slotStart", "slotEnd"\]/);
  assert.match(bookingDisplayBackend, /getConfirmedBookingForDisplay = webMethod\(\s*Permissions\.Anyone/);
  assert.match(bookingDisplayBackend, /_validateAndConsumeDisplayToken\(displayToken/);
  assert.match(bookingDisplayBackend, /citaMemberId !== guardMemberId/);
  assert.match(bookingDisplayBackend, /const visitor = await _getVisitorIdentity\(\)/);
  assert.match(bookingDisplayBackend, /guardMemberId = visitor\.memberId/);
});

test("confirmation navigation uses canonical URL constants re-exported by mmUtils", () => {
  const utils = read("src/public/mmUtils.js");
  const confirmation = read("src/pages/ConfirmacionReserva.q5vps.js");

  assert.ok(bridge.includes('HOME: "/"'), "widget bridge must declare the home URL");
  assert.ok(bridge.includes('MIS_RESERVAS: "/my-bookings"'), "widget bridge must declare My Bookings URL");
  assert.ok(bridge.includes('SERVICIOS: "/reserva-online"'), "widget bridge must declare services URL");
  assert.ok(utils.includes("PROTOCOL_URLS as URLS"), "mmUtils must re-export protocol URLs");

  assert.ok(confirmation.includes("return URLS.MIS_RESERVAS;"));
  assert.ok(confirmation.includes("return URLS.HOME;"));
  assert.ok(confirmation.includes("return URLS.SERVICIOS;"));
  assert.ok(confirmation.includes("const legacyAllowed = [URLS.HOME, URLS.MIS_RESERVAS, URLS.SERVICIOS];"));
  assert.ok(!confirmation.includes('return URLS.MIS_RESERVAS || "/my-bookings";'));
  assert.ok(!confirmation.includes('return URLS.HOME || "/";'));
});


test("booking privacy navigation targets the published Privacidad y Cookies route", () => {
  assert.match(bridge, /PRIVACY_POLICY: "\/politica-privacidad-texto"/);
  assert.match(calendarPage, /URLS\?\.PRIVACY_POLICY[\s\S]*?\/politica-privacidad-texto/);
  assert.doesNotMatch(calendarPage, /\/politica-de-privacidad/);
  assert.match(calendarHtml, /btnPrivacy/);
});


test("admin widget actions are explicitly allowlisted and match implemented page handlers", () => {
  const allowlist = adminPage.match(/allowedTypes:\s*\[([\s\S]*?)\]/);
  assert.ok(allowlist, "admin page must declare an explicit widget allowlist");
  assert.match(allowlist[1], /MESSAGE_TYPES\.READY/);
  assert.match(allowlist[1], /MESSAGE_TYPES\.CONTEXT/);
  assert.doesNotMatch(allowlist[1], /MESSAGE_TYPES\.NAV/);
  assert.doesNotMatch(adminHtml, /MM_NAV/);
  for (const type of [
    "CASHIER_STATE",
    "Z_CLOSING",
    "Z_EXPORT_SESSION",
    "Z_EXPORT_MONTH",
    "FISCAL_SUMMARY",
    "FISCAL_BOOK",
    "FISCAL_BOOK_CSV",
    "EXTERNAL_PREPARE",
    "EXTERNAL_EVENTS",
    "EXTERNAL_DELIVER",
  ]) {
    assert.ok(allowlist[1].includes('"'+type+'"'), type+" must be allowed by the admin bridge");
    assert.match(adminPage, new RegExp(type+"\\s*:"), type+" must have a page handler");
    assert.ok(adminHtml.includes(type+":"+ "'"+type+"'") || adminHtml.includes(type+": '"+type+"'"),
      type+" must be emitted by the admin HTML component");
  }
  assert.match(adminHtml, /id="btnFiscalBookCsv"/);
  assert.match(adminHtml, /case 'FISCAL_BOOK_CSV_RES'/);
  assert.match(adminHtml, /downloadTextFile\(data\.filename/);
  assert.match(adminPage, /getLibroRegistroFacturasExpedidasCsv\(payload\?\.year, payload\?\.quarter, \{ traceId \}\)/);
});

test("admin widget requires its negotiated bridge ID and session nonce after READY", () => {
  assert.match(adminPage, /transport:\s*"wix-html-component"/);
  assert.doesNotMatch(adminPage, /allowOpaqueOrigin:\s*true/);
  assert.match(adminPage, /requireNonce:\s*true/);
  assert.match(adminPage, /requireBridgeId:\s*true/);
  assert.match(bridge, /const requireBridgeId = settings\.requireBridgeId === true/);
  assert.match(bridge, /safeMessageId\(source\.bridgeId\) !== bridgeId/);
  assert.match(adminHtml, /const incomingBridgeId = String\(msg\.bridgeId \|\| ''\)\.trim\(\)/);
  assert.match(adminHtml, /bridgeId = incomingBridgeId/);
  assert.doesNotMatch(adminHtml, /PARENT_ORIGIN \|\| '\*'/);
  assert.match(adminHtml, /function resolveParentOrigin\(\)/);
  assert.match(adminHtml, /HANDSHAKE_NONCE/);
  assert.match(adminHtml, /new Uint8Array\(32\)/);
  assert.match(adminHtml, /payload:\s*\{ \.\.\.payload, nonce: HANDSHAKE_NONCE, traceId \}/);
  assert.match(adminHtml, /context\.nonce !== HANDSHAKE_NONCE/);
  assert.match(adminPage, /nonce: handshakeNonce/);
});

test("admin C3 widget uses the versioned bridge and exposes only the outbox workflow", () => {
  assert.match(adminHtml, /version:\s*1/);
  assert.match(adminHtml, /const messageId = 'admin-/);
  assert.match(adminHtml, /requestId: messageId/);
  assert.match(adminHtml, /EXTERNAL_PREPARE_RES/);
  assert.match(adminHtml, /EXTERNAL_EVENTS_RES/);
  assert.match(adminHtml, /EXTERNAL_DELIVER_RES/);
  assert.match(adminHtml, /Enviar y verificar/);
  assert.match(adminHtml, /RegistroIntegracion/);
  assert.match(adminHtml, /PENDIENTE DE CONFIGURACIÓN/);
  assert.doesNotMatch(adminHtml, /DOCUMENT_DOWNLOAD|DOCUMENT_PREPARED|CREATE_SNAPSHOT/);
  assert.match(adminHtml, /EXTERNAL_DELIVER_RES/);
  assert.match(adminHtml, /externalTransportConfigured/);
  assert.match(adminHtml, /Enviar y verificar/);
  assert.match(adminPage, /EXTERNAL_DELIVER:/);
  assert.match(adminPage, /prepareExternalRegistryPackage/);
  assert.match(adminPage, /getExternalIntegrationEvents/);
  assert.match(adminPage, /deliverExternalRegistryPackage/);
  assert.match(adminPage, /type === MESSAGE_TYPES\.READY \|\| type === MESSAGE_TYPES\.CONTEXT\) return/);
  assert.doesNotMatch(adminPage, /createManagerPackageVersion|getPreparedManagerPackages|downloadManagerPackageVersion/);
});

test("cashier DTO is consumed only by the Marian manager panel", () => {
  assert.match(cashierBackend, /totalOperations:/);
  assert.match(cashierBackend, /operationDate:/);
  assert.match(adminPage, /netAmount:/);
  assert.match(adminPage, /totalOperations:/);
  assert.match(adminPage, /operationDate,/);
  assert.match(adminHtml, /money\(state\.netAmount\)/);
  assert.match(adminHtml, /state\.totalOperations/);
  assert.match(adminHtml, /state\.operationDate/);
  assert.match(adminPage, /lastOperation:/);
  assert.match(adminPage, /sessionPayments:/);
  assert.match(adminHtml, /state\.sessionPayments/);
  assert.match(adminHtml, /state\.lastOperation/);
  assert.match(adminHtml, /op\.hash/);
  assert.match(adminHtml, /op\.previousRecordHash/);
  assert.match(adminHtml, /op\.traceId/);
});

test("admin widget no longer exposes discarded staff management or business status flow", () => {
  assert.ok(!adminHtml.includes("s.status"));
});

test("admin widget excludes inactive AI, accountant dispatch and staff management flows", () => {
  assert.doesNotMatch(adminHtml, /aiPanel|sendPanel|AI_QUERY|ACCOUNTANT_RECIPIENTS|SEND_MONTHLY_PACKAGE|SEND_QUARTERLY_PACKAGE|SEND_SPECIFIC_DOCUMENT/);
  assert.ok(adminHtml.includes("event.deliveryStatus"));
});

test("admin fallback hides unsupported capabilities and ticket output uses text nodes", () => {
  assert.match(adminHtml, /roleLabel: 'CONTEXTO NO DISPONIBLE'/);
  assert.match(adminHtml, /enableCashier:\s*false/);
  assert.match(adminHtml, /enableFiscal:\s*false/);
  assert.match(adminHtml, /enableDocuments:\s*false/);
  assert.doesNotMatch(adminHtml, /cashierMode|enableClocking|enableInventory|enableHoursCalculation/);
  assert.doesNotMatch(adminPage, /isMarianManager: true|isAdmin: access\.isAdmin|isCajero: access\.isCajero/);
  assert.doesNotMatch(adminHtml, /cashTicket\.innerHTML\s*=/);
});


test("admin cashier session remains readable when closed; Z close is guarded unless open", () => {
  assert.match(adminPage, /enableCashier:\s*cashierRes\?\.status === "SUCCESS"/);
  assert.doesNotMatch(adminPage, /enableCashier:\s*true/);
  assert.match(adminPage, /cashierState\?\.status === "SUCCESS" \? cashierState\.data : null/);
  assert.match(adminPage, /obtenerEstadoCaja\(\)/);
  assert.match(adminPage, /generarCierreZ\(/);
  assert.doesNotMatch(adminPage, /registerZClosing|getCashierState/);
  assert.match(adminHtml, /btnZClosing\.disabled = !\['ABIERTA', 'CIERRE_PENDIENTE'\]\.includes\(state\.cashRegisterStatus\)/);
});



test("ONLYSTAFF page source and HTML widget are retired", () => {
  assert.equal(existsSync(join(root, "src/pages/ZONA STAFF.mvf3f.js")), false);
  assert.equal(existsSync(join(root, "#htmlOnlyStaff.txt")), false);
});

test("TPV parent-origin allowlist includes the Wix parastorage parent host", () => {
  const tpvHtml = read("#htmlTPV.txt");
  assert.ok(tpvHtml.includes('.parastorage.com'));
});

test("dual booking slot buttons show only the Phase 1 start while preserving both phases in the payload", () => {
  const renderStart = calendarHtml.indexOf("function renderSlots(raw){");
  const renderEnd = calendarHtml.indexOf("\nfunction buildBookingPayload", renderStart);
  assert.ok(renderStart >= 0 && renderEnd > renderStart);
  const renderer = calendarHtml.slice(renderStart, renderEnd);
  assert.match(renderer, /phase1\.textContent=slotTime\(slotStart\(slot\)\)/);
  assert.doesNotMatch(renderer, /phase2Start|Fase 2|espera |exposici[oó]n/i);
  assert.match(renderer, /aria-label","Hora de inicio disponible "/);
  assert.match(renderer, /aria-pressed/);
  assert.match(calendarHtml, /function slotGapMinutes\(slot\)/);
  const payloadStart = calendarHtml.indexOf("function buildBookingPayload()");
  const payloadEnd = calendarHtml.indexOf("\nfunction confirmBooking", payloadStart);
  assert.ok(payloadStart >= 0 && payloadEnd > payloadStart);
  assert.match(calendarHtml.slice(payloadStart, payloadEnd), /slotF1:a,slotF2:b/);
  assert.match(calendarHtml, /state\.slots=normalized\.filter\(Boolean\)/);
});

test("booking preferences do not promise preferred-professional assignment", () => {
  assert.doesNotMatch(calendarHtml, /profesional preferido/i);
  assert.match(calendarHtml, /placeholder="Anota preferencias o información relevante para tu cita/);
  assert.match(calendarHtml, /resourceId:null/);
});

test("calendar consumes the public add-on group DTO and renders native selection constraints", () => {
  assert.match(calendarHtml, /groupId=text\(x\?\.groupId\)/);
  assert.match(calendarHtml, /if\(!id\|\|!normalizeResourceId\(groupId\)\|\|x\?\.serviceSetupMismatch===true\)return null/);
  assert.match(calendarHtml, /groupPrompt:text\(x\.groupPrompt\|\|x\.prompt\)/);
  assert.match(calendarHtml, /groupMaxNumberOfAddOns:x\.groupMaxNumberOfAddOns/);
  assert.match(calendarHtml, /Puedes elegir hasta/);
  assert.match(calendarHtml, /addOnSelections:selectedAddOnSelections\(\)/);
});

test("selected add-ons are sent to both day and slot availability requests", () => {
  assert.match(calendarHtml, /action:"days",[\s\S]*?addOnIds:selectedAddOnIds\(\),addOnSelections:selectedAddOnSelections\(\)/);
  assert.match(calendarHtml, /action:"slots",[\s\S]*?addOnIds:selectedAddOnIds\(\),addOnSelections:selectedAddOnSelections\(\)/);
  assert.match(calendarHtml, /state\.addons\.set\(key,1\)/);
  assert.match(calendarHtml, /state\.addons\.delete\(key\)/);
});

test("calendar preserves an intentionally empty add-on selection across same-service re-context", () => {
  assert.ok(calendarHtml.includes("addonsServiceId"));
  assert.ok(calendarHtml.includes("if(state.addonsServiceId!==serviceKey)"));
  assert.ok(!calendarHtml.includes("if(state.addons.size===0)state.addons="));
});

test("service widget diagnostics never log raw service DTOs, message payloads or error objects", () => {
  assert.doesNotMatch(serviceHtml, /console\.log\s*\(/);
  assert.doesNotMatch(serviceHtml, /payload:\s*message\.payload/);
  assert.doesNotMatch(serviceHtml, /console\.(?:warn|error)\([\s\S]{0,160},\s*(?:error|ctxError|message\.payload)\s*\)/);
  assert.doesNotMatch(serviceHtml, /renderService input/);
  assert.match(serviceHtml, /const safeDiagnosticCode =/);
  assert.doesNotMatch(serviceHtml, /MM_CONTEXT_RECEIVED|console\.debug\s*\(/);
  assert.match(serviceHtml, /MM_BOOK_ERROR/);
});

test("service widget keeps the booking action locked after a successful navigation is restored from bfcache", () => {
  assert.match(serviceHtml, /if \(!event\.persisted \|\| !state\.contextReceived \|\| !state\.bookingStarted\) return/);
  assert.match(serviceHtml, /button\.disabled = true/);
  assert.match(serviceHtml, /button\.textContent = "Reserva iniciada"/);
  assert.doesNotMatch(serviceHtml, /state\.bookingUncertain|state\.completed|state\.bookingTimedOut/);
});

test("service catalog entry can route by a valid serviceId without a public slug", () => {
  assert.ok(servicePage.includes("if (slug) query.set"));
  assert.ok(!servicePage.includes("no tiene un slug válido"));
  assert.ok(!servicePage.includes("no tiene un slug público válido"));
  assert.ok(!serviceHtml.includes("!validReference || !slug"));
});

test("confirmation displays and exports only F1 service name and start time", () => {
  assert.match(confirmationHtml, /Servicio F1:/);
  assert.match(confirmationHtml, /Inicio F1:/);
  assert.doesNotMatch(confirmationHtml, /Servicio F2|Inicio F2|Fase 2|slotF2Start|slotF2End|horaF2|bookingIdF2/);
  assert.match(confirmationHtml, /"SERVICIO F1: " \+ d\.tituloServicio/);
  assert.match(confirmationHtml, /"INICIO F1: " \+ \[d\.fecha, d\.hora\]/);
  assert.match(confirmationHtml, /DTSTART;TZID=Europe\/Madrid:/);
  assert.match(confirmationHtml, /DTEND;TZID=Europe\/Madrid:/);
  assert.match(read("src/pages/ConfirmacionReserva.q5vps.js"), /slotF1\?\.localStartDate/);
  assert.doesNotMatch(read("src/pages/ConfirmacionReserva.q5vps.js"), /slotF2Start|slotF2End|horaF2|bookingIdF2/);
});


test("confirmation download filenames are sanitized and handshake timeout is visible", () => {
  assert.match(confirmationHtml, /function safeFileName/);
  assert.match(confirmationHtml, /safeFileName\(d\.tituloServicio/);
  assert.match(confirmationHtml, /showConfirmationError\("No se pudo cargar la confirmación desde Wix/);
});


test("TPV opening session idempotency key is retained until projection and receipt read-back succeed", () => {
  const tpvHtml = read("#htmlTPV.txt");
  assert.match(tpvHtml, /function keyedAction\(keyPrefix, type, payload, responseType, options = \{\}\)/);
  assert.match(tpvHtml, /completed && options\.retainUntilVerified !== true/);
  assert.match(tpvHtml, /keyedAction\("SESSION_OPEN"[\s\S]{0,900}retainUntilVerified: true/);
  assert.match(tpvHtml, /sessionStorage\.removeItem\("tpv_key_SESSION_OPEN"\)/);
});


test("service widget shows base service price and duration; add-ons remain in the calendar", () => {
  assert.doesNotMatch(serviceHtml, /addonsSection|addonsContainer|selectedAddonIds|selectedAddOns|addOnOptions/);
  assert.match(serviceHtml, /state\.baseDurationMinutes > 0/);
  assert.match(serviceHtml, /el\("servicePrice"\)\.textContent = formatPrice\(state\.price\)/);
  assert.match(serviceHtml, /service\.primaryActionLabel/);
  assert.match(serviceHtml, /catalogEntryType !== "SERVICE" \|\| !serviceId/);
  assert.match(serviceHtml, /"Precio desde"/);
  assert.match(serviceHtml, /"Reservar cita"/);
  assert.doesNotMatch(serviceHtml, /PRICING_PLAN|pricingPlanId|sessionCount|Comprar bono|Precio del bono/);
  assert.match(calendarHtml, /function renderAddons\(\)/);
  assert.match(calendarHtml, /function selectedAddOnSelections\(\)/);
});

test("service widget validates bridgeId, source, origin, nonce and response correlation", () => {
  assert.match(serviceHtml, /!state\.bridgeId[\s\S]{0,120}clean\(message\.bridgeId\) !== state\.bridgeId/);
  assert.match(serviceHtml, /event\.source !== window\.parent/);
  assert.match(serviceHtml, /isTrustedOrigin\(eventOrigin, message\)/);
  assert.match(serviceHtml, /message\.messageId\) !== state\.activeBookMessageId/);
  assert.match(serviceHtml, /window\.crypto\.getRandomValues/);
  assert.match(serviceHtml, /responseStatus !== "SUCCESS"[\s\S]{0,100}state\.activeBookMessageId = ""/);
  assert.match(serviceHtml, /Keep the correlation after SUCCESS/);
});


test("every page consumer identifies its widget component in bridge options", () => {
  for (const [source, component] of [
    [read("src/public/tpvPageController.js"), "htmlTPV"],
    [adminPage, "htmlAdmin"],
    [calendarPage, "html1"],
    [servicePage, "htmlWidgetCustomService"],
  ]) {
    assert.ok(source.includes(`component: "${component}"`));
  }
});

test("TPV HTML component scripts parse as JavaScript", () => {
  for (const fileName of ["#htmlTPV.txt", "#htmlAdmin.txt"]) {
    const html = read(fileName);
    for (const [index, source] of extractInlineScripts(html, fileName).entries()) {
      assert.doesNotThrow(
        () => new vm.Script(source, { filename: fileName + "#" + index }),
        fileName + " script " + index + " must parse",
      );
    }
  }
});

test("TPV cash state is synchronized automatically and exposes no manual reconciliation button", () => {
  assert.doesNotMatch(tpvHtml, /id="reconcileCash"|SESSION_RECONCILE|Regularizar caja inicial|Actualizar caja/);
  assert.match(tpvHtml, /function refreshCashState\(/);
  assert.match(tpvHtml, /refreshCashState\(\)/);
  assert.match(tpvHtml, /const STATE_SYNCHRONIZED_OPERATIONS/);
  assert.match(tpvHtml, /"SESSION_OPEN"/);
});


test("TPV customer, catalog, payment and refund lists render dynamic values with DOM text nodes", () => {
  const customerStart = tpvHtml.indexOf("async function searchCustomers()");
  const customerEnd = tpvHtml.indexOf('\n  $("selectClient")', customerStart);
  const customerRenderer = tpvHtml.slice(customerStart, customerEnd);
  assert.ok(customerStart >= 0 && customerEnd > customerStart);
  assert.doesNotMatch(customerRenderer, /\.innerHTML\s*=/);
  assert.match(customerRenderer, /container\.replaceChildren\(\)/);
  assert.match(customerRenderer, /button\.textContent = String\(item\.displayName/);

  const catalogStart = tpvHtml.indexOf("function renderCatalog(items)");
  const catalogEnd = tpvHtml.indexOf("\n  async function loadCatalog", catalogStart);
  const catalogRenderer = tpvHtml.slice(catalogStart, catalogEnd);
  assert.ok(catalogStart >= 0 && catalogEnd > catalogStart);
  assert.doesNotMatch(catalogRenderer, /\.innerHTML\s*=/);
  assert.match(catalogRenderer, /name\.textContent = String\(item\.concepto/);
  assert.match(catalogRenderer, /price\.textContent = priceLabel/);

  const paymentStart = tpvHtml.indexOf("const paymentList = $(\"paymentList\")");
  const paymentEnd = tpvHtml.indexOf("updateControlAvailability();", paymentStart);
  const paymentRenderer = tpvHtml.slice(paymentStart, paymentEnd);
  assert.ok(paymentStart >= 0 && paymentEnd > paymentStart);
  assert.doesNotMatch(paymentRenderer, /\.innerHTML\s*=/);
  assert.match(paymentRenderer, /method\.textContent = String\(payment\.method/);
  assert.match(paymentRenderer, /details\.textContent =/);

  const refundStart = tpvHtml.indexOf('const refundLineItems = $("refundLineItems")');
  const refundEnd = tpvHtml.indexOf('$("refundAmountPreview").textContent', refundStart);
  const refundRenderer = tpvHtml.slice(refundStart, refundEnd);
  assert.ok(refundStart >= 0 && refundEnd > refundStart);
  assert.doesNotMatch(refundRenderer, /\.innerHTML\s*=/);
  assert.match(refundRenderer, /checkbox\.dataset\.lineItemId = String\(item\.lineItemId/);
  assert.match(refundRenderer, /label\.appendChild\(document\.createTextNode/);
  assert.doesNotMatch(tpvHtml, /\$\("refundLineItems"\)\.innerHTML\\s*=/);

  const pendingSaleStart = tpvHtml.indexOf("const canResolveSaleStatus =");
  const pendingSaleEnd = tpvHtml.indexOf('const collectButton = $("collectPendingPayment")', pendingSaleStart);
  const pendingSaleRenderer = tpvHtml.slice(pendingSaleStart, pendingSaleEnd);
  assert.ok(pendingSaleStart >= 0 && pendingSaleEnd > pendingSaleStart);
  assert.doesNotMatch(pendingSaleRenderer, /\.innerHTML\s*=/);
  assert.match(pendingSaleRenderer, /addTicketLine\("Referencia", saleReference\)/);
  assert.match(pendingSaleRenderer, /valueNode\.textContent = String\(value/);
});

test("TPV receipt HTML builders escape dynamic text before modal HTML insertion", () => {
  for (const name of [
    "saleReceiptHtml",
    "refundReceiptHtml",
    "ticketXReceiptHtml",
    "ticketZReceiptHtml",
    "openingReceiptHtml",
    "zFirstCountSummaryHtml",
  ]) {
    const start = tpvHtml.indexOf("function " + name + "(");
    assert.ok(start >= 0, name + " must exist");
    const next = tpvHtml.indexOf("\n  function ", start + 10);
    const body = tpvHtml.slice(start, next < 0 ? tpvHtml.length : next);
    assert.match(body, /esc\(/, name + " must escape dynamic display text");
  }
});



test("TPV modal style attributes are restricted to inert allowlisted declarations", () => {
  const sanitizerStart = tpvHtml.indexOf("function sanitizeModalStyle(value)");
  const rendererStart = tpvHtml.indexOf("function renderModalMarkup(markup)");
  assert.ok(sanitizerStart >= 0 && rendererStart > sanitizerStart);
  const sanitizer = tpvHtml.slice(sanitizerStart, rendererStart);
  assert.match(sanitizer, /const allowed = \{/);
  assert.match(sanitizer, /TPV_MODAL_STYLE_NOT_ALLOWED/);
  assert.doesNotMatch(sanitizer, /url\s*\(|expression\s*\(|@import|javascript:/i);
  assert.match(tpvHtml.slice(rendererStart), /element\.setAttribute\("style", sanitizeModalStyle\(value\)\)/);
});

test("ConfirmacionReserva uses existing canonical navigation routes and needs no self-route alias", () => {
  assert.match(confirmationPage, /return URLS\.MIS_RESERVAS;/);
  assert.match(confirmationPage, /return URLS\.HOME;/);
  assert.match(confirmationPage, /return URLS\.SERVICIOS;/);
  assert.doesNotMatch(confirmationPage, /URLS\.CONFIRMACION_RESERVA/);
});

test("TPV modal content uses an allowlisted DOM builder and no HTML parsing sinks", () => {
  assert.ok(tpvHtml.includes("function renderModalMarkup(markup)"));
  assert.ok(tpvHtml.includes("document.createElement(tag)"));
  assert.ok(tpvHtml.includes("document.createTextNode(decodeModalText(token[3]))"));
  assert.ok(tpvHtml.includes("allowedTags = new Set"));
  assert.ok(tpvHtml.includes("allowedAttributes = new Set"));
  assert.ok(tpvHtml.includes('name.startsWith("on")'));
  for (const sink of [".innerHTML =", ".outerHTML =", "insertAdjacentHTML", "DOMParser"]) {
    assert.equal(tpvHtml.includes(sink), false, "forbidden modal rendering sink: " + sink);
  }
});


test("booking payments use optional fixed CMS deposits and default to in-person", () => {
  assert.match(bookingDisplayBackend, /depositType/);
  assert.match(bookingDisplayBackend, /depositAmount/);
  assert.match(bookingDisplayBackend, /nativeDepositMatches/);
  assert.match(bookingDisplayBackend, /fullUpfrontPaymentAllowed !== true/);
  assert.match(bookingDisplayBackend, /onlineDepositAmountMinor/);
  assert.match(bookingSaga, /expectedOnlineDepositAmountMinor/);
  assert.match(bookingSaga, /const expectedOnlinePayNowAmountMinor = expectedOnlineDepositAmountMinor > 0/);
  assert.match(bookingSaga, /expectedOnlinePayNowAmountMinor/);
  assert.match(bookingCore, /expectedOnlinePayNowAmountMinor = null/);
  assert.match(bookingCore, /payNowMinor === resolvedExpectedOnlinePayNowAmountMinor/);
  assert.match(bookingCore, /payLaterMinor === expectedOnlinePayLaterAmountMinor/);
  assert.match(calendarHtml, /Pagar en el salón \(presencial\)/);
  assert.match(calendarHtml, /Pagar ahora online/);
  assert.match(calendarHtml, /value="PRESENCIAL" checked/);
  assert.match(calendarHtml, /onlineDepositBreakdown/);
  assert.match(calendarHtml, /maxAddOns:3/);
  assert.match(calendarHtml, /selectedAddons\(\)\.length>=CONFIG\.maxAddOns/);
  assert.doesNotMatch(servicePage, /MAX_ADDONS_PER_BOOKING|addOnIds/);
  assert.match(calendarHtml, /selectedAddOnSelections\(\)/);
  assert.match(bookingSaga, /MAX_ADDONS_PER_BOOKING = Number\(BOOKINGS_ADDON_CONFIG\?\.MAX_POR_RESERVA\) \|\| 3/);
  assert.match(bookingUtils, /maxPerBooking = 3/);
  assert.match(bookingUtils, /: 3;/);
});

test("customer confirmation and reservation display expose F1 only", () => {
  assert.match(confirmationHtml, /Servicio F1:/);
  assert.match(confirmationHtml, /Inicio F1:/);
  assert.doesNotMatch(confirmationHtml, /Fase 2|F2|horaF2|bookingIdF2|slotF2Start|slotF2End/);
  assert.match(confirmationPage, /slotF1\?\.localStartDate/);
  assert.doesNotMatch(confirmationPage, /horaF2|bookingIdF2|slotF2Start|slotF2End|isCombined/);
  assert.match(bookingSaga, /serviceName: _safeTrim\(serviceConfig\.title/);
  assert.match(bookingDisplayBackend, /DUAL_F1/);
  assert.match(bookingDisplayBackend, /customerBookingType/);
});

test("all HTML components use the Avenir Light uppercase presentation layer", () => {
  for (const [label, html] of [
    ["booking calendar", calendarHtml],
    ["booking confirmation", confirmationHtml],
    ["TPV cashier", tpvHtml],
    ["admin", adminHtml],
    ["service widget", serviceHtml],
  ]) {
    assert.match(html, /id="mm-avenir-light-presentation"/, label + " must declare the shared presentation layer");
    assert.match(html, /font-family:\s*"Avenir Light",\s*"Avenir Next",\s*Avenir,\s*sans-serif\s*!important/i,
      label + " must prefer Avenir Light");
    assert.match(html, /text-transform:\s*uppercase\s*!important/i,
      label + " must display interface text in uppercase");
  }
});

test("booking calendar layout is consolidated and has no stale two-column child placement", () => {
  const viewportStart = calendarHtml.indexOf('<style id="mm-viewport-layout">');
  const viewportEnd = calendarHtml.indexOf("</style>", viewportStart);
  const viewportStyle = viewportStart >= 0 && viewportEnd > viewportStart
    ? calendarHtml.slice(viewportStart, viewportEnd)
    : "";
  assert.ok(viewportStyle.length > 0, "calendar viewport layout stylesheet must exist");
  assert.doesNotMatch(calendarHtml, /id="mm-booking-layout-proportions"/,
    "the separate layout override must not return");
  assert.match(viewportStyle, /grid-template-columns:minmax\(230px,\.9fr\) minmax\(0,2\.1fr\)/);
  assert.match(viewportStyle, /grid-template-columns:minmax\(0,1\.9fr\) minmax\(285px,\.95fr\)/);
  assert.match(viewportStyle, /grid-template-columns:minmax\(0,1fr\); gap:16px; align-content:start/);
  assert.doesNotMatch(viewportStyle, /grid-column:2|grid-row:1\s*\/\s*span 2/,
    "old two-column calendar placement would create an implicit grid column");
  assert.equal((viewportStyle.match(/display:grid; grid-template-columns:minmax\(0,1fr\); gap:16px;/g) || []).length, 1,
    "the one-column grid must be defined once, not repeated at breakpoints");
  assert.doesNotMatch(viewportStyle, /\.layout > div:first-child > \*/,
    "obsolete child placement overrides must be removed");
  assert.match(viewportStyle, /@media \(max-width:768px\)/);
  assert.match(viewportStyle, /\.panel, \.layout > aside \{ padding:16px; \}/);
});

test("HTML widgets do not download remote font families superseded by the Avenir presentation layer", () => {
  for (const [label, html] of [
    ["booking calendar", calendarHtml],
    ["booking confirmation", confirmationHtml],
    ["TPV cashier", tpvHtml],
    ["admin", adminHtml],
    ["service widget", serviceHtml],
  ]) {
    assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/i,
      label + " must not fetch unused font assets");
  }
});


test("Business Coach presents beginner-friendly cards and never fabricates unavailable rankings", () => {
  for (const section of ["coachTops", "coachFinance", "coachMarketing", "coachLearning", "coachOverview"]) {
    assert.match(adminHtml, new RegExp('id="' + section + '"'), section + " section must exist");
  }
  for (const label of ["TOP SERVICIOS", "TOP CLIENTELA", "TOP PRODUCTOS", "TOP HORARIOS", "TOP CAMPAÑAS"]) {
    assert.ok(adminHtml.includes(label), label + " must have an explicit card");
  }
  assert.match(adminHtml, /FUENTE PENDIENTE|SIN ATRIBUCIÓN|NO CALCULABLE/);
  assert.match(adminHtml, /¿Qué es el ticket medio\?/);
  assert.match(adminHtml, /Ventas no son beneficio/);
  assert.match(adminHtml, /function renderCoachSalesChart\(data\)/);
  assert.match(adminHtml, /coachSalesPreviousBar/);
  assert.match(adminHtml, /coachSalesCurrentBar/);
  const chartStart = adminHtml.indexOf("function renderCoachSalesChart(data)");
  const chartEnd = adminHtml.indexOf("\n      function renderCoachOverview", chartStart);
  assert.ok(chartStart >= 0 && chartEnd > chartStart);
  assert.doesNotMatch(adminHtml.slice(chartStart, chartEnd), /innerHTML\s*=/);
});
