/*
=============================================================================
MODULE: backend/dataAccess.js
VERSION: v2.6-SDK-QUERY-HYBRID
RESPONSIBILITY: Capa unica de acceso elevado a colecciones CMS.
STANDARDS: G10 ASCII Strict. Sin suppressAuth. Acceso CMS centralizado
  exclusivamente mediante @wix/data.
=============================================================================
*/

import { items } from "@wix/data";
import { logger } from "backend/logger";
import { resolveCmsDraftMaintenanceMode, withDraftServerMaintenanceScope } from "backend/cmsDraftMaintenancePolicy";
import { assertAdminDraftMaintenanceAllowed } from "backend/dataAccessPolicy";
import { auth } from "@wix/essentials";
import { BUSINESS_COLLECTIONS, OPERATIONAL_COLLECTIONS, CONTROL_TYPE, SINGLETONS } from "backend/internalConfig";
import {
    assertControlOperativo,
    assertCanonicalControlFields,
    assertCitasF2Insert,
    assertRegistrosHorariosStaff,
    assertMapaStaffRecord,
    assertCajaActualRecord,
    assertHistoricoCierresZ,
    assertMovimientosCajaRequiredFields,
    assertAccountingLedgerRecord,
    assertTransaccionesTPVRecord,
} from "backend/validation";
import {
    assertBulkPatchAllowed,
    assertInsertAllowed,
    assertUpdateAllowed,
    assertSaveAllowed,
    assertRemoveAllowed,
    assertBulkUpdateAllowed,
    assertBulkMutationDisabled,
    assertAeatFiscalOutboxUpdate,
} from "backend/dataAccessPolicy";

const DATA_ACCESS_ERROR = "DATA_ACCESS_ERROR";

export const CONSISTENCY = Object.freeze({
    STRONG: Object.freeze({ consistentRead: true }),
    EVENTUAL: Object.freeze({}),
});

export const order = Object.freeze({
    asc: (fieldName) => [{ fieldName, order: "ASC" }],
    desc: (fieldName) => [{ fieldName, order: "DESC" }],
});

/*
 * Errores unificados: mensaje generico para no filtrar informacion
 * al exterior, codigo especifico en .code para diagnostico interno.
 */
function dataAccessError(code) {
    const error = new Error(DATA_ACCESS_ERROR);
    if (code) error.code = code;
    return error;
}

function fieldClause(field, operator, value) {
    return { [String(field)]: { [operator]: value } };
}

function asArray(value) {
    return Array.isArray(value) ? value : [value];
}

export const wql = Object.freeze({
    eq: (field, value) => fieldClause(field, "$eq", value),
    ne: (field, value) => fieldClause(field, "$ne", value),
    gt: (field, value) => fieldClause(field, "$gt", value),
    gte: (field, value) => fieldClause(field, "$gte", value),
    lt: (field, value) => fieldClause(field, "$lt", value),
    lte: (field, value) => fieldClause(field, "$lte", value),
    in: (field, values) => fieldClause(field, "$in", asArray(values)),
    hasSome: (field, values) =>
        fieldClause(field, "$hasSome", asArray(values)),
    hasAll: (field, values) =>
        fieldClause(field, "$hasAll", asArray(values)),
    startsWith: (field, value) =>
        fieldClause(field, "$startsWith", value),
    and: (...clauses) => ({ $and: clauses.filter(Boolean) }),
    or: (...clauses) => ({ $or: clauses.filter(Boolean) }),
});

function buildOptions(consistency) {
    if (!consistency) return {};
    if (
        consistency === CONSISTENCY.STRONG ||
        consistency?.consistentRead === true ||
        String(consistency?.consistencyMode || "").toLowerCase() === "strong" ||
        String(consistency || "").toLowerCase() === "strong"
    ) {
        return { consistentRead: true };
    }
    return {};
}

function normalizeLimit(value) {
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 2147483647) {
        throw dataAccessError("QUERY_LIMIT_INVALID");
    }
    return parsed;
}

function normalizeOffset(value) {
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 2147483647) {
        throw dataAccessError("QUERY_OFFSET_INVALID");
    }
    return parsed;
}

