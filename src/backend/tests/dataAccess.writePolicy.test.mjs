import test from "node:test";
import assert from "node:assert/strict";
import {
    assertInsertAllowed,
    assertUpdateAllowed,
    assertSaveAllowed,
    assertRemoveAllowed,
} from "backend/dataAccessPolicy";
import { insertItem } from "backend/dataAccess";
import { assertTransaccionesTPVRecord } from "backend/validation";
import {
    BUSINESS_COLLECTIONS as C,
    OPERATIONAL_COLLECTIONS as O,
    CONTROL_TYPE as T,
    RECORD_TYPE,
    DATA_ACCESS_WRITE_POLICY,
    BOOKING_TYPE,
    CITAS_BOOKING_STATUS,
    CITAS_PAYMENT_STATUS,
} from "backend/internalConfig";

test("all CMS write-policy collection lists contain unique canonical strings", () => {
    for (const [policyName, collections] of Object.entries(DATA_ACCESS_WRITE_POLICY)) {
        if (!policyName.endsWith("Collections")) continue;
        assert.ok(Array.isArray(collections), `${policyName} must be an array`);
        assert.ok(
            collections.every((collection) => typeof collection === "string" && collection.trim().length > 0),
            `${policyName} must not contain undefined or empty collection IDs`
        );
        assert.equal(
            new Set(collections).size,
            collections.length,
            `${policyName} must not contain duplicate collection IDs`
        );
    }
});

test("dataAccess validates physical required fields before elevated CMS inserts", () => {
    assert.throws(() => insertItem(C.MOVIMIENTOS_CAJA, {}), /MovimientosCaja requires/);
    assert.throws(
        () => insertItem(C.HISTORICO_CIERRES_Z, {}),
        { code: "CMS_INSERT_COLLECTION_DENIED" }
    );
    assert.throws(() => insertItem(C.CITAS_F2, {
        bookingId: "e556070a-6d6a-402e-8422-11133033ea76",
        scheduleId: "e556070a-6d6a-402e-8422-11133033ea76",
        serviceId: "e556070a-6d6a-402e-8422-11133033ea76",
        resourceId: "e556070a-6d6a-402e-8422-11133033ea76",
        bookingType: Object.values(BOOKING_TYPE)[0],
        bookingStatus: Object.values(CITAS_BOOKING_STATUS)[0],
        paymentStatus: Object.values(CITAS_PAYMENT_STATUS)[0],
        slotEnd: new Date("2026-11-20T11:00:00.000Z"),
        totalAmount: 100,
        dateYmd: "2026-11-20",
        traceId: "trace-insert-contract",
    }), /slotStart/);
    assert.throws(() => insertItem(C.REGISTROS_HORARIOS_STAFF, {}), /RegistrosHorariosStaff requires/);
    assert.throws(() => insertItem(C.CONTROL_OPERATIVO, {
        controlType: T.ALERT,
        dedupeKey: "ALERT:missing-payload",
        traceId: "trace-missing-payload",
        payload: [],
    }), /payload OBJECT/);
});

test("retired custom inventory collections are excluded from the canonical CMS allowlist", () => {
    assert.equal(Object.hasOwn(C, "INVENTARIO_STOCK_VENTA"), false);
    assert.equal(Object.hasOwn(C, "MOVIMIENTOS_INVENTARIO"), false);
    for (const policyName of ["insertCollections", "updateCollections", "saveCollections", "removeCollections"]) {
        assert.equal(DATA_ACCESS_WRITE_POLICY[policyName].includes("InventarioStockVenta"), false);
        assert.equal(DATA_ACCESS_WRITE_POLICY[policyName].includes("MovimientosInventario"), false);
    }
    assert.equal(DATA_ACCESS_WRITE_POLICY.insertCollections.includes(C.HISTORICO_CIERRES_Z), false);
    assert.equal(DATA_ACCESS_WRITE_POLICY.insertCollections.includes(C.MAPA_STAFF), true);
    assert.equal(DATA_ACCESS_WRITE_POLICY.updateCollections.includes(C.MAPA_STAFF), true);
    assert.equal(DATA_ACCESS_WRITE_POLICY.removeCollections.includes(C.MAPA_STAFF), false);
});

