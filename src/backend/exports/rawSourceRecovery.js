import { uploadAndVerifyRawSourceArtifact } from "backend/exports/sharePointGraph";

/**
 * Replays durable synthetic-QA reservations. The adapter pages over immutable
 * PENDING rows and excludes rows that already have a matching delivery receipt.
 * The reservation itself is never mutated.
 */
export async function recoverPendingRawSourceEvents({
    outbox,
    transport = uploadAndVerifyRawSourceArtifact,
    limit = 25,
    offset = 0,
    maxPages = 100,
    beforeAttempt,
} = {}) {
    if (!outbox || typeof outbox.listPending !== "function" ||
        typeof outbox.markDelivered !== "function" || typeof transport !== "function") {
        return {
            status: "NOT_CONFIGURED", attempted: 0, delivered: 0, pending: 0,
            failures: [], nextOffset: 0, hasMore: false,
        };
    }

    const boundedLimit = Math.max(1, Math.min(100, Number.isSafeInteger(limit) ? limit : 25));
    const boundedMaxPages = Math.max(1, Math.min(1000, Number.isSafeInteger(maxPages) ? maxPages : 100));
    let nextOffset = Number.isSafeInteger(offset) && offset >= 0 ? offset : 0;
    let hasMore = false;
    const records = [];

    try {
        for (let pageNumber = 0; pageNumber < boundedMaxPages && records.length < boundedLimit; pageNumber++) {
            const page = await outbox.listPending({
                limit: Math.min(100, boundedLimit - records.length),
                offset: nextOffset,
            });
            if (!page || !Array.isArray(page.items) ||
                !Number.isSafeInteger(page.scannedCount) || page.scannedCount < 0 ||
                !Number.isSafeInteger(page.nextOffset) || page.nextOffset !== nextOffset + page.scannedCount ||
                typeof page.hasMore !== "boolean") {
                return {
                    status: "OUTBOX_READ_FAILED", attempted: 0, delivered: 0, pending: 0,
                    failures: [{ errorCode: "RAW_OUTBOX_RESPONSE_INVALID" }],
                    nextOffset, hasMore: false,
                };
            }
            records.push(...page.items);
            nextOffset = page.nextOffset;
            hasMore = page.hasMore;
            if (!hasMore) break;
            if (page.scannedCount === 0) {
                return {
                    status: "OUTBOX_READ_FAILED", attempted: 0, delivered: 0, pending: 0,
                    failures: [{ errorCode: "RAW_OUTBOX_PAGING_STALLED" }],
                    nextOffset, hasMore: true,
                };
            }
        }
    } catch (error) {
        return {
            status: "OUTBOX_READ_FAILED",
            attempted: 0,
            delivered: 0,
            pending: 0,
            failures: [{ errorCode: String(error?.code || "RAW_OUTBOX_READ_FAILED") }],
            nextOffset,
            hasMore: false,
        };
    }

    const failures = [];
    let attempted = 0;
    let delivered = 0;
    for (const record of records) {
        if (!record || record.recordType !== "RAW_SOURCE_EVENT" ||
            record.status !== "PENDING" || record.environment !== "synthetic-qa" ||
            typeof record.serialized !== "string" ||
            typeof record.contentChecksum !== "string" ||
            !/^[a-f0-9]{64}$/.test(record.contentChecksum) ||
            typeof record.relativePath !== "string" ||
            typeof record.fileName !== "string") {
            failures.push({
                eventId: record?.eventId || null,
                errorCode: "RAW_RECOVERY_RECORD_INVALID",
            });
            continue;
        }

        if (typeof beforeAttempt === "function") {
            try {
                await beforeAttempt(record);
            } catch (error) {
                failures.push({ eventId: record.eventId, errorCode: String(error?.code || "RAW_RECOVERY_LOCK_LOST") });
                break;
            }
        }

        attempted++;
        let deliveryVerified = false;
        try {
            const receipt = await transport({
                relativePath: record.relativePath,
                fileName: record.fileName,
                serialized: record.serialized,
                contentChecksum: record.contentChecksum,
                eventId: record.eventId,
                environment: record.environment,
            });
            if (!receipt?.itemId || receipt.readBackVerified !== true) {
                throw Object.assign(new Error("RAW_RECOVERY_DELIVERY_UNVERIFIED"), {
                    code: "RAW_RECOVERY_DELIVERY_UNVERIFIED",
                });
            }
            deliveryVerified = true;
            await outbox.markDelivered({ ...record, status: "DELIVERED", transport: receipt });
            delivered++;
        } catch (error) {
            failures.push({
                eventId: record.eventId,
                deliveryVerified,
                ...(deliveryVerified ? { causeCode: String(error?.code || "RAW_OUTBOX_DELIVERY_RECEIPT_UNCONFIRMED") } : {}),
                errorCode: deliveryVerified
                    ? "RAW_OUTBOX_DELIVERY_RECEIPT_UNCONFIRMED"
                    : String(error?.code || "RAW_RECOVERY_DELIVERY_FAILED"),
            });
        }
    }

    return {
        status: failures.length ? "PARTIAL" : "COMPLETED",
        attempted,
        delivered,
        pending: Math.max(0, records.length - delivered),
        failures,
        nextOffset,
        hasMore,
    };
}