function normalizeSort(sort) {
    if (sort === undefined || sort === null) return [];
    if (!Array.isArray(sort)) {
        throw dataAccessError("QUERY_SORT_INVALID");
    }

    return sort.map((entry) => {
        let fieldName;
        let rawOrder = "ASC";

        if (typeof entry === "string") {
            const parts = entry.trim().split(/\s+/);
            if (!parts[0] || parts.length > 2) {
                throw dataAccessError("QUERY_SORT_INVALID");
            }
            fieldName = parts[0];
            if (parts.length === 2) rawOrder = parts[1];
        } else if (entry && typeof entry === "object" && !Array.isArray(entry)) {
            if (Object.prototype.hasOwnProperty.call(entry, "direction")) {
                throw dataAccessError("QUERY_SORT_DIRECTION_UNSUPPORTED");
            }
            if (typeof entry.fieldName !== "string") {
                throw dataAccessError("QUERY_SORT_FIELD_INVALID");
            }
            fieldName = entry.fieldName.trim();
            if (entry.order !== undefined) rawOrder = entry.order;
        } else {
            throw dataAccessError("QUERY_SORT_INVALID");
        }

        if (!fieldName || fieldName.length > 1000) {
            throw dataAccessError("QUERY_SORT_FIELD_INVALID");
        }
        if (typeof rawOrder !== "string") {
            throw dataAccessError("QUERY_SORT_ORDER_INVALID");
        }
        const normalizedOrder = rawOrder.trim().toUpperCase();
        if (normalizedOrder !== "ASC" && normalizedOrder !== "DESC") {
            throw dataAccessError("QUERY_SORT_ORDER_INVALID");
        }

        return { fieldName, order: normalizedOrder };
    });
}

const elevatedGet = auth.elevate(items.get);
const elevatedRemove = auth.elevate(items.remove);
const elevatedInsert = auth.elevate(items.insert);
const elevatedUpdate = auth.elevate(items.update);
const elevatedSave = auth.elevate(items.save);
const elevatedQuery = auth.elevate(items.query);
const elevatedBulkPatch = auth.elevate(items.bulkPatch);
const elevatedBulkUpdate = auth.elevate(items.bulkUpdate);

async function executeQuery({
    collection,
    filter,
    sort,
    limit = 100,
    offset = 0,
    consistency,
}) {
    const queryRequest = {
        paging: {
            limit: normalizeLimit(limit),
            offset: normalizeOffset(offset),
        },
    };

    if (filter) queryRequest.filter = filter;

    const normalizedSort = normalizeSort(sort);
    if (normalizedSort.length > 0) queryRequest.sort = normalizedSort;

    const response = await elevatedQuery(collection, queryRequest, {
        ...buildOptions(consistency),
        returnTotalCount: true,
    });

    const resultItems = Array.isArray(response?.items) ? response.items : [];
    const totalCount = Number(
        response?.totalCount ?? response?.pagingMetadata?.total
    );

    if (!Number.isFinite(totalCount)) {
        throw dataAccessError("WIX_DATA_QUERY_COUNT_MISSING");
    }

    return { items: resultItems, totalCount };
}

async function executeCount({ collection, filter, consistency }) {
    const result = await executeQuery({
        collection,
        filter,
        limit: 1,
        offset: 0,
        consistency,
    });
    return result.totalCount;
}

export async function queryItems({
    dataCollectionId,
    filter,
    sort,
    limit = 100,
    offset = 0,
    consistency,
}) {
    const pageLimit = normalizeLimit(limit);
    const pageOffset = normalizeOffset(offset);

    const result = await executeQuery({
        collection: dataCollectionId,
        filter,
        sort,
        limit: pageLimit,
        offset: pageOffset,
        consistency,
    });

    const hasNext = pageOffset + result.items.length < result.totalCount;

    return {
        items: result.items,
        totalCount: result.totalCount,
        hasNext,
        next: hasNext
            ? () => queryItems({
                  dataCollectionId,
                  filter,
                  sort,
                  limit: pageLimit,
                  offset: pageOffset + result.items.length,
                  consistency,
              })
            : null,
    };
}

