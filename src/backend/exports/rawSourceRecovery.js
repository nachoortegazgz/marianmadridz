import { uploadAndVerifyRawSourceArtifact } from "backend/exports/sharePointGraph";

/**
 * Replays durable synthetic-QA reservations. SharePoint delivery is create-only;
 * the transport must verify an existing same-path object by checksum before
 * treating a retry as delivered. The reservation itself is never mutated.
 */
export async function recoverPendingRawSourceEvents({
    outbox,
    transport = uploadAndVerifyRawSourceArtifact,
    limit = 25,
} = {}) {
    if (!outbox || typeof outbox.listPending !== "function" ||
        typeof outbox.markDelivered !== "function" || typeof transport !== "function") {
        return { status: "NOT_CONFIGURED", attempted: 0, delivered: 0, pending: 0, failures: [] };
    }

    const boundedLimit = Math.max(1, Math.min(100, Number.isSafeInteger(limit) ? limit : 25));
    let records;
    try {
        records = await outbox.listPending({ limit: boundedLimit });
    } catch (error) {
        return {
            status: "OUTBOX_READ_FAILED",
            attempted: 0,
            delivered: 0,
            pending: 0,
            failures: [{ errorCode: String(error?.code || "RAW_OUTBOX_READ_FAILED") }],
        };
    }

    if (!Array.isArray(records)) {
        return {
            status: "OUTBOX_READ_FAILED",
            attempted: 0,
            delivered: 0,
            pending: 0,
            failures: [{ errorCode: "RAW_OUTBOX_RESPONSE_INVALID" }],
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

        attempted++;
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
            await outbox.markDelivered({ ...record, status: "DELIVERED", transport: receipt });
            delivered++;
        } catch (error) {
            failures.push({
                eventId: record.eventId,
                errorCode: String(error?.code || "RAW_RECOVERY_DELIVERY_FAILED"),
            });
        }
    }

    return {
        status: failures.length ? "PARTIAL" : "COMPLETED",
        attempted,
        delivered,
        pending: Math.max(0, records.length - delivered),
        failures,
    };
}
