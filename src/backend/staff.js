/*
=============================================================================
MODULE: backend/staff.js
VERSION: v9-ARIDGES
BASE: v8.2-SSOT-MASTER.
RESPONSIBILITY: Resolver perfiles nativos de personal mediante Wix
  Bookings Staff Members API y Contacts API. La identidad conectada procede
  de associatedWixIdentity; los roles funcionales se proyectan desde la
  configuracion local STAFF.WEBSITE_ROLE_BY_RESOURCE_ID. Este modulo no
  consulta MapaStaff. La normalizacion separa los IDs de horarios laborales
  y calendario de eventos.
STANDARDS: G10 ASCII Strict. Minimo codigo.
IDENTITY: staffMemberId identifica al profesional Bookings; resourceId
  identifica el recurso; eventsScheduleId identifica el calendario de eventos;
  workingHoursScheduleIds identifica las referencias de horarios laborales.
=============================================================================
*/
 /*
 P2 OFFICIAL REFERENCE: dev.wix.com — Bookings Staff Member Object.
 Identity authorization compares memberId for MEMBER sessions and wixUserId for
 USER sessions. Both identifiers are accepted only when connection.status is CONNECTED.
 */
import { staffMembers } from "@wix/bookings";
import { contactsV5 } from "@wix/crm";
import { auth } from "@wix/essentials";
import {
    SDK_CONFIG,
    STAFF_DEFAULT_NAME,
    STAFF,
    isValidGuid,
} from "backend/internalConfig";
import { _safeTrim, withTimeout } from "public/mmUtils";
import { logger } from "backend/logger";

const log = logger;

// =============================================================================
// CONSTANTES
// =============================================================================
const CACHE_TTL_MS = SDK_CONFIG.CACHE.STAFF_TTL_MS;
const CACHE_MAX_ENTRIES = SDK_CONFIG.CACHE.STAFF_MAX_ENTRIES;
const API_TIMEOUT_MS = SDK_CONFIG.TIMEOUTS.API_MS;

// Bookings Staff Members API oficial.
const queryStaffMembersElevated = auth.elevate(staffMembers.queryStaffMembers);
const getContactElevated = auth.elevate(contactsV5.getContact);
const STAFF_MEMBER_FIELDS = Object.freeze(["RESOURCE_DETAILS", "ASSOCIATED_IDENTITY_STATUS"]);
const MAX_STAFF_PAGES = 20;

// =============================================================================
// CACHE LRU
// =============================================================================
const _cache = new Map();

function _cacheGet(key) {
    const entry = _cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.ts > CACHE_TTL_MS) {
        _cache.delete(key);
        return null;
    }
    _cache.delete(key);
    _cache.set(key, entry);
    return entry.val;
}

function _cacheSet(key, val) {
    if (_cache.size >= CACHE_MAX_ENTRIES) {
        const oldest = _cache.keys().next().value;
        if (oldest) _cache.delete(oldest);
    }
    _cache.set(key, { val, ts: Date.now() });
}

export function invalidateStaffCache() {
    _cache.clear();
}

// =============================================================================
// STAFF IDENTITY AND ROLE NORMALIZATION
// =============================================================================

/**
 * Obtiene un staff member por resourceId desde Bookings Staff API.
 * Retorna objeto normalizado o null.
 */