test("insert policy allows only declared collections and canonical ControlOperativo types", () => {
    assert.doesNotThrow(() => assertInsertAllowed(O.CONTROL_OPERATIVO, {
        controlType: T.WEBHOOK_EVENT,
        eventId: "synthetic-event",
    }));
    assert.doesNotThrow(() => assertInsertAllowed(C.MOVIMIENTOS_CAJA, {
        _id: "synthetic-ledger-row",
        movementType: "COBRO",
    }));
    assert.doesNotThrow(() => assertInsertAllowed(C.CITAS_F2, {
        bookingId: "synthetic-booking",
        bookingStatus: "PENDING",
    }));
    assert.doesNotThrow(() => assertInsertAllowed(C.REGISTROS_HORARIOS_STAFF, {
        clockEventType: "ENTRADA",
        staffId: "synthetic-staff",
    }));
    assert.throws(() => assertInsertAllowed(C.CITAS_F2, {
        bookingStatus: "PENDING",
    }), { code: "CMS_INSERT_BOOKING_ID_REQUIRED" });
    assert.doesNotThrow(() => assertInsertAllowed(C.MAPA_STAFF, {
        recordType: RECORD_TYPE.STAFF,
        staffMemberId: "0114748d-2806-3928-9b97-ff0d09853759",
        resourceId: "e556070a-6d6a-402e-8422-11133033ea76",
        scheduleId: "06af20d4-1ec3-49fa-9075-f0691dfa7fd4",
        active: true,
    }));
    assert.doesNotThrow(() => assertInsertAllowed(C.MAPA_STAFF, {
        recordType: RECORD_TYPE.TERCERO,
        taxId: "X0000000X",
    }));
    assert.throws(() => assertInsertAllowed("UnknownCollection", {}), {
        code: "CMS_INSERT_COLLECTION_DENIED",
    });
    assert.throws(() => assertInsertAllowed(O.CONTROL_OPERATIVO, {
        controlType: "UNDECLARED",
    }), { code: "CMS_INSERT_CONTROL_TYPE_INVALID" });
    for (const controlType of ["TPV_TEST_RUN", "TPV_TEST_SESSION_LOCK"]) {
        assert.throws(() => assertInsertAllowed(O.CONTROL_OPERATIVO, {
            controlType,
            dedupeKey: controlType + ":retired",
            traceId: "trace-retired-" + controlType,
            payload: {},
        }), { code: "CMS_INSERT_CONTROL_TYPE_INVALID" });
    }
    assert.throws(() => assertUpdateAllowed(O.CONTROL_OPERATIVO, {
        _id: "qa-run-1",
        controlType: "TPV_TEST_RUN",
    }), { code: "CMS_UPDATE_CONTROL_TYPE_DENIED" });
    assert.throws(() => assertRemoveAllowed(O.CONTROL_OPERATIVO, "qa-run-1", "TPV_TEST_RUN"), {
        code: "CMS_DELETE_PROHIBITED",
    });

    assert.throws(() => assertInsertAllowed(O.CONTROL_OPERATIVO, {
        controlType: T.ALERT,
        updatedAt: new Date(),
    }), { code: "CMS_WRITE_NON_CANONICAL_CONTROL_FIELD" });
});

test("insert policy rejects unknown fiscal record types", () => {
    assert.throws(() => assertInsertAllowed(C.MAPA_STAFF, {
        recordType: "INVOICE_LEDGER",
    }), { code: "CMS_INSERT_MAPA_STAFF_RECORD_TYPE_INVALID" });
});

