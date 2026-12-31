import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = resolve(fileURLToPath(new URL(".", import.meta.url)));
const root = resolve(here, "..", "..", "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");

test("confirmation widget uses version 1 peer bridge with CSPRNG nonce and exact origin", () => {
  const html = read("#html2.txt");
  const velo = read("src/pages/ConfirmacionReserva.q5vps.js");
  const bridge = read("src/public/widgetBridge.js");
  const calendar = read("#html1.txt");
  const serviceWidget = read("#htmlWidgetCustomService.txt");

  assert.match(html, /var BRIDGE_PROTOCOL_VERSION = 1/);
  assert.match(html, /var HANDSHAKE_NONCE = randomHex\(32\)/);
  assert.match(html, /var BRIDGE_ID = "confirmation-" \+ randomHex\(16\)/);
  assert.match(html, /window\.crypto\.getRandomValues/);
  assert.match(html, /event\.origin !== parentOrigin/);
  assert.match(html, /msg\.version !== BRIDGE_PROTOCOL_VERSION/);
  assert.match(html, /msg\.bridgeId !== BRIDGE_ID/);
  assert.match(html, /msg\.payload\.nonce !== HANDSHAKE_NONCE/);
  assert.doesNotMatch(html, /version:\s*"1\.0"/);
  assert.doesNotMatch(html, /__debug_standalone|localDebugHost|getQueryParam/);
  assert.match(html, /if \(!HANDSHAKE_NONCE \|\| !BRIDGE_ID\)/);
  assert.doesNotMatch(html, /console\.info/);

  assert.match(velo, /createWidgetBridge\(htmlWidget/);
  assert.match(velo, /usePeerBridgeId:\s*true/);
  assert.match(velo, /requireNonce:\s*true/);
  assert.match(velo, /WIDGET_MESSAGE_TYPES\.CONTEXT/);
  assert.match(velo, /nonce:\s*message\?\.payload\?\.nonce/);
  assert.doesNotMatch(velo, /MM_CONFIRMATION_READY|version:\s*"1\.0"/);
  assert.match(bridge, /usePeerBridgeId/);
  assert.match(bridge, /requireNonce/);
  assert.doesNotMatch(calendar, /console\.info/);
  assert.doesNotMatch(serviceWidget, /console\.debug/);
});

test("TPV modal renderer constrains inline CSS and avoids HTML injection sinks", () => {
  const tpv = read("#htmlTPV.txt");
  assert.match(tpv, /function sanitizeModalStyle\(value\)/);
  assert.match(tpv, /const allowed = \{/);
  assert.match(tpv, /const rule = allowed\[property\]/);
  assert.match(tpv, /TPV_MODAL_STYLE_NOT_ALLOWED/);
  assert.match(tpv, /element\.setAttribute\("style", sanitizeModalStyle\(value\)\)/);
  assert.doesNotMatch(tpv, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  assert.match(tpv, /Permissions\.Anyone/);
  assert.match(tpv, /getTpvIdentityContext/);
  assert.match(tpv, /requireTpvStaffCollaboratorAccess/);
  assert.match(tpv, /requireTpvMarianManager/);
  assert.match(tpv, /MapaStaff aporta atribución\/nombre opcional/);
});


test("TPV Classic iframe remains responsive and surfaces backend denials without role-based UI filtering", () => {
  const tpv = read("#htmlTPV.txt");
  assert.match(tpv, /container: tpv-shell \/ inline-size/);
  assert.match(tpv, /@container tpv-shell \(max-width: 900px\)/);
  assert.match(tpv, /@media \(max-width: 640px\)/);
  assert.match(tpv, /@media \(max-width: 380px\)/);
  assert.match(tpv, /max-height: calc\(100dvh - 16px\)/);
  assert.match(tpv, /FORBIDDEN: "Wix ha rechazado esta operación en el servidor/);
  assert.match(tpv, /UNAUTHORIZED: "Wix no ha autorizado esta operación/);
  assert.match(tpv, /function isAuthorizationDenied\(source\)/);
  assert.match(tpv, /if \(isAuthorizationDenied\(catalogResult\)\)/);
  assert.match(tpv, /if \(!isAuthorizationDenied\(cashier\)\)/);
  assert.match(tpv, /La interfaz permanece disponible/);
  assert.doesNotMatch(tpv, /targetOrigin\s*=\s*"\*"/);
});

test("admin Z close is an inline, traceable mandatory two-count form", () => {
  const admin = read("#htmlAdmin.txt");
  const page = read("src/pages/ZONA MARIAN.gn7mx.js");
  const start = admin.indexOf("function parseCountAmount");
  const end = admin.indexOf("/* ── Fiscal ── */", start);
  const closeFlow = admin.slice(start, end);

  assert.match(admin, /id="zClosingForm"/);
  assert.match(admin, /id="zClosingDifference"/);
  for (const key of ["EFECTIVO", "TARJETA", "BIZUM", "BONO", "TARJETA_REGALO", "OTROS"]) {
    assert.match(admin, new RegExp('id="zCount_' + key + '"'));
  }
  assert.match(closeFlow, /if \(!value\) return null/);
  assert.match(closeFlow, /countAttempt:\s*zClosingAttempt/);
  assert.match(closeFlow, /attempt,\s*sessionId/);
  assert.match(admin, /data\?\.recountRequired === true/);
  assert.match(admin, /differenceByPaymentMethod:\s*data\.differenceByPaymentMethod/);
  assert.match(admin, /cashRegisterStatus:\s*'CIERRE_PENDIENTE'/);
  assert.doesNotMatch(closeFlow, /window\.prompt|window\.confirm|promptZCount/);

  assert.match(page, /getExternalIntegrationEvents/);
  assert.match(page, /deliverExternalRegistryPackage/);
  assert.doesNotMatch(admin, /RawSourceOutbox|RAW_METRICS|RAW_PARITY|RAW_RECOVER|btnRaw|Fuentes RAW/);
  assert.match(page, /Z_CLOSING: \(\{ payload \}\) => generarCierreZ\(/);
  assert.match(page, /countAttempt: payload\?\.countAttempt/);
  assert.match(page, /differenceReason: payload\?\.differenceReason/);
  assert.match(page, /code: "ACTION_FAILED"[\s\S]*?\}, message\);/);
});

test("TPV and admin widget inline scripts remain syntactically valid", () => {
  for (const path of ["#htmlTPV.txt", "#htmlAdmin.txt"]) {
    const source = read(path);
    const scripts = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
    assert.ok(scripts.length > 0, path + " must contain its controller script");
    for (const [index, match] of scripts.entries()) {
      assert.doesNotThrow(
        () => new vm.Script(match[1], { filename: path + "-script-" + index }),
        path + " inline script " + (index + 1) + " must parse"
      );
    }
  }
});
