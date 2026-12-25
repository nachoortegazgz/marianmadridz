import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createWidgetBridge, MESSAGE_TYPES } from "../../public/widgetBridge.js";

const calendar = readFileSync(resolve(process.cwd(), "#html1.txt"), "utf8");
const bridge = readFileSync(resolve(process.cwd(), "src/public/widgetBridge.js"), "utf8");
const serviceWidget = readFileSync(resolve(process.cwd(), "#htmlWidgetCustomService.txt"), "utf8");
const calendarPage = readFileSync(resolve(process.cwd(), "src/pages/Calendario de reservas 2.q39h6.js"), "utf8");

test("widget postMessage uses an explicit parent origin and fails closed when unresolved", () => {
  assert.doesNotMatch(calendar, /allowAnyOriginFallback/);
  assert.ok(calendar.includes("const target=parentOrigin;"));
  assert.ok(calendar.includes('if(!target)'));
  assert.ok(calendar.includes('window.parent.postMessage({version:CONFIG.version,type,messageId,bridgeId:state.bridgeId,payload:messagePayload},target)'));
  assert.match(calendar, /const messagePayload=\{\.\.\.payload,nonce:state\.nonce\}/);
  assert.match(calendar, /url\.protocol!=="https:"/);
  assert.doesNotMatch(calendar, /targetOrigin=["']\*["']/);
  assert.ok(calendar.includes("e.source!==window.parent"));
  assert.ok(calendar.includes("state.connected=true;"));
  assert.ok(calendar.includes("clearTimeout(handshakeTimer);"));
  assert.ok(calendar.includes("if(m.bridgeId)state.bridgeId=text(m.bridgeId);"));
});

test("calendar rejects inbound messages when the parent origin cannot be resolved", () => {
  const start = calendar.indexOf("function isTrustedOrigin(origin,message){");
  const end = calendar.indexOf("\n\n/* post():", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);

  const validator = calendar.slice(start, end);
  assert.match(validator, /if\(!parentOrigin\|\|!state\.nonce\|\|nonce!==state\.nonce\|\|!v\|\|v==="null"\)return false/);
  assert.match(validator, /return normalizedOrigin===parentOrigin\.toLowerCase\(\)/);
  assert.doesNotMatch(validator, /allowedOriginSuffixes\.some/);
});

test("backend GUID validation is imported from the canonical internalConfig helper", () => {
  const security = readFileSync(resolve(process.cwd(), "src/backend/security.js"), "utf8");
  assert.match(security, /import \{[\s\S]*?isValidGuid,[\s\S]*?\} from "backend\/internalConfig";/);
  assert.match(security, /if \(!isValidGuid\(contactId\)\) return null;/);
  assert.doesNotMatch(security, /GUID_PATTERN|function _isValidGuid/);
});

test("bridge allowlist includes the canonical custom domain and member profile response", () => {
  assert.ok(bridge.includes('".marianmadrid.es"'));
  assert.ok(bridge.includes('PROFILE: "MM_PROFILE"'));
  assert.ok(calendar.includes('PROFILE: "MM_PROFILE"'));
  assert.ok(calendar.includes('m.type===MESSAGE_TYPES.PROFILE'));
});

test("duplicate READY messages are ignored while explicit context refreshes are accepted", () => {
  assert.ok(bridge.includes("if (handshakeCompleted && !isRefresh) return;"));
  assert.ok(bridge.includes("if (contextInFlight)"));
  assert.ok(bridge.includes("pendingContextMessage = message"));
  assert.ok(bridge.includes("nonce: lastReadyNonce"));
});

test("calendar controller uses the Wix HtmlComponent transport with peer bridge and nonce enforcement", () => {
  assert.match(calendarPage, /transport:\s*"wix-html-component"/);
  assert.match(calendarPage, /usePeerBridgeId:\s*true/);
  assert.match(calendarPage, /requireNonce:\s*true/);
  assert.doesNotMatch(calendarPage, /allowOpaqueOrigin:\s*true/);
  assert.match(calendarPage, /nonce:\s*typeof readyMessage\?\.payload\?\.nonce === "string"/);
  assert.match(calendar, /window\.crypto\.getRandomValues/);
  assert.match(calendar, /state\.bridgeId=makeMessageId\("calendar-bridge"\)/);
  assert.match(calendar, /state\.nonce=createSessionNonce\(\)/);
});

function createWidgetHarness() {
  let handler = null;
  const posted = [];
  return {
    posted,
    widget: {
      onMessage(callback) {
        handler = callback;
        return () => { handler = null; };
      },
      postMessage(message) {
        posted.push(message);
      },
    },
    emit(data) {
      assert.equal(typeof handler, "function", "bridge listener must be registered");
      handler({ data });
    },
  };
}

async function waitFor(predicate, timeoutMs = 1000) {
  const startedAt = Date.now();
  while (!predicate()) {
    if (Date.now() - startedAt > timeoutMs) throw new Error("CALENDAR_NONCE_TEST_TIMEOUT");
    await new Promise((resolveWait) => setTimeout(resolveWait, 5));
  }
}

test("calendar bridge rejects requests without the session nonce and echoes it on replies", async () => {
  const harness = createWidgetHarness();
  const errors = [];
  let handled = 0;
  const peerBridgeId = "calendar-peer-bridge-123456";
  const nonce = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  const bridgeInstance = createWidgetBridge(harness.widget, {
    component: "html1",
    allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT, "AVAIL"],
    transport: "wix-html-component",
    usePeerBridgeId: true,
    requireNonce: true,
    onContextReady: async (ready) => ({
      nonce: ready.payload.nonce,
      status: "SUCCESS",
      data: { component: "html1", protocolVersion: 1 },
    }),
    onWidgetMessage: async (message, reply) => {
      if (message.type !== "AVAIL") return;
      handled += 1;
      reply("AVAIL_RES", { status: "SUCCESS", data: { ok: true } }, message);
    },
    onError: (error) => errors.push(error.code),
  });

  try {
    harness.emit({
      type: MESSAGE_TYPES.READY,
      version: 1,
      bridgeId: peerBridgeId,
      messageId: "calendar-ready-1",
      requestId: "calendar-ready-1",
      payload: { nonce },
    });
    await waitFor(() => harness.posted.length === 1);
    assert.equal(harness.posted[0].type, MESSAGE_TYPES.CONTEXT);
    assert.equal(harness.posted[0].payload.nonce, nonce);

    harness.emit({
      type: "AVAIL",
      version: 1,
      bridgeId: peerBridgeId,
      messageId: "calendar-avail-no-nonce",
      requestId: "calendar-avail-no-nonce",
      payload: {},
    });
    await new Promise((resolveWait) => setTimeout(resolveWait, 10));
    assert.equal(handled, 0);
    assert.ok(errors.includes("WIDGET_NONCE_INVALID"));

    harness.emit({
      type: "AVAIL",
      version: 1,
      bridgeId: peerBridgeId,
      messageId: "calendar-avail-wrong-nonce",
      requestId: "calendar-avail-wrong-nonce",
      payload: { nonce: "1123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef" },
    });
    await new Promise((resolveWait) => setTimeout(resolveWait, 10));
    assert.equal(handled, 0, "a different session nonce must also be rejected");

    harness.emit({
      type: "AVAIL",
      version: 1,
      bridgeId: peerBridgeId,
      messageId: "calendar-avail-valid",
      requestId: "calendar-avail-valid",
      payload: { nonce },
    });
    await waitFor(() => harness.posted.length === 2);
    assert.equal(handled, 1);
    assert.equal(harness.posted[1].type, "AVAIL_RES");
    assert.equal(harness.posted[1].payload.nonce, nonce);
  } finally {
    bridgeInstance.destroy();
  }
});

test("service widget bridge rejects nonce-less BOOK and echoes the session nonce", async () => {
  const harness = createWidgetHarness();
  const errors = [];
  let handled = 0;
  const nonce = "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";
  const bridgeInstance = createWidgetBridge(harness.widget, {
    component: "htmlWidgetCustomService",
    allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT, MESSAGE_TYPES.BOOK],
    transport: "wix-html-component",
    requireBridgeId: true,
    requireNonce: true,
    onContextReady: async (ready) => ({
      nonce: ready.payload.nonce,
      serviceId: "11111111-1111-4111-8111-111111111111",
    }),
    onWidgetMessage: async (message, reply) => {
      if (message.type !== MESSAGE_TYPES.BOOK) return;
      handled += 1;
      reply(MESSAGE_TYPES.BOOK, { status: "SUCCESS" }, message);
    },
    onError: (error) => errors.push(error.code),
  });

  try {
    harness.emit({
      type: MESSAGE_TYPES.READY,
      version: 1,
      messageId: "service-ready-1",
      requestId: "service-ready-1",
      payload: { nonce },
    });
    await waitFor(() => harness.posted.length === 1);
    const bridgeId = harness.posted[0].bridgeId;
    assert.equal(harness.posted[0].payload.nonce, nonce);

    harness.emit({
      type: MESSAGE_TYPES.BOOK,
      version: 1,
      bridgeId,
      messageId: "service-book-no-nonce",
      requestId: "service-book-no-nonce",
      payload: {},
    });
    await new Promise((resolveWait) => setTimeout(resolveWait, 10));
    assert.equal(handled, 0);
    assert.ok(errors.includes("WIDGET_NONCE_INVALID"));

    harness.emit({
      type: MESSAGE_TYPES.BOOK,
      version: 1,
      bridgeId,
      messageId: "service-book-valid",
      requestId: "service-book-valid",
      payload: { nonce },
    });
    await waitFor(() => harness.posted.length === 2);
    assert.equal(handled, 1);
    assert.equal(harness.posted[1].type, MESSAGE_TYPES.BOOK);
    assert.equal(harness.posted[1].payload.nonce, nonce);
  } finally {
    bridgeInstance.destroy();
  }
});