test("update policy keeps operational projections mutable and append-only ledgers immutable", () => {
    assert.doesNotThrow(() => assertUpdateAllowed(C.CAJA_ACTUAL, {
        _id: "cash-current",
        sequenceCounters: {},
    }));
    assert.doesNotThrow(() => assertUpdateAllowed(C.CITAS_F2, {
        _id: "projection-1",
        bookingId: "synthetic-booking",
        bookingStatus: "CONFIRMED",
    }));
    assert.throws(() => assertUpdateAllowed(C.CITAS_F2, {
        _id: "projection-1",
        bookingStatus: "CONFIRMED",
    }), { code: "CMS_UPDATE_BOOKING_ID_REQUIRED" });
    for (const collection of [
        C.MOVIMIENTOS_CAJA,
        C.LIBRO_ASIENTOS_CONTABLES_DETALLE,
        C.REGISTROS_HORARIOS_STAFF,
        C.HISTORICO_CIERRES_Z,
    ]) {
        assert.throws(() => assertUpdateAllowed(collection, {
            _id: "synthetic-ledger-row",
        }), { code: "LEDGER_APPEND_ONLY" });
    }
    assert.throws(() => assertUpdateAllowed(O.CONTROL_OPERATIVO, {
        controlType: T.SYSTEM_FLAG,
    }), { code: "CMS_UPDATE_ID_REQUIRED" });
});
test("removed CMS collections are absent from the canonical registry", () => {
    assert.equal(C.TPV_IDENTITIES, undefined);
    assert.equal(C.PAQUETES_GESTORIA, undefined);
});
test("MovimientosCaja permits current physical TPV events but remains append-only", () => {
    const item = {
        _id: "TPV_TEST_ROW",
        recordSource: "TPV_LEDGER",
        movementType: "TPV_PAYMENT",
        traceId: "TPV:site:session",
        sequenceNumber: 1,
        hash: "a".repeat(64),
    };
    assert.doesNotThrow(() => assertInsertAllowed(C.MOVIMIENTOS_CAJA, item));
    assert.throws(() => assertUpdateAllowed(C.MOVIMIENTOS_CAJA, item), {
        code: "LEDGER_APPEND_ONLY",
    });
    assert.throws(() => assertRemoveAllowed(C.MOVIMIENTOS_CAJA, item._id, undefined, item), {
        code: "LEDGER_APPEND_ONLY",
    });
});

test("TransaccionesTPV validates backend-priced records and permits validated edits", () => {
    const record = {
        _id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
        sessionId: "TPV-SESSION-20261125",
        orderId: null,
        lineas: [{
            tipoLinea: "PRODUCTO",
            itemId: "e556070a-6d6a-402e-8422-11133033ea76",
            cantidad: 1,
            precioUnitario: 10,
            subtotalNeto: 10,
            impuestosImporte: 2.1,
            totalLinea: 12.1,
        }],
        subtotalNeto: 10,
        subtotalNetoMinor: 1000,
        impuestosTotal: 2.1,
        impuestosTotalMinor: 210,
        totalVenta: 12.1,
        totalVentaMinor: 1210,
        medioPago: null,
        paymentSelection: [],
        operatorResourceId: "e556070a-6d6a-402e-8422-11133033ea76",
        operatorId: "0114748d-2806-3928-9b97-ff0d09853759",
        createdAt: new Date("2026-11-25T10:00:00.000Z"),
        status: "PENDING_PAYMENT",
        sourceType: "TPV",
        recordTimestamp: new Date("2026-11-25T10:00:00.000Z"),
        requiresReconciliation: true,
        draftOrderReason: "DRAFT_ORDER_API_UNAVAILABLE",
        requestFingerprint: "a".repeat(64),
        currency: "EUR",
        traceId: "tpv-sale-test",
    };
    assert.equal(assertTransaccionesTPVRecord(record), true);
    assert.doesNotThrow(() => assertInsertAllowed(C.TRANSACCIONES_TPV, record));
    assert.doesNotThrow(() => assertUpdateAllowed(C.TRANSACCIONES_TPV, record));
    assert.throws(() => assertRemoveAllowed(C.TRANSACCIONES_TPV, record._id, undefined, record), { code: "CMS_DELETE_PROHIBITED" });
    assert.doesNotThrow(() => assertUpdateAllowed(C.TRANSACCIONES_TPV, { ...record, status: "PAID" }));
    assert.throws(() => assertRemoveAllowed(C.TRANSACCIONES_TPV, record._id, undefined, { ...record, sourceType: "TPV" }), { code: "CMS_DELETE_PROHIBITED" });
    assert.doesNotThrow(() => assertTransaccionesTPVRecord({ ...record, status: "PAID" }));
    assert.doesNotThrow(() => assertTransaccionesTPVRecord({
        ...record,
        orderId: "e556070a-6d6a-402e-8422-11133033ea76",
        requiresReconciliation: true,
        draftOrderReason: "CASH_PAYMENT_WRITE_UNKNOWN",
    }));
    assert.throws(() => assertTransaccionesTPVRecord({
        ...record,
        status: "CONFIRMADA",
        requiresReconciliation: false,
    }), /state or metadata invalid/);
});

