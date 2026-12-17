import { BUSINESS_COLLECTIONS } from "backend/internalConfig";
import { CONSISTENCY, getItem, insertItem, queryItems, wql } from "backend/dataAccess";
import { hashSHA256 } from "backend/securityEngine";
import { serializeRawSourceEnvelope } from "backend/rawSource/rawEnvelope";

const COLLECTION = BUSINESS_COLLECTIONS.RAW_SOURCE_OUTBOX;

function fail(code) {
    const error = new Error(code);
    error.code = code;
    return error;
}

function readEnvelope(record) {
    let envelope;
    try {
        envelope = JSON.parse(record?.serialized);
    } catch {
        throw fail("RAW_OUTBOX_SERIALIZED_ENVELOPE_INVALID");
    }
    if (!envelope || typeof envelope !== "object" || Array.isArray(envelope) ||
        typeof envelope.schemaVersion !== "string" || !envelope.schemaVersion.trim() ||
        !envelope.rawPayload || typeof envelope.rawPayload !== "object" ||
        Array.isArray(envelope.rawPayload)) {
        throw fail("RAW_OUTBOX_PHYSICAL_REQUIRED_FIELDS_MISSING");
    }
    return envelope;
}

function recordEnvelopePayload(record) {
    return readEnvelope(record).rawPayload;
}

function buildPhysicalFields(record, attempt, transportItemId, payloadHash) {
    const envelope = readEnvelope(record);
    const physical = {
        eventId: envelope.eventId,
        eventType: envelope.eventType || "RAW_EVENT",
        sourceModule: envelope.sourceSystem,
        sourceCollection: envelope.sourceCollection || "",
        sourceItemId: envelope.sourceRecordId || "",
        traceId: envelope.traceId || "",
        correlationId: envelope.correlationId || "",
        idempotencyKey: record.eventKey,
        schemaVersion: envelope.schemaVersion,
        payloadHash,
        // The CMS payload field is unencrypted. Keep only a non-sensitive pointer;
        // the complete source payload remains in the encrypted serialized field.
        payload: {
            storageField: "serialized",
            contentChecksum: record.contentChecksum,
        },
        contentChecksum: record.contentChecksum,
        deliveryStatus: record.status === "DELIVERED" ? "DELIVERED" : "PENDING",
        deliveryAttempts: Number.isSafeInteger(attempt) ? attempt : 0,
        nextAttemptAt: record.nextAttemptAt || null,
        deliveredAt: record.status === "DELIVERED" ? (record.deliveredAt || new Date()) : null,
        lastDeliveryError: record.lastDeliveryError || "",
        environment: record.environment,
        testRunId: envelope.testRunId || "",
    };
    if (Number.isSafeInteger(attempt) && attempt > 0) physical.attempt = attempt;
    if (typeof transportItemId === "string" && transportItemId.trim()) {
        physical.transportItemId = transportItemId.trim();
    }
    return physical;
}

/**
 * Wix CMS append-only outbox. The event reservation uses a deterministic _id
 * as its intended conflict point. Offline tests model insert-or-read behavior;
 * Wix Runtime duplicate-_id and read-back semantics remain a release gate.
 * Delivery receipts are separate immutable rows; the original event record
 * is never overwritten.
 *
 * The physical CMS collection has required fields shared by event and receipt
 * rows. Receipt-only fields (attempt and transportItemId) are omitted from
 * pending reservations and populated only on the immutable receipt row.
 * The complete rawPayload remains inside the encrypted serialized envelope;
 * the unencrypted CMS payload OBJECT contains only a checksum pointer.
 */
