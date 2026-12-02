import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("TransaccionesTPV writer supplies every required CMS business field", async () => {
    const source = await readFile(new URL("../tpv/tpvVentas.web.js", import.meta.url), "utf8");
    const metadataIndex = source.indexOf("const recordMetadata = createTpvRecordMetadata");
    assert.notEqual(metadataIndex, -1, "sale writer must create timestamp metadata");
    const recordIndex = source.indexOf("const record = {", metadataIndex);
    assert.notEqual(recordIndex, -1, "sale writer record object must exist");
    const endIndex = source.indexOf("\n                };", recordIndex);
    assert.notEqual(endIndex, -1, "sale writer record object must close");
    const block = source.slice(recordIndex, endIndex);

    const keys = new Set(
        [...block.matchAll(/^\s{20}([A-Za-z_$][\w$]*)(?:\s*:|,)/gm)].map((entry) => entry[1])
    );
    const requiredFields = [
        "sessionId", "lineas", "subtotalNeto", "subtotalNetoMinor",
        "impuestosTotal", "impuestosTotalMinor", "totalVenta", "totalVentaMinor",
        "paymentSelection", "operatorId", "createdAt", "status", "sourceType",
        "requiresReconciliation", "requestFingerprint", "currency", "traceId",
    ];

    assert.deepEqual(
        requiredFields.filter((field) => !keys.has(field)),
        [],
        "the sale intent must populate every required TransaccionesTPV field"
    );
    assert.ok(keys.has("operatorResourceId"), "operatorResourceId must remain explicitly represented");
    assert.match(block, /createdAt:\s*recordMetadata\.recordTimestamp/);
    assert.match(block, /subtotalNetoMinor:\s*toMinorUnits\(validated\.subtotalNeto,\s*"SALE_SUBTOTAL"\)/);
});
