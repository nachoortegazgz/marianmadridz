import test from "node:test";
import assert from "node:assert/strict";
import { assertBulkPatchAllowed } from "backend/dataAccessPolicy";
import { BUSINESS_COLLECTIONS, CONTROL_TYPE, OPERATIONAL_COLLECTIONS, PROJECTION_STATUS } from "backend/internalConfig";

const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;

test("bulk patch policy allows the current GCRA rate-limit CAS contract", () => {
    assert.doesNotThrow(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "payload", action: "SET_FIELD", value: {} },
        { fieldPath: "requestCount", action: "INCREMENT_FIELD", value: 1 },
        { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
        { fieldPath: "expiresAt", action: "SET_FIELD", value: new Date() },
    ], {
        controlType: { $eq: CONTROL_TYPE.RATE_LIMIT },
        version: { $eq: 4 },
    }));
});

test("bulk patch policy allows slot-lock CAS with version or legacy expiry", () => {
    assert.doesNotThrow(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "expiresAt", action: "SET_FIELD", value: new Date() },
        { fieldPath: "heartbeatAt", action: "SET_FIELD", value: new Date() },
        { fieldPath: "payload", action: "SET_FIELD", value: {} },
        { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
        { fieldPath: "serviceId", action: "SET_FIELD", value: "service" },
    ], {
        controlType: { $eq: CONTROL_TYPE.SLOT_LOCK },
        version: { $eq: 2 },
    }));
    assert.doesNotThrow(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "version", action: "SET_FIELD", value: 1 },
    ], {
        controlType: { $eq: CONTROL_TYPE.SLOT_LOCK },
        expiresAt: { $eq: new Date() },
    }));
});

test("bulk patch policy allows the current dual-reschedule journal CAS contract", () => {
    assert.doesNotThrow(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "payload", action: "SET_FIELD", value: {} },
        { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
        { fieldPath: "traceId", action: "SET_FIELD", value: "trace" },
    ], {
        controlType: { $eq: CONTROL_TYPE.SYSTEM_FLAG },
        version: { $eq: 7 },
    }));
});

test("bulk patch policy allows fenced WEBHOOK_CLAIM state transitions only", () => {
    assert.doesNotThrow(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "status", action: "SET_FIELD", value: "COMPLETED" },
        { fieldPath: "traceId", action: "SET_FIELD", value: "worker-token" },
        { fieldPath: "payload", action: "SET_FIELD", value: { completedAt: new Date() } },
        { fieldPath: "attempts", action: "SET_FIELD", value: 2 },
        { fieldPath: "expiresAt", action: "SET_FIELD", value: new Date() },
        { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
    ], {
        controlType: { $eq: CONTROL_TYPE.WEBHOOK_CLAIM },
        status: { $eq: "IN_PROGRESS" },
        traceId: { $eq: "worker-token" },
        version: { $eq: 3 },
    }));
});

test("bulk patch policy denies business, fiscal and append-only collections", () => {
    for (const target of ["CitasF2", "MovimientosCaja", "ControlOperativo"]) {
        if (target === "ControlOperativo") {
            assert.throws(() => assertBulkPatchAllowed(collection, [
                { fieldPath: "status", action: "SET_FIELD", value: "CLOSED" },
            ], {
                controlType: { $eq: CONTROL_TYPE.WEBHOOK_EVENT },
                version: { $eq: 1 },
            }), { code: "BULK_PATCH_POLICY_TYPE_DENIED" });
        } else {
            assert.throws(() => assertBulkPatchAllowed(target, [
                { fieldPath: "status", action: "SET_FIELD", value: "CLOSED" },
            ], {
                controlType: { $eq: CONTROL_TYPE.SYSTEM_FLAG },
                version: { $eq: 1 },
            }), { code: "BULK_PATCH_POLICY_COLLECTION_DENIED" });
        }
    }
});

test("bulk patch policy rejects unapproved fields, actions and missing CAS", () => {
    assert.throws(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "transactionId", action: "SET_FIELD", value: "overwrite" },
    ], {
        controlType: { $eq: CONTROL_TYPE.SYSTEM_FLAG },
        version: { $eq: 1 },
    }), { code: "BULK_PATCH_POLICY_FIELD_OR_ACTION_DENIED" });

    assert.throws(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "payload", action: "REMOVE_FIELD" },
    ], {
        controlType: { $eq: CONTROL_TYPE.SYSTEM_FLAG },
        version: { $eq: 1 },
    }), { code: "BULK_PATCH_POLICY_FIELD_OR_ACTION_DENIED" });

    assert.throws(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "payload", action: "SET_FIELD", value: {} },
    ], {
        controlType: { $eq: CONTROL_TYPE.SYSTEM_FLAG },
    }), { code: "BULK_PATCH_POLICY_CAS_CONDITION_INVALID" });

    assert.throws(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "payload", action: "SET_FIELD", value: {} },
    ], null), { code: "BULK_PATCH_POLICY_CONDITION_REQUIRED" });
});


test("bulk patch policy allows idempotency transaction CAS and rejects unconditioned writes", () => {
    assert.doesNotThrow(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "payload", action: "SET_FIELD", value: {} },
        { fieldPath: "heartbeatAt", action: "SET_FIELD", value: new Date() },
        { fieldPath: "expiresAt", action: "SET_FIELD", value: new Date() },
        { fieldPath: "attempts", action: "SET_FIELD", value: 2 },
        { fieldPath: "serviceId", action: "SET_FIELD", value: "service" },
        { fieldPath: "traceId", action: "SET_FIELD", value: "trace" },
        { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
        { fieldPath: "bookingId", action: "SET_FIELD", value: "booking" },
    ], {
        controlType: { $eq: CONTROL_TYPE.IDEMPOTENCY },
        version: { $eq: 1 },
    }));
    assert.doesNotThrow(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "payload", action: "SET_FIELD", value: {} },
        { fieldPath: "heartbeatAt", action: "SET_FIELD", value: new Date() },
        { fieldPath: "version", action: "SET_FIELD", value: 1 },
    ], {
        controlType: { $eq: CONTROL_TYPE.IDEMPOTENCY },
        heartbeatAt: { $eq: new Date() },
    }));

    assert.throws(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "payload", action: "SET_FIELD", value: {} },
    ], {
        controlType: { $eq: CONTROL_TYPE.IDEMPOTENCY },
    }), { code: "BULK_PATCH_POLICY_CAS_CONDITION_INVALID" });
});

test("MovimientosCaja allows only the pending-to-OK projection metadata CAS patch", () => {
    assert.doesNotThrow(() => assertBulkPatchAllowed(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
        { fieldPath: "projectionStatus", action: "SET_FIELD", value: PROJECTION_STATUS.OK },
    ], {
        _id: { $eq: "movement-1" },
        projectionStatus: { $eq: PROJECTION_STATUS.PENDIENTE },
    }));
    assert.throws(() => assertBulkPatchAllowed(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
        { fieldPath: "totalAmount", action: "SET_FIELD", value: 0 },
    ], {
        _id: { $eq: "movement-1" },
        projectionStatus: { $eq: PROJECTION_STATUS.PENDIENTE },
    }), { code: "MOVIMIENTOS_CAJA_PROJECTION_PATCH_DENIED" });
    assert.throws(() => assertBulkPatchAllowed(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
        { fieldPath: "projectionStatus", action: "SET_FIELD", value: PROJECTION_STATUS.OK },
    ], {
        _id: { $eq: "movement-1" },
        projectionStatus: { $eq: PROJECTION_STATUS.ERROR },
    }), { code: "MOVIMIENTOS_CAJA_PROJECTION_PATCH_DENIED" });
});