test("admin widget bridge enforces the cryptographic session nonce on every message", () => {
  const adminPage = readFileSync(resolve(process.cwd(), "src/pages/ZONA MARIAN.gn7mx.js"), "utf8");
  const adminWidget = readFileSync(resolve(process.cwd(), "#htmlAdmin.txt"), "utf8");

  assert.match(adminPage, /transport:\s*"wix-html-component"/);
  assert.match(adminPage, /requireBridgeId:\s*true/);
  assert.match(adminPage, /requireNonce:\s*true/);
  assert.doesNotMatch(adminPage, /allowOpaqueOrigin:\s*true/);
  assert.match(adminWidget, /function createHandshakeNonce\(\)/);
  assert.match(adminWidget, /cryptoApi\.getRandomValues\(bytes\)/);
  assert.match(adminWidget, /new Uint8Array\(32\)/);
  assert.match(adminWidget, /payload:\s*\{ \.\.\.payload, nonce: HANDSHAKE_NONCE, traceId \}/);
  assert.match(adminWidget, /context\.nonce !== HANDSHAKE_NONCE/);
});

test("admin page verifies postMessage capability before using the fallback widget selector", () => {
  const adminPage = readFileSync(resolve(process.cwd(), "src/pages/ZONA MARIAN.gn7mx.js"), "utf8");
  assert.match(adminPage, /typeof primaryWidget\.postMessage === "function"/);
  assert.match(adminPage, /typeof fallbackWidget\.postMessage === "function"/);
  assert.doesNotMatch(adminPage, /\$w\("#htmlAdministracion"\) \|\| \$w\("#htmlAdmin"\)/);
});


