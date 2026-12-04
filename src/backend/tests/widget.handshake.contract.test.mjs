import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const calendar = readFileSync(resolve(process.cwd(), "#html1.txt"), "utf8");
const bridge = readFileSync(resolve(process.cwd(), "src/public/widgetBridge.js"), "utf8");

test("widget postMessage uses an explicit parent origin and fails closed when unresolved", () => {
  assert.doesNotMatch(calendar, /allowAnyOriginFallback/);
  assert.ok(calendar.includes("const target=parentOrigin;"));
  assert.ok(calendar.includes('if(!target)'));
  assert.ok(calendar.includes('window.parent.postMessage({version:CONFIG.version,type,messageId:makeMessageId(type.toLowerCase()),bridgeId:state.bridgeId,payload},target)'));
  assert.match(calendar, /url\.protocol!=="https:"/);
  assert.doesNotMatch(calendar, /targetOrigin=["']\*["']/);
  assert.ok(calendar.includes("e.source!==window.parent"));
  assert.ok(calendar.includes("state.connected=true;"));
  assert.ok(calendar.includes("clearTimeout(handshakeTimer);"));
  assert.ok(calendar.includes("if(m.bridgeId)state.bridgeId=text(m.bridgeId);"));
});

test("calendar rejects inbound messages when the parent origin cannot be resolved", () => {
  const start = calendar.indexOf("function isTrustedOrigin(origin){");
  const end = calendar.indexOf("\n\n/* post():", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);

  const validator = calendar.slice(start, end);
  assert.match(validator, /if\(!parentOrigin\|\|!v\|\|v==="null"\)return false/);
  assert.match(validator, /return normalizedOrigin===parentOrigin\.toLowerCase\(\)/);
  assert.doesNotMatch(validator, /allowedOriginSuffixes\.some/);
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

test("admin page verifies postMessage capability before using the fallback widget selector", () => {
  const adminPage = readFileSync(resolve(process.cwd(), "src/pages/ZONA MARIAN.gn7mx.js"), "utf8");
  assert.match(adminPage, /typeof primaryWidget\.postMessage === "function"/);
  assert.match(adminPage, /typeof fallbackWidget\.postMessage === "function"/);
  assert.doesNotMatch(adminPage, /\$w\("#htmlAdministracion"\) \|\| \$w\("#htmlAdmin"\)/);
});
