import {
    BUSINESS_COLLECTIONS,
} from "backend/internalConfig";
import {
    CONSISTENCY,
    getItem,
    insertItem,
    order,
    queryItems,
    wql,
} from "backend/dataAccess";
import { hashSHA256 } from "backend/securityEngine";

const COLLECTION = BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION;
const EVENT_TYPE = "C3_PACKAGE_PREPARED";
const ALLOWED_PAYLOAD_KEYS = Object.freeze([
    "exportId",
    "artifactId",
    "fileName",
    "contentChecksum",
    "year",
    "quarter",
    "recordCount",
    "dataClassification",
    "artifactPurpose",
    "legalUseStatus",
    "reconciliationStatus",
    "sharePointItemId",
    "webUrl",
    "responseStatus",
]);

function parseInteger(value) {
    if (typeof value !== "number" && !(typeof value === "string" && value.trim() !== "")) {
        return Number.NaN;
    }
    return Number(value);
}

function normalizeArtifactMetadata({ exportId, artifactId, contentChecksum, year, quarter, recordCount }, code) {
    const normalized = {
        exportId: typeof exportId === "string" ? exportId.trim() : "",
        artifactId: typeof artifactId === "string" ? artifactId.trim() : "",
        contentChecksum: typeof contentChecksum === "string" ? contentChecksum.trim() : "",
        year: parseInteger(year),
        quarter: parseInteger(quarter),
        recordCount: parseInteger(recordCount),
    };
    if (!normalized.exportId || normalized.exportId.length > 180 ||
        !/^[a-f0-9]{64}$/.test(normalized.artifactId) ||
        !/^[a-f0-9]{64}$/.test(normalized.contentChecksum)) {
        throw Object.assign(new Error(code), { code });
    }
    if (!Number.isInteger(normalized.year) || normalized.year < 2000 || normalized.year > 2100 ||
        !Number.isInteger(normalized.quarter) || normalized.quarter < 1 || normalized.quarter > 4 ||
        !Number.isSafeInteger(normalized.recordCount) || normalized.recordCount < 0) {
        throw Object.assign(new Error("C3_OUTBOX_PERIOD_INVALID"), { code: "C3_OUTBOX_PERIOD_INVALID" });
    }
    return normalized;
}

function stableJson(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
    return "{" + Object.keys(value).sort().map((key) =>
        JSON.stringify(key) + ":" + stableJson(value[key])
    ).join(",") + "}";
}

function uuidV8FromHash(hash) {
    const value = String(hash || "").toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(value)) {
        throw Object.assign(new Error("C3_OUTBOX_HASH_INVALID"), { code: "C3_OUTBOX_HASH_INVALID" });
    }
    const variant = ((parseInt(value[16], 16) & 0x03) | 0x08).toString(16);
    return value.slice(0, 8) + "-" + value.slice(8, 12) + "-8" +
        value.slice(13, 16) + "-" + variant + value.slice(17, 20) + "-" + value.slice(20, 32);
}

function safeEvent(item) {
    return {
        eventId: item.eventId,
        eventType: item.eventType,
        occurredAt: item.occurredAt,
        traceId: item.traceId,
        correlationId: item.correlationId,
        deliveryStatus: item.deliveryStatus,
        deliveryAttempts: item.deliveryAttempts,
        payload: item.payload,
        payloadHash: item.payloadHash,
    };
}

/**
 * Appends a deterministic Capa 3 outbox event. The deterministic Wix Data
 * _id is the uniqueness boundary: concurrent retries can only create one
 * event. Existing QA legacy rows are never read as C3 events or modified.
 */
