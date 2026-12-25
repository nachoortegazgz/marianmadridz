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
        __sharePointSourceCollection: "TransaccionesTPV",
    });
    assert.equal(result.payload.totalVenta, 125.5);
    assert.equal(result.payload.totalVentaMinor, 12550);
    assert.equal(result.payload.medioPago, null);
    assert.equal(Object.hasOwn(result.payload, "lineas"), false);
});

test("SSOT projection excludes AEAT communication and fiscal payload fields pending approval", () => {
    for (const field of ["payloadAEAT", "payloadFiscal", "estadoEnvioAEAT", "fechaEnvioAEAT", "csvAEAT"]) {
        const result = projectWixCmsSourceRecord("LibroAsientosContablesDetalle", { [field]: { status: "queued" } });
        assert.equal(Object.hasOwn(result.payload, field), false, field);
        assert.ok(result.privacyReview.excludedFieldNames.includes(field), field);
        assert.equal(result.privacyReview.status, "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL", field);
    }
});

test("SSOT projection rejects restricted nested payment and credential keys", () => {
    for (const field of ["paymentToken", "accessToken", "cardNumber", "cvv"]) {
        assert.throws(
            () => projectWixCmsSourceRecord("MovimientosCaja", {
                cashDenominationBreakdown: [{ denomination: "10", [field]: "restricted" }],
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

test("SSOT projection blocks all labor records until employee access ACL is approved", () => {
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
    assert.deepEqual(result.payload, {});
    assert.ok(result.privacyReview.excludedFieldNames.includes("clockInAt"));
    assert.ok(result.privacyReview.excludedFieldNames.includes("workedMinutes"));
    assert.equal(result.privacyReview.status, "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL");
});

test("CMS projections omit all known personal, fiscal, signature and correlation fields", () => {
    const cases = [
        ["TransaccionesTPV", { totalVenta: 50, operatorId: "staff-1" }],
        ["LibroAsientosContablesDetalle", { amount: 50, pairToken: "secret-pair", NIFDestinatario: "B12345678", recipientLegalName: "Private SL", digitalSignature: "sig", payloadAEAT: { status: "queued" } }],
        ["RegistrosHorariosStaff", { clockInAt: "2026-12-25T08:00:00.000Z", staffName: "Private", employeeNumber: "E-1", signature: "signed", deviceIpAddress: "192.0.2.1" }],
        ["MovimientosCaja", { amount: 50, NIFDestinatario: "B12345678", recipientLegalName: "Private SL", digitalSignature: "sig", payloadAEAT: { status: "queued" } }],
        ["HistoricoCierresZ", { totalCash: 50, snapshotJSON: { recipientLegalName: "Private SL" }, closingSignature: "sig", memberId: "member-1" }],
    ];
    for (const [collection, record] of cases) {
        const result = projectWixCmsSourceRecord(collection, record);
        assert.equal(JSON.stringify(result.payload).includes("Private"), false, collection);
        assert.equal(JSON.stringify(result.payload).includes("B12345678"), false, collection);
        assert.equal(JSON.stringify(result.payload).includes("sig"), false, collection);
        assert.equal(JSON.stringify(result.payload).includes("queued"), false, collection);
        assert.ok(result.privacyReview.excludedFieldNames.length > 0, collection);
    }
});

test("CMS nested PII and correlation keys fail closed case-insensitively", () => {
    for (const key of ["recipientAddress", "NIFDestinatario", "pairToken", "signature", "staffName", "deviceIpAddress", "EMAIL"]) {
        assert.throws(
            () => projectWixCmsSourceRecord("MovimientosCaja", {
                cashDenominationBreakdown: [{ denomination: "10", [key]: "restricted" }],
            }),
            (error) => error.code === "SHAREPOINT_SYNC_PAYLOAD_PII_FIELD_REQUIRES_APPROVAL" ||
                error.code === "SHAREPOINT_SYNC_PAYLOAD_RESTRICTED_FIELD",
            key,
        );
    }
});

test("SSOT projection fails closed when PII is nested in an opaque source object", () => {
    assert.throws(
        () => projectWixCmsSourceRecord("MovimientosCaja", {
            _id: "cash-nested-pii",
            cashDenominationBreakdown: [{ denomination: "10", recipientAddress: "Calle Mayor 1" }],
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
    assert.equal(fields.length, 14);
    assert.equal(fields.includes("pairToken"), false);
    assert.equal(fields.includes("lineas"), false);
    assert.equal(fields.includes("NIFDestinatario"), false);
    fields.push("unreviewedCustomerData");
    assert.equal(getWixCmsSourceProjectionFields("TransaccionesTPV").includes("unreviewedCustomerData"), false);
    assert.deepEqual(getWixCmsSourceProjectionFields("Unknown"), []);
});
