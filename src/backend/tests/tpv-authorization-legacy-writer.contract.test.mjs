import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const backendRoot = new URL("../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, backendRoot), "utf8");
}

test("TPV maps backend authorization denials without requesting cash reconciliation", async () => {
    const controller = await source("../public/tpvPageController.js");
    const catalogStart = controller.indexOf("const ERROR_CATALOG = Object.freeze({");
    const envelopeStart = controller.indexOf("function errorEnvelope(", catalogStart);
    assert.ok(catalogStart >= 0 && envelopeStart > catalogStart);
    const catalog = controller.slice(catalogStart, envelopeStart);

    for (const code of ["AUTH_REQUIRED", "UNAUTHORIZED", "FORBIDDEN", "ACCESS_DENIED"]) {
        const entry = catalog.match(new RegExp(code + ": Object\\.freeze\\(\\{[\\s\\S]*?\\n    \\}\\),"));
        assert.ok(entry, `ERROR_CATALOG must define ${code}`);
        assert.match(entry[0], /requiresReconciliation: false/);
    }

    assert.ok(catalog.includes("FORBIDDEN: Object.freeze({"));
    assert.ok(catalog.includes("rol autorizado para operar la TPV"));
    assert.ok(catalog.includes("ROL MIEMBROS PROPIETARIO"));
    assert.ok(catalog.includes("ACCESS_DENIED: Object.freeze({"));
    assert.ok(catalog.includes("Wix no asigna"));
    assert.doesNotMatch(catalog, /solo acceso nativo configurado en Wix/i);
});

test("retired caja writer is absent; compatibility wrappers cannot create fiscal movements", async () => {
    const [config, cajas] = await Promise.all([
        source("internalConfig.js"),
        source("cajas.web.js"),
    ]);

    assert.match(config, /export const AEAT_TPV_FISCAL_WRITES_ENABLED = false;/);
    assert.match(config, /export const LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false;/);
    assert.match(cajas, /registerManualTransaction = webMethod\([\s\n]*Permissions\.SiteMember/);
    assert.match(cajas, /requireStaffCollaboratorAccess\(traceId\)/);
    assert.match(cajas, /LEGACY_FISCAL_WRITES_DISABLED/);
    assert.match(cajas, /export async function registerBookingPayment\(\.\.\.args\)/);
    for (const symbol of ["_registerManualTransactionInternal", "_computeSignature", "_generateVerificationQR", "_getLastMovement", "_assertPeriodNotClosed"]) {
        assert.doesNotMatch(cajas, new RegExp(symbol));
    }
    assert.match(cajas, /LEGACY_CAJAS_FISCAL_WRITES_ENABLED !== true/);
    assert.match(cajas, /AEAT_TPV_FISCAL_WRITES_ENABLED !== true/);
    assert.ok(cajas.indexOf("LEGACY_CAJAS_FISCAL_WRITES_ENABLED !== true") <
        cajas.indexOf("AEAT_TPV_FISCAL_WRITES_ENABLED !== true"));
});