export async function queryFirstItem({
    dataCollectionId,
    filter,
    consistency,
}) {
    const result = await queryItems({
        dataCollectionId,
        filter,
        limit: 1,
        offset: 0,
        consistency,
    });
    return result.items[0] || null;
}

export async function countItems(collection, filter, consistency) {
    return executeCount({ collection, filter, consistency });
}

function isMissingDataItemError(error) {
    const code = String(
        error?.code ||
        error?.errorCode ||
        error?.jsonContent?.errorCode ||
        ""
    ).toUpperCase();

    const broadCode = String(
        error?.broadCode ||
        error?.details?.broadCode ||
        error?.jsonContent?.broadCode ||
        ""
    ).toUpperCase();

    const message = String(
        error?.message ||
        error?.jsonPayload?.message ||
        ""
    ).toUpperCase();

    return code === "WDE0073" ||
        code === "WD_ITEM_DOES_NOT_EXIST" ||
        broadCode === "WD_ITEM_DOES_NOT_EXIST" ||
        message.includes("WDE0073") ||
        message.includes("WD_ITEM_DOES_NOT_EXIST") ||
        message.includes("DOES NOT EXIST IN COLLECTION");
}

export async function getItem(collection, id, consistency) {
    if (typeof collection !== "string" || !collection.trim()) {
        throw dataAccessError("DATA_COLLECTION_REQUIRED");
    }
    if (typeof id !== "string" || !id.trim()) {
        throw dataAccessError("DATA_ITEM_ID_REQUIRED");
    }

    const normalizedCollection = collection.trim();
    const normalizedId = id.trim();

    try {
        return await elevatedGet(
            normalizedCollection,
            normalizedId,
            buildOptions(consistency)
        );
    } catch (error) {
        if (isMissingDataItemError(error)) return null;
        throw error;
    }
}

export function insertItem(collection, item) {
    assertInsertAllowed(collection, item);
    if (collection === BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) {
        assertControlOperativo(item);
        assertCanonicalControlFields(item);
    } else if (collection === BUSINESS_COLLECTIONS.CITAS_F2) {
        assertCitasF2Insert(item);
    } else if (collection === BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF) {
        assertRegistrosHorariosStaff(item);
    } else if (collection === BUSINESS_COLLECTIONS.MAPA_STAFF) {
        assertMapaStaffRecord(item);
    } else if (collection === BUSINESS_COLLECTIONS.CAJA_ACTUAL) {
        assertCajaActualRecord(item);
    } else if (collection === BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) {
        assertMovimientosCajaRequiredFields(item);
    } else if (collection === BUSINESS_COLLECTIONS.TRANSACCIONES_TPV) {
        assertTransaccionesTPVRecord(item);
    } else if (collection === BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z) {
        assertHistoricoCierresZ(item);
    } else if (collection === BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE) {
        assertAccountingLedgerRecord(item);
    }
    return elevatedInsert(collection, item);
}

/** Dedicated append-only writer for synthetic QA annotations; never enters the CMS Draft maintenance path. */
export function insertQaE2eAnnotation(item) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        typeof item._id !== "string" || !item._id.startsWith("QA_") ||
        item.recordNature !== "SYNTHETIC_TEST" ||
        item.environment !== "WIX_LIVE_CMS") {
        throw dataAccessError("QA_E2E_ANNOTATION_INVALID");
    }
    return elevatedInsert("QAE2ESimulaciones", item);
}

export async function removeQaE2eAnnotation(id, expectedUpdatedDate) {
    const normalizedId = String(id || "").trim();
    if (!normalizedId) throw dataAccessError("QA_E2E_ANNOTATION_ID_REQUIRED");
    const existing = await getItem("QAE2ESimulaciones", normalizedId, CONSISTENCY.STRONG);
    if (!existing || existing.recordNature !== "SYNTHETIC_TEST" ||
        existing.environment !== "WIX_LIVE_CMS") {
        throw dataAccessError("QA_E2E_ANNOTATION_REMOVE_SCOPE_DENIED");
    }
    assertExpectedVersion(existing, expectedUpdatedDate);
    await elevatedRemove("QAE2ESimulaciones", normalizedId, {});
    if (await getItem("QAE2ESimulaciones", normalizedId, CONSISTENCY.STRONG)) {
        throw dataAccessError("QA_E2E_ANNOTATION_REMOVE_READBACK_FAILED");
    }
    return { _id: normalizedId, deleted: true };
}

