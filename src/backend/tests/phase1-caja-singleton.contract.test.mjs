import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const backendRoot = new URL("../", import.meta.url);
async function source(path) { return readFile(new URL(path, backendRoot), "utf8"); }

test("PHASE1-TPV-01 authorization errors remain generic and never request reconciliation", async () => {
    const controller = await source("../public/tpvPageController.js");
    const start = controller.indexOf("const ERROR_CATALOG = Object.freeze({");
    const end = controller.indexOf("function errorEnvelope(", start);
    const catalog = controller.slice(start, end);
    for (const code of ["AUTH_REQUIRED", "UNAUTHORIZED", "FORBIDDEN", "ACCESS_DENIED"]) {
        const entryStart = catalog.indexOf(code + ": Object.freeze({");
        assert.ok(entryStart >= 0, code + " must be present");
        const entryEnd = catalog.indexOf("\n    }),", entryStart);
        assert.ok(entryEnd > entryStart, code + " must close its catalog entry");
        assert.match(catalog.slice(entryStart, entryEnd), /requiresReconciliation: false/);
    }
    assert.match(catalog, /Wix no ha podido validar la identidad necesaria para esta operación/);
    assert.match(catalog, /Wix ha rechazado esta operación en el servidor/);
    for (const code of ["AUTH_REQUIRED", "UNAUTHORIZED", "FORBIDDEN", "ACCESS_DENIED"]) {
        const start = catalog.indexOf(code + ": Object.freeze({");
        const end = catalog.indexOf("\n    }),", start);
        const entry = catalog.slice(start, end);
        assert.doesNotMatch(entry, /rol TPV Staff\/Propietaria|rol Wix TPV Staff o Propietaria|colaborador con rol TPV de Bookings|Dirección/);
    }
    assert.doesNotMatch(catalog, /solo acceso nativo configurado en Wix/i);
});

test("PHASE1-TPV-02 retired caja tombstones and their dedicated flag are removed", async () => {
    const [config, cajas] = await Promise.all([source("internalConfig.js"), source("cajas.web.js")]);
    assert.match(config, /AEAT_TPV_FISCAL_WRITES_ENABLED: false/);
    assert.match(config, /AEAT_EXTERNAL_COMMUNICATIONS_ENABLED: false/);
    assert.doesNotMatch(config, /LEGACY_CAJAS_FISCAL_WRITES_ENABLED/);
    for (const symbol of ["registerManualTransaction", "registerBookingPayment", "_legacyFiscalWriterDisabled", "getMovimientoByBooking"]) {
        assert.doesNotMatch(cajas, new RegExp(symbol));
    }
    assert.match(cajas, /export async function queueFiscalRecovery/);
    assert.match(cajas, /export async function updateCajaActualFromMovement/);
    assert.doesNotMatch(cajas, /suppressAuth\s*[:,=]/);
    assert.doesNotMatch(cajas, /from\s+["']wix-data["']/);
});

test("PHASE1-CMS-01 normal CMS hook preserves the CajaActual singleton", async () => {
    const [config, hooks] = await Promise.all([
        source("internalConfig.js"), source("data.js"),
    ]);
    assert.match(config, /CAJA_PRINCIPAL: "CAJA_PRINCIPAL"/);
    assert.match(hooks, /CAJA_SINGLETON_DELETE_FORBIDDEN/);
    assert.match(hooks, /export async function CajaActual_beforeRemove/);
});


test("TPV opening-cash validation is recoverable and sale lines have one normalizer", async () => {
    const controller = await source("../public/tpvPageController.js");
    const start = controller.indexOf("const SIMPLE_VALIDATION_ERROR = Object.freeze({");
    const end = controller.indexOf("const ERROR_CATALOG = Object.freeze({", start);
    const simpleError = controller.slice(start, end);
    const catalogEnd = controller.indexOf("function errorEnvelope(", end);
    const catalog = controller.slice(end, catalogEnd);
    assert.match(simpleError, /requiresReconciliation: false/);
    assert.match(catalog, /TPV_INVALID_OPENING_CASH: SIMPLE_VALIDATION_ERROR/);
    assert.match(controller, /function normalizeSaleLines\(payload\)/);
    assert.equal((controller.match(/normalizeSaleLines\(payload\)/g) || []).length, 3);
    assert.equal((controller.match(/const lineas = normalizeSaleLines\(payload\)/g) || []).length, 2);
    assert.equal((controller.match(/payload\.lineItems\.map/g) || []).length, 0);
    assert.equal((controller.match(/Array\.isArray\(payload\.lineItems\)/g) || []).length, 0);
});