export async function appendC3PreparedEvent({ manifest, traceId } = {}) {
    if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
        throw Object.assign(new Error("C3_OUTBOX_MANIFEST_REQUIRED"), { code: "C3_OUTBOX_MANIFEST_REQUIRED" });
    }
    const required = ["exportId", "artifactId", "contentChecksum", "period", "recordCount"];
    if (required.some((key) => manifest[key] === null || manifest[key] === undefined || manifest[key] === "")) {
        throw Object.assign(new Error("C3_OUTBOX_MANIFEST_INCOMPLETE"), { code: "C3_OUTBOX_MANIFEST_INCOMPLETE" });
    }
    const normalizedTraceId = String(traceId || manifest.traceId || "").trim();
    if (!normalizedTraceId) {
        throw Object.assign(new Error("C3_OUTBOX_TRACE_ID_REQUIRED"), { code: "C3_OUTBOX_TRACE_ID_REQUIRED" });
    }

    const metadata = normalizeArtifactMetadata({
        exportId: manifest.exportId,
        artifactId: manifest.artifactId,
        contentChecksum: manifest.contentChecksum,
        year: manifest.period?.year,
        quarter: manifest.period?.quarter,
        recordCount: manifest.recordCount,
    }, "C3_OUTBOX_MANIFEST_INVALID");

    const payload = {
        exportId: metadata.exportId,
        artifactId: metadata.artifactId,
        fileName: metadata.exportId + "-" + metadata.artifactId + ".json",
        contentChecksum: metadata.contentChecksum,
        year: metadata.year,
        quarter: metadata.quarter,
        recordCount: metadata.recordCount,
        dataClassification: String(manifest.dataClassification || ""),
        artifactPurpose: String(manifest.artifactPurpose || ""),
        legalUseStatus: String(manifest.legalUseStatus || ""),
        reconciliationStatus: String(manifest.reconciliationStatus || ""),
    };
    if (Object.keys(payload).some((key) => !ALLOWED_PAYLOAD_KEYS.includes(key))) {
        throw Object.assign(new Error("C3_OUTBOX_PAYLOAD_KEY_INVALID"), { code: "C3_OUTBOX_PAYLOAD_KEY_INVALID" });
    }

    const payloadHash = await hashSHA256(stableJson(payload));
    const idempotencyKey = EVENT_TYPE + ":" + payload.artifactId;
    const eventId = await hashSHA256(idempotencyKey);
    const item = {
        _id: uuidV8FromHash(eventId),
        eventId,
        eventType: EVENT_TYPE,
        sourceModule: "C3_EXPORT",
        sourceCollection: "WIX_CMS",
        sourceItemId: payload.artifactId,
        occurredAt: new Date(),
        traceId: normalizedTraceId,
        correlationId: payload.artifactId,
        idempotencyKey,
        schemaVersion: "1",
        payload,
        payloadHash,
        deliveryStatus: "PENDING",
        deliveryAttempts: 0,
    };

    try {
        const inserted = await insertItem(COLLECTION, item);
        return {
            created: true,
            event: safeEvent(inserted || item),
        };
    } catch (insertError) {
        const existing = await getItem(COLLECTION, item._id, CONSISTENCY.STRONG);
        if (!existing) throw insertError;
        if (existing.eventId !== eventId ||
            existing.idempotencyKey !== idempotencyKey ||
            existing.payloadHash !== payloadHash) {
            throw Object.assign(new Error("C3_OUTBOX_IDEMPOTENCY_CONFLICT"), {
                code: "C3_OUTBOX_IDEMPOTENCY_CONFLICT",
            });
        }
        return {
            created: false,
            duplicate: true,
            event: safeEvent(existing),
        };
    }
}

export async function listC3IntegrationEvents(limit = 25, offset = 0) {
    const boundedLimit = Number(limit);
    const boundedOffset = Number(offset);
    if (!Number.isSafeInteger(boundedLimit) || boundedLimit < 1 || boundedLimit > 100 ||
        !Number.isSafeInteger(boundedOffset) || boundedOffset < 0 || boundedOffset > 5000) {
        throw Object.assign(new Error("C3_OUTBOX_PAGING_INVALID"), { code: "C3_OUTBOX_PAGING_INVALID" });
    }
    const result = await queryItems({
        dataCollectionId: COLLECTION,
        filter: wql.startsWith("eventType", "C3_"),
        sort: order.asc("occurredAt"),
        limit: boundedLimit,
        offset: boundedOffset,
        consistency: CONSISTENCY.STRONG,
    });
    return {
        items: result.items.map(safeEvent),
        totalCount: result.totalCount,
    };
}


