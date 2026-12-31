import { auth } from "@wix/essentials";
import { extendedBookings } from "@wix/bookings";
import { orders, orderTransactions } from "@wix/ecom";
import { inventoryItemsV3 } from "@wix/stores";
import {
    bulkPatchItems, getItem, insertItem, queryItems, CONSISTENCY, wql,
} from "backend/dataAccess";
import {
    BUSINESS_COLLECTIONS, CONTROL_TYPE, OPERATIONAL_COLLECTIONS, SHAREPOINT_SYNC_CONFIG, TPV_COLLECTIONS,
} from "backend/internalConfig";
import { uploadAndVerifyCanonicalArtifact } from "backend/exports/sharePointGraph";
import { notifyOperationalAlert } from "backend/audit";
import { makeTraceId } from "public/mmUtils";
import { hashSHA256 } from "backend/securityEngine";
import { EXECUTION_TRACE_COLLECTION, projectExecutionTrace } from "backend/executionTraceCore";
import { EXECUTION_TRACES_SYNC_ENABLED } from "backend/executionTracesConfig";
import { resolveRawSourceMonthPath } from "backend/exports/rawSharePointRouting";
import { verifyCanonicalRawSourceFolder } from "backend/exports/sharePointGraph";
import { projectWixCmsSourceRecord } from "backend/exports/sharePointSourceProjection";
import { readMovementField } from "backend/data";
import { projectNativeWixSourceRecord } from "backend/exports/sharePointNativeSourceProjection";

const CONTROL = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
const LOCK_ID = "SHAREPOINT_SYNC_LOCK";
const LOCK_DEDUPE_KEY = "SHAREPOINT_SYNC_LOCK";
const SERVICE_ID = "00000000-0000-4000-8000-000000000001";
const RESOURCE_ID = "00000000-0000-4000-8000-000000000002";
const queryExtendedBookingsElevated = typeof extendedBookings.queryExtendedBookings === "function"
    ? auth.elevate(extendedBookings.queryExtendedBookings) : null;
function nativeBookingsQuery(deps) {
    return Object.prototype.hasOwnProperty.call(deps, "queryExtendedBookings")
        ? deps.queryExtendedBookings : queryExtendedBookingsElevated;
}
const searchOrdersElevated = auth.elevate(orders.searchOrders);
const searchInventoryItemsElevated = auth.elevate(inventoryItemsV3.searchInventoryItems);
const listTransactionsElevated = auth.elevate(orderTransactions.listTransactionsForSingleOrder);
const DOMAIN_SOURCES = Object.freeze({
    tpv: [BUSINESS_COLLECTIONS.TRANSACCIONES_TPV],
    cash: [BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA],
    closures: [BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA],
    invoices: [BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE],
    labor: [BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF],
    executionTraces: [EXECUTION_TRACE_COLLECTION],
});
// Invoice export is intentionally opt-in: the current source is an internal accounting projection, not Wix Invoices V1. Do not route it to the invoice archive until the native invoice schema, source authority, privacy mapping and fiscal approval are verified.
const DEFAULT_DOMAINS = Object.freeze(["bookings", "orders", "payments", "refunds", "tpv", "cash", "inventory"]);
const SUPPORTED_DOMAINS = Object.freeze([...DEFAULT_DOMAINS, "closures", "labor", "executionTraces"]);
const WIX_SOURCE_APIS = Object.freeze({
    WIX_BOOKINGS_V2: "@wix/bookings.extendedBookings.queryExtendedBookings",
    WIX_ECOM_ORDER: "@wix/ecom.orders.searchOrders",
    WIX_ECOM_PAYMENT: "@wix/ecom.orderTransactions.listTransactionsForSingleOrder",
    WIX_ECOM_REFUND: "@wix/ecom.orderTransactions.listTransactionsForSingleOrder",
    WIX_STORES_INVENTORY_ITEM: "@wix/stores.inventoryItemsV3.searchInventoryItems",
});

