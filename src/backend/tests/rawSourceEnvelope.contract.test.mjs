import test from "node:test";
import assert from "node:assert/strict";
import { buildRawSourceEnvelope, buildRawSourceEventKey } from "../rawSource/rawEnvelope.js";

const payload = Object.freeze({
    amount: "12.3400",
    status: "PAID",
    nullable: null,
    nested: { absentIsNotNull: true },
});

test("raw envelope preserves the source payload reference and exact values", () => {
    const envelope = buildRawSourceEnvelope({
        eventId: "native-event-1",
        eventType: "ORDER_TRANSACTION_UPDATED",
        sourceSystem: "WIX_ECOMMERCE",
        sourceDomain: "payments",
        sourceRecordId: "transaction-1",
        rawPayload: payload,
        environment: "synthetic-qa",
    });
    assert.equal(envelope.rawPayload, payload);
    assert.equal(envelope.rawPayload.amount, "12.3400");
    assert.equal(envelope.rawPayload.nullable, null);
    assert.equal(Object.hasOwn(envelope.rawPayload, "missing"), false);
    assert.equal(envelope.schemaVersion, "1.0.0");
});

test("raw envelope rejects missing identity and missing payload", () => {
    assert.throws(() => buildRawSourceEnvelope({}), /RAW_ENVELOPE_EVENTID_REQUIRED/);
    assert.throws(() => buildRawSourceEnvelope({
        eventId: "e", eventType: "t", sourceSystem: "s",
        sourceDomain: "d", sourceRecordId: "r", environment: "synthetic-qa",
    }), /RAW_ENVELOPE_RAW_PAYLOAD_REQUIRED/);
});

test("raw envelope does not coerce or infer source identity", () => {
    assert.throws(() => buildRawSourceEnvelope({
        eventId: "e", eventType: "t", sourceSystem: "s",
        sourceDomain: "d", sourceRecordId: "r", environment: "synthetic-qa",
        rawPayload: null,
    }), /RAW_ENVELOPE_RAW_PAYLOAD_OBJECT_REQUIRED/);
});

test("event key is deterministic and collision-safe for delimiters", () => {
    const a = buildRawSourceEventKey({
        sourceSystem: "WIX|A", sourceDomain: "orders",
        eventId: "event", sourceRevision: "1",
    });
    const b = buildRawSourceEventKey({
        sourceSystem: "WIX", sourceDomain: "A|orders",
        eventId: "event", sourceRevision: "1",
    });
    assert.equal(a, buildRawSourceEventKey({
        sourceSystem: "WIX|A", sourceDomain: "orders",
        eventId: "event", sourceRevision: "1",
    }));
    assert.notEqual(a, b);
});

test("event key rejects absent native event identity", () => {
    assert.throws(() => buildRawSourceEventKey({ sourceSystem: "WIX" }), /RAW_EVENT_KEY_COMPONENT_REQUIRED/);
});
