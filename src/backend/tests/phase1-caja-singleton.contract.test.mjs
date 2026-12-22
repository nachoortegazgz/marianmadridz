import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const backendRoot = new URL("../", import.meta.url);
async function source(path) { return readFile(new URL(path, backendRoot), "utf8"); }

test("PHASE1-TPV-01 authorization errors explain native Wix roles and never request reconciliation", async () => {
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
    assert.match(catalog, /AUTH_REQUIRED:[\s\S]*?ROL MIEMBROS STAFF/);
    assert.match(catalog, /UNAUTHORIZED:[\s\S]*?ROL MIEMBROS STAFF/);
    assert.match(catalog, /FORBIDDEN:[\s\S]*?rol autorizado para operar la TPV/);
    assert.match(catalog, /ACCESS_DENIED:[\s\S]*?ROL MIEMBROS PROPIETARIO/);
    assert.doesNotMatch(catalog, /solo acceso nativo configurado en Wix/i);
});

test("PHASE1-TPV-02 legacy fiscal compatibility endpoints remain fail-closed", async () => {
    const [config, cajas] = await Promise.all([source("internalConfig.js"), source("cajas.web.js")]);
    assert.match(config, /export const LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false;/);
    assert.match(config, /export const AEAT_TPV_FISCAL_WRITES_ENABLED = false;/);
    assert.match(cajas, /registerManualTransaction = webMethod\([\s\n]*Permissions\.SiteMember/);
    assert.match(cajas, /export async function registerBookingPayment\(\.\.\.args\)/);
    assert.match(cajas, /LEGACY_FISCAL_WRITES_DISABLED/);
    assert.doesNotMatch(cajas, /_registerManualTransactionInternal|registerBookingPaymentInternal/);
    assert.doesNotMatch(cajas, /suppressAuth\s*[:,=]/);
    assert.doesNotMatch(cajas, /from\s+["']wix-data["']/);
});

test("PHASE1-CMS-01 Draft DAL explicitly rejects deletion of the CajaActual singleton", async () => {
    const [config, dal, hooks] = await Promise.all([
        source("internalConfig.js"), source("dataAccess.js"), source("data.js"),
    ]);
    assert.match(config, /CAJA_PRINCIPAL: "CAJA_PRINCIPAL"/);
    assert.match(dal, /CAJA_SINGLETON_DELETE_FORBIDDEN/);
    assert.match(dal, /BUSINESS_COLLECTIONS\.CAJA_ACTUAL/);
    assert.match(dal, /SINGLETONS\.CAJA_PRINCIPAL/);
    assert.match(hooks, /CAJA_SINGLETON_DELETE_FORBIDDEN/);
    assert.match(hooks, /authorizeCmsDraftHook\([\s\S]*?operation: "REMOVE"/);
    assert.match(hooks, /adminDraftUpdateItem|CajaActual_beforeUpdate/);
});