test("service widget sends both required correlation identifiers with the same message ID", () => {
  const start = serviceWidget.indexOf("function sendMessage(type, payload = {}, messageId = createMessageId()) {");
  const end = serviceWidget.indexOf("\nfunction ", start + 10);
  assert.ok(start >= 0 && end > start);
  const sender = serviceWidget.slice(start, end);
  assert.match(sender, /messageId,\s*requestId:\s*messageId/);
});

test("widget bridge reports safe correlation shape diagnostics without exposing identifier values", () => {
  assert.match(bridge, /messageIdPresent:\s*typeof source\.messageId === "string"/);
  assert.match(bridge, /messageIdValid:\s*Boolean\(messageId\)/);
  assert.match(bridge, /requestIdPresent:\s*typeof source\.requestId === "string"/);
  assert.match(bridge, /requestIdValid:\s*Boolean\(requestId\)/);
  assert.match(bridge, /validation:\s*normalized\.detail/);
  assert.doesNotMatch(bridge, /validation:\s*\{[^}]*messageId:\s*source\.messageId/);
});

test("service iframe session nonce is a 256-bit lowercase hexadecimal value and fails closed without crypto", () => {
  const serviceWidget = readFileSync(resolve(process.cwd(), "#htmlWidgetCustomService.txt"), "utf8");
  const start = serviceWidget.indexOf("function createSessionNonce() {");
  const end = serviceWidget.indexOf("\nfunction resolveParentOrigin", start);
  assert.ok(start >= 0 && end > start);
  const nonceFactorySource = serviceWidget.slice(start, end);
  const nonceFactory = new Function("window", nonceFactorySource + "\nreturn createSessionNonce;")({
    crypto: {
      getRandomValues(bytes) {
        bytes.fill(0xab);
        return bytes;
      },
    },
  });
  const nonce = nonceFactory();
  assert.match(nonce, /^[0-9a-f]{64}$/);
  assert.equal(nonce, "ab".repeat(32));

  const unavailableFactory = new Function("window", nonceFactorySource + "\nreturn createSessionNonce;")({});
  assert.equal(unavailableFactory(), "");
});

