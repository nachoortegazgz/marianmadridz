import test from "node:test";
import assert from "node:assert/strict";
import {
    getWixCmsSourceProjectionFields,
    projectWixCmsSourceRecord,
} from "../exports/sharePointSourceProjection.js";

test("SSOT projection preserves source values and separates Wix identity metadata", () => {
    const created = new Date("2026-12-25T10:00:00.000Z");
    const updated = new Date("2026-12-25T10:01:00.000Z");
    const result = projectWixCmsSourceRecord("LibroAsientosContablesDetalle", {
        _id: "ledger-1",
        _owner: "wix-owner-id",
        _createdDate: created,
        _updatedDate: updated,
        _revision: 7,
        NIFDestinatario: "B12345678",
        recipientLegalName: "Proveedor SL",
        recipientAddress: "Calle Mayor 1, Zaragoza",
        amount: 121,
        pairToken: "booking-pair-correlation",
    });
    assert.deepEqual(result.payload, { amount: 121 });
    assert.deepEqual(result.sourceMetadata, {
        _createdDate: created,
        _updatedDate: updated,
        _revision: 7,
    });
    assert.deepEqual(result.privacyReview, {
        status: "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL",
        excludedFieldNames: [
            "NIFDestinatario", "recipientLegalName", "recipientAddress", "pairToken",
        ],
        policyVersion: "mmlast-data-minimization/1",
    });
    assert.equal(Object.hasOwn(result.payload, "_id"), false);
    assert.equal(Object.hasOwn(result.payload, "_owner"), false);
});

test("SSOT projection preserves nulls, numeric types and arrays", () => {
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
});

test("SSOT projection rejects AEAT communication and fiscal payload fields", () => {
    for (const field of ["payloadAEAT", "payloadFiscal", "estadoEnvioAEAT", "fechaEnvioAEAT", "csvAEAT"]) {
        assert.throws(
            () => projectWixCmsSourceRecord("LibroAsientosContablesDetalle", { [field]: { status: "queued" } }),
            (error) => error.code === "SHAREPOINT_SYNC_SOURCE_RESTRICTED_FIELD",
            field,
        );
    }
});

test("SSOT projection rejects restricted nested payment and credential keys", () => {
    for (const field of ["paymentToken", "accessToken", "cardNumber", "cvv"]) {
        assert.throws(
            () => projectWixCmsSourceRecord("TransaccionesTPV", {
                lineas: [{ sku: "SERVICE-1", [field]: "restricted" }],
            }),
            (error) => error.code === "SHAREPOINT_SYNC_PAYLOAD_RESTRICTED_FIELD",
            field,
        );
    }
});

test("SSOT projection rejects source fields absent from the reviewed schema map", () => {
    assert.throws(
        () => projectWixCmsSourceRecord("TransaccionesTPV", {
            _id: "tpv-2",
            customerEmail: "not-exported@example.invalid",
        }),
        (error) => error.code === "SHAREPOINT_SYNC_SOURCE_FIELD_UNMAPPED"
    );
});

test("SSOT projection omits staff identifiers while preserving labor time facts", () => {
    const result = projectWixCmsSourceRecord("RegistrosHorariosStaff", {
        _id: "labor-1",
        resourceId: "staff-resource-1",
        memberId: "member-1",
        employeeNumber: "EMP-001",
        staffName: "Private Staff",
        deviceIpAddress: "192.0.2.10",
        clockInAt: "2026-12-25T08:00:00.000Z",
        workedMinutes: 480,
        recordHash: "a".repeat(64),
    });
    assert.equal(result.payload.clockInAt, "2026-12-25T08:00:00.000Z");
    assert.equal(result.payload.workedMinutes, 480);
    assert.equal(result.payload.recordHash, "a".repeat(64));
    assert.deepEqual(result.privacyReview.excludedFieldNames, [
        "resourceId", "memberId", "employeeNumber", "staffName", "deviceIpAddress",
    ]);
    assert.equal(result.privacyReview.status, "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL");
});

test("SSOT projection fails closed when PII is nested in an opaque source object", () => {
    assert.throws(
        () => projectWixCmsSourceRecord("TransaccionesTPV", {
            _id: "tpv-nested-pii",
            lineas: [{ sku: "SERVICE-1", recipientAddress: "Calle Mayor 1" }],
        }),
        (error) => error.code === "SHAREPOINT_SYNC_PAYLOAD_PII_FIELD_REQUIRES_APPROVAL"
    );
});

test("SSOT projection fails closed for unmapped collections and returns a defensive field map", () => {
    assert.throws(
        () => projectWixCmsSourceRecord("AeatFiscalLedger", { _id: "fiscal-1" }),
        (error) => error.code === "SHAREPOINT_SYNC_SOURCE_PROJECTION_UNAVAILABLE"
    );
    const fields = getWixCmsSourceProjectionFields("TransaccionesTPV");
    assert.equal(fields.length, 20);
    assert.equal(fields.includes("pairToken"), false);
    assert.equal(fields.includes("NIFDestinatario"), false);
    fields.push("unreviewedCustomerData");
    assert.equal(getWixCmsSourceProjectionFields("TransaccionesTPV").includes("unreviewedCustomerData"), false);
    assert.deepEqual(getWixCmsSourceProjectionFields("Unknown"), []);
});
