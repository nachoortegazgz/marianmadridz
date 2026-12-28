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
import { auth } from "@wix/essentials";
import { BUSINESS_COLLECTIONS, OPERATIONAL_COLLECTIONS, CONTROL_TYPE, SINGLETONS, TPV_RUNTIME_POLICY } from "backend/internalConfig";
import {
    assertControlOperativo,
    assertCanonicalControlFields,
    assertCitasF2Insert,
    assertCitasF2,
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
    assertSyntheticExecutionTraceRemovalAllowed,
    assertControlOperativoPurgeAllowed,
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

export async function updateItem(collection, item) {
    assertUpdateAllowed(collection, item);
    if (collection === "AeatFiscalOutbox") {
        const previous = await getItem(collection, item?._id, CONSISTENCY.STRONG);
        if (!previous) throw dataAccessError("AEAT_FISCAL_OUTBOX_UPDATE_TARGET_NOT_FOUND");
        const next = { ...previous, ...item };
        assertAeatFiscalOutboxUpdate(previous, next);
        return elevatedUpdate(collection, next);
    }
    if (collection === BUSINESS_COLLECTIONS.CITAS_F2) {
        if (typeof item?._id !== "string" || !item._id.trim()) {
            throw dataAccessError("CITAS_F2_UPDATE_ID_REQUIRED");
        }
        const previous = await getItem(collection, item._id, CONSISTENCY.STRONG);
        if (!previous) throw dataAccessError("CITAS_F2_UPDATE_TARGET_NOT_FOUND");
        const next = { ...previous, ...item, _id: previous._id };
        assertCitasF2(next);
        return elevatedUpdate(collection, next);
    }
    return elevatedUpdate(collection, item);
}

/**
 * Replaces the exact legacy CajaActual singleton only if its observed state
 * is still current. Wix Data evaluates the condition as part of update(),
 * preserving the beforeUpdate/afterUpdate hook path.
 */
export async function updateCajaActualIfUnchanged(item, expected) {
    const expectedUpdatedAt = expected?._updatedDate instanceof Date
        ? expected._updatedDate
        : new Date(expected?._updatedDate);
    if (
        !item || typeof item !== "object" || Array.isArray(item) ||
        !expected || typeof expected !== "object" || Array.isArray(expected) ||
        expected._id !== SINGLETONS.CAJA_ACTUAL_ITEM_ID ||
        expected.singletonKey !== SINGLETONS.CAJA_PRINCIPAL ||
        item._id !== expected._id ||
        item.singletonKey !== expected.singletonKey ||
        expected.cashRegisterStatus !== "OPEN" ||
        expected.snapshotSource !== "ONLINE" ||
        expected.lastOperationType !== "INITIAL_STATE" ||
        !Number.isFinite(expectedUpdatedAt.getTime()) ||
        item.cashRegisterStatus !== "CERRADA" ||
        item.snapshotSource !== TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE
    ) {
        throw dataAccessError("TPV_CASH_REGISTER_CAS_INPUT_INVALID");
    }

    assertUpdateAllowed(BUSINESS_COLLECTIONS.CAJA_ACTUAL, item);
    const condition = items.filter()
        .eq("_id", expected._id)
        .eq("singletonKey", expected.singletonKey)
        .eq("_updatedDate", expectedUpdatedAt)
        .eq("cashRegisterStatus", "OPEN")
        .eq("snapshotSource", "ONLINE")
        .eq("lastOperationType", "INITIAL_STATE");

    return elevatedUpdate(BUSINESS_COLLECTIONS.CAJA_ACTUAL, item, { condition });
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

    if (collection !== OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) {
        assertRemoveAllowed(collection, id);
        throw dataAccessError("CMS_DELETE_PROHIBITED");
    }

    const expectedType = options.expectedControlType;
    if (!expectedType) throw dataAccessError("CONTROL_TYPE_MISMATCH");
    assertRemoveAllowed(collection, id, expectedType);

    const existing = await getItem(collection, id, CONSISTENCY.STRONG);
    if (!existing) throw dataAccessError("REMOVE_TARGET_NOT_FOUND");
    if (existing.controlType !== expectedType) {
        throw dataAccessError("CONTROL_TYPE_MISMATCH");
    }
    assertRemoveAllowed(collection, id, expectedType, existing);

    const retirementStatus = {
        [CONTROL_TYPE.DUAL_CACHE]: "INVALIDATED",
        [CONTROL_TYPE.DAYS_CACHE]: "INVALIDATED",
        [CONTROL_TYPE.DISPLAY_TOKEN]: "CONSUMED",
        [CONTROL_TYPE.SLOT_LOCK]: "RELEASED",
    }[expectedType];
    const expiryOnlyRetirement = expectedType === CONTROL_TYPE.RATE_LIMIT;
    if (!retirementStatus && !expiryOnlyRetirement) {
        throw dataAccessError("CMS_DELETE_PROHIBITED");
    }

    if (existing.expiresAt == null || existing.expiresAt === "") {
        throw dataAccessError("CMS_RETIREMENT_EXPIRY_REQUIRED");
    }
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

    const readback = await getItem(collection, id, CONSISTENCY.STRONG);
    const readbackExpiry = readback && readback.expiresAt != null && readback.expiresAt !== ""
        ? new Date(readback.expiresAt)
        : null;
    if (!readback ||
        readback.controlType !== expectedType ||
        !readbackExpiry ||
        !Number.isFinite(readbackExpiry.getTime()) ||
        readbackExpiry.getTime() !== 0 ||
        (retirementStatus && readback.status !== retirementStatus)) {
        throw dataAccessError("CMS_RETIREMENT_READBACK_FAILED");
    }

    return {
        _id: id,
        deleted: false,
        retired: true,
        status: readback.status || null,
    };
}

/**
 * Controlled reset for synthetic Runtime trace records only.
 * Generic removeById remains blocked by the append-only collection policy.
 */
/**
 * Physical retention purge. This narrow writer is consumed only by cleanAuditLogs.
 * Generic removeById and all collection-wide delete paths remain fail-closed.
 */
export async function purgeExpiredControlOperativoItem(id, expectedControlType, cutoff) {
    const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
    const normalizedId = String(id || "").trim();
    if (!normalizedId) throw dataAccessError("CONTROL_OPERATIVO_PURGE_ID_REQUIRED");
    const existing = await getItem(collection, normalizedId, CONSISTENCY.STRONG);
    if (!existing) throw dataAccessError("CONTROL_OPERATIVO_PURGE_TARGET_NOT_FOUND");
    assertControlOperativoPurgeAllowed(collection, normalizedId, existing, {
        expectedControlType,
        cutoff,
    });
    await elevatedRemove(collection, normalizedId, {});
    const readback = await getItem(collection, normalizedId, CONSISTENCY.STRONG);
    if (readback !== null) throw dataAccessError("CONTROL_OPERATIVO_PURGE_READBACK_FAILED");
    return { _id: normalizedId, deleted: true };
}

export async function removeSyntheticExecutionTrace(id, scope = {}) {
    const normalizedId = String(id || "").trim();
    if (!normalizedId) throw dataAccessError("EXECUTION_TRACE_CLEANUP_ID_REQUIRED");
    const existing = await getItem("TrazabilidadEjecuciones", normalizedId, CONSISTENCY.STRONG);
    if (!existing) throw dataAccessError("EXECUTION_TRACE_CLEANUP_TARGET_NOT_FOUND");
    assertSyntheticExecutionTraceRemovalAllowed(
        "TrazabilidadEjecuciones",
        normalizedId,
        existing,
        scope
    );
    await elevatedRemove("TrazabilidadEjecuciones", normalizedId, {});
    const readback = await getItem("TrazabilidadEjecuciones", normalizedId, CONSISTENCY.STRONG);
    if (readback !== null) throw dataAccessError("EXECUTION_TRACE_CLEANUP_READBACK_FAILED");
    return { _id: normalizedId, deleted: true };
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