test("retired RawSourceOutbox remains excluded from canonical DAL writes", () => {
    for (const policyName of ["insertCollections", "updateCollections", "saveCollections", "removeCollections"]) {
        assert.equal(
            DATA_ACCESS_WRITE_POLICY[policyName].includes("RawSourceOutbox"),
            false,
            "the retired RawSourceOutbox must not be reintroduced into the DAL policy"
        );
    }
    assert.throws(
        () => assertInsertAllowed("RawSourceOutbox", {
            eventId: "a".repeat(64),
            traceId: "retired-outbox-regression-test",
            occurredAt: new Date("2026-12-28T08:00:00.000Z"),
            payload: { marker: "PRUEBA" },
        }),
        { code: "CMS_INSERT_COLLECTION_DENIED" }
    );
});

test("WEBHOOK_EVENT is neither mutable nor removable", () => {
    assert.throws(() => assertUpdateAllowed(O.CONTROL_OPERATIVO, {
        _id: "event-1",
        controlType: T.WEBHOOK_EVENT,
    }), { code: "CMS_UPDATE_CONTROL_TYPE_DENIED" });
    assert.throws(() => assertRemoveAllowed(O.CONTROL_OPERATIVO, "event-1", T.WEBHOOK_EVENT), {
        code: "CMS_DELETE_PROHIBITED",
    });
    assert.doesNotThrow(() => assertRemoveAllowed(O.CONTROL_OPERATIVO, "cache-1", T.DUAL_CACHE));
});

test("save policy is limited to DAYS_CACHE and identified CajaActual records", () => {
    assert.doesNotThrow(() => assertSaveAllowed(O.CONTROL_OPERATIVO, {
        _id: "days-cache-1",
        controlType: T.DAYS_CACHE,
        payload: {},
    }));
    assert.doesNotThrow(() => assertSaveAllowed(C.CAJA_ACTUAL, {
        _id: "cash-current",
        cashRegisterStatus: "CERRADA",
    }));
    assert.throws(() => assertSaveAllowed(C.CAJA_ACTUAL, {
        cashRegisterStatus: "CERRADA",
    }), { code: "CMS_SAVE_ID_REQUIRED" });
    assert.throws(() => assertSaveAllowed(C.CITAS_F2, {
        _id: "projection-1",
        bookingId: "booking-1",
    }), { code: "CMS_SAVE_COLLECTION_DENIED" });
    assert.throws(() => assertSaveAllowed(O.CONTROL_OPERATIVO, {
        _id: "event-1",
        controlType: T.WEBHOOK_EVENT,
    }), { code: "CMS_SAVE_CONTROL_TYPE_DENIED" });
});

test("physical deletion is prohibited for every collection", () => {
    for (const collection of Object.values(C).filter((value) => value !== C.CONTROL_OPERATIVO).concat(Object.values(O).filter((value) => value !== O.CONTROL_OPERATIVO))) {
        assert.throws(() => assertRemoveAllowed(collection, "existing-row", T.DUAL_CACHE), (error) =>
            ["CMS_DELETE_PROHIBITED", "LEDGER_APPEND_ONLY"].includes(error?.code)
        );
    }
    assert.throws(() => assertRemoveAllowed(O.CONTROL_OPERATIVO, "event-1", T.WEBHOOK_EVENT), {
        code: "CMS_DELETE_PROHIBITED",
    });

    for (const collection of [
        C.MOVIMIENTOS_CAJA,
        C.LIBRO_ASIENTOS_CONTABLES_DETALLE,
        C.REGISTROS_HORARIOS_STAFF,
        C.HISTORICO_CIERRES_Z,
    ]) {
        assert.throws(() => assertRemoveAllowed(collection, "synthetic-ledger-row"), {
            code: "LEDGER_APPEND_ONLY",
        });
    }
});
test("MapaStaff updates are limited to the canonical CONFIG_SISTEMA singleton", () => {
    assert.doesNotThrow(() => assertUpdateAllowed(C.MAPA_STAFF, {
        _id: "CONFIG_SISTEMA_FISCAL",
        recordType: RECORD_TYPE.CONFIG_SISTEMA,
    }));
    for (const recordType of [RECORD_TYPE.STAFF, RECORD_TYPE.TERCERO, RECORD_TYPE.GESTORIA]) {
        assert.throws(() => assertUpdateAllowed(C.MAPA_STAFF, {
            _id: "record-1",
            recordType,
        }), /DATA_ACCESS_ERROR/);
    }
    assert.throws(() => assertUpdateAllowed(C.MAPA_STAFF, {
        _id: "wrong-config-id",
        recordType: RECORD_TYPE.CONFIG_SISTEMA,
    }), /DATA_ACCESS_ERROR/);
});


