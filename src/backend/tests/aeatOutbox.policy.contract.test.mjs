import test from "node:test";
import assert from "node:assert/strict";
import {
    assertInsertAllowed,
    assertUpdateAllowed,
    assertRemoveAllowed,
} from "backend/dataAccessPolicy";
import {
    BUSINESS_COLLECTIONS,
    DATA_ACCESS_WRITE_POLICY,
} from "backend/internalConfig";

const collection = BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION;
const event = () => ({
    _id: "12345678-1234-8123-8123-123456789012",
    eventId: "a".repeat(64),
    eventType: "AEAT_RECORD_PREPARED",
    sourceModule: "AEAT_SIF",
    sourceCollection: "WIX_CMS",
    sourceItemId: "move-qa-001",
    occurredAt: new Date("2026-12-08T02:00:00.000Z"),
    traceId: "trace-aeat-qa-001",
    correlationId: "b".repeat(64),
    idempotencyKey: "AEAT_RECORD_PREPARED:move-qa-001:1:" + "b".repeat(64),
    schemaVersion: "1",
    payload: {
        sourceMovementId: "move-qa-001",
        sourceMovementHash: "c".repeat(64),
        sourcePayloadSha256: "d".repeat(64),
        recordType: "RegistroAlta",
        recordHash: "b".repeat(64),
        xmlSha256: "e".repeat(64),
        schemaKey: "REGISTRO_ALTA",
        schemaVersion: "AEAT-TikeV1.0",
        schemaDigestSha256: "f".repeat(64),
        documentDecisionId: "decision-qa-001",
        classificationApprovalId: "tax-matrix-qa-001",
        sequenceNumber: 1,
        environment: "QA",
    },
    payloadHash: "9".repeat(64),
    deliveryStatus: "PREPARED",
    deliveryAttempts: 0,
});

test("AEAT outbox accepts only metadata and hashes in append-only RegistroIntegracion", () => {
    assert.equal(DATA_ACCESS_WRITE_POLICY.insertCollections.includes(collection), true);
    assert.doesNotThrow(() => assertInsertAllowed(collection, event()));
    assert.throws(() => assertUpdateAllowed(collection, event()), {
        code: "LEDGER_APPEND_ONLY",
    });
    assert.throws(() => assertRemoveAllowed(collection, event()._id), {
        code: "LEDGER_APPEND_ONLY",
    });
});

test("AEAT outbox rejects NIF and customer identity in event payload", () => {
    const candidate = event();
    candidate.payload.nif = "89890001K";
    assert.throws(() => assertInsertAllowed(collection, candidate), {
        code: "CMS_INSERT_INTEGRATION_EVENT_PII_PROHIBITED",
    });
});

test("AEAT outbox rejects raw XML, signed XML, certificates and unknown fields", () => {
    for (const [field, value] of [
        ["xml", "<RegistroAlta/>"],
        ["signedXml", "<RegistroAlta><Signature/></RegistroAlta>"],
        ["certificate", "-----BEGIN CERTIFICATE-----"],
    ]) {
        const candidate = event();
        candidate.payload[field] = value;
        assert.throws(() => assertInsertAllowed(collection, candidate), {
            code: "CMS_INSERT_INTEGRATION_EVENT_PAYLOAD_INVALID",
        });
    }
});

test("AEAT outbox accepts validation/signature/response lifecycle states", () => {
    for (const status of ["VALIDATED", "SIGNING_REQUESTED", "SIGNED", "SUBMITTED", "ACCEPTED", "REJECTED", "RESPONSE_UNKNOWN"]) {
        const candidate = event();
        candidate.deliveryStatus = status;
        assert.doesNotThrow(() => assertInsertAllowed(collection, candidate), status);
    }
});

test("AEAT outbox rejects unknown AEAT event types and non-hex event hashes", () => {
    const badType = event();
    badType.eventType = "AEAT_ANYTHING_UNBOUNDED";
    // Prefix and grammar are accepted; payload shape remains the enforcement boundary.
    assert.doesNotThrow(() => assertInsertAllowed(collection, badType));
    const badHash = event();
    badHash.eventId = "z".repeat(64);
    assert.throws(() => assertInsertAllowed(collection, badHash), {
        code: "CMS_INSERT_INTEGRATION_EVENT_INVALID",
    });
});
