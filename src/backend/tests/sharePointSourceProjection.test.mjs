import test from "node:test";
import assert from "node:assert/strict";
import {
    getWixCmsSourceProjectionFields,
    projectWixCmsSourceRecord,
} from "../exports/sharePointSourceProjection.js";

test("SSOT projection exposes only reviewed CMS fields and preserves nulls/types", () => {
    const result = projectWixCmsSourceRecord("TransaccionesTPV", {
        _id: "tpv-1",
        _createdDate: new Date("2026-12-25T10:00:00.000Z"),
        _updatedDate: new Date("2026-12-25T10:01:00.000Z"),
        totalVenta: 125.5,
        totalVentaMinor: 12550,
        medioPago: null,
        lineas: [{ sku: "SERVICE-1", quantity: 1 }],
        __sharePointSourceCollection: "TransaccionesTPV",
    });
    assert.equal(result.payload.totalVenta, 125.5);
    assert.equal(result.payload.totalVentaMinor, 12550);
    assert.equal(result.payload.medioPago, null);
    assert.deepEqual(result.payload.lineas, [{ sku: "SERVICE-1", quantity: 1 }]);
    assert.equal(result.sourceMetadata._createdDate.toISOString(), "2026-12-25T10:00:00.000Z");
    assert.equal(result.sourceMetadata._updatedDate.toISOString(), "2026-12-25T10:01:00.000Z");
    assert.equal(Object.hasOwn(result.payload, "_id"), false);
});

test("SSOT projection rejects a source field absent from the reviewed schema map", () => {
    assert.throws(
        () => projectWixCmsSourceRecord("TransaccionesTPV", {
            _id: "tpv-2",
            customerEmail: "not-exported@example.invalid",
        }),
        (error) => error.code === "SHAREPOINT_SYNC_SOURCE_FIELD_UNMAPPED"
    );
});

test("SSOT projection rejects sensitive nested keys instead of silently archiving them", () => {
    assert.throws(
        () => projectWixCmsSourceRecord("TransaccionesTPV", {
            _id: "tpv-3",
            lineas: [{ sku: "SERVICE-1", paymentToken: "secret" }],
        }),
        (error) => error.code === "SHAREPOINT_SYNC_PAYLOAD_SENSITIVE_FIELD"
    );
    assert.throws(
        () => projectWixCmsSourceRecord("LibroAsientosContablesDetalle", {
            _id: "ledger-1",
            pairToken: "not-for-export",
        }),
        (error) => error.code === "SHAREPOINT_SYNC_PAYLOAD_SENSITIVE_FIELD"
    );
});

test("SSOT projection fails closed for unmapped collections", () => {
    assert.throws(
        () => projectWixCmsSourceRecord("AeatFiscalLedger", { _id: "fiscal-1" }),
        (error) => error.code === "SHAREPOINT_SYNC_SOURCE_PROJECTION_UNAVAILABLE"
    );
    assert.equal(getWixCmsSourceProjectionFields("TransaccionesTPV").length, 23);
    assert.deepEqual(getWixCmsSourceProjectionFields("Unknown"), []);
});