import { assertControlOperativoPurgeAllowed } from "backend/dataAccessPolicy";
import { assertCitasF2Update } from "backend/validation";

test("PR1: historical terminal ALERT without expiresAt retires from valid CMS dates only", () => {
    const cutoff = new Date("2026-12-29T00:00:00.000Z");
    const base = {
        _id: "ALERT_PRUEBA_1",
        controlType: T.ALERT,
        status: "CLOSED",
    };
    assert.equal(assertControlOperativoPurgeAllowed(
        C.CONTROL_OPERATIVO, base._id,
        { ...base, _createdDate: new Date("2026-01-01T00:00:00.000Z") },
        { expectedControlType: T.ALERT, cutoff }
    ), true);
    for (const dates of [
        {},
        { _createdDate: "invalid-date" },
        { _updatedDate: "invalid-date", _createdDate: "invalid-date" },
    ]) {
        assert.throws(() => assertControlOperativoPurgeAllowed(
            C.CONTROL_OPERATIVO, base._id, { ...base, ...dates },
            { expectedControlType: T.ALERT, cutoff }
        ), { code: "CONTROL_OPERATIVO_PURGE_EXPIRY_INVALID" }, "legacy ALERT must reject missing or corrupt reference dates");
    }
    assert.throws(() => assertControlOperativoPurgeAllowed(
        C.CONTROL_OPERATIVO, base._id,
        { ...base, _createdDate: new Date("2026-12-30T00:00:00.000Z") },
        { expectedControlType: T.ALERT, cutoff }
    ), { code: "CONTROL_OPERATIVO_PURGE_RETIREMENT_NOT_OLD_ENOUGH" }, "recent legacy ALERT must not be purged");
});

test("PR1: expired expiresAt is purged at its deadline without a second retention window", () => {
    const now = new Date();
    const cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const expired = {
        _id: "ALERT_EXPIRED_AT_DEADLINE",
        controlType: T.ALERT,
        status: "CLOSED",
        expiresAt: new Date(now.getTime() - 1000),
        _createdDate: new Date(now.getTime() - 91 * 24 * 60 * 60 * 1000),
    };
    assert.equal(assertControlOperativoPurgeAllowed(
        C.CONTROL_OPERATIVO, expired._id, expired,
        { expectedControlType: T.ALERT, cutoff }
    ), true);
    const active = { ...expired, _id: "ALERT_NOT_EXPIRED", expiresAt: new Date(now.getTime() + 1000) };
    assert.throws(() => assertControlOperativoPurgeAllowed(
        C.CONTROL_OPERATIVO, active._id, active,
        { expectedControlType: T.ALERT, cutoff }
    ), { code: "CONTROL_OPERATIVO_PURGE_NOT_EXPIRED" });
});

test("PR1: CitasF2 partial update normalizes physical DATETIME fields and validates supplied enums", () => {
    const normalized = assertCitasF2Update({
        _id: "citas-f2-prueba",
        dateYmd: "2026-12-29",
        slotStart: "2026-12-29T10:00:00.000Z",
        slotEnd: new Date("2026-12-29T11:00:00.000Z"),
        bookingStatus: "CONFIRMED",
    });
    assert.ok(normalized.dateYmd instanceof Date);
    assert.equal(normalized.dateYmd.toISOString(), "2026-12-29T00:00:00.000Z");
    assert.ok(normalized.slotStart instanceof Date);
    assert.ok(normalized.slotEnd instanceof Date);
    assert.equal(normalized.paymentStatus, undefined);
    assert.throws(() => assertCitasF2Update({ slotStart: "not-a-date" }), /valid DATETIME slotStart/, "reject invalid slotStart");
    assert.throws(() => assertCitasF2Update({ dateYmd: "2026-02-30" }), /valid DATETIME dateYmd/, "reject impossible dateYmd");
    assert.throws(() => assertCitasF2Update({ bookingStatus: "NOT_A_STATUS" }), /bookingStatus invalido/, "reject invalid bookingStatus");
    assert.throws(() => assertCitasF2Update({ paymentStatus: "NOT_A_PAYMENT_STATUS" }), /paymentStatus invalido/, "reject invalid paymentStatus");
    assert.throws(() => assertCitasF2Update({ bookingType: "NOT_A_BOOKING_TYPE" }), /bookingType invalido/, "reject invalid bookingType");
});