function fail(code) {
    const error = new Error(code);
    error.code = code;
    return error;
}
function duplicate(error) {
    return ["WDE0074", "WD_ITEM_ALREADY_EXISTS", "WDE0023"].includes(String(error?.code || "")) ||
        /already exists|already been used/i.test(String(error?.message || ""));
}
function patchSucceeded(result, id) {
    if (Array.isArray(result?.errors) && result.errors.length) return false;
    return Array.isArray(result?.updatedItemIds) && result.updatedItemIds.includes(id);
}
function payloadOf(row) {
    return row?.payload && typeof row.payload === "object" && !Array.isArray(row.payload) ? row.payload : {};
}
function iso(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(date.getTime())) throw fail("SHAREPOINT_SYNC_TIMESTAMP_INVALID");
    return date.toISOString();
}
function documentReferenceTime(domain, record, fallback) {
    const candidates = {
        bookings: [record?.startDate, record?.bookedEntity?.slot?.startDate, record?.createdDate, record?._createdDate, record?.updatedDate, record?._updatedDate],
        orders: [record?.purchasedDate, record?.createdDate, record?._createdDate, record?.updatedDate, record?._updatedDate],
        payments: [record?.createdDate, record?._createdDate, record?.occurredAt, record?.updatedDate, record?._updatedDate],
        refunds: [record?.createdDate, record?._createdDate, record?.occurredAt, record?.updatedDate, record?._updatedDate],
        tpv: [record?.fechaExpedicionFactura, record?.fechaOperacion, record?.recordTimestamp, record?.createdAt, record?._createdDate, record?._updatedDate],
        cash: [record?.workDate, record?.fechaOperacion, record?.recordTimestamp, record?.createdAt, record?._createdDate, record?._updatedDate],
        closures: [readMovementField(record, "fechaOperacion"), readMovementField(record, "recordTimestamp"), record?.closeDate, record?.workDate, record?.closedAt, record?.operationDate, record?._createdDate, record?._updatedDate],
        invoices: [record?.fechaExpedicionFactura, record?.fechaOperacion, record?.recordTimestamp, record?.generationTimestamp, record?.createdAt, record?._createdDate, record?._updatedDate],
        inventory: [record?.updatedDate, record?._updatedDate, record?.createdDate, record?._createdDate],
        labor: [record?.workDate, record?.recordedAt, record?.recordedTime, record?._createdDate, record?._updatedDate],
        executionTraces: [record?.occurredAt, record?._createdDate, record?._updatedDate],
    }[domain] || [record?.occurredAt, record?.recordTimestamp, record?.createdAt, record?._createdDate, record?._updatedDate];
    const reference = candidates.find((value) => value !== undefined && value !== null && value !== "");
    return reference === undefined ? fallback : reference;
}
function recordTime(record) {
    return record?._updatedDate || record?.updatedDate || record?._createdDate ||
        record?.createdDate || record?.createdAt || record?.occurredAt || record?.recordTimestamp || record?.slotStart;
}
function recordId(record) {
    const value = record?._id || record?.id || record?.bookingId;
    if (value === undefined || value === null || String(value).trim() === "") {
        throw fail("SHAREPOINT_SYNC_RECORD_ID_MISSING");
    }
    return String(value);
}
function safeRev(value) {
    return String(value ?? "").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "1";
}
function recordRevision(record) {
    const revision = [record?._revision, record?.revision, record?.version]
        .find((value) => (Number.isSafeInteger(value) && value >= 0) ||
            (typeof value === "string" && value.trim() !== ""));
    if (revision !== undefined) return safeRev(revision);
    const updated = iso(record?._updatedDate || record?.updatedDate || recordTime(record));
    return safeRev(updated.replace(/[-:.]/g, ""));
}
function compareRecords(a, b) {
    const byTime = new Date(recordTime(a.record)).getTime() - new Date(recordTime(b.record)).getTime();
    return byTime || a.id.localeCompare(b.id);
}
function fileNameFor(domain, id, revision) {
    const safeId = id.replace(/[^A-Za-z0-9._-]/g, "_").replace(/\.{2,}/g, "_").slice(0, 72) || "record";
    const safeRevision = String(revision).replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 20) || "1";
    const prefix = domain + "__";
    const suffix = "__v" + safeRevision + ".json";
    const boundedId = safeId.slice(0, Math.max(1, 120 - prefix.length - suffix.length));
    const fileName = prefix + boundedId + suffix;
    if (!/^[A-Za-z0-9._-]{1,120}\.json$/.test(fileName)) throw fail("SHAREPOINT_SYNC_FILE_NAME_INVALID");
    return fileName;
}
function readPageResponse(response) {
    if (!Array.isArray(response?.items)) throw fail("SHAREPOINT_SYNC_CMS_RESPONSE_INVALID");
    if (typeof response.hasNext !== "boolean") throw fail("SHAREPOINT_SYNC_CMS_PAGINATION_INVALID");
    return response.items;
}
async function alertFailure(deps, domain, error, traceId) {
    const notify = deps.notifyOperationalAlert || notifyOperationalAlert;
    await notify({
        alertType: "SHAREPOINT_SYNC_FAILED",
        severity: "ERROR",
        message: "La sincronizacion RAW de SharePoint se ha detenido sin avanzar el cursor.",
        data: { domain, errorCode: error?.code || "UNKNOWN" },
        traceId,
        entityId: domain,
        source: "backend/exports/sharePointSync.js",
        dedupeKey: "SHAREPOINT_SYNC_" + domain + "_" + String(error?.code || "UNKNOWN"),
    });
}
async function acquireLock(deps, traceId, now) {
    const read = deps.getItem || getItem;
    const insert = deps.insertItem || insertItem;
    const patch = deps.bulkPatchItems || bulkPatchItems;
    const old = await read(CONTROL, LOCK_ID, CONSISTENCY.STRONG);
    const expiry = old ? new Date(old.expiresAt) : null;
    if (!old) {
        const expiresAt = new Date(now.getTime() + SHAREPOINT_SYNC_CONFIG.LOCK_TTL_MS);
        const row = {
            _id: LOCK_ID, controlType: CONTROL_TYPE.SLOT_LOCK, dedupeKey: LOCK_DEDUPE_KEY,
            serviceId: SERVICE_ID, resourceId: RESOURCE_ID, version: 0, status: "ACTIVE",
            expiresAt, heartbeatAt: now, payload: { lockOwnerId: traceId, lockStatus: "ACTIVE" },
            traceId, _createdDate: now, _updatedDate: now,
        };
        try {
            await insert(CONTROL, row);
            return { ownerId: traceId, version: 0 };
        } catch (error) {
            if (!duplicate(error)) throw error;
            return null;
        }
    }
    if (!Number.isFinite(expiry?.getTime()) || expiry > now) return null;
    const version = Number(old.version);
    if (!Number.isSafeInteger(version) || version < 0) throw fail("SHAREPOINT_SYNC_LOCK_VERSION_INVALID");
    const expiresAt = new Date(now.getTime() + SHAREPOINT_SYNC_CONFIG.LOCK_TTL_MS);
    const result = await patch(CONTROL, [LOCK_ID], [[
        { fieldPath: "expiresAt", action: "SET_FIELD", value: expiresAt },
        { fieldPath: "heartbeatAt", action: "SET_FIELD", value: now },
        { fieldPath: "payload", action: "SET_FIELD", value: { ...payloadOf(old), lockOwnerId: traceId, lockStatus: "ACTIVE" } },
        { fieldPath: "status", action: "SET_FIELD", value: "ACTIVE" },
        { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
    ]], { condition: { filter: { controlType: { $eq: CONTROL_TYPE.SLOT_LOCK }, version: { $eq: version }, expiresAt: { $eq: expiry } } } });
    return patchSucceeded(result, LOCK_ID) ? { ownerId: traceId, version: version + 1 } : null;
}
async function releaseLock(deps, lock) {
    const read = deps.getItem || getItem;
    const patch = deps.bulkPatchItems || bulkPatchItems;
    const row = await read(CONTROL, LOCK_ID, CONSISTENCY.STRONG);
    if (!row || payloadOf(row).lockOwnerId !== lock.ownerId || Number(row.version) !== lock.version) return;
    const at = new Date();
    await patch(CONTROL, [LOCK_ID], [[
        { fieldPath: "expiresAt", action: "SET_FIELD", value: at },
        { fieldPath: "heartbeatAt", action: "SET_FIELD", value: at },
        { fieldPath: "payload", action: "SET_FIELD", value: { ...payloadOf(row), lockStatus: "RELEASED" } },
        { fieldPath: "status", action: "SET_FIELD", value: "RELEASED" },
        { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
    ]], { condition: { filter: { controlType: { $eq: CONTROL_TYPE.SLOT_LOCK }, version: { $eq: lock.version }, expiresAt: { $eq: row.expiresAt } } } });
}
async function readCursor(deps, domain) {
    const read = deps.getItem || getItem;
    const row = await read(CONTROL, "SHAREPOINT_SYNC_CURSOR_" + domain, CONSISTENCY.STRONG);
    const value = payloadOf(row);
    return { row, timestamp: value.timestamp || "1970-01-01T00:00:00.000Z", id: value.id || "" };
}
async function advanceCursor(deps, cursorKey, current, next, traceId) {
    if (!next) return current;
    if (!(await writeCursor(deps, cursorKey, current, next, traceId))) return null;
    return readCursor(deps, cursorKey);
}
async function checkpointPage(deps, cursorKey, cursor, pageLast, state) {
    if (!pageLast || state.dryRun) return cursor;
    const updated = await advanceCursor(deps, cursorKey, cursor, pageLast, state.traceId);
    if (!updated) state.cursorConflict = true;
    else state.last = pageLast;
    return updated;
}
function syncWindow(cursor, now) {
    return {
        start: new Date(new Date(cursor.timestamp).getTime() - SHAREPOINT_SYNC_CONFIG.OVERLAP_WINDOW_MS).toISOString(),
        end: new Date(now.getTime() - SHAREPOINT_SYNC_CONFIG.SAFETY_LAG_MS).toISOString(),
    };
}
async function writeCursor(deps, domain, current, next, traceId) {
    if (!next || (next.timestamp < current.timestamp) ||
        (next.timestamp === current.timestamp && next.id <= current.id)) return true;
    const patch = deps.bulkPatchItems || bulkPatchItems;
    const id = "SHAREPOINT_SYNC_CURSOR_" + domain;
    if (!current.row) {
        const insert = deps.insertItem || insertItem;
        try {
            await insert(CONTROL, {
                _id: id, controlType: CONTROL_TYPE.SYSTEM_FLAG, dedupeKey: id,
                serviceId: SERVICE_ID, resourceId: RESOURCE_ID, version: 0,
                status: "ACTIVE", payload: { timestamp: next.timestamp, id: next.id },
                traceId, _createdDate: new Date(), _updatedDate: new Date(),
            });
            return true;
        } catch (error) {
            if (duplicate(error)) return false;
            throw error;
        }
    }
    const version = Number(current.row.version);
    if (!Number.isSafeInteger(version) || version < 0) throw fail("SHAREPOINT_SYNC_CURSOR_VERSION_INVALID");
    const result = await patch(CONTROL, [id], [[
        { fieldPath: "payload", action: "SET_FIELD", value: { timestamp: next.timestamp, id: next.id } },
        { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
        { fieldPath: "traceId", action: "SET_FIELD", value: traceId },
    ]], { condition: { filter: { controlType: { $eq: CONTROL_TYPE.SYSTEM_FLAG }, version: { $eq: version } } } });
    return patchSucceeded(result, id);
}
function sourceFilter(start, end) {
    return wql.and(wql.gte("_updatedDate", start), wql.lte("_updatedDate", end));
}
async function buildArtifact(domain, record, occurredAt) {
    const referenceAt = documentReferenceTime(domain, record, occurredAt);
    const id = recordId(record);
    const revision = recordRevision(record);
    const sourceCollection = record?.__sharePointSourceCollection || null;
    const nativeSource = record?.__sharePointNativeSource || null;
    const sourceIdentity = sourceCollection || nativeSource || (domain === "executionTraces" ? EXECUTION_TRACE_COLLECTION : domain);
    const sourceRecordRef = await hashSHA256(sourceIdentity + ":" + id);
    const sourceApi = nativeSource ? WIX_SOURCE_APIS[nativeSource] : "backend/dataAccess.queryItems";
    if (nativeSource && !sourceApi) throw fail("SHAREPOINT_SYNC_SOURCE_API_UNMAPPED");
    const sourceKind = sourceCollection ? "WIX_CMS_COLLECTION"
        : nativeSource ? "WIX_NATIVE_API" : "WIX_OPERATIONAL_COLLECTION";
    const content = {
        schemaVersion: "mm-sp-sync/v5",
        mappingVersion: sourceCollection ? "wix-cms-ssot/2" : nativeSource ? "wix-native-ssot/2" : "wix-operational-source/1",
        eventId: sourceIdentity + ":" + sourceRecordRef + ":v" + revision,
        sourceDomain: domain,
        occurredAt: iso(referenceAt),
        sourceRecordRef,
        sourceRevision: revision,
        sourceReference: {
            platform: "WIX",
            sourceKind,
            sourceName: sourceIdentity,
            sourceApi,
            revision,
            recordRef: sourceRecordRef,
        },
    };
    if (domain === "executionTraces") {
        const executionTrace = projectExecutionTrace(record);
        if (!executionTrace) return null;
        content.executionTrace = executionTrace;
    } else if (sourceCollection) {
        const projection = projectWixCmsSourceRecord(sourceCollection, record);
        if (projection.privacyReview.status === "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL") {
            throw fail("SHAREPOINT_SYNC_PRIVACY_REVIEW_REQUIRED");
        }
        content.sourceCollection = sourceCollection;
        content.sourceMetadata = projection.sourceMetadata;
        content.payload = projection.payload;
        content.privacyReview = projection.privacyReview;
        content.projectionStatus = projection.privacyReview.status === "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL"
            ? "SOURCE_FIELDS_PROJECTED_WITH_RESTRICTED_FIELDS_OMITTED"
            : "SOURCE_FIELDS_PROJECTED";
    } else if (nativeSource) {
        const projection = projectNativeWixSourceRecord(nativeSource, record);
        if (projection.privacyReview.status === "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL") {
            throw fail("SHAREPOINT_SYNC_PRIVACY_REVIEW_REQUIRED");
        }
        content.sourceSystem = projection.sourceSystem;
        content.sourceMetadata = projection.sourceMetadata;
        content.payload = projection.payload;
        content.privacyReview = projection.privacyReview;
        content.projectionStatus = projection.privacyReview.status === "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL"
            ? "NATIVE_SOURCE_FIELDS_PROJECTED_WITH_RESTRICTED_FIELDS_OMITTED"
            : "NATIVE_SOURCE_FIELDS_PROJECTED";
    } else {
        content.projectionStatus = "METADATA_ONLY_PENDING_SOURCE_MAPPING";
    }
    if (nativeSource === "WIX_ECOM_PAYMENT" || nativeSource === "WIX_ECOM_REFUND") {
        const relatedOrderId = record?.orderId;
        if (typeof relatedOrderId !== "string" || !relatedOrderId.trim()) {
            throw fail("SHAREPOINT_SYNC_NATIVE_ORDER_LINK_MISSING");
        }
        content.relatedOrderRecordRef = await hashSHA256("WIX_ECOM_ORDER:" + relatedOrderId);
        content.sourceReference.relatedRecord = {
            sourceName: "WIX_ECOM_ORDER",
            sourceApi: WIX_SOURCE_APIS.WIX_ECOM_ORDER,
            recordRef: content.relatedOrderRecordRef,
        };
    }
    return {
        sourceDomain: domain,
        occurredAt: iso(referenceAt),
        timeZone: "Europe/Madrid",
        fileName: fileNameFor(sourceIdentity, sourceRecordRef, revision),
        content,
    };
}
async function uploadRecord(deps, domain, record, occurredAt) {
    const id = recordId(record);
    const artifact = await buildArtifact(domain, record, occurredAt);
    if (!artifact) return { id, timestamp: iso(occurredAt), alreadyExisted: false, skipped: true };
    const upload = deps.uploadAndVerifyCanonicalArtifact || uploadAndVerifyCanonicalArtifact;
    const result = await upload(artifact);
    if (!result?.contentChecksum || typeof result.contentChecksum !== "string" ||
        !/^[a-f0-9]{64}$/i.test(result.contentChecksum)) {
        throw fail("C3_GRAPH_READBACK_CHECKSUM_MISMATCH");
    }
    return { id, timestamp: iso(occurredAt), alreadyExisted: result.alreadyExisted === true };
}
async function preflightRecord(deps, domain, record, occurredAt, state) {
    const artifact = await buildArtifact(domain, record, occurredAt);
    if (!artifact) return { id: recordId(record), timestamp: iso(occurredAt), alreadyExisted: false, skipped: true };
    const checksum = await hashSHA256(JSON.stringify(artifact.content));
    if (!/^[a-f0-9]{64}$/i.test(checksum)) throw fail("SHAREPOINT_SYNC_PREFLIGHT_CHECKSUM_INVALID");
    const folderPath = resolveRawSourceMonthPath({
        sourceDomain: domain, occurredAt: artifact.occurredAt, timeZone: artifact.timeZone,
    });
    if (!state.routes.has(folderPath)) {
        const verify = deps.verifyCanonicalRawSourceFolder || verifyCanonicalRawSourceFolder;
        const folder = await verify({
            sourceDomain: domain, occurredAt: artifact.occurredAt, timeZone: artifact.timeZone,
        });
        if (folder?.folderPath !== folderPath || typeof folder.folderId !== "string" || !folder.folderId) {
            throw fail("SHAREPOINT_SYNC_PREFLIGHT_FOLDER_INVALID");
        }
        state.routes.set(folderPath, { folderPath, folderId: folder.folderId });
    }
    state.preflighted += 1;
    return { id: recordId(record), timestamp: iso(occurredAt), alreadyExisted: false };
}
async function processRecord(deps, domain, record, occurredAt, state) {
    state.read += 1;
    return state.dryRun
        ? preflightRecord(deps, domain, record, occurredAt, state)
        : uploadRecord(deps, domain, record, occurredAt);
}
async function processCmsSource(deps, domain, collection, window, state, cursorKey, cursor) {
    const read = deps.queryItems || queryItems;
    let offset = 0;
    while (true) {
        if (state.elapsed() >= SHAREPOINT_SYNC_CONFIG.TIME_BUDGET_MS) return false;
        const domainFilter = domain === "closures"
            ? wql.and(sourceFilter(window.start, window.end),
                wql.eq("movementType", "TPV_TICKET_Z"),
                wql.eq("payloadFiscal.logicalCollection", TPV_COLLECTIONS.TICKET_Z))
            : sourceFilter(window.start, window.end);
        const page = await read({
            dataCollectionId: collection,
            filter: domainFilter,
            sort: [{ fieldName: "_updatedDate", order: "ASC" }, { fieldName: "_id", order: "ASC" }],
            limit: SHAREPOINT_SYNC_CONFIG.BATCH_LIMIT,
            offset,
            consistency: CONSISTENCY.STRONG,
        });
        const rows = readPageResponse(page).map((record) => ({ record, id: recordId(record) })).sort(compareRecords);
        let pageLast = null;
        for (const entry of rows) {
            const timestamp = iso(recordTime(entry.record));
            if (timestamp < window.start || timestamp > window.end ||
                timestamp < cursor.timestamp || (timestamp === cursor.timestamp && entry.id <= cursor.id)) continue;
            const sourceRecord = { ...entry.record, __sharePointSourceCollection: collection };
            // payloadFiscal is only a Wix-side selector for Z tickets; never export the fiscal envelope.
            if (domain === "closures") delete sourceRecord.payloadFiscal;
            const item = await processRecord(deps, domain, sourceRecord, timestamp, state);
            if (item.skipped) state.skipped = (state.skipped || 0) + 1;
            else if (!state.dryRun) state.synced += item.alreadyExisted ? 0 : 1;
            if (!pageLast || timestamp > pageLast.timestamp ||
                (timestamp === pageLast.timestamp && item.id > pageLast.id)) pageLast = { timestamp, id: item.id };
            if (state.elapsed() >= SHAREPOINT_SYNC_CONFIG.TIME_BUDGET_MS) {
                cursor = await checkpointPage(deps, cursorKey, cursor, pageLast, state);
                return false;
            }
        }
        cursor = await checkpointPage(deps, cursorKey, cursor, pageLast, state);
        if (!cursor) return false;
        if (!page?.hasNext || rows.length === 0) return true;
        offset += rows.length;
    }
}
// Native cursor APIs sort by timestamp only. Do not discard equal-timestamp IDs:
// page boundaries have no guaranteed secondary ID order; create-only uploads make replay safe.
async function processNativeBookings(deps, window, state, cursor) {
    const queryExtendedBookings = nativeBookingsQuery(deps);
    if (typeof queryExtendedBookings !== "function") throw fail("SHAREPOINT_SYNC_BOOKINGS_READER_UNAVAILABLE");
    let pageCursor = null;
    do {
        if (state.elapsed() >= SHAREPOINT_SYNC_CONFIG.TIME_BUDGET_MS) return false;
        const query = pageCursor
            ? { cursorPaging: { limit: SHAREPOINT_SYNC_CONFIG.BATCH_LIMIT, cursor: pageCursor } }
            : {
                filter: {
                    $and: [
                        { "booking.updatedDate": { $gte: window.start } },
                        { "booking.updatedDate": { $lte: window.end } },
                        { "booking.status": { $in: ["CREATED", "CONFIRMED", "CANCELED", "PENDING", "DECLINED", "WAITING_LIST"] } },
                    ],
                },
                sort: [{ fieldName: "booking.updatedDate", order: "ASC" }],
                cursorPaging: { limit: SHAREPOINT_SYNC_CONFIG.BATCH_LIMIT },
            };
        const response = await queryExtendedBookings(query, {});
        if (!Array.isArray(response?.extendedBookings)) throw fail("SHAREPOINT_SYNC_BOOKINGS_RESPONSE_INVALID");
        const rows = response.extendedBookings;
        let pageLast = null;
        for (const extendedBooking of rows) {
            const booking = extendedBooking?.booking;
            if (!booking || typeof booking !== "object") throw fail("SHAREPOINT_SYNC_BOOKING_SHAPE_INVALID");
            const occurredAt = recordTime(booking);
            if (!occurredAt) throw fail("SHAREPOINT_SYNC_BOOKING_TIMESTAMP_MISSING");
            const timestamp = iso(occurredAt);
            const id = recordId(booking);
            if (timestamp < window.start || timestamp > window.end ||
                timestamp < cursor.timestamp) continue;
            const sourceBooking = { ...booking, __sharePointNativeSource: "WIX_BOOKINGS_V2" };
            const item = await processRecord(deps, "bookings", sourceBooking, occurredAt, state);
            if (!state.dryRun) state.synced += item.alreadyExisted ? 0 : 1;
            if (!pageLast || timestamp > pageLast.timestamp ||
                (timestamp === pageLast.timestamp && item.id > pageLast.id)) pageLast = { timestamp, id: item.id };
            if (state.elapsed() >= SHAREPOINT_SYNC_CONFIG.TIME_BUDGET_MS) {
                cursor = await checkpointPage(deps, "bookings_native", cursor, pageLast, state);
                return false;
            }
        }
        cursor = await checkpointPage(deps, "bookings_native", cursor, pageLast, state);
        if (!cursor) return false;
        pageCursor = response?.pagingMetadata?.cursors?.next || null;
    } while (pageCursor);
    return true;
}
async function processNativeInventory(deps, window, state, cursor) {
    const search = deps.searchInventoryItems || searchInventoryItemsElevated;
    if (typeof search !== "function") throw fail("SHAREPOINT_SYNC_INVENTORY_READER_UNAVAILABLE");
    let pageCursor = null;
    do {
        if (state.elapsed() >= SHAREPOINT_SYNC_CONFIG.TIME_BUDGET_MS) return false;
        // Search cursors retain the initial filter and sort; subsequent pages
        // must pass only cursorPaging, as required by the Catalog V3 contract.
        const query = pageCursor
            ? { cursorPaging: { limit: SHAREPOINT_SYNC_CONFIG.BATCH_LIMIT, cursor: pageCursor } }
            : {
                filter: {
                    $and: [
                        { updatedDate: { $gte: window.start } },
                        { updatedDate: { $lte: window.end } },
                    ],
                },
                sort: [{ fieldName: "updatedDate", order: "ASC" }],
                cursorPaging: { limit: SHAREPOINT_SYNC_CONFIG.BATCH_LIMIT },
            };
        const response = await search(query);
        if (!Array.isArray(response?.inventoryItems)) throw fail("SHAREPOINT_SYNC_INVENTORY_RESPONSE_INVALID");
        const rows = response.inventoryItems;
        let pageLast = null;
        for (const inventoryItem of rows) {
            if (!inventoryItem || typeof inventoryItem !== "object") {
                throw fail("SHAREPOINT_SYNC_INVENTORY_ITEM_SHAPE_INVALID");
            }
            const occurredAt = recordTime(inventoryItem);
            if (!occurredAt) throw fail("SHAREPOINT_SYNC_INVENTORY_TIMESTAMP_MISSING");
            const timestamp = iso(occurredAt);
            const id = recordId(inventoryItem);
            if (timestamp < window.start || timestamp > window.end ||
                timestamp < cursor.timestamp) continue;
            const sourceItem = {
                ...inventoryItem,
                _id: inventoryItem._id || inventoryItem.id,
                __sharePointNativeSource: "WIX_STORES_INVENTORY_ITEM",
            };
            const item = await processRecord(deps, "inventory", sourceItem, occurredAt, state);
            if (!state.dryRun) state.synced += item.alreadyExisted ? 0 : 1;
            if (!pageLast || timestamp > pageLast.timestamp ||
                (timestamp === pageLast.timestamp && item.id > pageLast.id)) pageLast = { timestamp, id: item.id };
            if (state.elapsed() >= SHAREPOINT_SYNC_CONFIG.TIME_BUDGET_MS) {
                cursor = await checkpointPage(deps, "inventory_native", cursor, pageLast, state);
                return false;
            }
        }
        cursor = await checkpointPage(deps, "inventory_native", cursor, pageLast, state);
        if (!cursor) return false;
        pageCursor = response?.pagingMetadata?.cursors?.next || null;
    } while (pageCursor);
    return true;
}
async function processEcom(deps, domain, window, state, cursor) {
    const search = Object.prototype.hasOwnProperty.call(deps, "searchOrders")
        ? deps.searchOrders
        : searchOrdersElevated;
    const transactions = Object.prototype.hasOwnProperty.call(deps, "listTransactionsForSingleOrder")
        ? deps.listTransactionsForSingleOrder
        : listTransactionsElevated;
    if (typeof search !== "function") throw fail("SHAREPOINT_SYNC_ECOM_READER_UNAVAILABLE");
    if (domain !== "orders" && typeof transactions !== "function") throw fail("SHAREPOINT_SYNC_ECOM_TRANSACTIONS_READER_UNAVAILABLE");
    let pageCursor = null;
    do {
        if (state.elapsed() >= SHAREPOINT_SYNC_CONFIG.TIME_BUDGET_MS) return false;
        // The official @wix/ecom SDK accepts CursorSearch directly. Its
        // searchable/sortable order timestamp is _updatedDate (not updatedDate).
        const response = await search({
            filter: {
                $and: [
                    { _updatedDate: { $gte: window.start } },
                    { _updatedDate: { $lte: window.end } },
                    { status: { $in: ["APPROVED", "PENDING", "REJECTED", "CANCELED"] } },
                ],
            },
            sort: [{ fieldName: "_updatedDate", order: "ASC" }],
            cursorPaging: { limit: SHAREPOINT_SYNC_CONFIG.BATCH_LIMIT, ...(pageCursor ? { cursor: pageCursor } : {}) },
        });
        if (!Array.isArray(response?.orders)) throw fail("SHAREPOINT_SYNC_ECOM_ORDERS_RESPONSE_INVALID");
        const rows = response.orders;
        let pageLast = null;
        for (const order of rows) {
            const orderTime = recordTime(order);
            if (!orderTime) throw fail("SHAREPOINT_SYNC_ORDER_TIMESTAMP_MISSING");
            const timestamp = iso(orderTime);
            const orderId = recordId(order);
            if (timestamp < cursor.timestamp) continue;
            if (domain === "orders") {
                const sourceOrder = { ...order, __sharePointNativeSource: "WIX_ECOM_ORDER" };
                const item = await processRecord(deps, domain, sourceOrder, timestamp, state);
                if (!state.dryRun) state.synced += item.alreadyExisted ? 0 : 1;
            } else {
                const transactionResult = await transactions(orderId);
                const orderTransactions = transactionResult?.orderTransactions || transactionResult?.data?.orderTransactions || transactionResult?.data || transactionResult;
                if (!Array.isArray(orderTransactions?.payments) || !Array.isArray(orderTransactions?.refunds)) {
                    throw fail("SHAREPOINT_SYNC_ECOM_TRANSACTIONS_RESPONSE_INVALID");
                }
                if (orderTransactions.orderId && String(orderTransactions.orderId) !== orderId) {
                    throw fail("SHAREPOINT_SYNC_ECOM_TRANSACTION_ORDER_MISMATCH");
                }
                const records = domain === "payments" ? orderTransactions.payments : orderTransactions.refunds;
                for (const record of records) {
                    if (record?.orderId && String(record.orderId) !== orderId) {
                        throw fail("SHAREPOINT_SYNC_ECOM_TRANSACTION_ORDER_MISMATCH");
                    }
                    const normalized = {
                        ...record,
                        _id: record.id || record._id,
                        _updatedDate: record.updatedDate || record._updatedDate || record.createdDate || record._createdDate,
                        orderId,
                        __sharePointNativeSource: domain === "payments" ? "WIX_ECOM_PAYMENT" : "WIX_ECOM_REFUND",
                    };
                    const occurredAt = recordTime(normalized);
                    if (!occurredAt) throw fail("SHAREPOINT_SYNC_TIMESTAMP_MISSING");
                    const item = await processRecord(deps, domain, normalized, occurredAt, state);
                    if (!state.dryRun) state.synced += item.alreadyExisted ? 0 : 1;
                    if (state.elapsed() >= SHAREPOINT_SYNC_CONFIG.TIME_BUDGET_MS) {
                        cursor = await checkpointPage(deps, domain, cursor, pageLast, state);
                        return false;
                    }
                }
            }
            pageLast = { timestamp, id: orderId };
            if (state.elapsed() >= SHAREPOINT_SYNC_CONFIG.TIME_BUDGET_MS) {
                cursor = await checkpointPage(deps, domain, cursor, pageLast, state);
                return false;
            }
        }
        cursor = await checkpointPage(deps, domain, cursor, pageLast, state);
        if (!cursor) return false;
        pageCursor = response?.metadata?.cursors?.next || response?.pagingMetadata?.cursors?.next || null;
    } while (pageCursor);
    return true;
}
export async function runSharePointSync({ domains = DEFAULT_DOMAINS, dryRun = false, deps = {} } = {}) {
    // External SharePoint writes stay disabled by default. The injected flag is
    // an internal test adapter only; the scheduled cron supplies no deps and
    // therefore cannot bypass the production SSOT gate. Read-only dryRun is
    // intentionally available while the writer remains disabled.
    const syncEnabled = deps.sharePointSyncEnabled === true || SHAREPOINT_SYNC_CONFIG.ENABLED === true;
    if (!syncEnabled && dryRun !== true) {
        return { status: "SKIPPED", reason: "SHAREPOINT_SYNC_DISABLED", synced: 0 };
    }
    const includesExecutionTraces = Array.isArray(domains) && domains.includes("executionTraces");
    if (includesExecutionTraces &&
        (deps.executionTracesSyncEnabled ?? EXECUTION_TRACES_SYNC_ENABLED) !== true &&
        dryRun !== true) {
        return { status: "SKIPPED", reason: "EXECUTION_TRACES_SYNC_DISABLED", synced: 0 };
    }
    const traceId = (deps.makeTraceId || makeTraceId)("sharepoint-sync");
    const wallClock = deps.monotonicNow || (() => Date.now());
    const started = wallClock();
    const elapsed = () => wallClock() - started;
    const now = deps.now ? new Date(deps.now()) : new Date();
    const lock = dryRun ? null : await acquireLock(deps, traceId, now);
    if (!dryRun && !lock) return { status: "SKIPPED", reason: "SHAREPOINT_SYNC_LOCKED", synced: 0 };
    const result = { status: "SUCCESS", synced: 0, domains: {} };
    try {
        for (const domain of domains) {
            if (!SUPPORTED_DOMAINS.includes(domain)) throw fail("SHAREPOINT_SYNC_DOMAIN_UNSUPPORTED");
            const sources = [[domain, DOMAIN_SOURCES[domain]?.[0] || null]];
            const domainState = { synced: 0, read: 0, preflighted: 0, skipped: 0, routes: new Map() };
            let complete = true;
            for (const [, collection] of sources) {
                const cursorKey = domain === "cash" ? "cash_movimientos" : domain === "closures" ? "cash_cierres" : domain === "inventory" ? "inventory_native" : domain === "bookings" ? "bookings_native" : domain;
                const cursor = await readCursor(deps, cursorKey);
                const window = syncWindow(cursor, now);
                const state = {
                    traceId, synced: 0, read: 0, preflighted: 0, skipped: 0, routes: domainState.routes,
                    dryRun, last: null, elapsed, cursorConflict: false,
                };
                try {
                    if (domain === "bookings") {
                        const nativeState = {
                            traceId, synced: 0, read: 0, preflighted: 0, skipped: 0, routes: domainState.routes,
                            dryRun, last: null, elapsed, cursorConflict: false,
                        };
                        complete = await processNativeBookings(deps, window, nativeState, cursor);
                        domainState.synced += nativeState.synced;
                        domainState.read += nativeState.read;
                        domainState.preflighted += nativeState.preflighted;
                        domainState.skipped += nativeState.skipped || 0;
                        if (!complete) state.cursorConflict = nativeState.cursorConflict;
                    } else if (domain === "inventory") {
                        complete = await processNativeInventory(deps, window, state, cursor);
                    } else if (["orders", "payments", "refunds"].includes(domain)) {
                        complete = await processEcom(deps, domain, window, state, cursor);
                    } else {
                        complete = await processCmsSource(deps, domain, collection || DOMAIN_SOURCES[domain][0],
                            window, state, cursorKey, cursor);
                    }
                    domainState.synced += state.synced;
                    domainState.read += state.read;
                    domainState.preflighted += state.preflighted;
                    domainState.skipped += state.skipped || 0;
                    if (!complete) {
                        result.status = "PARTIAL";
                        result.domains[domain] = {
                            status: state.cursorConflict ? "CURSOR_CAS_CONFLICT" : "TIME_BUDGET_EXHAUSTED",
                            synced: domainState.synced,
                            skipped: domainState.skipped,
                        };
                        break;
                    }
                } catch (error) {
                    if (!dryRun) await alertFailure(deps, domain, error, traceId);
                    result.status = "FAILED";
                    result.domains[domain] = { status: "FAILED_CLOSED", code: error?.code || "UNKNOWN", synced: 0 };
                    complete = false;
                    break;
                }
            }
            if (!complete) {
                const failedDomain = result.domains[domain];
                if (failedDomain?.status === "FAILED_CLOSED" &&
                    failedDomain.code === "SHAREPOINT_SYNC_PRIVACY_REVIEW_REQUIRED") {
                    continue;
                }
                break;
            }
            result.synced += domainState.synced;
            result.domains[domain] = dryRun
                ? { status: "READ_ONLY", read: domainState.read, payloadsPreflighted: domainState.preflighted, skipped: domainState.skipped, routesVerified: [...domainState.routes.keys()] }
                : { status: "SUCCESS", synced: domainState.synced, skipped: domainState.skipped };
        }
        return result;
    } finally {
        if (lock) await releaseLock(deps, lock);
    }
}
