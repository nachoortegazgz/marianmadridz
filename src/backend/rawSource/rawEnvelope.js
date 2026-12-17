/**
 * Raw-source envelope v1. Pure contract helper; no projection, normalization,
 * calculation, cloning, hashing, network calls or I/O.
 */
const REQUIRED_TEXT = ["eventId", "sourceSystem", "sourceDomain"];
const SOURCE_DOMAINS = new Set(["bookings", "orders", "payments", "tpv", "cash", "invoices", "refunds", "inventory", "labor", "documents"]);
const ENVIRONMENTS = new Set(["development", "synthetic-qa", "production"]);
const OCCURRED_AT_SOURCES = new Set(["source_event", "source_record_updated_at", "source_record_created_at"]);
const OPTIONAL_TEXT = ["eventType", "sourceRecordId", "sourceCollection", "sourceRevision", "timeZone", "correlationId", "integrationId", "deliveryEventId", "traceId", "testRunId", "occurredAtSource"];
const INPUT_FIELDS = new Set([
  "schemaVersion", "eventId", "eventType", "sourceSystem", "sourceDomain",
  "sourceRecordId", "sourceCollection", "sourceRevision", "occurredAt",
  "recordedAt", "exportedAt", "timeZone", "payloadContentType", "rawPayload",
  "sourceDocument", "relatedEventIds", "correlationId", "environment",
  "integrationId", "deliveryEventId", "traceId", "testRunId", "occurredAtSource",
]);

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function isPlainRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function isJsonValue(value, seen = new Set()) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object" || seen.has(value)) return false;
  if (!Array.isArray(value) && !isPlainRecord(value)) return false;
  seen.add(value);
  const valid = Array.isArray(value)
    ? value.every((item) => isJsonValue(item, seen))
    : Object.keys(value).every((key) => isJsonValue(value[key], seen));
  seen.delete(value);
  return valid;
}
function validateOptionalFields(input) {
  for (const field of OPTIONAL_TEXT) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    if (typeof input[field] !== "string" ||
        (["eventType", "sourceRecordId"].includes(field) && !hasText(input[field]))) {
      throw new TypeError("RAW_ENVELOPE_" + field.toUpperCase() + "_INVALID");
    }
  }
  if (!Object.prototype.hasOwnProperty.call(input, "occurredAt")) {
    throw new TypeError("RAW_ENVELOPE_OCCURREDAT_REQUIRED");
  }
  for (const field of ["occurredAt", "recordedAt", "exportedAt"]) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    const value = input[field];
    const nullable = field !== "occurredAt";
    if (!(nullable && value === null) &&
        (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || Number.isNaN(Date.parse(value)))) {
      throw new TypeError("RAW_ENVELOPE_" + field.toUpperCase() + "_INVALID");
    }
  }
  if (Object.prototype.hasOwnProperty.call(input, "environment") &&
      (typeof input.environment !== "string" || !ENVIRONMENTS.has(input.environment))) {
    throw new TypeError("RAW_ENVELOPE_ENVIRONMENT_INVALID");
  }
  if (Object.prototype.hasOwnProperty.call(input, "occurredAtSource") &&
      !OCCURRED_AT_SOURCES.has(input.occurredAtSource)) {
    throw new TypeError("RAW_ENVELOPE_OCCURREDAT_SOURCE_INVALID");
  }
  if (Object.prototype.hasOwnProperty.call(input, "payloadContentType") && input.payloadContentType !== "application/json") {
    throw new TypeError("RAW_ENVELOPE_PAYLOAD_CONTENT_TYPE_INVALID");
  }
  if (Object.prototype.hasOwnProperty.call(input, "sourceDocument") && input.sourceDocument !== null && !isPlainRecord(input.sourceDocument)) {
    throw new TypeError("RAW_ENVELOPE_SOURCE_DOCUMENT_INVALID");
  }
  if (Object.prototype.hasOwnProperty.call(input, "relatedEventIds") &&
      (!Array.isArray(input.relatedEventIds) || !input.relatedEventIds.every((value) => typeof value === "string"))) {
    throw new TypeError("RAW_ENVELOPE_RELATED_EVENT_IDS_INVALID");
  }
}
/** Canonical JSON bytes: UTF-8, no BOM, no trailing newline.
 * Object keys are sorted by UTF-16 code-unit order at every depth; array order
 * is preserved. Numbers use ECMAScript JSON.stringify finite-number formatting,
 * except -0 is emitted as -0 to preserve its sign. Strings/null/booleans use JSON
 * escaping; unsupported/cyclic values are rejected.
 */
