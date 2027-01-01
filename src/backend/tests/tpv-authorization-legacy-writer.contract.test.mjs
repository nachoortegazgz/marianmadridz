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
        const start = catalog.indexOf(code + ": Object.freeze({");
        const end = catalog.indexOf("\n    }),", start);
        assert.ok(start >= 0 && end > start, `ERROR_CATALOG must define ${code}`);
        assert.match(catalog.slice(start, end), /requiresReconciliation: false/);
    }

    assert.ok(catalog.includes("FORBIDDEN: Object.freeze({"));
    assert.ok(catalog.includes("Wix no ha podido validar la identidad necesaria para esta operación"));
    assert.ok(catalog.includes("Wix ha rechazado esta operación en el servidor"));
    for (const code of ["AUTH_REQUIRED", "UNAUTHORIZED", "FORBIDDEN", "ACCESS_DENIED"]) {
        const start = catalog.indexOf(code + ": Object.freeze({");
        const end = catalog.indexOf("\n    }),", start);
        const entry = catalog.slice(start, end);
        assert.doesNotMatch(entry, /rol TPV Staff\/Propietaria|rol Wix TPV Staff o Propietaria|colaborador con rol TPV de Bookings|Dirección/);
    }
    assert.ok(catalog.includes("ACCESS_DENIED: Object.freeze({"));
    assert.doesNotMatch(catalog, /solo acceso nativo configurado en Wix/i);
});

test("retired caja tombstones and dedicated flag are removed; active projections remain", async () => {
    const [config, cajas] = await Promise.all([
        source("internalConfig.js"),
        source("cajas.web.js"),
    ]);

    assert.match(config, /AEAT_TPV_FISCAL_WRITES_ENABLED: false/);
    assert.match(config, /AEAT_EXTERNAL_COMMUNICATIONS_ENABLED: false/);
    assert.doesNotMatch(config, /LEGACY_CAJAS_FISCAL_WRITES_ENABLED/);
    for (const symbol of [
        "registerManualTransaction",
        "registerBookingPayment",
        "_legacyFiscalWriterDisabled",
        "getMovimientoByBooking",
    ]) {
        assert.doesNotMatch(cajas, new RegExp(symbol));
    }
    assert.doesNotMatch(cajas, /LEGACY_FISCAL_WRITES_DISABLED|requireStaffCollaboratorAccess/);
    assert.doesNotMatch(cajas, /from ["']wix-web-module["']|suppressAuth\s*[:,=]|from ["']wix-data["']/);
    assert.match(cajas, /export async function updateCajaActualFromMovement/);
    assert.match(cajas, /export async function queueFiscalRecovery/);
    assert.match(cajas, /export async function verifyFiscalHashChainIntegrity/);
});