export async function updateItem(collection, item) {
    assertUpdateAllowed(collection, item);
    if (collection === "AeatFiscalOutbox") {
        const previous = await getItem(collection, item?._id, CONSISTENCY.STRONG);
        if (!previous) throw dataAccessError("AEAT_FISCAL_OUTBOX_UPDATE_TARGET_NOT_FOUND");
        const next = { ...previous, ...item };
        assertAeatFiscalOutboxUpdate(previous, next);
        return elevatedUpdate(collection, next);
    }
    return elevatedUpdate(collection, item);
}

export function saveItem(collection, item) {
    assertSaveAllowed(collection, item);
    return elevatedSave(collection, item);
}

export async function removeById(collection, idOrItem, options = {}) {
    const id = idOrItem && typeof idOrItem === "object"
        ? idOrItem._id || idOrItem.id
        : idOrItem;
    if (typeof id !== "string" || !id.trim()) {
        throw dataAccessError("REMOVE_ID_REQUIRED");
    }
    const existing = await getItem(collection, id, CONSISTENCY.STRONG);
    if (!existing) throw dataAccessError("REMOVE_TARGET_NOT_FOUND");

    if (collection === OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) {
        const expectedType = options.expectedControlType;
        if (!expectedType || existing.controlType !== expectedType) {
            throw dataAccessError("CONTROL_TYPE_MISMATCH");
        }
        const retirementStatus = {
            [CONTROL_TYPE.DUAL_CACHE]: "INVALIDATED",
            [CONTROL_TYPE.DAYS_CACHE]: "INVALIDATED",
            [CONTROL_TYPE.DISPLAY_TOKEN]: "CONSUMED",
            [CONTROL_TYPE.SLOT_LOCK]: "RELEASED",
        }[expectedType];
        const expiryOnlyRetirement = expectedType === CONTROL_TYPE.RATE_LIMIT;
        if (retirementStatus || expiryOnlyRetirement) {
            const expiresAt = existing.expiresAt instanceof Date
                ? existing.expiresAt
                : new Date(existing.expiresAt);
            if (!Number.isFinite(expiresAt.getTime())) {
                throw dataAccessError("CMS_RETIREMENT_EXPIRY_REQUIRED");
            }
            const version = Number(existing.version);
            if (expiryOnlyRetirement && (!Number.isSafeInteger(version) || version < 0)) {
                throw dataAccessError("CMS_RETIREMENT_VERSION_REQUIRED");
            }
            const modifications = retirementStatus
                ? [
                    { fieldPath: "status", action: "SET_FIELD", value: retirementStatus },
                    { fieldPath: "expiresAt", action: "SET_FIELD", value: new Date(0) },
                ]
                : [{ fieldPath: "expiresAt", action: "SET_FIELD", value: new Date(0) }];
            const conditionFilter = {
                controlType: { $eq: expectedType },
                ...(expiryOnlyRetirement
                    ? { version: { $eq: version } }
                    : { expiresAt: { $eq: existing.expiresAt } }),
            };
            const result = await bulkPatchItems(collection, [id], modifications, {
                condition: { filter: conditionFilter },
            });
            if (!Array.isArray(result?.updatedItemIds) || !result.updatedItemIds.includes(id)) {
                throw dataAccessError("CMS_RETIREMENT_CONFLICT");
            }
            return {
                _id: id,
                deleted: false,
                retired: true,
                status: retirementStatus || existing.status || null,
            };
        }
    }

    assertRemoveAllowed(collection, id);
    throw dataAccessError("CMS_DELETE_PROHIBITED");
}


