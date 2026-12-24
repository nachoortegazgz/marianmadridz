import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const pageUrl = new URL("../../pages/Calendario de reservas 2.q39h6.js", import.meta.url);
const sagaUrl = new URL("../booking/bookingSaga.js", import.meta.url);
const pageSource = await readFile(pageUrl, "utf8");
const sagaSource = await readFile(sagaUrl, "utf8");

test("DUAL-UI-RESPONSE-01 classifies a dual booking from the selected catalog service, not optional F2 input", () => {
  assert.match(pageSource, /const expectedDual = serviceAllowsCombine\(currentService\);/);
  assert.doesNotMatch(pageSource, /const expectedDual = Boolean\(requestPayload\?\.slotF2\);/);
});

test("DUAL-UI-RESPONSE-02 backend returns the canonical server-derived F2 interval", () => {
  assert.match(sagaSource, /f2Start: isDual \? f2LocalStart : null,/);
  assert.match(sagaSource, /f2End: isDual \? f2LocalEnd : null,/);
});

test("DUAL-UI-RESPONSE-03 confirmation lightbox uses supplied F2 or the server-derived interval", () => {
  assert.match(pageSource, /requestPayload\.slotF2\?\.localStartDate\s*\|\|\s*bookingResult\.data\.f2Start/);
  assert.match(pageSource, /requestPayload\.slotF2\?\.localEndDate\s*\|\|\s*bookingResult\.data\.f2End/);
  assert.match(pageSource, /const slotF2Parts = _splitLocalIsoDateTime\(resolvedF2Start\);/);
  assert.match(pageSource, /slotF2Start:\s*resolvedF2Start/);
  assert.match(pageSource, /slotF2End:\s*resolvedF2End/);
});

test("DUAL-AVAILABILITY-01 dual catalog services never expose an F1-only availability slot", () => {
  assert.match(pageSource, /function _sanitizeSlotsForWidget\(pairs, requireDual = false\)/);
  assert.match(pageSource, /if \(!f1 \|\| \(requireDual && !f2\)\) return null;/);
  assert.match(pageSource, /const requireDual = serviceAllowsCombine\(currentService\);/);
  assert.match(pageSource, /sanitized\.data = _sanitizeSlotsForWidget\(rawSlots, requireDual\);/);
  assert.match(pageSource, /sanitized\.recommendedSlots = _sanitizeSlotsForWidget\([\s\S]*?requireDual/);
  assert.match(pageSource, /DUAL_AVAILABILITY_INCOMPLETE/);
});
