import { BUSINESS_COLLECTIONS } from "backend/internalConfig";
import { CONSISTENCY, getItem, insertItem, queryItems, wql } from "backend/dataAccess";
import { hashSHA256 } from "backend/securityEngine";

const COLLECTION = BUSINESS_COLLECTIONS.RAW_SOURCE_OUTBOX;

function fail(code) {
    const error = new Error(code);
    error.code = code;
    return error;
}

/**
 * Wix CMS append-only outbox. The event reservation uses a deterministic _id,
 * so only one concurrent insert can own the event. Delivery receipts are
 * separate immutable rows; the original event record is never overwritten.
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
        async listPending({ limit = 25 } = {}) {
            const boundedLimit = Math.max(1, Math.min(100, Number.isSafeInteger(limit) ? limit : 25));
            const result = await queryItemsFn({
                dataCollectionId: COLLECTION,
                filter: wql.and(
                    wql.eq("recordType", "RAW_SOURCE_EVENT"),
                    wql.eq("status", "PENDING"),
                    wql.eq("environment", "synthetic-qa")
                ),
                sort: [{ fieldName: "createdAt", order: "ASC" }],
                limit: boundedLimit,
                offset: 0,
                consistency: CONSISTENCY.STRONG,
            });
            return Array.isArray(result?.items) ? result.items : [];
        },

        async reserveEvent(record) {
            if (!record || record.environment !== "synthetic-qa" || typeof record.eventKey !== "string" ||
                !/^[a-f0-9]{64}$/.test(record.contentChecksum || "")) {
                throw fail("RAW_OUTBOX_RESERVATION_INVALID");
            }
            const digest = await hashFn(record.eventKey);
            const item = {
                ...record,
                _id: "raw_" + digest,
                recordType: "RAW_SOURCE_EVENT",
                status: "PENDING",
                occurredAt: new Date(record.occurredAt),
                createdAt: new Date(),
            };
            if (!Number.isFinite(item.occurredAt.getTime())) {
                throw fail("RAW_OUTBOX_OCCURRED_AT_INVALID");
            }
            return insertOrRead(item, record);
        },

        async markDelivered(record) {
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
                status: "DELIVERED",
                transportItemId: record.transport?.itemId || null,
                webUrl: record.transport?.webUrl || null,
                attempt: 1,
                createdAt: new Date(),
            };
            const result = await insertOrRead(item, record);
            if (!result.created && result.item.transportItemId !== item.transportItemId) {
                throw fail("RAW_OUTBOX_DELIVERY_RECEIPT_CONFLICT");
            }
            return result.item;
        },
    });
}