function assertAdminDraftMode(collection, operation) {
    if (resolveCmsDraftMaintenanceMode() !== "DRAFT_MAINTENANCE") {
        throw dataAccessError("CMS_DRAFT_PRODUCTION_LOCKED");
    }
    assertAdminDraftMaintenanceAllowed(collection, operation);
}

function normalizeExpectedUpdatedDate(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (!value || !Number.isFinite(date.getTime())) {
        throw dataAccessError("CMS_DRAFT_EXPECTED_VERSION_REQUIRED");
    }
    return date.getTime();
}

function assertExpectedVersion(existing, expectedUpdatedDate) {
    const expected = normalizeExpectedUpdatedDate(expectedUpdatedDate);
    const actual = existing?._updatedDate instanceof Date
        ? existing._updatedDate.getTime()
        : new Date(existing?._updatedDate).getTime();
    if (!Number.isFinite(actual) || actual !== expected) {
        throw dataAccessError("CMS_DRAFT_CONCURRENCY_CONFLICT");
    }
}

const PROTECTED_QA_EVIDENCE_RUN_IDS = new Set([
    "TPV-1797976047595",
]);

function assertDraftSyntheticRemovalSafe(collection, existing) {
    if (PROTECTED_QA_EVIDENCE_RUN_IDS.has(String(existing?.testRunId || "").trim())) {
        throw dataAccessError("CMS_DRAFT_SYNTHETIC_REMOVE_EVIDENCE_PROTECTED");
    }
    const isSyntheticEvidence = existing?.recordNature === "qa-evidence" &&
        existing?.environment === "synthetic" &&
        typeof existing?.testRunId === "string" &&
        existing.testRunId.trim().length > 0;
    if (!isSyntheticEvidence) {
        throw dataAccessError("CMS_DRAFT_SYNTHETIC_REMOVE_MARKER_REQUIRED");
    }
    if (collection === "QAE2ESimulaciones") {
        if (typeof existing.qaMarker !== "string" || !existing.qaMarker.trim()) {
            throw dataAccessError("CMS_DRAFT_SYNTHETIC_REMOVE_MARKER_REQUIRED");
        }
        return;
    }
    if (collection === BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) {
        if (existing.recordSource !== "qa" ||
            existing.fixtureId !== existing.testRunId ||
            existing.projectionStatus !== "not-projected" ||
            existing.estadoEnvioAEAT !== "aislado-no-enviado" ||
            existing.cashOperationType !== "operacion-tpv") {
            throw dataAccessError("CMS_DRAFT_SYNTHETIC_REMOVE_LEDGER_GUARD");
        }
        return;
    }
    throw dataAccessError("CMS_DRAFT_SYNTHETIC_REMOVE_COLLECTION_DENIED");
}

function assertDraftControlRemovalSafe(collection, existing) {
    if (collection !== OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) return;
    const type = String(existing?.controlType || "").toUpperCase();
    if (["WEBHOOK_EVENT", "WEBHOOK_CLAIM", "DEDUPE_KEY", "LEDGER_IDEMPOTENCY", "TPV_AUDIT_EVENT"].includes(type)) {
        throw dataAccessError("CMS_DRAFT_WEBHOOK_EVENT_DELETE_PROHIBITED");
    }
    const status = String(existing?.status || "").toUpperCase();
    const expiresAt = existing?.expiresAt ? new Date(existing.expiresAt).getTime() : 0;
    const activeLock = ["SLOT_LOCK", "IDEMPOTENCY", "TPV_REFUND_LOCK", "TPV_SESSION_LOCK", "TPV_PHYSICAL_LEDGER_LOCK"].includes(type) &&
        (!Number.isFinite(expiresAt) || expiresAt > Date.now() ||
            ["ACTIVE", "CLAIMED", "PENDING", "PROCESSING", "LOCKED"].includes(status));
    if (activeLock) throw dataAccessError("CMS_DRAFT_ACTIVE_CONTROL_LOCK_DELETE_PROHIBITED");
}

