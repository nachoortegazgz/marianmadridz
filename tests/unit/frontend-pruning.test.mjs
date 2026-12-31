import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
    decodeUrlValue,
    normalizeLookupValue,
    normalizeAddOnIds,
    DEFAULT_MAX_ADDONS
} from "../../src/public/bookingPageUtils.js";
import { PROTOCOL_UI } from "../../src/public/widgetBridge.js";
import { _roundMoney, roundMoney } from "../../src/public/mmUtils.js";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("booking page helpers normalize URL values and add-on identifiers once", () => {
    assert.equal(decodeUrlValue("corte%20premium"), "corte premium");
    assert.equal(normalizeLookupValue("Corte%20Premium"), "corte-premium");
    assert.equal(DEFAULT_MAX_ADDONS, 3);
    assert.deepEqual(normalizeAddOnIds(["a", { addonId: "b" }, "a", null]), ["a", "b"]);
    assert.throws(() => normalizeAddOnIds(["a", "b", "c", "d"]), { code: "TOO_MANY_ADDONS" });
    assert.deepEqual(normalizeAddOnIds(["a", "b", "c", "d"], 21), ["a", "b", "c", "d"]);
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

test("native Wix-managed page controllers remain present until tenant mapping is verified", async () => {
    for (const [path, marker] of [
        ["../../src/pages/Calendario de reservas.zfv13.js", "Página nativa de Wix Bookings"],
        ["../../src/pages/Página de servicio.af54v.js", "Página nativa de Wix Bookings"],
        ["../../src/pages/MUY PRONTO.ly4ej.js", "inventarios Wix estático"]
    ]) {
        assert.ok((await read(path)).includes(marker), path);
    }
});

test("legacy money helper is the canonical exact-rounding function", () => {
    assert.strictEqual(_roundMoney, roundMoney);
    assert.equal(_roundMoney(1.005), roundMoney(1.005));
    assert.equal(_roundMoney(-12.345), roundMoney(-12.345));
});

test("service page supports Bookings services only and has no Pricing Plans purchase path", async () => {
    const servicePage = await read("../../src/pages/Pagina de servicio 2.xnfr4.js");
    assert.ok(!servicePage.includes("@wix/site-pricing-plans"));
    assert.ok(!servicePage.includes("handlePricingPlanPurchase"));
    assert.ok(!servicePage.includes("PRICING_PLAN"));
    assert.ok(!servicePage.includes("Comprar bono"));
});