/** Returns the immutable preparation/verification events for one artifact. */
export async function getC3ArtifactEvents(artifactId) {
    const normalized = String(artifactId || "").trim();
    if (!/^[a-f0-9]{64}$/.test(normalized)) {
        throw Object.assign(new Error("C3_OUTBOX_ARTIFACT_ID_INVALID"), { code: "C3_OUTBOX_ARTIFACT_ID_INVALID" });
    }
    const result = await queryItems({
        dataCollectionId: COLLECTION,
        filter: wql.eq("sourceItemId", normalized),
        sort: order.desc("occurredAt"),
        limit: 10,
        offset: 0,
        consistency: CONSISTENCY.STRONG,
    });
    const prepared = result.items.find((item) => item.eventType === EVENT_TYPE) || null;
    const verified = result.items.find((item) => item.eventType === "C3_PACKAGE_VERIFIED") || null;
    return {
        prepared: prepared ? safeEvent(prepared) : null,
        verified: verified ? safeEvent(verified) : null,
    };
}

/** Appends the SharePoint read-back result; the prepared event is never updated. */
export async function appendC3VerifiedEvent({ manifest, delivery, traceId } = {}) {
    if (!manifest || !delivery || typeof delivery !== "object") {
        throw Object.assign(new Error("C3_OUTBOX_DELIVERY_REQUIRED"), { code: "C3_OUTBOX_DELIVERY_REQUIRED" });
    }
    const metadata = normalizeArtifactMetadata({
        exportId: manifest.exportId,
        artifactId: manifest.artifactId,
        contentChecksum: manifest.contentChecksum,
        year: manifest.period?.year,
        quarter: manifest.period?.quarter,
        recordCount: manifest.recordCount,
    }, "C3_OUTBOX_MANIFEST_INVALID");
    const fileName = typeof delivery.fileName === "string" ? delivery.fileName.trim() : "";
    const sharePointItemId = typeof delivery.itemId === "string" ? delivery.itemId.trim() : "";
    if (!fileName || fileName.length > 255 || !sharePointItemId || sharePointItemId.length > 512 ||
        typeof delivery.contentChecksum !== "string" || delivery.contentChecksum !== metadata.contentChecksum) {
        throw Object.assign(new Error("C3_OUTBOX_DELIVERY_INVALID"), { code: "C3_OUTBOX_DELIVERY_INVALID" });
    }
    const artifactId = metadata.artifactId;
    const contentChecksum = metadata.contentChecksum;
    const payload = {
        exportId: metadata.exportId,
        artifactId,
        fileName,
        contentChecksum,
        year: metadata.year,
        quarter: metadata.quarter,
        recordCount: metadata.recordCount,
        dataClassification: String(manifest.dataClassification || ""),
        artifactPurpose: String(manifest.artifactPurpose || ""),
        legalUseStatus: String(manifest.legalUseStatus || ""),
        reconciliationStatus: String(manifest.reconciliationStatus || ""),
        sharePointItemId,
        ...(delivery.webUrl ? { webUrl: String(delivery.webUrl) } : {}),
    };
    const payloadHash = await hashSHA256(stableJson(payload));
    const idempotencyKey = "C3_PACKAGE_VERIFIED:" + artifactId;
    const eventId = await hashSHA256(idempotencyKey);
    const normalizedTraceId = String(traceId || manifest.traceId || "").trim();
    if (!normalizedTraceId) throw Object.assign(new Error("C3_OUTBOX_TRACE_ID_REQUIRED"), { code: "C3_OUTBOX_TRACE_ID_REQUIRED" });
    const item = {
        _id: uuidV8FromHash(eventId),
        eventId,
        eventType: "C3_PACKAGE_VERIFIED",
        sourceModule: "C3_SHAREPOINT",
        sourceCollection: "WIX_CMS",
        sourceItemId: artifactId,
        occurredAt: new Date(),
        traceId: normalizedTraceId,
        correlationId: artifactId,
        idempotencyKey,
        schemaVersion: "1",
        payload,
        payloadHash,
        deliveryStatus: "VERIFIED",
        deliveryAttempts: 1,
    };
    try {
        const inserted = await insertItem(COLLECTION, item);
        return { created: true, event: safeEvent(inserted || item) };
    } catch (insertError) {
        const existing = await getItem(COLLECTION, item._id, CONSISTENCY.STRONG);
        if (!existing) throw insertError;
        if (existing.eventId !== eventId || existing.idempotencyKey !== idempotencyKey ||
            existing.payloadHash !== payloadHash) {
            throw Object.assign(new Error("C3_OUTBOX_IDEMPOTENCY_CONFLICT"), { code: "C3_OUTBOX_IDEMPOTENCY_CONFLICT" });
        }
        return { created: false, duplicate: true, event: safeEvent(existing) };
    }
}