function _normalizeStaffMember(staff) {
    if (!staff || typeof staff !== "object") return null;

    const resource = staff.resource && typeof staff.resource === "object"
        ? staff.resource
        : {};
    const identity = staff.associatedWixIdentity || {};
    const identityStatus = _safeTrim(identity.connection?.status || "").toUpperCase();
    const identificationData = identity.identificationData || {};
    const contactId = identityStatus === "CONNECTED"
        ? _safeTrim(identificationData.contactId || "")
        : "";
    const memberId = identityStatus === "CONNECTED"
        ? _safeTrim(identificationData.memberId || "")
        : "";
    const wixUserId = identityStatus === "CONNECTED"
        ? _safeTrim(identificationData.wixUserId || "")
        : "";
    const workingHoursSchedules = Array.isArray(resource.workingHoursSchedules)
        ? resource.workingHoursSchedules
        : [];
    const workingHoursScheduleIds = workingHoursSchedules
        .map((schedule) => _safeTrim(schedule?._id || schedule?.id || ""))
        .filter(Boolean);
    const eventsScheduleId = _safeTrim(
        resource.eventsSchedule?._id || resource.eventsSchedule?.id || ""
    );
    const resourceId = _safeTrim(staff.resourceId || "");

    const normalized = {
        staffMemberId: _safeTrim(staff._id || ""),
        resourceId,
        identityStatus,
        contactId,
        memberId,
        wixUserId,
        displayName: _safeTrim(staff.name || ""),
        roleWebsite: _safeTrim(STAFF.WEBSITE_ROLE_BY_RESOURCE_ID[resourceId] || ""),
        workingHoursScheduleIds,
        workingHoursScheduleId: workingHoursScheduleIds[0] || "",
        eventsScheduleId,
        // Backward-compatible slot fallback: Bookings staff events schedule.
        // Never substitute a working-hours schedule ID for this contract.
        scheduleId: eventsScheduleId,
    };

    return normalized.resourceId ? normalized : null;
}

function _indexStaff(staff) {
    if (!staff) return;
    _cacheSet(`staff:rid:${staff.resourceId}`, staff);
    if (staff.contactId && isValidGuid(staff.contactId)) {
        _cacheSet(`staff:contact:${staff.contactId}`, staff);
    }
}

function _createStaffProviderError(operation, cause, traceId, code = "STAFF_PROVIDER_UNAVAILABLE") {
    if (cause?.code && String(cause.code).startsWith("STAFF_")) return cause;
    const error = new Error(code);
    error.code = code;
    error.operation = operation;
    error.traceId = traceId || null;
    error.cause = cause;
    return error;
}

async function _queryStaffMembers({ filter = null, traceId = null } = {}) {
    const all = [];
    let cursor = "";
    for (let page = 0; page < MAX_STAFF_PAGES; page += 1) {
        const query = {
            cursorPaging: {
                limit: 100,
                ...(cursor ? { cursor } : {}),
            },
        };
        if (!cursor && filter) query.filter = filter;

        const response = await withTimeout(
            queryStaffMembersElevated(query, { fields: STAFF_MEMBER_FIELDS }),
            API_TIMEOUT_MS,
            "Bookings.staffMembers.queryStaffMembers"
        );

        const paging = response?.pagingMetadata;
        if (!Array.isArray(response?.staffMembers) ||
            !paging ||
            typeof paging.hasNext !== "boolean" ||
            !paging.cursors ||
            typeof paging.cursors !== "object") {
            throw _createStaffProviderError(
                "QUERY_STAFF_MEMBERS",
                new Error("Bookings Staff Members response does not match the documented response shape."),
                traceId,
                "STAFF_PROVIDER_RESPONSE_INVALID"
            );
        }
        all.push(...response.staffMembers);

        const nextCursor = _safeTrim(paging.cursors.next || "");
        if (paging.hasNext && !nextCursor) {
            throw _createStaffProviderError(
                "QUERY_STAFF_MEMBERS_PAGING",
                new Error("Bookings Staff Members response omitted the next cursor."),
                traceId,
                "STAFF_PROVIDER_RESPONSE_INVALID"
            );
        }
        if (!paging.hasNext && nextCursor) {
            throw _createStaffProviderError(
                "QUERY_STAFF_MEMBERS_PAGING",
                new Error("Bookings Staff Members response returned a next cursor while hasNext is false."),
                traceId,
                "STAFF_PROVIDER_RESPONSE_INVALID"
            );
        }
        if (!paging.hasNext) break;
        if (page === MAX_STAFF_PAGES - 1) {
            const error = new Error(
                "Bookings Staff Members pagination exceeded " + MAX_STAFF_PAGES + " pages; results are incomplete."
            );
            error.code = "STAFF_PAGINATION_LIMIT_EXCEEDED";
            error.traceId = traceId;
            throw error;
        }
        cursor = nextCursor;
    }

    return all.map(_normalizeStaffMember).filter(Boolean);
}

