/**
 * Raw-source envelope v1.
 *
 * Pure contract helper only: no Wix APIs, CMS writes, network calls or hashing.
 * The caller must pass the original source payload without projection.
 */
const REQUIRED_TEXT = [
    "eventId",
    "eventType",
    "sourceSystem",
    "sourceDomain",
    "sourceRecordId",
    "environment",
];

function hasText(value) {
    return typeof value === "string" && value.trim().length > 0;
}

export function buildRawSourceEnvelope(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("RAW_ENVELOPE_INPUT_REQUIRED");
    }

    for (const field of REQUIRED_TEXT) {
        if (!hasText(input[field])) {
            throw new TypeError(`RAW_ENVELOPE_${field.toUpperCase()}_REQUIRED`);
        }
    }

    if (!Object.prototype.hasOwnProperty.call(input, "rawPayload")) {
        throw new TypeError("RAW_ENVELOPE_RAW_PAYLOAD_REQUIRED");
    }
    if (!input.rawPayload || typeof input.rawPayload !== "object") {
        throw new TypeError("RAW_ENVELOPE_RAW_PAYLOAD_OBJECT_REQUIRED");
    }

    const envelope = {
        schemaVersion: "1.0.0",
        eventId: input.eventId,
        eventType: input.eventType,
        sourceSystem: input.sourceSystem,
        sourceDomain: input.sourceDomain,
        sourceRecordId: input.sourceRecordId,
        rawPayload: input.rawPayload,
        environment: input.environment,
    };

    const optionalFields = [
        "sourceCollection",
        "sourceRevision",
        "occurredAt",
        "recordedAt",
        "exportedAt",
        "timeZone",
        "payloadContentType",
        "sourceDocument",
        "relatedEventIds",
        "correlationId",
        "integrationId",
        "deliveryEventId",
    ];

    for (const field of optionalFields) {
        if (Object.prototype.hasOwnProperty.call(input, field)) {
            envelope[field] = input[field];
        }
    }

    return Object.freeze(envelope);
}

/**
 * Stable transport identity. This is a technical key, not a native Wix event ID.
 * Components are length-prefixed to avoid delimiter collisions.
 */
export function buildRawSourceEventKey({ sourceSystem, sourceDomain, eventId, sourceRevision = "" } = {}) {
    const parts = [sourceSystem, sourceDomain, eventId, sourceRevision];
    if (parts.slice(0, 3).some((part) => !hasText(part))) {
        throw new TypeError("RAW_EVENT_KEY_COMPONENT_REQUIRED");
    }
    if (typeof sourceRevision !== "string") {
        throw new TypeError("RAW_EVENT_KEY_REVISION_INVALID");
    }
    return parts.map((part) => {
        const value = String(part);
        return `${value.length}:${value}`;
    }).join("|");
}
