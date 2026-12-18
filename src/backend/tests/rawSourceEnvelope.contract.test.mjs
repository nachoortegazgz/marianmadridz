import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildRawSourceEnvelope, buildRawSourceEventKey, serializeRawSourceEnvelope } from "../rawSource/rawEnvelope.js";

const here = dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(join(here, "../schemas/raw-source-envelope-1.0.0.schema.json"), "utf8"));
const validInput = (overrides = {}) => ({
  eventId: "native-event-1", eventType: "ORDER_TRANSACTION_UPDATED", sourceSystem: "WIX_ECOMMERCE",
  sourceDomain: "payments", sourceRecordId: "transaction-1", occurredAt: "2026-12-13T10:00:00Z",
  rawPayload: { amount: "12.3400", status: "PAID", nullable: null, nested: { ok: true } },
  environment: "synthetic-qa", ...overrides,
});

test("preserves raw payload reference, exact types, nulls and absent properties", () => {
  const rawPayload = validInput().rawPayload;
  const envelope = buildRawSourceEnvelope(validInput({ rawPayload }));
  assert.equal(envelope.rawPayload, rawPayload);
  assert.equal(envelope.rawPayload.amount, "12.3400");
  assert.equal(envelope.rawPayload.nullable, null);
  assert.equal(Object.hasOwn(envelope.rawPayload, "missing"), false);
  assert.equal(Object.isFrozen(envelope), true);
  assert.equal(Object.isFrozen(rawPayload), false, "freeze is intentionally shallow");
});
test("rejects arrays, class instances and non-JSON payload values", () => {
  assert.throws(() => buildRawSourceEnvelope(validInput({ rawPayload: [] })), /RAW_ENVELOPE_RAW_PAYLOAD_JSON_OBJECT_REQUIRED/);
  assert.throws(() => buildRawSourceEnvelope(validInput({ rawPayload: new Date() })), /RAW_ENVELOPE_RAW_PAYLOAD_JSON_OBJECT_REQUIRED/);
  assert.throws(() => buildRawSourceEnvelope(validInput({ rawPayload: { amount: undefined } })), /RAW_ENVELOPE_RAW_PAYLOAD_JSON_OBJECT_REQUIRED/);
  const circular = {}; circular.self = circular;
  assert.throws(() => buildRawSourceEnvelope(validInput({ rawPayload: circular })), /RAW_ENVELOPE_RAW_PAYLOAD_JSON_OBJECT_REQUIRED/);
});
test("canonical serialization is reproducible across producer key insertion orders", () => {
  const first = buildRawSourceEnvelope(validInput({
    rawPayload: { z: 3, nested: { beta: 2, alpha: 1 }, "2": "two", "10": "ten", amount: 12.34 },
  }));
  const second = buildRawSourceEnvelope(validInput({
    rawPayload: { amount: 12.34, "10": "ten", "2": "two", nested: { alpha: 1, beta: 2 }, z: 3 },
  }));
  const serializedFirst = serializeRawSourceEnvelope(first);
  const serializedSecond = serializeRawSourceEnvelope(second);
  assert.equal(serializedFirst, serializedSecond);
  assert.deepEqual(JSON.parse(serializedFirst), JSON.parse(serializedSecond));
  assert.equal(serializedFirst.endsWith("\n"), false);
  assert.equal(serializedFirst.charCodeAt(0) === 0xFEFF, false);
  assert.match(serializedFirst, /"10":"ten","2":"two"/);
});

test("canonical serialization preserves the sign of negative zero", () => {
  const envelope = buildRawSourceEnvelope(validInput({
    rawPayload: { amount: -0 },
  }));
  const serialized = serializeRawSourceEnvelope(envelope);
  assert.match(serialized, /"amount":-0/);
  const roundTripped = JSON.parse(serialized);
  assert.equal(Object.is(roundTripped.rawPayload.amount, -0), true);
});