/**
 * Resolves a native Bookings resourceId through the documented staff-member
 * query. resourceId is not the staffMemberId, so getStaffMember(id) is not
 * valid for this lookup.
 */
async function _fetchStaffByResourceId(resourceId, traceId, { fresh = false } = {}) {
    const id = _safeTrim(resourceId);
    if (!id || !isValidGuid(id)) return null;

    const cached = fresh ? null : _cacheGet(`staff:rid:${id}`);
    if (cached) return cached;

    try {
        const staff = await _queryStaffMembers({
            filter: { resourceId: { $eq: id } },
            traceId,
        });
        const found = staff.find((item) => item.resourceId === id) || null;
        if (found) _indexStaff(found);
        return found;
    } catch (cause) {
        const error = _createStaffProviderError("QUERY_BY_RESOURCE_ID", cause, traceId);
        log.error("_fetchStaffByResourceId failed", {
            resourceId: id,
            traceId,
            errorCode: error.code,
            operation: error.operation,
        });
        throw error;
    }
}

/**
 * Loads native staff profiles and indexes resource/contact identifiers.
 */
async function _fetchAllStaff(traceId) {
    const cacheKey = "staff:__ALL__";
    const cached = _cacheGet(cacheKey);
    if (cached) return cached;

    try {
        const all = await _queryStaffMembers({ traceId });
        for (const staff of all) _indexStaff(staff);
        _cacheSet(cacheKey, all);
        return all;
    } catch (cause) {
        const error = _createStaffProviderError("QUERY_ALL_STAFF", cause, traceId);
        log.error("_fetchAllStaff failed", {
            traceId,
            errorCode: error.code,
            operation: error.operation,
        });
        throw error;
    }
}

// =============================================================================
// API PUBLICA
// =============================================================================

export async function findStaffByContactId(contactId, traceId = null) {
    const id = _safeTrim(contactId);
    if (!isValidGuid(id)) return null;

    const cached = _cacheGet(`staff:contact:${id}`);
    if (cached) return cached;

    const all = await _fetchAllStaff(traceId);
    const found = all.find((staff) => staff.contactId === id) || null;
    if (found) _indexStaff(found);
    return found;
}

/**
 * Resolves a connected Bookings Staff record by the canonical MEMBER identity.
 * The query is fresh and includes non-service-provider staff; memberId is checked
 * locally because the V1 query filter supports contactId but not memberId.
 */
export async function findStaffByMemberIdentity(memberId, contactId, traceId = null) {
    const member = _safeTrim(memberId);
    const contact = _safeTrim(contactId);
    if (!isValidGuid(member) || !isValidGuid(contact)) return null;

    const matches = await _queryStaffMembers({
        filter: {
            "associatedWixIdentity.identificationData.contactId": { $eq: contact },
            serviceProvider: { $exists: true },
        },
        traceId,
    });
    const connectedContactMatches = matches.filter((staff) => (
        staff.identityStatus === "CONNECTED" &&
        staff.contactId === contact
    ));
    if (connectedContactMatches.length > 1) {
        const error = new Error("STAFF_IDENTITY_AMBIGUOUS");
        error.code = "STAFF_IDENTITY_AMBIGUOUS";
        error.traceId = traceId || null;
        log.error("Wix contact is connected to multiple Bookings Staff records", {
            traceId: traceId || null,
            matches: connectedContactMatches.length,
        });
        throw error;
    }
    return connectedContactMatches.find((staff) => staff.memberId === member) || null;
}

