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

    assert.ok(catalog.includes("FORBIDDEN: Object.freeze({"));\n    assert.ok(catalog.includes("colaborador Staff"));\n    assert.ok(catalog.includes("Dirección"));
    assert.ok(catalog.includes("ACCESS_DENIED: Object.freeze({"));\n    assert.ok(catalog.includes("valida también en backend"));
});

test("legacy cajas writer remains disabled independently of the canonical AEAT writer", async () => {
    const [config, cajas] = await Promise.all([
        source("internalConfig.js"),
        source("cajas.web.js"),
    ]);

    assert.match(config, /export const AEAT_TPV_FISCAL_WRITES_ENABLED = false;/);
    assert.match(config, /export const LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false;/);
    assert.match(cajas, /LEGACY_CAJAS_FISCAL_WRITES_ENABLED,/);

    const start = cajas.indexOf("async function _registerManualTransactionInternal(");
    const end = cajas.indexOf("\nexport const registerManualTransaction", start);
    assert.ok(start >= 0 && end > start);
    const writer = cajas.slice(start, end);
    const legacyGate = writer.indexOf("if (LEGACY_CAJAS_FISCAL_WRITES_ENABLED !== true)");
    const canonicalGate = writer.indexOf("if (AEAT_TPV_FISCAL_WRITES_ENABLED !== true)");
    assert.ok(legacyGate >= 0, "legacy writer must have its own fail-closed gate");
    assert.ok(canonicalGate > legacyGate, "legacy gate must be independent and precede the AEAT gate");
    assert.match(writer.slice(0, legacyGate), /requireStaffCollaboratorAccess/);
    assert.match(writer.slice(legacyGate, legacyGate + 600), /LEGACY_FISCAL_WRITES_DISABLED/);
    assert.ok(!writer.slice(0, legacyGate).includes("dalInsert("));
    assert.ok(!writer.slice(0, legacyGate).includes("_computeSignature("));

    const bookingStart = cajas.indexOf("export async function registerBookingPayment(");
    const bookingEnd = cajas.indexOf("\n// ===", bookingStart);
    assert.ok(bookingStart >= 0 && bookingEnd > bookingStart);
    const booking = cajas.slice(bookingStart, bookingEnd);
    assert.match(booking, /_registerManualTransactionInternal\(/);
});