/** Appends a sanitized, immutable delivery-attempt result for automatic retries. */
export async function appendC3DeliveryFailureEvent({
    prepared,
    errorCode,
    attemptNumber,
    nextAttemptAt = null,
    terminal = false,
    traceId,
} = {}) {
    const source = prepared?.payload;
    const metadata = normalizeArtifactMetadata({
        exportId: source?.exportId,
        artifactId: source?.artifactId,
        contentChecksum: source?.contentChecksum,
        year: source?.year,
        quarter: source?.quarter,
        recordCount: source?.recordCount,
    }, "C3_OUTBOX_DELIVERY_FAILURE_INVALID");
    const artifactId = metadata.artifactId;
    const code = String(errorCode || "");
    const normalizedTraceId = String(traceId || prepared?.traceId || "").trim();
    const attempts = parseInteger(attemptNumber);
    const fileName = typeof source?.fileName === "string" ? source.fileName.trim() : "";
    if (!/^[A-Z0-9_]{3,80}$/.test(code) ||
        !Number.isSafeInteger(attempts) || attempts < 1 ||
        !normalizedTraceId || !fileName || fileName.length > 255 ||
        (nextAttemptAt !== null && (typeof nextAttemptAt !== "string" || !Number.isFinite(Date.parse(nextAttemptAt))))) {
        throw Object.assign(new Error("C3_OUTBOX_DELIVERY_FAILURE_INVALID"), {
            code: "C3_OUTBOX_DELIVERY_FAILURE_INVALID",
        });
    }

    const payload = {
        exportId: metadata.exportId,
        artifactId,
        fileName,
        contentChecksum: metadata.contentChecksum,
        errorCode: code,
        attemptNumber: attempts,
        nextAttemptAt: nextAttemptAt ? new Date(nextAttemptAt).toISOString() : null,
        year: metadata.year,
        quarter: metadata.quarter,
        dataClassification: String(source.dataClassification || ""),
        artifactPurpose: String(source.artifactPurpose || ""),
        legalUseStatus: String(source.legalUseStatus || ""),
        reconciliationStatus: String(source.reconciliationStatus || ""),
    };
    const payloadHash = await hashSHA256(stableJson(payload));
    const idempotencyKey = `C3_PACKAGE_DELIVERY_FAILED:${artifactId}:${attempts}`;
    const eventId = await hashSHA256(idempotencyKey);
    const item = {
        _id: uuidV8FromHash(eventId),
        eventId,
        eventType: "C3_PACKAGE_DELIVERY_FAILED",
        sourceModule: "C3_SHAREPOINT",
        sourceCollection: "WIX_CMS",
        sourceItemId: artifactId,
        occurredAt: new Date(),
        traceId: normalizedTraceId,
        correlationId: artifactId,
        idempotencyKey,
        schemaVersion: "1",
        payload,
        payloadHash,
        deliveryStatus: terminal ? "TERMINAL_ERROR" : "RETRYABLE_ERROR",
        deliveryAttempts: attempts,
    };

    try {
        const inserted = await insertItem(COLLECTION, item);
        return { created: true, event: safeEvent(inserted || item) };
    } catch (insertError) {
        const existing = await getItem(COLLECTION, item._id, CONSISTENCY.STRONG);
        if (!existing) throw insertError;
        if (existing.eventId !== eventId || existing.idempotencyKey !== idempotencyKey ||
            existing.payloadHash !== payloadHash) {
            throw Object.assign(new Error("C3_OUTBOX_IDEMPOTENCY_CONFLICT"), {
                code: "C3_OUTBOX_IDEMPOTENCY_CONFLICT",
            });
        }
        return { created: false, duplicate: true, event: safeEvent(existing) };
    }
}
