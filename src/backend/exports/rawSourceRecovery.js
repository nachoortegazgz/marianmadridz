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
    recoveryRunId,
} = {}) {
    if (!outbox || typeof outbox.listPending !== "function" ||
        typeof outbox.markDelivered !== "function" ||
        typeof outbox.appendRecoveryEvent !== "function" ||
        typeof transport !== "function" ||
        typeof recoveryRunId !== "string" || !recoveryRunId.trim()) {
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
    // One cache is shared only within this bounded recovery batch.
    const transportContext = { folderCache: new Map() };
    for (const record of records) {
        if (!record || record.recordType !== "RAW_SOURCE_EVENT" ||
            record.status !== "PENDING" || record.environment !== "synthetic-qa" ||
            typeof record.serialized !== "string" ||
            typeof record.contentChecksum !== "string" ||
            !/^[a-f0-9]{64}$/.test(record.contentChecksum) ||
            typeof record.relativePath !== "string" ||
            typeof record.fileName !== "string") {
            const quarantineEligible = record?.environment === "synthetic-qa" &&
                typeof record.eventKey === "string" && record.eventKey.length > 0 &&
                /^[a-f0-9]{64}$/.test(record.contentChecksum || "") &&
                typeof record.eventId === "string" && record.eventId.length > 0;
            if (quarantineEligible) {
                try {
                    await outbox.appendRecoveryEvent({
                        record,
                        recoveryRunId,
                        phase: "QUARANTINED",
                        errorCode: "RAW_RECOVERY_RECORD_INVALID",
                    });
                } catch (error) {
                    failures.push({
                        eventId: record.eventId,
                        errorCode: "RAW_RECOVERY_QUARANTINE_AUDIT_FAILED",
                        auditErrorCode: String(error?.code || "RAW_OUTBOX_RECOVERY_EVENT_FAILED"),
                    });
                    continue;
                }
            }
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
                failures.push({
                    eventId: record.eventId,
                    errorCode: String(error?.code || "RAW_RECOVERY_LOCK_LOST"),
                });
                break;
            }
        }

        try {
            await outbox.appendRecoveryEvent({
                record,
                recoveryRunId,
                phase: "ATTEMPT_STARTED",
            });
        } catch (error) {
            failures.push({
                eventId: record.eventId,
                errorCode: "RAW_RECOVERY_ATTEMPT_AUDIT_FAILED",
                auditErrorCode: String(error?.code || "RAW_OUTBOX_RECOVERY_EVENT_FAILED"),
            });
            break;
        }

        attempted++;
        let receipt;
        try {
            receipt = await transport({
                relativePath: record.relativePath,
                fileName: record.fileName,
                serialized: record.serialized,
                contentChecksum: record.contentChecksum,
                eventId: record.eventId,
                environment: record.environment,
            }, transportContext);
            if (!receipt?.itemId || receipt.readBackVerified !== true) {
                throw Object.assign(new Error("RAW_RECOVERY_DELIVERY_UNVERIFIED"), {
                    code: "RAW_RECOVERY_DELIVERY_UNVERIFIED",
                });
            }
        } catch (error) {
            const errorCode = String(error?.code || "RAW_RECOVERY_DELIVERY_FAILED");
            const uncertain = errorCode === "RAW_GRAPH_DELIVERY_OUTCOME_UNCERTAIN";
            try {
                await outbox.appendRecoveryEvent({
                    record,
                    recoveryRunId,
                    phase: uncertain ? "DELIVERY_UNCERTAIN" : "DELIVERY_FAILED",
                    errorCode,
                });
            } catch (auditError) {
                failures.push({
                    eventId: record.eventId,
                    errorCode: "RAW_RECOVERY_RESULT_AUDIT_FAILED",
                    causeCode: errorCode,
                    auditErrorCode: String(auditError?.code || "RAW_OUTBOX_RECOVERY_EVENT_FAILED"),
                });
                break;
            }
            failures.push({
                eventId: record.eventId,
                errorCode,
                outcome: uncertain ? "UNCERTAIN" : "FAILED",
            });
            continue;
        }

        try {
            await outbox.appendRecoveryEvent({
                record,
                recoveryRunId,
                phase: "DELIVERY_VERIFIED",
            });
        } catch (error) {
            failures.push({
                eventId: record.eventId,
                deliveryVerified: true,
                errorCode: "RAW_RECOVERY_RESULT_AUDIT_FAILED",
                auditErrorCode: String(error?.code || "RAW_OUTBOX_RECOVERY_EVENT_FAILED"),
            });
            break;
        }

        try {
            await outbox.markDelivered({ ...record, status: "DELIVERED", transport: receipt });
            delivered++;
        } catch (error) {
            const causeCode = String(error?.code || "RAW_OUTBOX_DELIVERY_RECEIPT_UNCONFIRMED");
            try {
                await outbox.appendRecoveryEvent({
                    record,
                    recoveryRunId,
                    phase: "RECEIPT_UNCONFIRMED",
                    errorCode: causeCode,
                });
            } catch (auditError) {
                failures.push({
                    eventId: record.eventId,
                    deliveryVerified: true,
                    errorCode: "RAW_RECOVERY_RECEIPT_AUDIT_FAILED",
                    causeCode,
                    auditErrorCode: String(auditError?.code || "RAW_OUTBOX_RECOVERY_EVENT_FAILED"),
                });
                break;
            }
            failures.push({
                eventId: record.eventId,
                deliveryVerified: true,
                errorCode: "RAW_OUTBOX_DELIVERY_RECEIPT_UNCONFIRMED",
                causeCode,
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