test("calendar dual gap helper returns the exact wait duration and rejects invalid intervals", () => {
  const start = calendar.indexOf("function slotGapMinutes(slot){");
  const end = calendar.indexOf("\nconst sameSlot=", start);
  assert.ok(start >= 0 && end > start);
  const helperSource = calendar.slice(start, end);
  const gapMinutes = new Function("text", helperSource + "\nreturn slotGapMinutes;")(
    (value) => String(value ?? "").trim(),
  );

  assert.equal(gapMinutes({
    slotF1: { localEndDate: "2026-12-06T10:40:00" },
    slotF2: { localStartDate: "2026-12-06T11:00:00" },
  }), 20);
  assert.equal(gapMinutes({
    slotF1: { localEndDate: "2026-12-06T10:40:00+01:00" },
    slotF2: { localStartDate: "2026-12-06T11:00:00+01:00" },
  }), 20);
  assert.equal(gapMinutes({
    slotF1: { localEndDate: "2026-12-06T11:00:00" },
    slotF2: { localStartDate: "2026-12-06T10:40:00" },
  }), null);
});

test("service iframe validates parent source, exact origin and a cryptographic session nonce", () => {
  const serviceWidget = readFileSync(resolve(process.cwd(), "#htmlWidgetCustomService.txt"), "utf8");
  const servicePage = readFileSync(resolve(process.cwd(), "src/pages/Pagina de servicio 2.xnfr4.js"), "utf8");

  assert.match(serviceWidget, /window\.crypto\.getRandomValues/);
  assert.match(serviceWidget, /event\.source !== window\.parent/);
  assert.match(serviceWidget, /isTrustedOrigin\(eventOrigin, message\)/);
  assert.match(serviceWidget, /nonce: state\.nonce/);
  assert.match(serviceWidget, /message\.messageId\) !== state\.activeBookMessageId/);
  assert.match(servicePage, /transport: "wix-html-component"/);
  assert.match(servicePage, /requireNonce: true/);
  assert.doesNotMatch(servicePage, /allowOpaqueOrigin:\s*true/);
});

test("calendar dual availability exposes only the Phase 1 start and retains the dual-slot contract", () => {
  assert.ok(calendar.includes("function renderSlots(raw){"));
  assert.ok(calendar.includes("function slotGapMinutes(slot){"));
  assert.ok(calendar.includes("slotF1:"));
  assert.ok(calendar.includes("slotF2:"));
  assert.ok(calendar.includes("pairToken:"));
  assert.ok(calendar.includes('aria-label","Hora de inicio disponible "'));
  const renderStart = calendar.indexOf("function renderSlots(raw){");
  const renderEnd = calendar.indexOf("\nfunction buildBookingPayload", renderStart);
  assert.ok(renderStart >= 0 && renderEnd > renderStart);
  assert.doesNotMatch(calendar.slice(renderStart, renderEnd), /slot-phase2|Fase 2 · |espera /);
  assert.ok(calendar.includes("aria-pressed"));
});

test("calendar booking requests fail cleanly when postMessage cannot be sent and ignore stale replies", () => {
  assert.match(calendar, /if\(!post\(MESSAGE_TYPES\.BOOK,p,messageId\)\)/);
  assert.match(calendar, /activeBookingMessageId/);
  assert.match(calendar, /text\(m\.messageId\)!==state\.activeBookingMessageId/);
  assert.match(calendar, /state\.processing=false;[\s\S]{0,100}No se pudo enviar la solicitud al calendario/);
});

test("service widget limits selected add-ons to the backend contract maximum", () => {
  const serviceWidget = readFileSync(resolve(process.cwd(), "#htmlWidgetCustomService.txt"), "utf8");
  assert.match(serviceWidget, /state\.selectedAddonIds\.size >= CONFIG\.MAX_ADDONS/);
  assert.match(serviceWidget, /Puedes seleccionar un máximo de /);
});