function canonicalJson(value, seen = new Set()) {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("RAW_ENVELOPE_SERIALIZATION_NUMBER_INVALID");
    return Object.is(value, -0) ? "-0" : JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) throw new TypeError("RAW_ENVELOPE_SERIALIZATION_CYCLE");
    seen.add(value);
    const parts = [];
    for (let index = 0; index < value.length; index++) {
      if (!Object.prototype.hasOwnProperty.call(value, index)) {
        throw new TypeError("RAW_ENVELOPE_SERIALIZATION_ARRAY_HOLE");
      }
      parts.push(canonicalJson(value[index], seen));
    }
    seen.delete(value);
    return "[" + parts.join(",") + "]";
  }
  if (isPlainRecord(value)) {
    if (seen.has(value)) throw new TypeError("RAW_ENVELOPE_SERIALIZATION_CYCLE");
    seen.add(value);
    const parts = Object.keys(value).sort().map((key) =>
      JSON.stringify(key) + ":" + canonicalJson(value[key], seen)
    );
    seen.delete(value);
    return "{" + parts.join(",") + "}";
  }
  throw new TypeError("RAW_ENVELOPE_SERIALIZATION_VALUE_UNSUPPORTED");
}

export function serializeRawSourceEnvelope(envelope) {
  if (!isPlainRecord(envelope)) throw new TypeError("RAW_ENVELOPE_SERIALIZATION_INPUT_INVALID");
  return canonicalJson(envelope);
}

export function buildRawSourceEnvelope(input) {
  if (!isPlainRecord(input)) throw new TypeError("RAW_ENVELOPE_INPUT_REQUIRED");
  for (const field of Object.keys(input)) {
    if (!INPUT_FIELDS.has(field)) throw new TypeError("RAW_ENVELOPE_FIELD_NOT_ALLOWED");
  }
  if (Object.prototype.hasOwnProperty.call(input, "schemaVersion") && input.schemaVersion !== "1.0.0") {
    throw new TypeError("RAW_ENVELOPE_SCHEMA_VERSION_UNSUPPORTED");
  }
  for (const field of REQUIRED_TEXT) {
    if (!hasText(input[field])) throw new TypeError("RAW_ENVELOPE_" + field.toUpperCase() + "_REQUIRED");
  }
  if (!SOURCE_DOMAINS.has(input.sourceDomain)) throw new TypeError("RAW_ENVELOPE_SOURCE_DOMAIN_INVALID");
  if (!Object.prototype.hasOwnProperty.call(input, "rawPayload")) throw new TypeError("RAW_ENVELOPE_RAW_PAYLOAD_REQUIRED");
  if (!isPlainRecord(input.rawPayload) || !isJsonValue(input.rawPayload)) {
    throw new TypeError("RAW_ENVELOPE_RAW_PAYLOAD_JSON_OBJECT_REQUIRED");
  }
  validateOptionalFields(input);
  const envelope = {
    schemaVersion: "1.0.0",
    eventId: input.eventId,
    sourceDomain: input.sourceDomain,
    occurredAt: input.occurredAt,
    sourceSystem: input.sourceSystem,
    rawPayload: input.rawPayload,
  };
  const optionalFields = ["eventType", "sourceRecordId", "sourceCollection", "sourceRevision", "recordedAt", "exportedAt", "timeZone", "payloadContentType", "sourceDocument", "relatedEventIds", "environment", "correlationId", "integrationId", "deliveryEventId", "traceId", "testRunId", "occurredAtSource"];
  for (const field of optionalFields) {
    if (Object.prototype.hasOwnProperty.call(input, field)) envelope[field] = input[field];
  }
  return Object.freeze(envelope);
}
/** Length-prefixed technical key; not a native Wix event identifier. */
export function buildRawSourceEventKey({ sourceSystem, sourceDomain, eventId, sourceRevision = "" } = {}) {
  const required = [sourceSystem, sourceDomain, eventId];
  if (required.some((part) => !hasText(part))) throw new TypeError("RAW_EVENT_KEY_COMPONENT_REQUIRED");
  if (typeof sourceRevision !== "string") throw new TypeError("RAW_EVENT_KEY_REVISION_INVALID");
  return [...required, sourceRevision].map((part) => part.length + ":" + part).join("|");
}
