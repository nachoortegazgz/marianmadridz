import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { assertTransaccionesTPVRecord } from "../validation.js";
import { TPV_RUNTIME_POLICY } from "../internalConfig.js";
import { TransaccionesTPV_beforeInsert, TransaccionesTPV_beforeUpdate } from "../data.js";
import { wixDataMock } from "./loader.mjs";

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
    const timestampIndex = source.indexOf("const operationTimestamp = new Date();");
    const metadataIndex = source.indexOf("const recordMetadata = createTpvRecordMetadata");
    assert.ok(timestampIndex >= 0 && timestampIndex < metadataIndex,
        "sale writer must initialize one server timestamp before using it");
    assert.notEqual(metadataIndex, -1, "sale writer must create timestamp metadata");
    const paymentSelectionIndex = source.indexOf("const paymentSelection", metadataIndex);
    const recordIndex = source.indexOf("const record = {", paymentSelectionIndex);
    assert.ok(paymentSelectionIndex > metadataIndex && recordIndex > paymentSelectionIndex,
        "sale writer must prepare payment intents before the transaction record");
    assert.match(source.slice(paymentSelectionIndex, recordIndex),
        /createdDate:\s*operationTimestamp\.toISOString\(\)/,
        "payment intents must reuse the sale operation timestamp");
    assert.notEqual(recordIndex, -1, "sale writer record object must exist");
    assert.match(source.slice(timestampIndex, recordIndex),
        /createdDate:\s*operationTimestamp\.toISOString\(\)/,
        "payment intents must reuse the sale operation timestamp");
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

test("TransaccionesTPV keeps optional fiscal metadata backward compatible and validates supplied recipient", () => {
    const legacy = transactionRecord();
    assert.equal(TransaccionesTPV_beforeInsert(legacy).confirmedAt, undefined);
    assert.equal(legacy.fiscalRecipient, undefined);

    const enriched = transactionRecord({
        confirmedAt: "2026-12-11T05:30:00.000Z",
        fiscalRecipient: { taxId: "12345678Z", legalName: "Cliente de prueba" },
    });
    const normalized = TransaccionesTPV_beforeInsert(enriched);
    assert.ok(normalized.confirmedAt instanceof Date);
    assert.equal(normalized.confirmedAt.toISOString(), "2026-12-11T05:30:00.000Z");
    assert.deepEqual(normalized.fiscalRecipient, { taxId: "12345678Z", legalName: "Cliente de prueba" });

    assert.throws(() => TransaccionesTPV_beforeInsert(transactionRecord({
        fiscalRecipient: { taxId: "12345678A", legalName: "Cliente inválido" },
    })), /TPV_FISCAL_RECIPIENT_INVALID/);
});

test("TransaccionesTPV fiscalRecipient is immutable and confirmedAt can only be set once", async () => {
    wixDataMock._reset();
    const original = transactionRecord({
        fiscalRecipient: { taxId: "12345678Z", legalName: "Cliente de prueba" },
        confirmedAt: new Date("2026-12-11T05:30:00.000Z"),
    });
    wixDataMock._seed("TransaccionesTPV", [original]);
    await assert.rejects(
        () => TransaccionesTPV_beforeUpdate({
            ...original,
            fiscalRecipient: { taxId: "12345678Z", legalName: "Nombre alterado" },
        }),
        /TPV_TRANSACTION_IMMUTABLE_FIELD:fiscalRecipient/
    );
    await assert.rejects(
        () => TransaccionesTPV_beforeUpdate({
            ...original,
            confirmedAt: new Date("2026-12-11T05:31:00.000Z"),
        }),
        /TPV_CONFIRMED_AT_IMMUTABLE/
    );
});

test("TransaccionesTPV permits unreconciled draft intents without a Wix order", () => {
    for (const status of ["DRAFT", "PENDING_PAYMENT"]) {
        assert.equal(
            assertTransaccionesTPVRecord(transactionRecord({
                status,
                orderId: null,
                requiresReconciliation: false,
            })),
            true,
            status + " draft intent must not require reconciliation before order creation"
        );
    }
});

test("TransaccionesTPV still requires reconciliation for null-order non-draft states", () => {
    assert.throws(
        () => assertTransaccionesTPVRecord(transactionRecord({
            status: "CONFIRMADA",
            orderId: null,
            requiresReconciliation: false,
        })),
        /state or metadata invalid/
    );
});