export function createRawSourceOutboxAdapter({
    getItemFn = getItem,
    insertItemFn = insertItem,
    queryItemsFn = queryItems,
    hashFn = hashSHA256,
} = {}) {
    async function read(id) {
        return getItemFn(COLLECTION, id, CONSISTENCY.STRONG);
    }

    async function insertOrRead(item, expected) {
        try {
            await insertItemFn(COLLECTION, item);
            return { created: true, item };
        } catch (error) {
            const existing = await read(item._id);
            if (!existing) throw error;
            if (existing.eventKey !== expected.eventKey ||
                existing.contentChecksum !== expected.contentChecksum) {
                throw fail("RAW_OUTBOX_IDEMPOTENCY_CONFLICT");
            }
            return { created: false, item: existing };
        }
    }

    return Object.freeze({
        async listPending({ limit = 25, offset = 0 } = {}) {
            const boundedLimit = Math.max(1, Math.min(100, Number.isSafeInteger(limit) ? limit : 25));
            const boundedOffset = Number.isSafeInteger(offset) && offset >= 0 ? offset : 0;
            const result = await queryItemsFn({
                dataCollectionId: COLLECTION,
                filter: wql.and(
                    wql.eq("recordType", "RAW_SOURCE_EVENT"),
                    wql.eq("status", "PENDING"),
                    wql.eq("environment", "synthetic-qa")
                ),
                sort: [{ fieldName: "createdAt", order: "ASC" }, { fieldName: "eventKey", order: "ASC" }],
                limit: boundedLimit,
                offset: boundedOffset,
                consistency: CONSISTENCY.STRONG,
            });
            const records = Array.isArray(result?.items) ? result.items : [];
            const pending = [];
            for (const record of records) {
                const digest = await hashFn(record.eventKey);
                const receipt = await read("raw_" + digest + "_delivered_1");
                if (receipt) {
                    if (receipt.recordType !== "RAW_SOURCE_DELIVERY_RECEIPT" ||
                        receipt.eventKey !== record.eventKey ||
                        receipt.contentChecksum !== record.contentChecksum ||
                        receipt.status !== "DELIVERED") {
                        throw fail("RAW_OUTBOX_DELIVERY_RECEIPT_CONFLICT");
                    }
                    continue;
                }
                const quarantineDigest = await hashFn([
                    record.eventKey,
                    "QUARANTINED",
                    "QUARANTINED",
                ].join("|"));
                const quarantine = await read("raw_" + quarantineDigest + "_recovery");
                if (quarantine) {
                    if (quarantine.recordType !== "RAW_SOURCE_EVENT" ||
                        quarantine.status !== "RECOVERY_EVENT" ||
                        quarantine.eventType !== "RAW_SOURCE_RECOVERY_QUARANTINED" ||
                        quarantine.correlationId !== record.eventKey ||
                        quarantine.environment !== record.environment) {
                        throw fail("RAW_OUTBOX_QUARANTINE_EVENT_CONFLICT");
                    }
                    continue;
                }
                pending.push(record);
            }
            return {
                items: pending,
                scannedCount: records.length,
                nextOffset: boundedOffset + records.length,
                hasMore: result?.hasNext === true,
            };
        },

        async reserveEvent(record) {
            if (!record || record.environment !== "synthetic-qa" || typeof record.eventKey !== "string" ||
                !/^[a-f0-9]{64}$/.test(record.contentChecksum || "")) {
                throw fail("RAW_OUTBOX_RESERVATION_INVALID");
            }
            const payloadHash = await hashFn(serializeRawSourceEnvelope(recordEnvelopePayload(record)));
            const physical = buildPhysicalFields(record, 0, null, payloadHash);
            const digest = await hashFn(record.eventKey);
            const item = {
                ...record,
                ...physical,
                _id: "raw_" + digest,
                recordType: "RAW_SOURCE_EVENT",
                status: "PENDING",
                deliveryStatus: "PENDING",
                deliveryAttempts: 0,
                occurredAt: new Date(record.occurredAt),
                createdAt: new Date(),
            };
            if (!Number.isFinite(item.occurredAt.getTime())) {
                throw fail("RAW_OUTBOX_OCCURRED_AT_INVALID");
            }
            return insertOrRead(item, record);
        },

        async appendRecoveryEvent({ record, recoveryRunId, phase, errorCode } = {}) {
            const phases = new Set([
                "ATTEMPT_STARTED",
                "DELIVERY_VERIFIED",
                "DELIVERY_FAILED",
                "DELIVERY_UNCERTAIN",
                "RECEIPT_UNCONFIRMED",
                "QUARANTINED",
            ]);
            if (!record || record.environment !== "synthetic-qa" ||
                typeof record.eventKey !== "string" || !record.eventKey ||
                !/^[a-f0-9]{64}$/.test(record.contentChecksum || "") ||
                typeof record.eventId !== "string" || !record.eventId ||
                typeof recoveryRunId !== "string" || !recoveryRunId.trim() ||
                recoveryRunId.length > 200 || !phases.has(phase)) {
                throw fail("RAW_OUTBOX_RECOVERY_EVENT_INVALID");
            }
            const safeErrorCode = typeof errorCode === "string" &&
                /^[A-Z0-9_]{1,100}$/.test(errorCode)
                ? errorCode
                : "";
            const rawPayload = {
                originalEventKey: record.eventKey,
                originalContentChecksum: record.contentChecksum,
                recoveryRunId: phase === "QUARANTINED" ? "QUARANTINE" : recoveryRunId,
                phase,
                errorCode: safeErrorCode,
            };
            const envelope = {
                schemaVersion: "1.0.0",
                eventId: record.eventId,
                eventType: "RAW_SOURCE_RECOVERY_" + phase,
                sourceSystem: "MARIANMADRIDZ_RECOVERY",
                sourceDomain: record.sourceDomain,
                occurredAt: new Date(record.occurredAt).toISOString(),
                traceId: phase === "QUARANTINED"
                    ? (record.traceId || "RAW_SOURCE_QUARANTINE")
                    : recoveryRunId,
                correlationId: record.eventKey,
                rawPayload,
            };
            const serialized = serializeRawSourceEnvelope(envelope);
            const contentChecksum = await hashFn(serialized);
            const payloadHash = await hashFn(serializeRawSourceEnvelope(rawPayload));
            const eventKey = await hashFn([
                record.eventKey,
                phase === "QUARANTINED" ? "QUARANTINED" : recoveryRunId,
                phase,
            ].join("|"));
            const auditRecord = {
                ...record,
                eventKey,
                contentChecksum,
                serialized,
                occurredAt: new Date(record.occurredAt),
                status: "RECOVERY_EVENT",
            };
            const physical = buildPhysicalFields(auditRecord, 0, null, payloadHash);
            const item = {
                ...auditRecord,
                ...physical,
                _id: "raw_" + eventKey + "_recovery",
                recordType: "RAW_SOURCE_EVENT",
                status: "RECOVERY_EVENT",
                deliveryStatus: phase,
                deliveryAttempts: 0,
                occurredAt: new Date(record.occurredAt),
                createdAt: new Date(),
            };
            return insertOrRead(item, { eventKey, contentChecksum });
        },

        /** Read-only, bounded list of recent immutable delivery receipts. */
        async listRecentDeliveredReceipts({ limit = 25 } = {}) {
            const boundedLimit = Math.max(1, Math.min(25, Number.isSafeInteger(limit) ? limit : 25));
            const result = await queryItemsFn({
                dataCollectionId: COLLECTION,
                filter: wql.and(
                    wql.eq("recordType", "RAW_SOURCE_DELIVERY_RECEIPT"),
                    wql.eq("status", "DELIVERED"),
                    wql.eq("environment", "synthetic-qa")
                ),
                sort: [{ fieldName: "deliveredAt", order: "DESC" }, { fieldName: "eventKey", order: "ASC" }],
                limit: boundedLimit,
                offset: 0,
                consistency: CONSISTENCY.STRONG,
            });
            return (Array.isArray(result?.items) ? result.items : []).map((receipt) => ({
                eventId: receipt.eventId || null,
                eventKey: receipt.eventKey || null,
                sourceDomain: receipt.sourceDomain || null,
                environment: receipt.environment || null,
                relativePath: receipt.relativePath || null,
                fileName: receipt.fileName || null,
                itemId: receipt.transportItemId || null,
                contentChecksum: receipt.contentChecksum || null,
                deliveredAt: receipt.deliveredAt || null,
            }));
        },

        async markDelivered(record) {
            const transportItemId = String(record?.transport?.itemId || "").trim();
            if (!transportItemId) throw fail("RAW_OUTBOX_TRANSPORT_ITEM_ID_REQUIRED");
            const payloadHash = await hashFn(serializeRawSourceEnvelope(recordEnvelopePayload(record)));
            const physical = buildPhysicalFields({ ...record, status: "DELIVERED" }, 1, transportItemId, payloadHash);
            const digest = await hashFn(record.eventKey);
            const item = {
                _id: "raw_" + digest + "_delivered_1",
                recordType: "RAW_SOURCE_DELIVERY_RECEIPT",
                eventKey: record.eventKey,
                eventId: record.eventId,
                sourceDomain: record.sourceDomain,
                environment: record.environment,
                occurredAt: new Date(record.occurredAt),
                relativePath: record.relativePath,
                fileName: record.fileName,
                contentChecksum: record.contentChecksum,
                serialized: record.serialized,
                status: "DELIVERED",
                deliveryStatus: "DELIVERED",
                deliveryAttempts: 1,
                deliveredAt: new Date(),
                createdAt: new Date(),
                ...physical,
                ...(record.transport?.webUrl ? { webUrl: record.transport.webUrl } : {}),
            };
            const result = await insertOrRead(item, record);
            if (!result.created && result.item.transportItemId !== item.transportItemId) {
                throw fail("RAW_OUTBOX_DELIVERY_RECEIPT_CONFLICT");
            }
            return result.item;
        },
    });
}
