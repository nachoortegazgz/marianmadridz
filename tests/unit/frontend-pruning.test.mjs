import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
    decodeUrlValue,
    normalizeLookupValue,
    normalizeAddOnIds
} from "../../src/public/bookingPageUtils.js";
import { PROTOCOL_UI } from "../../src/public/widgetBridge.js";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("booking page helpers normalize URL values and add-on identifiers once", () => {
    assert.equal(decodeUrlValue("corte%20premium"), "corte premium");
    assert.equal(normalizeLookupValue("Corte%20Premium"), "corte-premium");
    assert.deepEqual(normalizeAddOnIds(["a", { addonId: "b" }, "a", null], 3), ["a", "b"]);
    assert.throws(() => normalizeAddOnIds(["a", "b"], 1), { code: "TOO_MANY_ADDONS" });
});

test("booking pages consume shared helpers and avoid duplicate slot validation", async () => {
    const calendar = await read("../../src/pages/Calendario de reservas 2.q39h6.js");
    const service = await read("../../src/pages/Pagina de servicio 2.xnfr4.js");
    assert.ok(calendar.includes('from "public/bookingPageUtils"'));
    assert.ok(service.includes('from "public/bookingPageUtils"'));
    assert.ok(!calendar.includes("function decodeUrlValue("));
    assert.ok(!calendar.includes("function normalizeAddOnIds("));
    assert.ok(!service.includes("function decodeUrlValue("));
    const bookingStart = calendar.indexOf("async function handleBooking(");
    const nextHandler = calendar.indexOf("\nasync function ", bookingStart + 1);
    const bookingHandler = calendar.slice(bookingStart, nextHandler < 0 ? undefined : nextHandler);
    assert.ok(!bookingHandler.includes("isValidBookingSlot("));
});

test("widget bridge prunes unused suffix-origin policy and retains the locked timeout contract", async () => {
    assert.equal(PROTOCOL_UI.FRONTEND_API_TIMEOUT_MS, 65000);
    assert.equal(PROTOCOL_UI.CONTEXT_TIMEOUT_MS, 65000);
    const bridge = await read("../../src/public/widgetBridge.js");
    const servicePage = await read("../../src/pages/Pagina de servicio 2.xnfr4.js");
    assert.match(servicePage, /contextTimeoutMs: 120000/);
    for (const deadSymbol of ["DEFAULT_ALLOWED_ORIGIN_SUFFIXES", "classifyOrigin", "getOriginHost", "isOriginAllowed", "resolveOriginPolicy"]) {
        assert.ok(!bridge.includes(deadSymbol), deadSymbol);
    }
    const consumers = [
        "../../src/pages/ZONA MARIAN.gn7mx.js",
        "../../src/pages/ConfirmacionReserva.q5vps.js",
        "../../src/pages/Pagina de servicio 2.xnfr4.js",
        "../../src/pages/Calendario de reservas 2.q39h6.js",
        "../../src/public/tpvPageController.js"
    ];
    for (const path of consumers) {
        assert.ok((await read(path)).includes('transport: "wix-html-component"'), path);
    }
});
