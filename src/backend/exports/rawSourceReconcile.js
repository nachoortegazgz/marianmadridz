import { getSecretValue } from "backend/secretAccess";
import { SECRETS } from "backend/mmSecrets";
import { queryItems, wql, CONSISTENCY } from "backend/dataAccess";
import { BUSINESS_COLLECTIONS } from "backend/internalConfig";
import { timingSafeEqual } from "backend/securityEngine";

const MAX_LIMIT = 100;
const ALLOWED_DOMAINS = new Set([
    "bookings", "orders", "payments", "tpv", "cash",
    "invoices", "refunds", "inventory", "labor", "documents",
]);
const RESPONSE_HEADERS = Object.freeze({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Pragma": "no-cache",
});

function result(status, body) {
    return { status, headers: RESPONSE_HEADERS, body };
}

function parseInteger(value, fallback, minimum, maximum) {
    if (value === undefined || value === null || value === "") return fallback;
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) return null;
    return parsed;
}

function readPresentedToken(headers = {}) {
    const direct = typeof headers["x-mm-reconcile-token"] === "string"
        ? headers["x-mm-reconcile-token"].trim()
        : "";
    const authorization = typeof headers.authorization === "string"
        ? headers.authorization.trim()
        : "";
    let bearer = "";
    if (authorization) {
        const match = /^Bearer\s+([^\s]+)$/i.exec(authorization);
        if (!match) return { invalid: true, token: "" };
        bearer = match[1];
    }
    if (direct && bearer && direct !== bearer) return { invalid: true, token: "" };
    return { invalid: false, token: direct || bearer };
}

function normalizeAfter(value) {
    if (value === undefined || value === null || value === "") return null;
    if (typeof value !== "string" || value.length > 64) return undefined;
    const timestamp = new Date(value);
    if (!Number.isFinite(timestamp.getTime())) return undefined;
    return timestamp;
}

function projectRecord(record, receipt = null) {
    const occurredAt = record?.occurredAt instanceof Date
        ? record.occurredAt.toISOString()
        : (typeof record?.occurredAt === "string" ? record.occurredAt : null);
    const receiptDate = receipt?.deliveredAt;
    const deliveredAt = receiptDate instanceof Date
        ? receiptDate.toISOString()
        : (typeof receiptDate === "string" ? receiptDate : null);
    return {
        eventId: record?.eventId || null,
        eventKey: record?.eventKey || null,
        sourceDomain: record?.sourceDomain || null,
        deliveryStatus: receipt ? "DELIVERED" : (record?.deliveryStatus || "PENDING"),
        contentChecksum: record?.contentChecksum || null,
        relativePath: record?.relativePath || null,
        fileName: record?.fileName || null,
        occurredAt,
        deliveredAt,
    };
}