/**
 * Resolves a connected Bookings Staff record by its authoritative Wix user ID.
 * Multiple matches are rejected because choosing one would grant ambiguous access.
 */
export async function findStaffByWixUserId(wixUserId, traceId = null) {
    const id = _safeTrim(wixUserId);
    if (!id || id.length > 128) return null;

    // This is a fresh, server-side filtered read on every authorization.
    // serviceProvider {$exists:true} includes non-bookable staff such as managers.
    const matches = await _queryStaffMembers({
        filter: {
            "associatedWixIdentity.identificationData.wixUserId": { $eq: id },
            serviceProvider: { $exists: true },
        },
        traceId,
    });
    const exactMatches = matches.filter((staff) => staff.wixUserId === id);
    if (exactMatches.length > 1) {
        const error = new Error("STAFF_IDENTITY_AMBIGUOUS");
        error.code = "STAFF_IDENTITY_AMBIGUOUS";
        error.traceId = traceId || null;
        log.error("Wix user is connected to multiple Bookings Staff records", {
            traceId: traceId || null,
            matches: exactMatches.length,
        });
        throw error;
    }
    return exactMatches[0] || null;
}

export async function findStaffByResourceId(resourceId, traceId = null, options = {}) {
    return _fetchStaffByResourceId(resourceId, traceId, options);
}

export async function getSiteMemberIdByContactId(contactId, traceId = null) {
    const id = _safeTrim(contactId);
    if (!isValidGuid(id)) return "";

    const cacheKey = `staff:site-member:${id}`;
    const cached = _cacheGet(cacheKey);
    if (cached && isValidGuid(cached)) return cached;

    try {
        const response = await withTimeout(
            getContactElevated(id),
            API_TIMEOUT_MS,
            "CRM.contactsV5.getContact"
        );
        if (!response || typeof response !== "object") {
            throw _createStaffProviderError(
                "GET_CONTACT",
                new Error("CRM contact response is not an object."),
                traceId,
                "STAFF_PROVIDER_RESPONSE_INVALID"
            );
        }
        const contact = response?.contact || response;
        const memberId = _safeTrim(contact?.memberInfo?.memberId || "");
        if (!isValidGuid(memberId)) return "";
        _cacheSet(cacheKey, memberId);
        return memberId;
    } catch (cause) {
        const error = _createStaffProviderError("GET_CONTACT", cause, traceId);
        log.error("getSiteMemberIdByContactId failed", {
            traceId,
            errorCode: error.code,
            operation: error.operation,
        });
        throw error;
    }
}

/**
 * Ficha de Marian (identidad canonica). Unico punto donde vive el
 * resourceId de Marian (R2/DUP-03: sin duplicaciones en consumidores).
 */
export async function findMarianStaff(traceId = null) {
    return _fetchStaffByResourceId(STAFF.IDS[0], traceId);
}

export async function getStaffEventsScheduleId(resourceId, traceId = null) {
    const staff = await findStaffByResourceId(resourceId, traceId);
    return staff ? _safeTrim(staff.eventsScheduleId) || null : null;
}

export async function listStaff(traceId = null) {
    return _fetchAllStaff(traceId);
}

/**
 * Verifica si un resourceId pertenece a Marian (manager).
 */
export function isMarianResource(resourceId) {
    return _safeTrim(resourceId) === STAFF.IDS[0];
}

/**
 * Nombre visible de staff. Fallback a STAFF_DEFAULT_NAME (SSOT internalConfig).
 * REVIEW-BY: 2027-01-31 (D-2, PEND-MAP-01). Retirar cuando Bookings Staff API
 * resuelva el 100% de los resourceId activos. Warning trazable pendiente:
 * los consumidores actuales no propagan traceId a esta función.
 */
export function getStaffDisplayName(staff) {
    if (!staff) return STAFF_DEFAULT_NAME;
    return _safeTrim(staff.displayName) || STAFF_DEFAULT_NAME;
}