export async function adminDraftReadItems({ collection, limit = 100, offset = 0 } = {}) {
    assertAdminDraftMode(collection, "READ");
    const result = await executeQuery({
        collection, limit: Math.min(normalizeLimit(limit), 100),
        offset: normalizeOffset(offset), consistency: CONSISTENCY.STRONG,
    });
    logger.info("CMS Draft administrative read", {
        collection, operation: "READ", count: result.items.length,
    });
    return result;
}

export async function adminDraftInsertItem(collection, item, { traceId, authorizedBy } = {}) {
    assertAdminDraftMode(collection, "INSERT");
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw dataAccessError("CMS_DRAFT_ITEM_INVALID");
    }
    return withDraftServerMaintenanceScope({
        collectionName: collection, operation: "INSERT", itemId: null,
        traceId, authorizedBy,
    }, async () => {
        const inserted = await elevatedInsert(collection, item);
        const id = inserted?._id || item?._id;
        if (!id) throw dataAccessError("CMS_DRAFT_INSERT_READBACK_ID_MISSING");
        const readback = await getItem(collection, id, CONSISTENCY.STRONG);
        if (!readback) throw dataAccessError("CMS_DRAFT_INSERT_READBACK_FAILED");
        logger.info("CMS Draft administrative mutation", {
            traceId, collection, operation: "INSERT", verified: true,
        });
        return readback;
    });
}

export async function adminDraftUpdateItem(collection, item, {
    expectedUpdatedDate, traceId, authorizedBy,
} = {}) {
    assertAdminDraftMode(collection, "UPDATE");
    const id = String(item?._id || "").trim();
    if (!id) throw dataAccessError("CMS_DRAFT_ITEM_ID_REQUIRED");
    const existing = await getItem(collection, id, CONSISTENCY.STRONG);
    if (!existing) throw dataAccessError("CMS_DRAFT_UPDATE_TARGET_NOT_FOUND");
    assertExpectedVersion(existing, expectedUpdatedDate);
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw dataAccessError("CMS_DRAFT_ITEM_INVALID");
    }
    for (const field of ["_owner", "_createdDate", "_updatedDate"]) {
        if (Object.prototype.hasOwnProperty.call(item, field)) {
            throw dataAccessError("CMS_DRAFT_SYSTEM_FIELD_MUTATION_DENIED");
        }
    }
    const next = { ...existing, ...item, _id: id };
    return withDraftServerMaintenanceScope({
        collectionName: collection, operation: "UPDATE", itemId: id,
        traceId, authorizedBy,
    }, async () => {
        await elevatedUpdate(collection, next);
        const readback = await getItem(collection, id, CONSISTENCY.STRONG);
        if (!readback || readback._id !== id) {
            throw dataAccessError("CMS_DRAFT_UPDATE_READBACK_FAILED");
        }
        logger.info("CMS Draft administrative mutation", {
            traceId, collection, operation: "UPDATE", verified: true,
        });
        return readback;
    });
}

export async function adminDraftRemoveItem(collection, id, {
    expectedUpdatedDate, traceId, authorizedBy,
} = {}) {
    assertAdminDraftMode(collection, "REMOVE");
    const normalizedId = String(id || "").trim();
    if (!normalizedId) throw dataAccessError("CMS_DRAFT_ITEM_ID_REQUIRED");
    if (collection === BUSINESS_COLLECTIONS.CAJA_ACTUAL &&
        (normalizedId === SINGLETONS.CAJA_PRINCIPAL ||
            normalizedId === SINGLETONS.CAJA_ACTUAL_ITEM_ID)) {
        throw dataAccessError("CAJA_SINGLETON_DELETE_FORBIDDEN");
    }
    const existing = await getItem(collection, normalizedId, CONSISTENCY.STRONG);
    if (!existing) throw dataAccessError("CMS_DRAFT_REMOVE_TARGET_NOT_FOUND");
    if (collection === BUSINESS_COLLECTIONS.CAJA_ACTUAL &&
        (existing.singletonKey === SINGLETONS.CAJA_PRINCIPAL ||
            existing._id === SINGLETONS.CAJA_ACTUAL_ITEM_ID)) {
        throw dataAccessError("CAJA_SINGLETON_DELETE_FORBIDDEN");
    }
    assertExpectedVersion(existing, expectedUpdatedDate);
    assertDraftSyntheticRemovalSafe(collection, existing);
    assertDraftControlRemovalSafe(collection, existing);
    return withDraftServerMaintenanceScope({
        collectionName: collection, operation: "REMOVE", itemId: normalizedId,
        traceId, authorizedBy,
    }, async () => {
        await elevatedRemove(collection, normalizedId, {});
        const readback = await getItem(collection, normalizedId, CONSISTENCY.STRONG);
        if (readback !== null) throw dataAccessError("CMS_DRAFT_REMOVE_READBACK_FAILED");
        logger.info("CMS Draft administrative mutation", {
            traceId, collection, operation: "REMOVE", verified: true,
        });
        return { _id: normalizedId, deleted: true };
    });
}

