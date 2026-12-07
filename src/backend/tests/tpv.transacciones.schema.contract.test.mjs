import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { assertTransaccionesTPVRecord } from "../validation.js";
import { TPV_RUNTIME_POLICY } from "../internalConfig.js";

function transactionRecord(overrides = {}) {
    const timestamp = new Date("2026-12-06T10:00:00.000Z");
    return {
        _id: "a1b2c3d4-e5f6-4a7b-8c9d-0123456789ab",
        sessionId: "TPV-SESSION-20261206",
        operatorId: "wix-user:operator-001",
        operatorResourceId: null,
        traceId: "TPV:site:session",
        requestFingerprint: "a".repeat(64),
        lineas: [{
            tipoLinea: "SERVICIO",
            itemId: "service-001",
            cantidad: 1,
            precioUnitario: 50,
            subtotalNeto: 50,
            impuestosImporte: 10.5,
            totalLinea: 60.5
        }],
        subtotalNeto: 50,
        subtotalNetoMinor: 5000,
        impuestosTotal: 10.5,
        impuestosTotalMinor: 1050,
        totalVenta: 60.5,
        totalVentaMinor: 6050,
        status: "PENDING_PAYMENT",
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
        recordTimestamp: timestamp,
        createdAt: timestamp,
        requiresReconciliation: true,
        orderId: null,
        paymentSelection: [],
        currency: "EUR",
        medioPago: null,
        ...overrides
    };
}

test("TransaccionesTPV accepts null operatorResourceId for Wix USER operators", () => {
    assert.equal(assertTransaccionesTPVRecord(transactionRecord()), true);
});

test("TransaccionesTPV rejects malformed non-null operatorResourceId", () => {
    assert.throws(
        () => assertTransaccionesTPVRecord(transactionRecord({ operatorResourceId: "" })),
        /operatorResourceId must be null or non-empty TEXT/
    );
});

test("TransaccionesTPV rejects missing or empty required operatorId", () => {
    assert.throws(
        () => assertTransaccionesTPVRecord(transactionRecord({ operatorId: null })),
        /requires non-empty TEXT operatorId/
    );
    assert.throws(
        () => assertTransaccionesTPVRecord(transactionRecord({ operatorId: "  " })),
        /requires non-empty TEXT operatorId/
    );
});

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
