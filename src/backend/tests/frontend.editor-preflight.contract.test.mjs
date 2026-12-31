import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { mergeLocationQuery } from "../../public/mmUtils.js";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

const servicePage = read("src/pages/Pagina de servicio 2.xnfr4.js");
const calendarPage = read("src/pages/Calendario de reservas 2.q39h6.js");
const confirmationPage = read("src/pages/ConfirmacionReserva.q5vps.js");
const tpvPage = read("src/pages/TPV.yl5th.js");
const adminPage = read("src/pages/ZONA MARIAN.gn7mx.js");
const widgetBridge = read("src/public/widgetBridge.js");
const mmUtils = read("src/public/mmUtils.js");

test("EDITOR-PREFLIGHT-01 active Velo pages retain the exact Wix HTML component IDs", () => {
  assert.match(servicePage, /\$w\(\s*["']#htmlWidgetCustomService["']\s*\)/);
  assert.match(servicePage, /\$w\(\s*["']#errorBanner["']\s*\)/);
  assert.match(calendarPage, /\$w\(\s*["']#html1["']\s*\)/);
  assert.match(confirmationPage, /\$w\(\s*["']#html2["']\s*\)/);
  assert.match(tpvPage, /\$w\(\s*["']#htmlTPV["']\s*\)/);
  assert.match(adminPage, /\$w\(\s*["']#htmlAdministracion["']\s*\)/);
  assert.match(adminPage, /\$w\(\s*["']#htmlAdmin["']\s*\)/);
});

test("EDITOR-PREFLIGHT-02 service page has no Pricing Plans checkout; appointment payment paths remain separate", () => {
  assert.doesNotMatch(servicePage, /checkout\.startOnlinePurchase\s*\(/);
  assert.doesNotMatch(servicePage, /catalogEntryType\s*:\s*["']PRICING_PLAN["']/);
  assert.doesNotMatch(servicePage, /@wix\/site-pricing-plans|pricingPlanId|Comprar bono/);
  assert.match(calendarPage, /requiresPayment\s*===\s*true/);
  assert.match(calendarPage, /location\.to\(\s*bookingResult\.data\.checkoutUrl\s*\)/);
  assert.match(calendarPage, /wixWindow\.openLightbox\(\s*["']ConfirmacionReserva["']/);
});

test("EDITOR-PREFLIGHT-03 service and calendar pages merge Wix query context instead of replacing it", () => {
  assert.match(servicePage, /mergeLocationQuery\(query,\s*location\.url\)/);
  assert.match(calendarPage, /mergeLocationQuery\(query,\s*location\.url\)/);
  assert.match(mmUtils, /for\s*\(const key of \[["']serviceId["'],\s*["']slug["'],\s*["']addOnIds["']/);

  const merged = mergeLocationQuery(
    { rc: "test-site", keep: "yes" },
    "https://www.marianmadrid.es/calendario-de-reservas-2?serviceId=svc-qa&slug=servicio-qa&addOnIds=addon-a%2Caddon-b",
  );
  assert.deepEqual(merged, {
    rc: "test-site",
    keep: "yes",
    serviceId: "svc-qa",
    slug: "servicio-qa",
    addOnIds: "addon-a,addon-b",
  });
});

test("EDITOR-PREFLIGHT-04 the five HTML widgets use v1, a 256-bit CSPRNG nonce, bridge identity and strict HTTPS parent validation", () => {
  const widgets = [
    { name: "#htmlWidgetCustomService", source: read("#htmlWidgetCustomService.txt"), origin: /isAllowedOrigin\s*\(/ },
    { name: "#html1", source: read("#html1.txt"), origin: /isTrustedOrigin\s*\(/ },
    { name: "#html2", source: read("#html2.txt"), origin: /event\.origin\s*!==\s*parentOrigin/ },
    { name: "#htmlTPV", source: read("#htmlTPV.txt"), origin: /isParentMessageAllowed\s*\(/ },
    { name: "#htmlAdmin", source: read("#htmlAdmin.txt"), origin: /isTrustedParentOrigin\s*\(/ },
  ];

  for (const widget of widgets) {
    assert.match(widget.source, /new Uint8Array\((?:32|byteLength)\)/, widget.name + " must allocate nonce bytes");
    assert.match(widget.source, /createSessionNonce|randomHex\(32\)|createSecureNonce|createHandshakeNonce/, widget.name + " must derive a 256-bit handshake nonce");
    assert.match(widget.source, /crypto(?:Api)?\.getRandomValues\(/, widget.name + " must use a CSPRNG");
    assert.match(widget.source, /bridgeId/i, widget.name + " must bind bridge identity");
    assert.match(widget.source, /nonce/i, widget.name + " must bind the handshake nonce");
    assert.match(widget.source, /version\s*:\s*1|BRIDGE_PROTOCOL_VERSION\s*=\s*1|PROTOCOL_VERSION\s*:\s*1|version\s*:\s*CONFIG\.(?:version|PROTOCOL_VERSION)/, widget.name + " must speak protocol v1");
    assert.match(widget.source, widget.origin, widget.name + " must validate the parent origin");
    assert.match(widget.source, /https:/, widget.name + " must restrict the parent to HTTPS");
    assert.match(widget.source, /postMessage\(/, widget.name + " must use the parent messaging transport");
  }

  assert.match(widgetBridge, /export const PROTOCOL_VERSION\s*=\s*1/);
  assert.match(widgetBridge, /requireNonce/);
  assert.match(widgetBridge, /requireBridgeId/);
});