export function bulkInsert() {
    assertBulkMutationDisabled("BULK_INSERT");
}

export function bulkUpdate(collection, records, options = {}) {
    assertBulkUpdateAllowed(collection, records);
    return elevatedBulkUpdate(collection, records, options);
}

export function bulkRemove(collection, ids) {
    const count = Array.isArray(ids) ? ids.length : 0;
    if (!Array.isArray(ids) || count === 0 || count > 1000 ||
        ids.some((id) => typeof id !== "string" || !id.trim())) {
        throw dataAccessError("BULK_REMOVE_IDS_INVALID");
    }
    throw dataAccessError("CMS_BULK_DELETE_PROHIBITED");
}

function buildBulkPatchCondition(filter) {
    if (!filter || typeof filter !== "object" || Array.isArray(filter)) {
        throw dataAccessError("BULK_PATCH_CONDITION_INVALID");
    }

    const condition = items.filter();

    for (const [field, operators] of Object.entries(filter)) {
        if (
            !operators ||
            typeof operators !== "object" ||
            Array.isArray(operators)
        ) {
            throw dataAccessError("BULK_PATCH_CONDITION_OPERATOR_INVALID");
        }

        const entries = Object.entries(operators);
        if (entries.length !== 1 || entries[0][0] !== "$eq") {
            throw dataAccessError("BULK_PATCH_CONDITION_UNSUPPORTED");
        }

        condition.eq(field, entries[0][1]);
    }

    return condition;
}

export async function bulkPatchItems(
    collection,
    itemIds,
    fieldModifications,
    options = {}
) {
    const ids = Array.isArray(itemIds) ? itemIds : [itemIds];

    if (
        ids.length === 0 ||
        ids.some((id) => typeof id !== "string" || !id.trim())
    ) {
        throw dataAccessError("BULK_PATCH_ITEM_IDS_INVALID");
    }

    const groups = Array.isArray(fieldModifications?.[0])
        ? fieldModifications
        : ids.map(() => fieldModifications || []);

    if (groups.length !== ids.length) {
        throw dataAccessError("BULK_PATCH_MODIFICATION_GROUPS_MISMATCH");
    }

    const modifications = groups[0] || [];
    assertBulkPatchAllowed(
        collection,
        modifications,
        options?.condition?.filter
    );
    const canonicalGroup = JSON.stringify(modifications);

    if (groups.some((group) => JSON.stringify(group || []) !== canonicalGroup)) {
        throw dataAccessError("BULK_PATCH_PER_ITEM_MODIFICATIONS_UNSUPPORTED");
    }

    let operation = elevatedBulkPatch(collection, ids);

    for (const modification of modifications) {
        const field = String(modification?.fieldPath || "").trim();
        if (!field) throw dataAccessError("BULK_PATCH_FIELD_REQUIRED");

        switch (modification.action) {
        case "SET_FIELD":
            operation = operation.setField(field, modification.value);
            break;
        case "INCREMENT_FIELD":
            operation = operation.incrementField(field, Number(modification.value));
            break;
        case "REMOVE_FIELD":
            operation = operation.removeField(field);
            break;
        case "APPEND_TO_ARRAY":
            operation = operation.appendToArray(field, modification.value);
            break;
        case "REMOVE_FROM_ARRAY":
            operation = operation.removeFromArray(field, modification.value);
            break;
        default:
            throw dataAccessError("BULK_PATCH_ACTION_UNSUPPORTED");
        }
    }

    const runOptions = {};

    if (options.condition?.filter) {
        runOptions.condition = buildBulkPatchCondition(options.condition.filter);
    }

    return operation.run(runOptions);
}