export function createRawSourceReconcileHandler({
    readSecret = getSecretValue,
    query = queryItems,
    compare = timingSafeEqual,
} = {}) {
    return async function handleRawSourceReconcile(request = {}) {
        if (String(request.method || "").toUpperCase() !== "GET") {
            return result(405, { error: "METHOD_NOT_ALLOWED" });
        }

        const path = Array.isArray(request.path) ? request.path : [];
        const queryParams = request.query && typeof request.query === "object"
            ? request.query
            : {};
        const pathVersioned = path.length === 1 && path[0] === "v1";
        const queryVersioned = ["1", "v1"].includes(String(queryParams.version || "").toLowerCase());
        if (path.length > 0 && !pathVersioned) {
            return result(404, { error: "NOT_FOUND" });
        }
        if (!pathVersioned && !queryVersioned) {
            return result(400, { error: "API_VERSION_REQUIRED" });
        }

        const presented = readPresentedToken(request.headers);
        if (!presented.token && !presented.invalid) {
            return result(401, { error: "UNAUTHORIZED" });
        }
        if (presented.invalid) {
            return result(403, { error: "FORBIDDEN" });
        }

        let expectedToken;
        try {
            expectedToken = await readSecret(SECRETS.RAW_RECONCILE_API_TOKEN);
        } catch {
            return result(503, { error: "AUTHENTICATION_UNAVAILABLE" });
        }
        if (typeof expectedToken !== "string" || !expectedToken ||
            !compare(presented.token, expectedToken)) {
            return result(403, { error: "FORBIDDEN" });
        }

        const limit = parseInteger(queryParams.limit, 50, 1, MAX_LIMIT);
        const offset = parseInteger(
            queryParams.offset !== undefined ? queryParams.offset : queryParams.cursor,
            0,
            0,
            2147483647
        );
        if (limit === null || offset === null) {
            return result(400, { error: "PAGINATION_INVALID", maxLimit: MAX_LIMIT });
        }

        const clauses = [wql.eq("recordType", "RAW_SOURCE_EVENT")];
        if (queryParams.eventKey !== undefined && queryParams.eventKey !== "") {
            if (typeof queryParams.eventKey !== "string" || queryParams.eventKey.length > 512) {
                return result(400, { error: "EVENT_KEY_INVALID" });
            }
            clauses.push(wql.eq("eventKey", queryParams.eventKey));
        }
        if (queryParams.domain !== undefined && queryParams.domain !== "") {
            if (typeof queryParams.domain !== "string" || !ALLOWED_DOMAINS.has(queryParams.domain)) {
                return result(400, { error: "DOMAIN_INVALID" });
            }
            clauses.push(wql.eq("sourceDomain", queryParams.domain));
        }
        const after = normalizeAfter(queryParams.after);
        if (after === undefined) return result(400, { error: "AFTER_INVALID" });
        if (after) clauses.push(wql.gt("occurredAt", after));

        try {
            const page = await query({
                dataCollectionId: BUSINESS_COLLECTIONS.RAW_SOURCE_OUTBOX,
                filter: wql.and(...clauses),
                sort: [
                    { fieldName: "occurredAt", order: "ASC" },
                    { fieldName: "eventKey", order: "ASC" },
                ],
                limit,
                offset,
                consistency: CONSISTENCY.STRONG,
            });
            const eventRows = Array.isArray(page?.items) ? page.items : [];
            const eventKeys = eventRows
                .map((record) => record?.eventKey)
                .filter((eventKey) => typeof eventKey === "string" && eventKey);
            const receiptRows = eventKeys.length > 0
                ? await query({
                    dataCollectionId: BUSINESS_COLLECTIONS.RAW_SOURCE_OUTBOX,
                    filter: wql.and(
                        wql.eq("recordType", "RAW_SOURCE_DELIVERY_RECEIPT"),
                        wql.in("eventKey", eventKeys)
                    ),
                    sort: [{ fieldName: "deliveredAt", order: "DESC" }],
                    limit: Math.min(MAX_LIMIT, eventKeys.length),
                    offset: 0,
                    consistency: CONSISTENCY.STRONG,
                })
                : { items: [] };
            const receiptsByEventKey = new Map(
                (Array.isArray(receiptRows?.items) ? receiptRows.items : [])
                    .map((receipt) => [receipt.eventKey, receipt])
            );
            const items = eventRows.map((record) =>
                projectRecord(record, receiptsByEventKey.get(record.eventKey) || null)
            );
            const hasNext = page?.hasNext === true;
            const nextOffset = hasNext ? offset + items.length : null;
            return result(200, {
                version: "1",
                items,
                page: {
                    limit,
                    offset,
                    totalCount: Number.isSafeInteger(page?.totalCount) ? page.totalCount : null,
                    hasNext,
                    nextCursor: nextOffset === null ? null : String(nextOffset),
                },
            });
        } catch {
            return result(500, { error: "RECONCILIATION_QUERY_FAILED" });
        }
    };
}

export const handleRawSourceReconcile = createRawSourceReconcileHandler();