test("validates identity, domain and environment without coercion", () => {
  assert.throws(() => buildRawSourceEnvelope({}), /RAW_ENVELOPE_EVENTID_REQUIRED/);
  assert.throws(() => buildRawSourceEnvelope(validInput({ sourceDomain: "unknown" })), /RAW_ENVELOPE_SOURCE_DOMAIN_INVALID/);
  assert.throws(() => buildRawSourceEnvelope(validInput({ environment: "live-ish" })), /RAW_ENVELOPE_ENVIRONMENT_INVALID/);
  assert.throws(() => buildRawSourceEnvelope(validInput({ eventType: "   " })), /RAW_ENVELOPE_EVENTTYPE_INVALID/);
});
test("validates optional field types", () => {
  assert.throws(() => buildRawSourceEnvelope(validInput({ relatedEventIds: "evt-1" })), /RAW_ENVELOPE_RELATED_EVENT_IDS_INVALID/);
  assert.throws(() => buildRawSourceEnvelope(validInput({ occurredAt: 123 })), /RAW_ENVELOPE_OCCURREDAT_INVALID/);
  assert.throws(() => buildRawSourceEnvelope(validInput({ occurredAt: "2026" })), /RAW_ENVELOPE_OCCURREDAT_INVALID/);
  assert.doesNotThrow(() => buildRawSourceEnvelope(validInput({ occurredAt: "2026-12-13T03:00:00Z" })));
  assert.throws(() => buildRawSourceEnvelope(validInput({ payloadContentType: "text/plain" })), /RAW_ENVELOPE_PAYLOAD_CONTENT_TYPE_INVALID/);
  assert.throws(() => buildRawSourceEnvelope(validInput({ sourceDocument: [] })), /RAW_ENVELOPE_SOURCE_DOCUMENT_INVALID/);
});
test("schema is stable Draft 2020-12 and aligned with helper enums", () => {
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.$id, "urn:marianmadrid:raw-source-envelope:1.0.0");
  assert.equal(schema.properties.rawPayload.type, "object");
  assert.deepEqual(schema.properties.sourceDomain.enum, ["bookings", "orders", "payments", "tpv", "cash", "invoices", "refunds", "inventory", "labor", "documents"]);
  assert.deepEqual(schema.properties.occurredAtSource.enum, [
    "source_event", "source_record_updated_at", "source_record_created_at",
  ]);
  for (const source of schema.properties.occurredAtSource.enum) {
    assert.equal(buildRawSourceEnvelope(validInput({ occurredAtSource: source })).occurredAtSource, source);
  }
  assert.throws(() => buildRawSourceEnvelope(validInput({ occurredAtSource: "worker_guess" })), /RAW_ENVELOPE_OCCURREDAT_SOURCE_INVALID/);
  assert.deepEqual(schema.properties.environment.enum, ["development", "synthetic-qa", "production"]);
  assert.deepEqual(schema.required, ["schemaVersion", "eventId", "sourceDomain", "occurredAt", "sourceSystem", "rawPayload"]);
});
test("event key is deterministic, delimiter-safe and revision-aware", () => {
  const a = buildRawSourceEventKey({ sourceSystem: "WIX|A", sourceDomain: "orders", eventId: "event", sourceRevision: "1" });
  const b = buildRawSourceEventKey({ sourceSystem: "WIX", sourceDomain: "A|orders", eventId: "event", sourceRevision: "1" });
  assert.equal(a, buildRawSourceEventKey({ sourceSystem: "WIX|A", sourceDomain: "orders", eventId: "event", sourceRevision: "1" }));
  assert.notEqual(a, b);
  assert.notEqual(a, buildRawSourceEventKey({ sourceSystem: "WIX|A", sourceDomain: "orders", eventId: "event", sourceRevision: "2" }));
});
test("event key rejects absent identity and non-string revision", () => {
  assert.throws(() => buildRawSourceEventKey({ sourceSystem: "WIX" }), /RAW_EVENT_KEY_COMPONENT_REQUIRED/);
  assert.throws(() => buildRawSourceEventKey({ sourceSystem: "WIX", sourceDomain: "orders", eventId: "e", sourceRevision: 7 }), /RAW_EVENT_KEY_REVISION_INVALID/);
});

test("canonical v1 core builds without optional event metadata", () => {
  const envelope = buildRawSourceEnvelope({
    eventId: "source-event-001",
    sourceDomain: "orders",
    occurredAt: "2026-12-13T10:00:00Z",
    sourceSystem: "WIX_STORES",
    rawPayload: { status: "PAID", amount: "12.3400" },
  });
  assert.deepEqual(Object.keys(envelope), [
    "schemaVersion", "eventId", "sourceDomain", "occurredAt", "sourceSystem", "rawPayload",
  ]);
  assert.equal(envelope.schemaVersion, "1.0.0");
  assert.throws(() => buildRawSourceEnvelope({
    eventId: "source-event-002", sourceDomain: "orders", sourceSystem: "WIX_STORES",
    rawPayload: {},
  }), /RAW_ENVELOPE_OCCURREDAT_REQUIRED/);
});

test("rejects unknown top-level fields and unsupported envelope schema versions", () => {
  assert.throws(() => buildRawSourceEnvelope(validInput({ unexpectedField: "must-not-be-dropped" })),
    /RAW_ENVELOPE_FIELD_NOT_ALLOWED/);
  assert.throws(() => buildRawSourceEnvelope(validInput({ schemaVersion: "2.0.0" })),
    /RAW_ENVELOPE_SCHEMA_VERSION_UNSUPPORTED/);
  assert.doesNotThrow(() => buildRawSourceEnvelope(validInput({ schemaVersion: "1.0.0" })));
});

test("validates and preserves source timestamp provenance", () => {
  const envelope = buildRawSourceEnvelope(validInput({ occurredAtSource: "source_event" }));
  assert.equal(envelope.occurredAtSource, "source_event");
  assert.throws(() => buildRawSourceEnvelope(validInput({ occurredAtSource: "worker_guess" })),
    /RAW_ENVELOPE_OCCURREDAT_SOURCE_INVALID/);
});