class QueryBuilder {
    constructor(
        collection,
        clauses = [],
        sort = [],
        limit,
        offset = 0,
        consistency = null
    ) {
        this._collection = collection;
        this._clauses = clauses;
        this._sort = sort;
        this._limit = limit;
        this._offset = offset;
        this._consistency = consistency;
    }

    _with(changes) {
        return new QueryBuilder(
            this._collection,
            changes.clauses ?? this._clauses,
            changes.sort ?? this._sort,
            changes.limit !== undefined ? changes.limit : this._limit,
            changes.offset !== undefined ? changes.offset : this._offset,
            changes.consistency !== undefined
                ? changes.consistency
                : this._consistency
        );
    }

    _add(clause) {
        return this._with({ clauses: [...this._clauses, clause] });
    }

    _filter() {
        if (this._clauses.length === 0) return undefined;
        if (this._clauses.length === 1) return this._clauses[0];
        return wql.and(...this._clauses);
    }

    eq(field, value) { return this._add(wql.eq(field, value)); }
    ne(field, value) { return this._add(wql.ne(field, value)); }
    gt(field, value) { return this._add(wql.gt(field, value)); }
    gte(field, value) { return this._add(wql.gte(field, value)); }
    lt(field, value) { return this._add(wql.lt(field, value)); }
    lte(field, value) { return this._add(wql.lte(field, value)); }
    in(field, values) { return this._add(wql.in(field, values)); }
    hasSome(field, values) { return this._add(wql.hasSome(field, values)); }
    hasAll(field, values) { return this._add(wql.hasAll(field, values)); }
    startsWith(field, value) {
        return this._add(wql.startsWith(field, value));
    }

    ascending(...fields) {
        return this._with({
            sort: [...this._sort, ...fields.map((field) => `${field} ASC`)],
        });
    }

    descending(...fields) {
        return this._with({
            sort: [...this._sort, ...fields.map((field) => `${field} DESC`)],
        });
    }

    limit(value) { return this._with({ limit: value }); }
    skip(value) { return this._with({ offset: value }); }

    consistent() {
        return this._with({ consistency: CONSISTENCY.STRONG });
    }

    get(id) { return getItem(this._collection, id, this._consistency); }
    insert(item) { return insertItem(this._collection, item); }
    update(item) { return updateItem(this._collection, item); }
    save(item) { return saveItem(this._collection, item); }

    find(options = {}) {
        const consistency = options.consistentRead === true
            ? CONSISTENCY.STRONG
            : options.consistencyMode || this._consistency || undefined;

        return this._findPage(normalizeOffset(this._offset), consistency);
    }

    async _findPage(offset, consistency) {
        const result = await queryItems({
            dataCollectionId: this._collection,
            filter: this._filter(),
            sort: this._sort,
            limit: this._limit,
            offset,
            consistency,
        });

        const builder = this;
        const pageItems = result.items;

        return {
            items: pageItems,
            length: pageItems.length,
            totalCount: result.totalCount,
            hasNext() { return result.hasNext; },
            next() {
                if (!result.hasNext) {
                    return Promise.resolve({
                        items: [],
                        length: 0,
                        totalCount: result.totalCount,
                        hasNext: () => false,
                        next: () => Promise.resolve(null),
                    });
                }
                return builder._findPage(
                    offset + pageItems.length,
                    consistency
                );
            },
        };
    }

    count(options = {}) {
        const consistency = options.consistentRead === true
            ? CONSISTENCY.STRONG
            : options.consistencyMode || this._consistency || undefined;

        return countItems(this._collection, this._filter(), consistency);
    }
}

export function query(dataCollectionId) {
    return new QueryBuilder(dataCollectionId);
}
