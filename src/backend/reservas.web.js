/**
 * MODULE: backend/reservas.web.js
 * VERSION: v10.22-AVAILABILITY-LOCATION-ENUM
 * BASE: v10.18-WIDGET-DTO-MINIMAL
 *
 * CORRECCIONES v10.21:
 *   - DISP-30M-01: preserve 5-minute internal availability, but return customer
 *     slots with at least 30 minutes between F1 start times. Applied to simple
 *     and dual public availability without rounding times or changing pair data.
 *
 * CORRECCIONES v10.20:
 *   - DUAL-PERF-01 (P0): F1 y F2 se consultan una sola vez por jornada y en paralelo.
 *     F2 se indexa por localStartDate y se conserva la comprobación de gap exacto
 *     y resourceId común. Elimina la multiplicación de llamadas F2 por slot F1
 *     y profesional que podía agotar el timeout del webMethod.
 *   - TIMEOUT-01 (P0): no reintentar TIMEOUT porque withTimeout no cancela la
 *     petición SDK subyacente; un retry podía dejar peticiones colgadas y
 *     exceder los 59 s de Wix. Se mantiene un reintento para otros errores.
 *
 * CORRECCIONES v10.19 (alineadas con la documentación oficial de Wix Bookings V2):
 *   - DUAL-GAP-01 (P0): _findNextSlotForServiceInternal devolvía el primer slot
 *     >= earliestF2, no el que cumple el gap exacto. Si el primero no encajaba,
 *     el par se descartaba sin probar el siguiente. Ahora acepta
 *     `targetLocalStart` y busca el slot con localStartDate === target.
 *     Ref: la documentación oficial exige que el gap coincida exactamente con
 *     ServiciosCatalogo.exposureDuration (no hay auto-cálculo; ver
 *     https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-multi-service-booking).
 *   - DUAL-GAP-02 (P0): _getCertifiedDualSlotsInternal calcula el target exacto
 *     (F1.end + exposureDuration) y lo pasa a _findNextSlotForServiceInternal.
 *     Añade log de diagnóstico cuando no se forma ningún par.
 *   - ALLOW-COMBINE-01 (P1): allowCombine acepta true y "true" (string) en
 *     _mapServiceToDTO y _toPublicService. Si el CMS devuelve "true" como texto,
 *     isDual se evaluaba como false y getCertifiedDualSlots devolvía slots de
 *     F1 como si fuera simple.
 *   - LOAD-RANK-01 (P1): _getBookedMinutesByResourceForDay lee
 *     booking.bookedEntity.slot.resource._id (SDK). El Extended Booking
 *     Object usa `_id` en la forma JavaScript SDK; REST `id` no es válido aquí.
 *     Ref: https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/supported-filters
 *
 * FIXES HEREDADOS v10.18:
 *   WIDGET-DTO-01: slots devueltos con DTO mínimo (sin slotRef).
 *
 * FIXES HEREDADOS v10.17:
 *   CACHE-04: invalidación de días paginada con borrado al final.
 *   CACHE-05: daysCacheKey incluye locationId.
 *
 * FIXES HEREDADOS v10.16:
 *   SDK-01: locations[]._id (no id) en las llamadas del SDK.
 *   ERR-01: _timeSlotsError conserva message/code/traceId/httpStatus/details.
 *   CACHE-03: invalidación paginada de días.
 *   NORM-01: resourceIds normalizados.
 *
 * FIXES HEREDADOS v10.15:
 *   CACHE-01: daysCacheKey incluye addonKey.
 *   CACHE-02: invalidación de días por prefijo del servicio.
 *   DIAG-01: _listTimeSlotsV2 lanza error estructurado, no [].
 *   DTO-01: _toPublicService incluye locationId.
 */

import { webMethod, Permissions } from "wix-web-module";
import { createHash, randomBytes } from "node:crypto";
import {
    query as dalQuery,
    getItem as dalGet,
    removeById,
    saveItem,
    insertItem as dalInsert,
} from "backend/dataAccess";
import { availabilityTimeSlots, extendedBookings, services } from "@wix/bookings";
import { auth } from "@wix/essentials";
import { members } from "@wix/members";
import {
    BUSINESS_COLLECTIONS,
    OPERATIONAL_COLLECTIONS,
    CONTROL_TYPE,
    CITAS_BOOKING_STATUS,
    SDK_CONFIG,
    SLOT_SEARCH,
    DTO_CONFIG,
    DAYS_CACHE_CONFIG,
    DISPLAY_TOKEN_CONFIG,
    API,
    STAFF_DEFAULT_NAME,
} from "backend/internalConfig";
import {
    findStaffByResourceId,
    getStaffDisplayName as _resolveDisplayName,
} from "backend/staff";
import { readControlPayload } from "backend/data";
import { _toPublicError } from "backend/responseUtils";
import {
    makeTraceId,
    _safeTrim,
    _safeSlugOrId,
    _looksLikeGuid,
    _normalizeLocalIsoStr,
    getUtcDateFromMadridLocal,
    getMadridLocalStringNoZ,
    _executeWithRetry,
    _hashKey,
    _generateUUID,
    _toDateSafe,
    withTimeout,
    BOOKINGS_ADDON_CONFIG,
} from "public/mmUtils";
import {
    normalizeSlotShape as _normalizeSlotShapeShared,
    getResourceIdsFromSlot as _getResourceIdsFromSlotShared,
    _rankResourcesByLoad as _rankResourcesByLoadShared,
    normalizeExposureDurationMinutes,
    exposureGapMatches,
    readNonNegativeMinutes,
    parseAllowCombine,
    normalizeCatalogAddOnGroup,
    resolveAddOnSelections,
} from "backend/booking/bookingUtils";
import { logger } from "backend/logger";
import { rateLimiter } from "backend/security";

const log = logger;

/* =============================================================================
 * CONSTANTES
 * ==========================================================================*/
const SERVICIOS_COL = BUSINESS_COLLECTIONS.SERVICIOS_CATALOGO;
const CITAS_COL = BUSINESS_COLLECTIONS.CITAS_F2;
const queryExtendedBookingsElevated = auth.elevate(extendedBookings.queryExtendedBookings);
const getNativeServiceElevated = auth.elevate(services.getService);
const listNativeAddOnGroupsElevated = auth.elevate(services.listAddOnGroupsByServiceId);
const CONTROL_COL = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
const CT_DUAL_CACHE = CONTROL_TYPE.DUAL_CACHE;
const CT_DAYS_CACHE = CONTROL_TYPE.DAYS_CACHE;
const CT_DISPLAY_TOKEN = CONTROL_TYPE.DISPLAY_TOKEN;

const CONSISTENT_READ = Object.freeze({ consistentRead: true });

const WATCHDOG_TIMEOUT_MS = SDK_CONFIG.TIMEOUTS.WATCHDOG_MS;
const SERVICE_CACHE_TTL_MS = SDK_CONFIG.CACHE.SERVICES_TTL_MS;

const DIAS_LIMITE = Number(SLOT_SEARCH?.DIAS_LIMITE) || 15;
const CACHE_MAX_SIZE = SDK_CONFIG.CACHE.SERVICES_MAX_ENTRIES;

function _normalizeServiceLookupKey(value) {
    const raw = _safeTrim(value, 200);
    if (!raw) return "";
    return raw
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

const DAYS_CACHE_VERSION = SDK_CONFIG.CACHE.DAYS_CACHE_VERSION;
const STAFF_RESOURCE_TYPE_ID = API.STAFF_RESOURCE_TYPE_ID;

const serviceCatalogRAM = new Map();

/* =============================================================================
 * HELPERS DE ERROR
 * ==========================================================================*/

function _rateLimitError(surface, retryAfter) {
    const error = new Error("RATE_LIMITED");
    error.code = "RATE_LIMITED";
    error.meta = { retryAfter, surface };
    return error;
}

/**
 * ERR-01: envuelve un error de Time Slots V2 conservando el diagnóstico real.
 */
function _timeSlotsError(error, traceId) {
    const wrapped = new Error(
        error?.message || "No se pudo consultar la disponibilidad."
    );
    wrapped.code = error?.code || "TIME_SLOTS_QUERY_FAILED";
    wrapped.traceId = traceId;
    wrapped.httpStatus = Number(
        error?.httpStatus ||
        error?.statusCode ||
        error?.response?.status ||
        0
    ) || null;
    wrapped.details = error?.details || null;
    return wrapped;
}

/* =============================================================================
 * HELPERS INTERNOS
 * ==========================================================================*/
function _readField(item, field) {
    if (!item || typeof item !== "object") return null;
    return item[field] ?? item.data?.[field] ?? item.fields?.[field] ?? null;
}

function _extractMediaUrl(value) {
    if (!value) return "";
    if (typeof value === "string") return _safeTrim(value);
    if (typeof value === "object") return _safeTrim(value.url || value.src || value.fileUrl || "");
    return "";
}

function _extractFirstRelationId(value) {
    if (!value) return "";
    if (typeof value === "string") return _safeTrim(value);
    if (Array.isArray(value)) return _extractFirstRelationId(value[0]);
    if (typeof value === "object") return _safeTrim(value._id || value.id || value.locationId || "");
    return "";
}

function _resolveAddonContext(service, requestedAddonSelections) {
    const catalog = Array.isArray(service?.addOnOptions) ? service.addOnOptions : [];
    const resolved = resolveAddOnSelections(catalog, Array.isArray(requestedAddonSelections) ? requestedAddonSelections : [],
        Number(BOOKINGS_ADDON_CONFIG?.MAX_POR_RESERVA) || 3);
    if (resolved.rejectedAddOnIds.length > 0 || resolved.groupLimitViolations.length > 0 || resolved.tooMany) {
        const error = new Error("INVALID_ADDON_SELECTION");
        error.code = "INVALID_ADDON_SELECTION";
        error.details = { rejectedAddOnIds: resolved.rejectedAddOnIds, groupLimitViolations: resolved.groupLimitViolations, tooMany: resolved.tooMany };
        throw error;
    }
    return { addOnIds: resolved.addOnIds, nativeAddonIds: resolved.addOnIds, selections: resolved.selections };
}

async function _getStaffDisplayName(resourceId) {
    const id = _safeTrim(resourceId);
    if (!id || !_looksLikeGuid(id)) return STAFF_DEFAULT_NAME;
    try {
        const staff = await findStaffByResourceId(id);
        return _resolveDisplayName(staff);
    } catch (e) {
        log.warn("_getStaffDisplayName failed", { resourceId: id, error: e?.message });
        return STAFF_DEFAULT_NAME;
    }
}

function _cacheSetBounded(map, key, value, maxSize) {
    if (map.has(key)) map.delete(key);
    map.set(key, value);
    if (map.size <= maxSize) return;
    const firstKey = map.keys().next().value;
    if (firstKey) map.delete(firstKey);
}

function _buildRateLimitKey(surface, visitorId, ipHash, anonymousIdentity = "") {
    const memberId = _safeTrim(visitorId);
    const ip = _safeTrim(ipHash);
    if (memberId || ip) {
        return `${memberId || "anon"}:${ip || "noip"}:${surface}`;
    }
    const identity = _safeTrim(anonymousIdentity) || "anon";
    return `${identity}:${surface}`;
}

async function _rateLimitOrThrow(surface, key) {
    const result = await rateLimiter({ surface, key });
    if (result && result.allowed) return;
    throw _rateLimitError(surface, result?.retryAfter ?? null);
}

async function _getVisitorIdentity() {
    try {
        const response = await members.getCurrentMember();
        const member = response?.member || response;
        if (member && member.status === "ERROR") return { memberId: "", isAuthenticated: false };
        const memberId = _safeTrim(member?._id || member?.id || member?.memberId || "");
        return { memberId, isAuthenticated: Boolean(memberId) };
    } catch (_) {
        return { memberId: "", isAuthenticated: false };
    }
}

function _hashIp(ipAddress) {
    const ip = _safeTrim(ipAddress);
    return ip ? _hashKey(ip).slice(0, 16) : "";
}

function _normalizeSlotShape(slot) { return _normalizeSlotShapeShared(slot); }
function _getResourceIdsFromSlot(slot) { return _getResourceIdsFromSlotShared(slot, STAFF_RESOURCE_TYPE_ID); }

function _attachServiceId(slot, forcedServiceId, traceId, ctx) {
    const s = _normalizeSlotShape(slot);
    if (!s) return null;
    const serviceId = _safeTrim(forcedServiceId);
    if (!serviceId || !_looksLikeGuid(serviceId)) {
        log.error("_attachServiceId: invalid serviceId", { traceId, ctx, serviceId });
        return null;
    }
    return {
        ...s,
        serviceId,
        ...(s.slot && typeof s.slot === "object" ? { slot: { ...s.slot, serviceId } } : {}),
    };
}

function _isValidMadridYmd(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(_safeTrim(value));
    if (!match) return false;
    const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function _addDaysYMD(ymd, days) {
    if (!_isValidMadridYmd(ymd)) return "";
    const parts = String(ymd).split("-").map(Number);
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
    dt.setUTCDate(dt.getUTCDate() + Number(days || 0));
    return dt.toLocaleDateString("sv-SE", { timeZone: SDK_CONFIG.TZ });
}

function _filterDaysByLimit(daysArray) {
    if (!Array.isArray(daysArray) || daysArray.length === 0) return [];
    const todayStr = new Date().toLocaleDateString("sv-SE", { timeZone: SDK_CONFIG.TZ });
    const tomorrowStr = _addDaysYMD(todayStr, 1);
    const maxDateStr = _addDaysYMD(todayStr, DIAS_LIMITE);
    if (!tomorrowStr || !maxDateStr) return [];
    return daysArray.filter((date) => date >= tomorrowStr && date <= maxDateStr);
}

/**
 * Public booking endpoints must use the same bounded date window as the
 * customer-facing calendar. Internal exact-slot revalidation remains separate.
 */
export function _isPublicBookingDateAllowed(dateYMD) {
    if (!_isValidMadridYmd(dateYMD)) return false;
    const todayStr = new Date().toLocaleDateString("sv-SE", { timeZone: SDK_CONFIG.TZ });
    const firstAllowedDate = _addDaysYMD(todayStr, 1);
    const lastAllowedDate = _addDaysYMD(todayStr, DIAS_LIMITE);
    return Boolean(firstAllowedDate && lastAllowedDate &&
        dateYMD >= firstAllowedDate && dateYMD <= lastAllowedDate);
}

function _normalizeResourceIdsStrict(resourceId, traceId) {
    const normalized = _safeTrim(resourceId);
    if (!normalized || ["all", "any"].includes(normalized.toLowerCase())) return [];
    if (!_looksLikeGuid(normalized)) {
        log.warn("_normalizeResourceIdsStrict: invalid staff identifier", { resourceId: normalized, traceId });
        return null;
    }
    return [normalized];
}

function _minutesBetweenUtcDates(a, b) {
    if (!(a instanceof Date) || !(b instanceof Date)) return 0;
    const ms = b.getTime() - a.getTime();
    if (!Number.isFinite(ms) || ms <= 0) return 0;
    return Math.round(ms / 60000);
}

function _isValidSlotRange(startLocal, endLocal) {
    const startUtc = getUtcDateFromMadridLocal(_normalizeLocalIsoStr(startLocal));
    const endUtc = getUtcDateFromMadridLocal(_normalizeLocalIsoStr(endLocal));
    return Boolean(startUtc && endUtc && endUtc.getTime() > startUtc.getTime());
}

/**
 * AVAIL-LOC-01: resuelve la ubicación para consultas de disponibilidad.
 * Time Slots V2 acepta BUSINESS/CUSTOM/CUSTOMER/ONLINE/PHONE/
 * UNKNOWN_LOCATION_TYPE. OWNER_BUSINESS pertenece al contrato del booking
 * writer y NO es válido en Availability V2. La ubicación CMS/configurada aquí
 * es una ubicación de negocio; el writer conserva su propio mapeo.
 * El contrato del SDK para `locations` usa `_id` (TimeSlotLocation), no `id`.
 */
function _resolveAvailabilityLocation(service) {
    const fromCms = _safeTrim(service && service.locationId);
    const fromConfig = _safeTrim(SDK_CONFIG && SDK_CONFIG.LOCATION_ID);
    const locationId = _looksLikeGuid(fromCms)
        ? fromCms
        : _looksLikeGuid(fromConfig)
        ? fromConfig
        : "";
    if (!locationId) {
        log.error("_resolveAvailabilityLocation: no valid locationId", {
            cmsLocationId: fromCms || null,
            configLocationId: fromConfig || null,
        });
        return null;
    }
    return {
        _id: locationId,
        locationType: "BUSINESS",
    };
}

/**
 * WIDGET-DTO-01 (v10.18): DTO mínimo de slot para el widget.
 * No incluye slotRef, bookable, resourceTypes, candidateResources,
 * bookingPolicyViolations, location, ni campos anidados del SDK.
 */
function _toWidgetSlot(slot, chosenResourceId = null) {
    if (!slot || typeof slot !== "object") return null;
    const start = _normalizeLocalIsoStr(slot.localStartDate || slot.startDate || "");
    const end = _normalizeLocalIsoStr(slot.localEndDate || slot.endDate || "");
    if (!start || !end) return null;
    return {
        localStartDate: start,
        localEndDate: end,
        resourceId: _safeTrim(chosenResourceId || slot.resourceId || "") || null,
        serviceId: _safeTrim(slot.serviceId || "") || null,
    };
}

/* =============================================================================
 * CATÁLOGO DE SERVICIOS
 * ==========================================================================*/
export async function _getServiceBySlugOrIdInternal(slugOrId, externalTraceId = null, visited = new Set()) {
    const traceId = externalTraceId || makeTraceId("service");
    const raw = _safeTrim(slugOrId);
    const lookupValue = raw
        ? raw.split("?")[0].split("#")[0].replace(/^\/+/, "").replace(/\/+$/, "")
        : "";
    const isGuid = _looksLikeGuid(lookupValue);
    const clean = isGuid ? lookupValue.toLowerCase() : _safeSlugOrId(lookupValue);
    if (!clean) {
        return {
            status: "ERROR", data: null,
            error: { code: "INVALID_SERVICE_LOOKUP", message: "Invalid service slug or ID." },
        };
    }
    const cycleKey = clean.toLowerCase();
    if (visited.has(cycleKey)) {
        return {
            status: "ERROR", data: null,
            error: { code: "SERVICE_LINK_CYCLE", message: "Circular linked service configuration." },
        };
    }
    const cached = serviceCatalogRAM.get(clean);
    if (cached && Date.now() - cached.timestamp < SERVICE_CACHE_TTL_MS) {
        return { status: "SUCCESS", data: cached.data, error: null };
    }
    try {
        let result;
        if (isGuid) {
            result = await withTimeout(
                dalQuery(SERVICIOS_COL).limit(1).eq("serviceId", clean).find(CONSISTENT_READ),
                WATCHDOG_TIMEOUT_MS,
                "getServiceBySlugOrId:serviceId"
            );
        } else {
            result = await withTimeout(
                dalQuery(SERVICIOS_COL).limit(1).eq("slug", clean).find(CONSISTENT_READ),
                WATCHDOG_TIMEOUT_MS,
                "getServiceBySlugOrId:slug"
            );
            if (!result?.items?.[0] && _looksLikeGuid(clean)) {
                result = await withTimeout(
                    dalQuery(SERVICIOS_COL).limit(1).eq("serviceId", clean).find(CONSISTENT_READ),
                    WATCHDOG_TIMEOUT_MS,
                    "getServiceBySlugOrId:guidFallback"
                );
            }
        }
        let service = result?.items?.[0] || null;

        if (!service && !isGuid) {
            const catalog = await withTimeout(
                dalQuery(SERVICIOS_COL).limit(1000).find(CONSISTENT_READ),
                WATCHDOG_TIMEOUT_MS,
                "getServiceBySlugOrId:titleFallback"
            );
            const catalogRows = catalog?.items || [];
            const exactMatches = catalogRows.filter((row) => {
                const slugKey = _normalizeServiceLookupKey(_readField(row, "slug"));
                const titleKey = _normalizeServiceLookupKey(_readField(row, "title"));
                return slugKey === clean || titleKey === clean;
            });

            // Wix can append a numeric collision suffix to a dynamic item URL
            // (for example, canonical-slug-1) without changing the CMS slug.
            // Only use this fallback after exact lookup failed, and only match
            // the canonical slug field. The unique-match guard below remains
            // authoritative; ambiguous bases are rejected rather than guessed.
            let matches = exactMatches;
            if (matches.length === 0) {
                const wixSuffix = /^(.*)-([1-9]\d*)$/.exec(clean);
                const canonicalBaseSlug = _safeTrim(wixSuffix?.[1] || "");
                if (canonicalBaseSlug) {
                    matches = catalogRows.filter((row) =>
                        _normalizeServiceLookupKey(_readField(row, "slug")) === canonicalBaseSlug
                    );
                    if (matches.length > 0) {
                        log.info("Service lookup matched Wix numeric dynamic-page suffix", {
                            traceId,
                            key: clean,
                            canonicalBaseSlug,
                            candidates: matches.length,
                        });
                    }
                }
            }
            const uniqueMatches = new Map(
                matches.map((row) => [
                    _safeTrim(_readField(row, "serviceId") || row._id),
                    row,
                ])
            );
            if (uniqueMatches.size === 1) {
                service = uniqueMatches.values().next().value;
                log.info("Service resolved by normalized ASCII title/slug", {
                    traceId,
                    key: clean,
                });
            } else if (uniqueMatches.size > 1) {
                log.warn("Ambiguous service lookup rejected", {
                    traceId,
                    key: clean,
                    matches: uniqueMatches.size,
                });
                return {
                    status: "ERROR", data: null,
                    error: { code: "SERVICE_LOOKUP_AMBIGUOUS", message: "Service lookup is ambiguous." },
                };
            }
        }

        if (!service) {
            log.error("Service not found in ServiciosCatalogo", { key: clean, traceId });
            return {
                status: "ERROR", data: null,
                error: { code: "SERVICE_NOT_FOUND", message: "Service not found." },
            };
        }
        const nextVisited = new Set(visited);
        nextVisited.add(cycleKey);
        const catalogEntryType = _safeTrim(_readField(service, "catalogEntryType")).toUpperCase();
        const mapped = catalogEntryType === "PRICING_PLAN"
            ? _mapPricingPlanToDTO(service)
            : await _mapServiceImport2ToUX(service, traceId, nextVisited);
        _cacheSetBounded(serviceCatalogRAM, clean, { data: mapped, timestamp: Date.now() }, CACHE_MAX_SIZE);
        if (mapped.serviceId) _cacheSetBounded(serviceCatalogRAM, mapped.serviceId, { data: mapped, timestamp: Date.now() }, CACHE_MAX_SIZE);
        if (mapped.slug) _cacheSetBounded(serviceCatalogRAM, mapped.slug, { data: mapped, timestamp: Date.now() }, CACHE_MAX_SIZE);
        return { status: "SUCCESS", data: mapped, error: null };
    } catch (e) {
        log.error("Error in getServiceBySlugOrId", { error: e?.message, traceId });
        const catalogErrorCodes = [
            "INVALID_EXPOSURE_DURATION",
            "INVALID_ALLOW_COMBINE",
            "INVALID_SERVICE_DURATION",
            "INVALID_LINKED_PHASES",
        ];
        const fallbackCode = catalogErrorCodes.includes(e?.code)
            ? e.code
            : "DATABASE_ERROR";
        return {
            status: "ERROR",
            data: null,
            error: {
                ..._toPublicError(e, fallbackCode, "No se pudo consultar la configuración del servicio."),
                traceId,
            },
        };
    }
}

export async function _resolveServiceIdInternal(serviceIdReq) {
    const raw = _safeTrim(serviceIdReq);
    if (!raw) return null;
    if (_looksLikeGuid(raw)) return raw;
    const normalized = _safeSlugOrId(raw);
    if (!normalized) return null;
    const res = await _getServiceBySlugOrIdInternal(normalized);
    if (res?.status === "SUCCESS" && res?.data?.serviceId) {
        const sid = _safeTrim(res.data.serviceId);
        if (sid && _looksLikeGuid(sid)) return sid;
    }
    return null;
}

async function _queryNativeBookingAddOnGroups(serviceId, serviceCurrency) {
    const response = await withTimeout(listNativeAddOnGroupsElevated(serviceId, {}), WATCHDOG_TIMEOUT_MS, "listNativeBookingAddOnGroups");
    if (!Array.isArray(response?.addOnGroupsDetails)) throw new Error("NATIVE_BOOKING_ADDON_GROUPS_RESPONSE_INVALID");
    if (response.addOnGroupsDetails.length > 3) throw new Error("NATIVE_BOOKING_ADDON_GROUP_COUNT_INVALID");
    const unsupportedChargeUnits = response.addOnGroupsDetails.reduce((count, group) =>
        count + (Array.isArray(group?.addOns) ? group.addOns.filter((item) =>
            item?.serviceSetupMismatch !== true && _safeTrim(item?.chargeUnit).toUpperCase() !== "ONCE"
        ).length : 0), 0);
    if (unsupportedChargeUnits > 0) {
        log.warn("Native booking add-ons with unsupported charge units omitted from the MVP catalog", {
            serviceId, unsupportedChargeUnits,
        });
    }
    const groups = response.addOnGroupsDetails.map(normalizeCatalogAddOnGroup);
    if (groups.some((group) => !group)) throw new Error("NATIVE_BOOKING_ADDON_GROUP_INVALID");
    const addOnOptions = groups.flatMap((group) => group.addOns);
    const seen = new Set();
    for (const option of addOnOptions) {
        if (serviceCurrency && option.currency !== serviceCurrency) throw new Error("NATIVE_BOOKING_ADDON_CURRENCY_MISMATCH");
        const key = option.groupId + ":" + option.addOnId;
        if (seen.has(key)) throw new Error("NATIVE_BOOKING_ADDON_DUPLICATE_GROUP_ITEM");
        seen.add(key);
    }
    return { groups, addOnOptions };
}

export async function _mapServiceToDTO(service, traceId, visited = new Set()) {
    const serviceId = _safeTrim(_readField(service, "serviceId"));
    if (!_looksLikeGuid(serviceId)) {
        throw new Error("ServiciosCatalogo invalid: serviceId missing or not a GUID");
    }
    const clientHidden = _readField(service, "clientHidden") === true;
    const rawAllowCombineValue = _readField(service, "allowCombine");
    const parsedAllowCombine = parseAllowCombine(rawAllowCombineValue);
    if (parsedAllowCombine === null) {
        const error = new Error("ServiciosCatalogo invalid: allowCombine must be boolean true/false or the string true");
        error.code = "INVALID_ALLOW_COMBINE";
        throw error;
    }
    const rawAllowCombine = parsedAllowCombine;
    const allowCombine = !clientHidden && rawAllowCombine;
    const linkedPhases = _safeTrim(_readField(service, "linkedPhases"));
    if (rawAllowCombine && !_looksLikeGuid(linkedPhases)) {
        const error = new Error("ServiciosCatalogo invalid: linkedPhases missing or not a GUID");
        error.code = "INVALID_LINKED_PHASES";
        throw error;
    }

    const rawPhase1Duration = _readField(service, "phase1Duration");
    const rawExposureDuration = _readField(service, "exposureDuration");
    const rawPhase2Duration = _readField(service, "phase2Duration");
    const rawTotalDuration = _readField(service, "totalDuration");
    const phase1Duration = readNonNegativeMinutes(rawPhase1Duration);
    if (phase1Duration === null) {
        const error = new Error("ServiciosCatalogo invalid: phase1Duration must be explicit and non-negative");
        error.code = "INVALID_SERVICE_DURATION";
        throw error;
    }

    let exposureDuration;
    let phase2Duration;
    let totalDuration = phase1Duration;
    if (rawAllowCombine) {
        exposureDuration = readNonNegativeMinutes(rawExposureDuration);
        if (exposureDuration === null) {
            const error = new Error("ServiciosCatalogo invalid: dual service exposureDuration must be explicit and non-negative");
            error.code = "INVALID_EXPOSURE_DURATION";
            throw error;
        }
        phase2Duration = readNonNegativeMinutes(rawPhase2Duration);
        const storedTotalDuration = readNonNegativeMinutes(rawTotalDuration);
        if (phase2Duration === null || storedTotalDuration === null) {
            const error = new Error("ServiciosCatalogo invalid: dual service phase2Duration and totalDuration must be explicit and non-negative");
            error.code = "INVALID_SERVICE_DURATION";
            throw error;
        }
        const expectedTotalDuration = phase1Duration + exposureDuration + phase2Duration;
        if (storedTotalDuration !== expectedTotalDuration) {
            const error = new Error("ServiciosCatalogo invalid: totalDuration must equal phase1Duration + exposureDuration + phase2Duration");
            error.code = "INVALID_SERVICE_DURATION";
            throw error;
        }
        totalDuration = storedTotalDuration;
        const linkedRes = await _getServiceBySlugOrIdInternal(linkedPhases, traceId, visited);
        if (linkedRes?.status !== "SUCCESS" || !linkedRes.data) {
            const error = new Error("ServiciosCatalogo invalid: linked service unavailable or unresolvable");
            error.code = "INVALID_LINKED_PHASES";
            throw error;
        }
        const linkedPhaseDuration = readNonNegativeMinutes(linkedRes.data.totalDuration);
        if (linkedPhaseDuration === null || linkedPhaseDuration !== phase2Duration) {
            const error = new Error(
                `ServiciosCatalogo linked phase duration (${linkedPhaseDuration}) must equal phase2Duration (${phase2Duration})`
            );
            error.code = "INVALID_SERVICE_DURATION";
            throw error;
        }
    }
    const nativeService = await withTimeout(
        getNativeServiceElevated(serviceId, {}),
        WATCHDOG_TIMEOUT_MS,
        "getNativeBookingService"
    );
    const nativeId = _safeTrim(nativeService?._id || nativeService?.id);
    if (!nativeService || nativeId !== serviceId) {
        throw new Error("NATIVE_BOOKING_SERVICE_NOT_FOUND");
    }
    // Prevent a native F1 slot from silently extending the dual phase and shifting F2.
    const nativeDurations = nativeService?.schedule?.availabilityConstraints?.durations;
    if (!Array.isArray(nativeDurations) || nativeDurations.length !== 1) {
        const error = new Error("Wix Bookings service must expose exactly one supported duration for this catalog entry");
        error.code = "INVALID_SERVICE_DURATION";
        throw error;
    }
    const nativeDurationMinutes = readNonNegativeMinutes(nativeDurations[0]?.minutes);
    if (nativeDurationMinutes === null || nativeDurationMinutes <= 0 || nativeDurationMinutes !== phase1Duration) {
        const error = new Error(
            `Wix Bookings duration (${nativeDurationMinutes}) must equal ServiciosCatalogo.phase1Duration (${phase1Duration})`
        );
        error.code = "INVALID_SERVICE_DURATION";
        throw error;
    }
    const nativePrice = nativeService?.payment?.fixed?.price?.value;
    const price = nativeService?.payment?.rateType === "FIXED" &&
        nativePrice !== undefined && nativePrice !== null && nativePrice !== ""
        ? Number(nativePrice)
        : null;
    if (price !== null && (!Number.isFinite(price) || price < 0)) {
        throw new Error("NATIVE_BOOKING_SERVICE_PRICE_INVALID");
    }
    const currency = _safeTrim(nativeService?.payment?.fixed?.price?.currency) || null;
    const nativePaymentOptions = nativeService?.payment?.options || {};
    const validFixedPrice = price !== null && price > 0 && currency === "EUR";
    const rawDepositType = _safeTrim(_readField(service, "depositType")).toUpperCase();
    const rawDepositAmount = _readField(service, "depositAmount");
    const depositAmount = rawDepositAmount === null || rawDepositAmount === undefined || rawDepositAmount === ""
        ? 0
        : Number(rawDepositAmount);
    if (!["", "FREE", "FIXED"].includes(rawDepositType) ||
        !Number.isFinite(depositAmount) || depositAmount < 0 ||
        (depositAmount > 0 && rawDepositType !== "FIXED")) {
        const error = new Error("ServiciosCatalogo has an invalid fixed deposit configuration");
        error.code = "INVALID_DEPOSIT_CONFIG";
        throw error;
    }
    const configuredDepositMinor = Math.round(depositAmount * 100);
    if (!Number.isSafeInteger(configuredDepositMinor) ||
        Math.abs(depositAmount * 100 - configuredDepositMinor) >= 1e-7) {
        const error = new Error("ServiciosCatalogo.depositAmount must have EUR cent precision");
        error.code = "INVALID_DEPOSIT_CONFIG";
        throw error;
    }
    const nativeDepositValue = Number(nativeService?.payment?.fixed?.deposit?.value);
    const nativeDepositCurrency = _safeTrim(nativeService?.payment?.fixed?.deposit?.currency).toUpperCase();
    const nativeDepositMatches = nativePaymentOptions.deposit === true &&
        nativeService?.payment?.fixed?.fullUpfrontPaymentAllowed !== true &&
        nativeDepositCurrency === "EUR" &&
        Number.isFinite(nativeDepositValue) &&
        Math.abs(nativeDepositValue * 100 - configuredDepositMinor) < 1e-7 &&
        configuredDepositMinor > 0;
    const hasConfiguredDeposit = rawDepositType === "FIXED" && configuredDepositMinor > 0;
    // A positive CMS fixed deposit is optional for customers, but when ONLINE is
    // selected it must match Wix Bookings' native deposit before being collected.
    // Zero/free deposits leave online checkout as full-price payment.
    const isNoFee = nativeService?.payment?.rateType === "NO_FEE";
    const onlinePayment = nativePaymentOptions.online === true &&
        (isNoFee || (validFixedPrice && (!hasConfiguredDeposit || nativeDepositMatches)));
    const inPersonPayment = nativeService?.payment?.rateType === "NO_FEE"
        ? nativePaymentOptions.inPerson === true
        : validFixedPrice && nativePaymentOptions.inPerson === true;
    const onlineDepositAmountMinor = hasConfiguredDeposit && nativeDepositMatches
        ? configuredDepositMinor
        : 0;
    const title = _safeTrim(nativeService.name) || "Servicio";
    const slug = _safeTrim(nativeService.mainSlug?.name || _readField(service, "slug")) || null;
    const mainMedia = _extractMediaUrl(nativeService.media?.mainMedia || _readField(service, "mainMedia"));
    const location = _safeTrim(_readField(service, "location")) || null;
    const locationId = _extractFirstRelationId(_readField(service, "locationId")) || null;
    const tagLine = _safeTrim(nativeService.tagLine || _readField(service, "tagLine")) || null;
    const description = _safeTrim(nativeService.description || _readField(service, "description")) || null;
    const recommendations = _normalizeRecommendations(_readField(service, "recomendaciones"));
    const nativeAddOnGroups = Array.isArray(nativeService.addOnGroups) ? nativeService.addOnGroups : [];
    const nativeAddOnCatalog = nativeAddOnGroups.length > 0
        ? await _queryNativeBookingAddOnGroups(serviceId, currency)
        : { groups: [], addOnOptions: [] };
    const addOnOptions = nativeAddOnCatalog.addOnOptions;
    const nativeAddonIds = Array.from(new Set(addOnOptions.map((option) => _safeTrim(option.addOnId)).filter(_looksLikeGuid)));

    return {
        catalogEntryType: "SERVICE",
        serviceId,
        sku: _safeTrim(_readField(service, "sku")) || null,
        slug,
        title,
        description,
        tagLine,
        price,
        currency,
        location,
        locationId,
        mainMedia,
        totalDuration,
        phase1Duration,
        ...(rawAllowCombine ? { phase2Duration, exposureDuration } : {}),
        allowCombine,
        linkedPhases: allowCombine ? linkedPhases : null,
        clientHidden: clientHidden || nativeService.hidden === true,
        onlinePayment,
        inPersonPayment,
        onlineDepositAmountMinor,
        nativeOnlineBookingEnabled: nativeService.onlineBooking?.enabled === true,
        // Wix Bookings service.staffMemberIds are RESOURCE IDs, not staffMember IDs.
        // Keep this internal-only field for resource fallback and revalidation.
        staffResourceIds: Array.from(new Set(
            (Array.isArray(nativeService.staffMemberIds) ? nativeService.staffMemberIds : [])
                .map((id) => _safeTrim(id))
                .filter(_looksLikeGuid)
        )).sort(),
        addOnOptions,
        recommendations,
    };
}

function _isPublicOnlineBookableService(service) {
    if (!service || service.clientHidden === true) return false;
    // Pricing Plans are a separate purchasable catalog entry, not a Bookings
    // service; they do not carry the native onlineBooking.enabled flag.
    if (service.catalogEntryType === "PRICING_PLAN") return true;
    return service.nativeOnlineBookingEnabled === true;
}

function _normalizeRecommendations(value) {
    if (Array.isArray(value)) return value.map(_safeTrim).filter(Boolean);
    if (typeof value !== "string") return [];
    return value
        .split(/\r?\n/)
        .map((line) => _safeTrim(line).replace(/^[•·▪*-]\s*/, ""))
        .filter(Boolean);
}

function _mapPricingPlanToDTO(row) {
    const pricingPlanId = _safeTrim(_readField(row, "pricingPlanId"));
    const rawSessionCount = Number(_readField(row, "sessionCount"));
    const slug = _safeSlugOrId(_readField(row, "slug"));
    const title = _safeTrim(_readField(row, "title"));
    const price = Number(_readField(row, "price"));
    const currency = _safeTrim(_readField(row, "currency") || "EUR").toUpperCase();

    if (!_looksLikeGuid(pricingPlanId)) {
        throw new Error("ServiciosCatalogo invalid: pricingPlanId missing or not a GUID");
    }
    if (!Number.isSafeInteger(rawSessionCount) || rawSessionCount < 1) {
        throw new Error("ServiciosCatalogo invalid: sessionCount must be a positive integer");
    }
    if (!slug || !_safeTrim(_readField(row, "slug"))) {
        throw new Error("ServiciosCatalogo invalid: pricing plan slug missing or invalid");
    }
    if (!title) {
        throw new Error("ServiciosCatalogo invalid: pricing plan title missing");
    }
    if (!Number.isFinite(price) || price < 0) {
        throw new Error("ServiciosCatalogo invalid: pricing plan price missing or invalid");
    }
    if (!/^[A-Z]{3}$/.test(currency)) {
        throw new Error("ServiciosCatalogo invalid: pricing plan currency must be ISO 4217");
    }

    const recommendations = _normalizeRecommendations(_readField(row, "recomendaciones"));
    return {
        catalogEntryType: "PRICING_PLAN",
        pricingPlanId,
        sessionCount: rawSessionCount,
        slug,
        title,
        description: _safeTrim(_readField(row, "description")) || null,
        tagLine: _safeTrim(_readField(row, "tagLine")) || null,
        price,
        currency,
        location: _safeTrim(_readField(row, "location")) || null,
        mainMedia: _extractMediaUrl(_readField(row, "mainMedia")),
        recommendations,
        clientHidden: _readField(row, "clientHidden") === true,
        allowCombine: false,
        linkedPhases: null,
        totalDuration: 0,
        phase1Duration: 0,
        phase2Duration: 0,
        exposureDuration: 0,
        onlinePayment: true,
        inPersonPayment: false,
        addOnOptions: [],
        primaryActionLabel: "Comprar bono",
    };
}

export async function _mapServiceImport2ToUX(row, traceId = null, visited = new Set()) {
    return _mapServiceToDTO(row, traceId || makeTraceId("ux-map"), visited);
}

export async function getServiceForBookingInternal(serviceId, traceId = null) {
    return _getServiceBySlugOrIdInternal(serviceId, traceId || makeTraceId("service-internal"));
}

/* =============================================================================
 * WEB METHODS PÚBLICOS (CATÁLOGO)
 * ==========================================================================*/
export const getServiceBySlugOrId = webMethod(
    Permissions.Anyone,
    async function getServiceBySlugOrId(slugOrId) {
        const traceId = makeTraceId("wm-svc");
        try {
            const visitor = await _getVisitorIdentity();
            const rateKey = _buildRateLimitKey("reservas", visitor.memberId, "");
            await _rateLimitOrThrow("reservas", rateKey);
            const result = await _getServiceBySlugOrIdInternal(slugOrId, traceId);
            if (result?.status === "SUCCESS" && !_isPublicOnlineBookableService(result.data)) {
                return {
                    status: "ERROR", data: null,
                    error: { code: "SERVICE_NOT_AVAILABLE", message: "Service is not available for booking." },
                };
            }
            return result?.status === "SUCCESS"
                ? { status: "SUCCESS", data: _toPublicService(result.data), error: null }
                : result;
        } catch (err) {
            return { status: "ERROR", data: null, error: _toPublicError(err, "SERVICE_LOOKUP_FAILED") };
        }
    }
);

export const resolveServiceId = webMethod(
    Permissions.Anyone,
    async (serviceIdReq) => {
        const traceId = makeTraceId("wm-svc-resolve");
        try {
            const visitor = await _getVisitorIdentity();
            const rateKey = _buildRateLimitKey("reservas", visitor.memberId, "");
            await _rateLimitOrThrow("reservas", rateKey);
            const service = await _getServiceBySlugOrIdInternal(serviceIdReq, traceId);
            if (service?.status !== "SUCCESS" || !service?.data?.serviceId) {
                return {
                    status: "ERROR", data: null,
                    error: { code: "SERVICE_NOT_FOUND", message: "Identificador de servicio no encontrado." },
                };
            }
            if (!_isPublicOnlineBookableService(service.data)) {
                return {
                    status: "ERROR", data: null,
                    error: { code: "SERVICE_NOT_AVAILABLE", message: "Service is not available for booking." },
                };
            }
            return { status: "SUCCESS", data: String(service.data.serviceId), error: null };
        } catch (err) {
            return { status: "ERROR", data: null, error: _toPublicError(err, "SERVICE_RESOLVE_FAILED") };
        }
    }
);

/** DTO allowlist explícito; nunca spread del registro CMS. */
export function _toPublicService(service) {
    if (!service || typeof service !== "object" || Array.isArray(service)) return null;

    const finiteNonNegative = (value) => {
        const number = Number(value);
        return Number.isFinite(number) && number >= 0 ? number : 0;
    };
    const text = (value) => typeof value === "string" ? _safeTrim(value) : "";
    const catalogEntryType = text(service.catalogEntryType).toUpperCase() || "SERVICE";
    const recommendations = Array.isArray(service.recommendations)
        ? service.recommendations
            .filter((item) => typeof item === "string")
            .map(text)
            .filter(Boolean)
        : [];
    const addOnOptions = Array.isArray(service.addOnOptions)
        ? service.addOnOptions
            .filter((item) => item && typeof item === "object" && !Array.isArray(item) && item.serviceSetupMismatch !== true)
            .map((item) => {
                const addonId = _safeTrim(item.addonId || item.addOnId);
                const groupId = _safeTrim(item.groupId || item.addOnGroupId);
                const name = text(item.name || item.nameTranslated || item.title);
                const rawPrice = item.price && typeof item.price === "object" ? item.price.value : item.price;
                const price = Number(rawPrice);
                const currency = _safeTrim(item.currency || item.price?.currency || service.currency).toUpperCase();
                const chargeUnit = text(item.chargeUnit || "ONCE").toUpperCase();
                const rawDuration = item.durationInMinutes ?? item.addOnInfo?.durationInMinutes;
                const rawMaxQuantity = item.maxQuantity ?? item.addOnInfo?.maxQuantity;
                const duration = rawDuration === undefined || rawDuration === null || rawDuration === "" ? null : Number(rawDuration);
                const maxQuantity = rawMaxQuantity === undefined || rawMaxQuantity === null || rawMaxQuantity === "" ? null : Number(rawMaxQuantity);
                const groupLimitRaw = item.groupMaxNumberOfAddOns ?? item.maxNumberOfAddOns;
                const groupMaxNumberOfAddOns = groupLimitRaw === undefined || groupLimitRaw === null || groupLimitRaw === ""
                    ? null
                    : Number(groupLimitRaw);
                const validDuration = duration !== null && Number.isSafeInteger(duration) && duration > 0 && duration <= 1440;
                const validQuantity = maxQuantity !== null && Number.isSafeInteger(maxQuantity) && maxQuantity > 0 && maxQuantity <= 1000;
                const validGroupLimit = groupMaxNumberOfAddOns === null ||
                    (Number.isSafeInteger(groupMaxNumberOfAddOns) && groupMaxNumberOfAddOns >= 0 && groupMaxNumberOfAddOns <= 7);
                return {
                    addonId,
                    groupId,
                    groupName: text(item.groupName || item.groupNameTranslated),
                    groupPrompt: text(item.groupPrompt || item.prompt || item.promptTranslated),
                    groupMaxNumberOfAddOns,
                    name,
                    price,
                    currency,
                    chargeUnit,
                    durationInMinutes: validDuration ? duration : null,
                    maxQuantity: validQuantity ? maxQuantity : null,
                    _valid: _looksLikeGuid(addonId) && _looksLikeGuid(groupId) && Boolean(name) &&
                        Number.isFinite(price) && price >= 0 && /^[A-Z]{3}$/.test(currency) &&
                        chargeUnit === "ONCE" && validGroupLimit &&
                        (validDuration !== validQuantity),
                };
            })
            .filter((item) => item._valid)
            .map(({ _valid, ...item }) => item)
        : [];
    const pricingPlanId = _looksLikeGuid(service.pricingPlanId)
        ? _safeTrim(service.pricingPlanId)
        : "";

    const common = {
        catalogEntryType,
        slug: text(service.slug),
        title: text(service.title) || "Servicio",
        description: text(service.description),
        tagLine: text(service.tagLine),
        location: text(service.location),
        locationId: _looksLikeGuid(service.locationId)
            ? _safeTrim(service.locationId)
            : "",
        price: service.price == null ? null : finiteNonNegative(service.price),
        currency: service.currency == null
            ? null
            : (/^[A-Z]{3}$/.test(text(service.currency).toUpperCase())
                ? text(service.currency).toUpperCase()
                : null),
        mainMedia: service.mainMedia || "",
        recommendations,
        clientHidden: service.clientHidden === true,
        primaryActionLabel: text(service.primaryActionLabel),
    };

    if (catalogEntryType === "PRICING_PLAN") {
        return {
            ...common,
            pricingPlanId,
            sessionCount: Number.isSafeInteger(Number(service.sessionCount)) && Number(service.sessionCount) > 0
                ? Number(service.sessionCount)
                : 0,
        };
    }

    const allowCombine = parseAllowCombine(service.allowCombine);
    if (allowCombine === null) {
        const error = new Error("INVALID_ALLOW_COMBINE: Public service DTO has invalid allowCombine");
        error.code = "INVALID_ALLOW_COMBINE";
        throw error;
    }
    const phase1Duration = readNonNegativeMinutes(service.phase1Duration);
    if (phase1Duration === null) {
        const error = new Error("INVALID_SERVICE_DURATION: Public service DTO has invalid phase1Duration");
        error.code = "INVALID_SERVICE_DURATION";
        throw error;
    }

    let totalDuration = phase1Duration;
    let dualDurationFields = {};
    let linkedPhases = null;
    if (allowCombine) {
        const exposureDuration = readNonNegativeMinutes(service.exposureDuration);
        const phase2Duration = readNonNegativeMinutes(service.phase2Duration);
        const dualTotalDuration = readNonNegativeMinutes(service.totalDuration);
        if (exposureDuration === null) {
            const error = new Error("Public service DTO has invalid exposureDuration");
            error.code = "INVALID_EXPOSURE_DURATION";
            throw error;
        }
        if (
            phase2Duration === null ||
            dualTotalDuration === null ||
            dualTotalDuration !== phase1Duration + exposureDuration + phase2Duration
        ) {
            const error = new Error("Public dual service DTO has inconsistent phase durations");
            error.code = "INVALID_SERVICE_DURATION";
            throw error;
        }
        linkedPhases = _looksLikeGuid(service.linkedPhases) ? _safeTrim(service.linkedPhases) : null;
        if (!linkedPhases) {
            const error = new Error("Public dual service DTO has invalid linkedPhases");
            error.code = "INVALID_LINKED_PHASES";
            throw error;
        }
        totalDuration = dualTotalDuration;
        dualDurationFields = { exposureDuration, phase2Duration };
    }

    return {
        ...common,
        serviceId: _looksLikeGuid(service.serviceId) ? _safeTrim(service.serviceId) : "",
        totalDuration,
        addOnOptions,
        allowCombine,
        phase1Duration,
        ...dualDurationFields,
        linkedPhases,
        onlinePayment: service.onlinePayment !== false,
        inPersonPayment: service.inPersonPayment !== false,
        ...(Number.isSafeInteger(service.onlineDepositAmountMinor) && service.onlineDepositAmountMinor >= 0
            ? { onlineDepositAmountMinor: service.onlineDepositAmountMinor }
            : {}),
    };
}

export async function _resolveAddonContextPublic(service, requestedAddonIds) {
    return _resolveAddonContext(service, requestedAddonIds);
}

export async function _getStaffDisplayNamePublic(resourceId) {
    return _getStaffDisplayName(resourceId);
}

/* =============================================================================
 * REVALIDACIÓN EXACTA DE SLOT
 * ==========================================================================*/
/**
 * F2 is an internal, hidden phase. Wix can return its valid staff/time slot
 * with bookable=false solely because online booking is disabled for that
 * internal service. Accept that state only when the other booking-policy
 * violations are explicitly false; customer-facing F1 remains strict.
 */
function _isUsableAvailabilitySlotForContext(slot, internalPhase = false) {
    if (!slot || typeof slot !== "object") return false;
    if (slot.bookable === true) return true;
    if (!internalPhase || slot.bookable !== false) return false;
    const violations = slot.bookingPolicyViolations || {};
    return (
        violations.bookOnlineDisabled === true &&
        violations.tooEarlyToBook === false &&
        violations.tooLateToBook === false
    );
}

export async function revalidateExactAvailabilitySlot({
    serviceId, localStartDate, localEndDate, resourceId, nativeAddonIds = [], traceId,
    internalPhase = false,
}) {
    const activeTraceId = traceId || makeTraceId("exact-slot");
    const resolvedServiceId = await _resolveServiceIdInternal(serviceId);
    const start = _normalizeLocalIsoStr(localStartDate);
    const end = _normalizeLocalIsoStr(localEndDate);
    const requiredResourceId = _safeTrim(resourceId || "");
    if (requiredResourceId && !_looksLikeGuid(requiredResourceId)) {
        return { status: "ERROR", data: null, error: { code: "INVALID_RESOURCE_ID", message: "Invalid staff identifier." } };
    }
    if (!resolvedServiceId || !start || !end) {
        return { status: "ERROR", data: null, error: { code: "INVALID_SLOT_RECHECK", message: "Selected slot data is invalid." } };
    }
    try {
        const serviceRes = await _getServiceBySlugOrIdInternal(resolvedServiceId, activeTraceId);
        const service = serviceRes?.data;
        const location = _resolveAvailabilityLocation(service);
        if (!location) {
            return { status: "ERROR", data: null, error: { code: "LOCATION_NOT_CONFIGURED", message: "Service has no valid locationId." } };
        }

        const normalizedNativeAddonIds = Array.from(new Set(
            (Array.isArray(nativeAddonIds) ? nativeAddonIds : []).map((id) => _safeTrim(id)).filter((id) => _looksLikeGuid(id))
        )).sort();
        let rawSlot = null;
        // Hidden F2 slots can be bookable=false solely because online booking is disabled.
        // Revalidate them through ListAvailabilityTimeSlots, which preserves the
        // internalPhase policy exception; GetAvailabilityTimeSlot returns SLOT_NOT_FOUND.
        if (normalizedNativeAddonIds.length > 0 || internalPhase === true) {
            const listPayload = {
                serviceId: String(resolvedServiceId),
                fromLocalDate: start,
                toLocalDate: end,
                timeZone: SDK_CONFIG.TZ,
                locations: [location],
                includeResourceTypeIds: [STAFF_RESOURCE_TYPE_ID],
                bookingPolicyViolations: internalPhase === true
                    ? {
                        tooEarlyToBook: false,
                        tooLateToBook: false,
                    }
                    : {
                        bookOnlineDisabled: false,
                        tooEarlyToBook: false,
                        tooLateToBook: false,
                    },
            };
            if (internalPhase !== true) listPayload.bookable = true;
            if (normalizedNativeAddonIds.length > 0) {
                listPayload.customerChoices = { addOnIds: normalizedNativeAddonIds };
            }
            if (requiredResourceId) {
                listPayload.resourceTypes = [{ resourceTypeId: STAFF_RESOURCE_TYPE_ID, resourceIds: [requiredResourceId] }];
            }
            const listed = await _executeWithRetry(
                () => withTimeout(availabilityTimeSlots.listAvailabilityTimeSlots(listPayload), WATCHDOG_TIMEOUT_MS, "listAvailabilityTimeSlots:addonRecheck"),
                2, 300
            );
            rawSlot = (Array.isArray(listed?.timeSlots) ? listed.timeSlots : []).find((slot) =>
                _normalizeLocalIsoStr(slot?.localStartDate || slot?.startDate) === start &&
                _normalizeLocalIsoStr(slot?.localEndDate || slot?.endDate) === end &&
                _isUsableAvailabilitySlotForContext(slot, internalPhase)
            ) || null;
        } else {
            const getOptions = {
                includeResourceTypeIds: [STAFF_RESOURCE_TYPE_ID],
            };
            if (requiredResourceId) {
                getOptions.resourceTypes = [{ resourceTypeId: STAFF_RESOURCE_TYPE_ID, resourceIds: [requiredResourceId] }];
            }
            const result = await _executeWithRetry(
                () => withTimeout(
                    availabilityTimeSlots.getAvailabilityTimeSlot(
                        String(resolvedServiceId),
                        start,
                        end,
                        SDK_CONFIG.TZ,
                        location,
                        getOptions
                    ),
                    WATCHDOG_TIMEOUT_MS,
                    "getAvailabilityTimeSlot"
                ),
                2, 300
            );
            rawSlot = result?.timeSlot || null;
        }
        const normalized = _attachServiceId(rawSlot, resolvedServiceId, activeTraceId, "revalidateExactAvailabilitySlot");
        let availableResourceIds = _getResourceIdsFromSlot(normalized);
        if (!normalized || !_isUsableAvailabilitySlotForContext(normalized, internalPhase)) {
            return { status: "ERROR", data: null, error: { code: "SLOT_UNAVAILABLE", message: "Selected slot is no longer available." } };
        }
        if (availableResourceIds.length === 0) {
            const fallbackMap = await _resolveSlotResourceIdsForBatch({
                serviceId: resolvedServiceId,
                service,
                slots: [normalized],
                fromLocalDate: start,
                toLocalDate: end,
                nativeAddonIds: normalizedNativeAddonIds,
                internalPhase,
                requestedResourceId: requiredResourceId || null,
                traceId: activeTraceId,
            });
            availableResourceIds = fallbackMap.get(_slotResourceKey(normalized)) || [];
        }
        if (requiredResourceId && !availableResourceIds.includes(requiredResourceId)) {
            return {
                status: "ERROR", data: null,
                error: {
                    code: "STAFF_UNAVAILABLE_SELECTED",
                    message: "El profesional seleccionado ya no está disponible. Elige otro profesional.",
                    action: "REQUIRES_STAFF_RESELECTION",
                    requestedResourceId: requiredResourceId,
                },
            };
        }
        return {
            status: "SUCCESS",
            data: {
                slot: { ...normalized, localStartDate: start, localEndDate: end },
                resourceId: requiredResourceId || (availableResourceIds.length === 1 ? availableResourceIds[0] : null),
                candidateResourceIds: availableResourceIds,
            },
            error: null,
        };
    } catch (error) {
        const httpStatus = Number(error?.httpStatus || error?.statusCode || error?.response?.status || 0) || null;
        const wixErrorCode = _safeTrim(error?.code || error?.details?.applicationError?.code) || "UNKNOWN";
        log.warn("Exact slot recheck failed", {
            traceId: activeTraceId, wixErrorCode, httpStatus,
            message: error?.message || String(error),
            serviceId: String(resolvedServiceId), localStartDate: start, localEndDate: end,
            internalPhase: internalPhase === true,
        });
        return { status: "ERROR", data: null, error: { code: "SLOT_UNAVAILABLE", message: "Selected slot could not be revalidated.", traceId: activeTraceId } };
    }
}

/* =============================================================================
 * LISTADO DE SLOTS
 * ==========================================================================*/
async function _listTimeSlotsV2({ serviceId, fromLocalDate, toLocalDate, resourceIds, nativeAddonIds = [] }, options = {}) {
    const { timeSlotsPerDay, internalPhase = false } = options;
    const traceId = makeTraceId("slots");
    const fromKey = _normalizeLocalIsoStr(fromLocalDate);
    const toKey = _normalizeLocalIsoStr(toLocalDate);
    if (!fromKey || !toKey) {
        const error = new Error("INVALID_DATE_RANGE");
        error.code = "INVALID_DATE_RANGE";
        throw error;
    }
    const resolvedServiceId = await _resolveServiceIdInternal(serviceId);
    if (!resolvedServiceId) {
        const error = new Error("SERVICE_NOT_FOUND");
        error.code = "SERVICE_NOT_FOUND";
        throw error;
    }

    const serviceRes = await _getServiceBySlugOrIdInternal(resolvedServiceId, traceId);
    const service = serviceRes?.data;
    const location = _resolveAvailabilityLocation(service);
    if (!location) {
        const error = new Error("LOCATION_NOT_CONFIGURED");
        error.code = "LOCATION_NOT_CONFIGURED";
        throw error;
    }

    /* NORM-01: normalizar resourceIds (solo GUIDs únicos y ordenados). */
    const normalizedResourceIds = Array.isArray(resourceIds)
        ? Array.from(new Set(
            resourceIds
                .map((id) => _safeTrim(id))
                .filter((id) => _looksLikeGuid(id))
        )).sort()
        : [];
    const normalizedNativeAddonIds = Array.from(new Set(
        (Array.isArray(nativeAddonIds) ? nativeAddonIds : []).map((id) => _safeTrim(id)).filter((id) => _looksLikeGuid(id))
    )).sort();
    /* SDK-01: la ubicación en el SDK usa `_id`, no `id`. */
    const p = (async () => {
        try {
            const resourceTypes = normalizedResourceIds.length
                ? [{ resourceTypeId: STAFF_RESOURCE_TYPE_ID, resourceIds: normalizedResourceIds }]
                : [];
            const payload = {
                serviceId: String(resolvedServiceId),
                fromLocalDate: String(fromKey),
                toLocalDate: String(toKey),
                timeZone: SDK_CONFIG.TZ,
                locations: [location],
                includeResourceTypeIds: [STAFF_RESOURCE_TYPE_ID],
                bookingPolicyViolations: internalPhase === true
                    ? {
                        tooEarlyToBook: false,
                        tooLateToBook: false,
                    }
                    : {
                        bookOnlineDisabled: false,
                        tooEarlyToBook: false,
                        tooLateToBook: false,
                    },
            };
            if (internalPhase !== true) payload.bookable = true;
            if (resourceTypes.length) payload.resourceTypes = resourceTypes;
            if (normalizedNativeAddonIds.length > 0) payload.customerChoices = { addOnIds: normalizedNativeAddonIds };
            if (Number.isFinite(timeSlotsPerDay) && Number(timeSlotsPerDay) > 0) payload.timeSlotsPerDay = Number(timeSlotsPerDay);

            /* TIMEOUT-01: no reintentar una llamada que ya ha agotado el watchdog.
               withTimeout no cancela la petición SDK subyacente; reintentar TIMEOUT
               puede dejar varias consultas Wix simultáneas y agotar el límite de
               59 s del webMethod. Se conserva un único reintento para errores
               transitorios distintos de TIMEOUT. */
            const data = await _executeWithRetry(
                () => withTimeout(
                    availabilityTimeSlots.listAvailabilityTimeSlots(payload),
                    WATCHDOG_TIMEOUT_MS,
                    "listAvailabilityTimeSlots"
                ),
                1,
                300,
                (error) => error?.code !== "TIMEOUT"
            );
            const rawSlots = Array.isArray(data?.timeSlots) ? data.timeSlots : [];
            const slots = rawSlots.map((s) => {
                if (!_isUsableAvailabilitySlotForContext(s, internalPhase)) return null;
                const start = s.localStartDate || s.startDate || "";
                const end = s.localEndDate || s.endDate || "";
                const fixed = _attachServiceId(s, resolvedServiceId, traceId, "_listTimeSlotsV2");
                if (!fixed) return null;
                if (!_isValidSlotRange(start, end)) return null;
                return {
                    ...fixed,
                    localStartDate: _normalizeLocalIsoStr(start),
                    localEndDate: _normalizeLocalIsoStr(end),
                };
            }).filter(Boolean);

            return slots;
        } catch (e) {
            /* ERR-01: no ocultar el fallo real; conservar message/code/details. */
            log.error("_listTimeSlotsV2 failed", {
                traceId,
                code: e?.code,
                message: e?.message,
                details: e?.details,
                response: e?.response,
                stack: e?.stack,
            });
            throw _timeSlotsError(e, traceId);
        }
    })();

    return await p;
}

function _slotResourceKey(slot) {
    const start = _normalizeLocalIsoStr(slot?.localStartDate || slot?.startDate);
    const end = _normalizeLocalIsoStr(slot?.localEndDate || slot?.endDate);
    return start && end ? `${start}|${end}` : "";
}

function _getAssignedStaffResourceIds(service) {
    return Array.from(new Set(
        (Array.isArray(service?.staffResourceIds) ? service.staffResourceIds : [])
            .map((id) => _safeTrim(id))
            .filter(_looksLikeGuid)
    )).sort();
}

/**
 * Wix's list response can contain a valid, bookable slot with no
 * availableResources. In that case, use the service's native staff resource
 * IDs as candidates, then ask Wix again with resourceTypes.resourceIds.
 * A returned exact slot from that filtered query is the availability proof;
 * assignment alone is never treated as availability.
 */
async function _resolveSlotResourceIdsForBatch({
    serviceId,
    service,
    slots,
    fromLocalDate,
    toLocalDate,
    nativeAddonIds = [],
    internalPhase = false,
    requestedResourceId = null,
    traceId,
}) {
    const resourceMap = new Map();
    const unresolved = [];
    for (const slot of Array.isArray(slots) ? slots : []) {
        const key = _slotResourceKey(slot);
        if (!key) continue;
        const directIds = _getResourceIdsFromSlot(slot);
        resourceMap.set(key, directIds);
        if (directIds.length === 0) unresolved.push({ key, slot });
    }
    if (unresolved.length === 0) return resourceMap;

    let assignedIds = _getAssignedStaffResourceIds(service);
    const requested = _safeTrim(requestedResourceId || "");
    if (requested) assignedIds = assignedIds.filter((id) => id === requested);
    if (assignedIds.length === 0) return resourceMap;

    const checks = await Promise.all(assignedIds.map(async (resourceId) => {
        const availableSlots = await _listTimeSlotsV2({
            serviceId,
            fromLocalDate,
            toLocalDate,
            resourceIds: [resourceId],
            nativeAddonIds,
        }, { internalPhase: internalPhase === true });
        const availableKeys = new Set(
            (availableSlots || [])
                .map(_slotResourceKey)
                .filter(Boolean)
        );
        return { resourceId, availableKeys };
    }));

    for (const entry of unresolved) {
        const availableIds = checks
            .filter((check) => check.availableKeys.has(entry.key))
            .map((check) => check.resourceId);
        resourceMap.set(entry.key, availableIds);
    }

    log.info("BOOKING-RESOURCE-FALLBACK", {
        traceId: traceId || null,
        serviceId,
        internalPhase: internalPhase === true,
        unresolvedSlots: unresolved.length,
        assignedResourceCount: assignedIds.length,
        resolvedSlots: unresolved.filter((entry) => (resourceMap.get(entry.key) || []).length > 0).length,
    });
    return resourceMap;
}

/* =============================================================================
 * BALANCEO POR CARGA
 * ==========================================================================*/
async function _rankResourcesByLoad(candidateResourceIds, dateYMD, traceId) {
    const ids = Array.from(new Set(
        Array.isArray(candidateResourceIds) ? candidateResourceIds.map(String).filter(Boolean) : []
    ));
    if (ids.length <= 1) return ids;

    const minutesMap = await _getBookedMinutesByResourceForDay(dateYMD, ids, traceId);
    const names = {};
    await Promise.allSettled(ids.map(async (rid) => {
        names[rid] = (await _getStaffDisplayName(rid).catch(() => "")) || "";
    }));

    return _rankResourcesByLoadShared(ids, minutesMap, names);
}

async function _pickLeastLoadedResource(candidateResourceIds, dateYMD, traceId) {
    const ranked = await _rankResourcesByLoad(candidateResourceIds, dateYMD, traceId);
    return ranked[0] || null;
}

async function _getBookedMinutesByResourceForDay(dateYMD, resourceIds, traceId) {
    const ymd = String(dateYMD || "").slice(0, 10);
    if (!_isValidMadridYmd(ymd)) {
        const error = new Error("INVALID_BOOKING_LOAD_DATE");
        error.code = "INVALID_BOOKING_LOAD_DATE";
        throw error;
    }
    const ids = Array.isArray(resourceIds) ? resourceIds.map(String).filter(Boolean) : [];
    if (!ids.length) return {};

    const query = dalQuery(CITAS_COL)
        .eq("dateYmd", ymd)
        .in("bookingStatus", ["PENDING", "CONFIRMED", "COMPLETED"])
        .in("resourceId", ids)
        .limit(1000);

    let result;
    try {
        result = await withTimeout(query.find(CONSISTENT_READ), WATCHDOG_TIMEOUT_MS, "balance:queryCitas");
    } catch (e) {
        log.error("_getBookedMinutesByResourceForDay custom ledger query failed", {
            traceId,
            message: e?.message,
        });
        const error = new Error("UPSTREAM_UNAVAILABLE");
        error.code = "UPSTREAM_UNAVAILABLE";
        throw error;
    }
    if (!result || !Array.isArray(result.items)) {
        const error = new Error("UPSTREAM_UNAVAILABLE");
        error.code = "UPSTREAM_UNAVAILABLE";
        throw error;
    }

    const customItems = [...result.items];
    try {
        while (result?.hasNext?.()) {
            result = await withTimeout(result.next(), WATCHDOG_TIMEOUT_MS, "balance:queryCitas.next");
            customItems.push(...(result?.items || []));
        }
    } catch (e) {
        log.error("_getBookedMinutesByResourceForDay custom ledger pagination failed", {
            traceId,
            message: e?.message,
        });
        const error = new Error("UPSTREAM_UNAVAILABLE");
        error.code = "UPSTREAM_UNAVAILABLE";
        throw error;
    }

    const minutes = {};
    const customProjectionByBookingId = new Map();
    const nativeBookingIds = new Set();
    ids.forEach((rid) => (minutes[rid] = 0));

    for (const item of customItems) {
        const bookingId = _safeTrim(item?.bookingId);
        const resourceId = _safeTrim(item?.resourceId);
        if (!resourceId || minutes[resourceId] === undefined) continue;
        const status = String(item?.bookingStatus || "").trim().toUpperCase();
        const paymentStatus = String(item?.paymentStatus || "").trim().toUpperCase();
        if (!["PENDING", "CONFIRMED", "COMPLETED"].includes(status)) continue;
        if (paymentStatus === "REFUNDED") continue;

        const start = _toDateSafe(item?.slotStart);
        const end = _toDateSafe(item?.slotEnd);
        if (!start || !end || end.getTime() <= start.getTime()) continue;
        const bookedMinutes = _minutesBetweenUtcDates(start, end);
        minutes[resourceId] += bookedMinutes;
        if (bookingId) {
            customProjectionByBookingId.set(bookingId, { resourceId, bookedMinutes });
        }
    }

    try {
        const startUtc = getUtcDateFromMadridLocal(`${ymd}T00:00:00`);
        const nextDayDate = new Date(`${ymd}T12:00:00.000Z`);
        nextDayDate.setUTCDate(nextDayDate.getUTCDate() + 1);
        const nextYmd = nextDayDate.toISOString().slice(0, 10);
        const endUtc = getUtcDateFromMadridLocal(`${nextYmd}T00:00:00`);
        if (!startUtc || !endUtc) throw new Error("INVALID_MADRID_DAY_RANGE");

        const baseQuery = {
            filter: {
                "$and": [
                    { startDate: { "$gte": startUtc.toISOString() } },
                    { startDate: { "$lt": endUtc.toISOString() } },
                ],
            },
            sort: [{ fieldName: "startDate", order: "ASC" }],
            cursorPaging: { limit: 100 },
        };
        const options = {
            withBookingAllowedActions: false,
            withBookingAttendanceInfo: false,
            withBookingConferencingDetails: false,
            withBookingPolicySettings: false,
            withBookingFeeDetails: false,
        };
        let cursor = "";
        let pageCount = 0;
        const maxPages = 20;

        do {
            const query = {
                ...baseQuery,
                cursorPaging: { limit: 100, ...(cursor ? { cursor } : {}) },
            };
            const nativeResponse = await withTimeout(
                queryExtendedBookingsElevated(query, options),
                WATCHDOG_TIMEOUT_MS,
                "balance:queryNativeBookings"
            );
            if (!Array.isArray(nativeResponse?.extendedBookings)) {
                const error = new Error("BOOKING_LOAD_RESPONSE_INVALID");
                error.code = "BOOKING_LOAD_RESPONSE_INVALID";
                throw error;
            }
            const bookings = nativeResponse.extendedBookings;

            for (const entry of bookings) {
                const booking = entry?.booking || {};
                const bookingId = _safeTrim(booking.id);
                if (!bookingId || nativeBookingIds.has(bookingId)) continue;
                nativeBookingIds.add(bookingId);

                const status = String(booking.status || "").trim().toUpperCase();
                const isLoadCountable = ["CREATED", "PENDING", "CONFIRMED", "COMPLETED"].includes(status);
                const isRefunded = String(booking.paymentStatus || "").trim().toUpperCase() === "REFUNDED";

                /* Bookings Reader V2 SDK: BookedResource usa `_id` (ADR-002). */
                const resourceId = _safeTrim(
                    booking?.bookedEntity?.slot?.resource?._id || ""
                );

                // Wix is authoritative when it exposes a resource. If the
                // native snapshot omits it, retain the existing custom saga
                // projection rather than silently dropping known staff load.
                const projection = customProjectionByBookingId.get(bookingId);
                const replaceProjection = !isLoadCountable || isRefunded || _looksLikeGuid(resourceId);
                if (projection && replaceProjection) {
                    minutes[projection.resourceId] = Math.max(
                        0,
                        minutes[projection.resourceId] - projection.bookedMinutes
                    );
                    customProjectionByBookingId.delete(bookingId);
                }

                if (!isLoadCountable || isRefunded) continue;
                if (!resourceId || minutes[resourceId] === undefined) continue;
                const start = _toDateSafe(booking.startDate);
                const end = _toDateSafe(booking.endDate);
                if (!start || !end || end.getTime() <= start.getTime()) continue;
                minutes[resourceId] += _minutesBetweenUtcDates(start, end);
            }

            cursor = _safeTrim(nativeResponse?.pagingMetadata?.cursors?.next);
            pageCount += 1;
            if (cursor && pageCount >= maxPages) {
                log.error("_getBookedMinutesByResourceForDay native booking page cap reached; load is incomplete", {
                    traceId,
                    dateYMD: ymd,
                    maxPages,
                });
                const error = new Error("BOOKING_LOAD_INCOMPLETE");
                error.code = "BOOKING_LOAD_INCOMPLETE";
                throw error;
            }
        } while (cursor);
    } catch (e) {
        log.error("_getBookedMinutesByResourceForDay native booking query failed; refusing incomplete load ranking", {
            traceId,
            dateYMD: ymd,
            message: e?.message,
        });
        const error = new Error(e?.code || "BOOKING_LOAD_UNAVAILABLE");
        error.code = e?.code || "BOOKING_LOAD_UNAVAILABLE";
        throw error;
    }

    return minutes;
}

/* =============================================================================
 * BÚSQUEDA DE SIGUIENTE SLOT (para dual F2)
 * ==========================================================================*/
/**
 * DUAL-GAP-01: si se pasa `targetLocalStart`, busca el slot con
 * localStartDate EXACTAMENTE igual al target (F1.end + exposureDuration).
 * Esto es lo que exige el contrato de negocio: el gap debe coincidir
 * exactamente con ServiciosCatalogo.exposureDuration.
 *
 * Si no se pasa, mantiene el comportamiento anterior (primer slot >= from).
 */
async function _findNextSlotForServiceInternal(
    serviceId,
    fromLocalDateTime,
    requiredResourceId,
    traceId,
    sameDayOnly = false,
    targetLocalStart = ""
) {
    const resolvedServiceId = await _resolveServiceIdInternal(serviceId);
    if (!resolvedServiceId) {
        return { status: "ERROR", data: null, error: { code: "SERVICE_NOT_FOUND", message: "Service ID not found" } };
    }
    const fromLocal = _normalizeLocalIsoStr(fromLocalDateTime);
    if (!fromLocal) {
        return { status: "ERROR", data: null, error: { code: "INVALID_DATES", message: "fromLocalDateTime invalid" } };
    }
    const targetNorm = _normalizeLocalIsoStr(targetLocalStart);
    const strictRequiredResourceId = _safeTrim(requiredResourceId || "");
    if (strictRequiredResourceId && !["all", "any"].includes(strictRequiredResourceId.toLowerCase()) && !_looksLikeGuid(strictRequiredResourceId)) {
        return { status: "ERROR", data: null, error: { code: "INVALID_RESOURCE_ID", message: "Invalid staff identifier." } };
    }
    const startYMD = fromLocal.slice(0, 10);
    const mustHaveStaff = _looksLikeGuid(strictRequiredResourceId);
    const resourceIds = mustHaveStaff ? [strictRequiredResourceId] : [];
    const maxDayOffset = sameDayOnly ? 0 : DIAS_LIMITE;

    for (let i = 0; i <= maxDayOffset; i++) {
        const ymd = _addDaysYMD(startYMD, i);
        const dayFrom = i === 0 ? fromLocal : `${ymd}T00:00:00`;
        const dayTo = `${ymd}T23:59:59`;
        const slots = await _listTimeSlotsV2(
            { serviceId: resolvedServiceId, fromLocalDate: dayFrom, toLocalDate: dayTo, resourceIds },
            {}
        );

        /* DUAL-GAP-01: búsqueda exacta del target. */
        if (targetNorm) {
            const exact = (slots || []).find(
                (s) => _normalizeLocalIsoStr(s.localStartDate) === targetNorm
            );
            if (!exact) {
                /* Si es sameDayOnly y no está en el día, no hay nada que buscar. */
                if (sameDayOnly) break;
                continue;
            }
            if (mustHaveStaff) {
                const required = String(strictRequiredResourceId);
                if (!_getResourceIdsFromSlot(exact).includes(required)) {
                    if (sameDayOnly) break;
                    continue;
                }
            }
            return { status: "SUCCESS", data: { slot: exact, dayYMD: ymd }, error: null };
        }

        /* Fallback legacy: primer slot >= fromLocal (solo si no hay target). */
        const normFrom = _normalizeLocalIsoStr(dayFrom);
        const candidates = (slots || [])
            .filter((s) => _normalizeLocalIsoStr(s.localStartDate) >= normFrom)
            .sort((a, b) => String(a.localStartDate).localeCompare(String(b.localStartDate)));

        if (!candidates.length) continue;
        if (mustHaveStaff) {
            const required = String(strictRequiredResourceId);
            const match = candidates.find((s) => _getResourceIdsFromSlot(s).includes(required));
            if (match) return { status: "SUCCESS", data: { slot: match, dayYMD: ymd }, error: null };
            continue;
        }
        return { status: "SUCCESS", data: { slot: candidates[0], dayYMD: ymd }, error: null };
    }
    return { status: "ERROR", data: null, error: { code: "SLOT_UNAVAILABLE", message: "No available slot found in search window." } };
}

/* =============================================================================
 * RESOLUCIÓN DE STAFF PARA SLOT EXACTO
 * ==========================================================================*/
export async function _resolveStaffForSlotInternal(params) {
    const traceId = _safeTrim(params?.traceId) || makeTraceId("staff-internal");
    try {
        const f1Start = _normalizeLocalIsoStr(params?.f1Start);
        const f1End = _normalizeLocalIsoStr(params?.f1End || "");
        if (!f1Start) {
            return { status: "ERROR", data: null, error: { code: "INVALID_SLOT_RECHECK", message: "f1Start is required." } };
        }
        const resolvedServiceId = await _resolveServiceIdInternal(params?.serviceId);
        if (!resolvedServiceId) {
            return { status: "ERROR", data: null, error: { code: "SERVICE_NOT_FOUND", message: "Service ID not found" } };
        }
        const svcRes = await _getServiceBySlugOrIdInternal(resolvedServiceId, traceId);
        const serviceCfg = svcRes?.data;
        if (!serviceCfg) {
            const catalogErrorCodes = [
                "INVALID_EXPOSURE_DURATION",
                "INVALID_ALLOW_COMBINE",
                "INVALID_SERVICE_DURATION",
                "INVALID_LINKED_PHASES",
            ];
            const catalogErrorCode = catalogErrorCodes.includes(svcRes?.error?.code)
                ? svcRes.error.code
                : null;
            const publicError = _toPublicError(
                catalogErrorCode ? svcRes?.error : null,
                catalogErrorCode || "SERVICE_CONFIG_MISSING",
                "No se pudo validar la configuración del servicio."
            );
            return {
                status: "ERROR",
                data: null,
                error: { ...publicError, traceId },
            };
        }
        if (
            serviceCfg.clientHidden === true ||
            (params?.requirePublicOnlineBooking === true &&
                !_isPublicOnlineBookableService(serviceCfg))
        ) {
            return { status: "ERROR", data: null, error: { code: "SERVICE_NOT_AVAILABLE", message: "Service is not available for booking." } };
        }
        const linkedServiceId = _safeTrim(serviceCfg.linkedPhases || "");
        const allowCombine = parseAllowCombine(serviceCfg.allowCombine);
        if (allowCombine === null) {
            return {
                status: "ERROR",
                data: null,
                error: { code: "INVALID_ALLOW_COMBINE", message: "Invalid ServiciosCatalogo.allowCombine value.", traceId },
            };
        }
        if (allowCombine && !_looksLikeGuid(linkedServiceId)) {
            return {
                status: "ERROR",
                data: null,
                error: { code: "INVALID_LINKED_PHASES", message: "Dual service requires a valid linkedPhases GUID.", traceId },
            };
        }
        const isDual = allowCombine;
        const exposureMinutes = isDual
            ? normalizeExposureDurationMinutes(serviceCfg.exposureDuration)
            : null;
        if (isDual && exposureMinutes === null) {
            return {
                status: "ERROR",
                data: null,
                error: {
                    code: "INVALID_EXPOSURE_DURATION",
                    message: "ServiciosCatalogo.exposureDuration must be an explicit non-negative number of minutes.",
                    traceId,
                },
            };
        }
        const f2Start = _normalizeLocalIsoStr(params?.f2Start || "");
        if (!isDual && f2Start) {
            return { status: "ERROR", data: null, error: { code: "UNEXPECTED_F2_CONTEXT", message: "Simple service cannot include F2 context." } };
        }
        const addonContext = _resolveAddonContext(serviceCfg, params?.addOnIds);
        const dateYMD = f1Start.slice(0, 10);
        if (!_isValidMadridYmd(dateYMD)) {
            return { status: "ERROR", data: null, error: { code: "INVALID_DATES", message: "f1Start has invalid Madrid day." } };
        }
        const requestedResourceId = _safeTrim(params?.requestedResourceId || "");
        if (requestedResourceId && !_looksLikeGuid(requestedResourceId)) {
            return { status: "ERROR", data: null, error: { code: "INVALID_RESOURCE_ID", message: "Invalid staff identifier." } };
        }
        const slotsF1 = await _listTimeSlotsV2(
            {
                serviceId: resolvedServiceId,
                fromLocalDate: `${dateYMD}T00:00:00`,
                toLocalDate: `${dateYMD}T23:59:59`,
                resourceIds: requestedResourceId ? [requestedResourceId] : [],
                nativeAddonIds: addonContext.nativeAddonIds,
            },
            {}
        );
        const slotF1Raw = (slotsF1 || []).find((s) => {
            if (_normalizeLocalIsoStr(s.localStartDate) !== f1Start) return false;
            if (f1End && _normalizeLocalIsoStr(s.localEndDate) !== f1End) return false;
            return true;
        });
        if (!slotF1Raw) {
            return {
                status: "ERROR", data: null,
                error: {
                    code: requestedResourceId ? "STAFF_UNAVAILABLE_SELECTED" : "SLOT_UNAVAILABLE",
                    message: requestedResourceId
                        ? "El profesional seleccionado ya no está disponible para este horario. Elige otro profesional."
                        : "F1 slot is no longer available.",
                    action: requestedResourceId ? "REQUIRES_STAFF_RESELECTION" : undefined,
                    requestedResourceId: requestedResourceId || undefined,
                },
            };
        }
        let slotF1 = _attachServiceId(slotF1Raw, resolvedServiceId, traceId, "staffInternal:F1");
        if (!slotF1) {
            return { status: "ERROR", data: null, error: { code: "SLOT_UNAVAILABLE", message: "F1 slot could not be normalized." } };
        }
        let candidateResourceIds = _getResourceIdsFromSlot(slotF1);
        if (candidateResourceIds.length === 0) {
            const exactF1 = await revalidateExactAvailabilitySlot({
                serviceId: resolvedServiceId,
                localStartDate: f1Start,
                localEndDate: _normalizeLocalIsoStr(slotF1.localEndDate),
                resourceId: requestedResourceId || null,
                nativeAddonIds: addonContext.nativeAddonIds,
                traceId,
            });
            if (exactF1.status !== "SUCCESS") {
                return { status: "ERROR", data: null, error: exactF1.error || { code: "SLOT_UNAVAILABLE" } };
            }
            slotF1 = exactF1.data.slot;
            candidateResourceIds = exactF1.data.candidateResourceIds || [];
        }
        const f1CandidateResourceIds = candidateResourceIds.slice();
        let f2CandidateResourceIds = [];
        let slotF2 = null;

        if (isDual) {
            if (!f2Start) {
                return {
                    status: "ERROR", data: null,
                    error: {
                        code: requestedResourceId ? "STAFF_UNAVAILABLE_DUAL" : "F2_SLOT_REQUIRED",
                        message: requestedResourceId
                            ? "El profesional seleccionado no está disponible para ambas fases. Elige otro profesional."
                            : "Dual service requires the certified F2 slot.",
                        action: requestedResourceId ? "REQUIRES_STAFF_RESELECTION" : undefined,
                        requestedResourceId: requestedResourceId || undefined,
                    },
                };
            }
            const f2Ymd = f2Start.slice(0, 10);
            if (f2Ymd !== dateYMD) {
                return { status: "ERROR", data: null, error: { code: "F2_DIFFERENT_DAY", message: "F2 must occur on the same Madrid day as F1." } };
            }
            const f2End = _normalizeLocalIsoStr(params?.f2End || "");

            const slotsF2 = await _listTimeSlotsV2(
                {
                    serviceId: linkedServiceId,
                    fromLocalDate: `${f2Ymd}T00:00:00`,
                    toLocalDate: `${f2Ymd}T23:59:59`,
                    resourceIds: requestedResourceId ? [requestedResourceId] : [],
                    nativeAddonIds: [],
                },
                { internalPhase: true }
            );
            const slotF2Raw = (slotsF2 || []).find((s) => {
                if (_normalizeLocalIsoStr(s.localStartDate) !== f2Start) return false;
                if (f2End && _normalizeLocalIsoStr(s.localEndDate) !== f2End) return false;
                return true;
            });
            if (!slotF2Raw) {
                return {
                    status: "ERROR", data: null,
                    error: {
                        code: requestedResourceId ? "STAFF_UNAVAILABLE_DUAL" : "F2_UNAVAILABLE",
                        message: requestedResourceId
                            ? "El profesional seleccionado ya no está disponible para la segunda fase. Elige otro profesional."
                            : "F2 slot is no longer available.",
                        action: requestedResourceId ? "REQUIRES_STAFF_RESELECTION" : undefined,
                        requestedResourceId: requestedResourceId || undefined,
                    },
                };
            }
            let attachedF2 = _attachServiceId(slotF2Raw, linkedServiceId, traceId, "staffInternal:F2");
            if (!attachedF2) {
                return { status: "ERROR", data: null, error: { code: "F2_UNAVAILABLE", message: "F2 slot could not be normalized." } };
            }
            let candidatesF2 = _getResourceIdsFromSlot(attachedF2);
            if (candidatesF2.length === 0) {
                const exactF2 = await revalidateExactAvailabilitySlot({
                    serviceId: linkedServiceId,
                    localStartDate: f2Start,
                    localEndDate: _normalizeLocalIsoStr(attachedF2.localEndDate),
                    resourceId: requestedResourceId || null,
                    nativeAddonIds: [],
                    traceId,
                    internalPhase: true,
                });
                if (exactF2.status !== "SUCCESS") {
                    return { status: "ERROR", data: null, error: exactF2.error || { code: "F2_UNAVAILABLE" } };
                }
                attachedF2 = exactF2.data.slot;
                candidatesF2 = exactF2.data.candidateResourceIds || [];
            }
            const f1EndLocal = _normalizeLocalIsoStr(slotF1.localEndDate);
            const f1EndUtc = getUtcDateFromMadridLocal(f1EndLocal);
            const f2StartUtc = getUtcDateFromMadridLocal(f2Start);
            if (!f1EndUtc || !f2StartUtc || f2StartUtc.getTime() < f1EndUtc.getTime()) {
                return {
                    status: "ERROR", data: null,
                    error: {
                        code: requestedResourceId ? "STAFF_UNAVAILABLE_DUAL" : "INVALID_GAP",
                        message: requestedResourceId
                            ? "El profesional seleccionado ya no cumple el hueco requerido entre fases. Elige otro profesional."
                            : "F2 must start after F1 ends.",
                        action: requestedResourceId ? "REQUIRES_STAFF_RESELECTION" : undefined,
                        requestedResourceId: requestedResourceId || undefined,
                    },
                };
            }
            const gapMinutes = (f2StartUtc.getTime() - f1EndUtc.getTime()) / 60000;
            if (!exposureGapMatches(gapMinutes, exposureMinutes)) {
                return {
                    status: "ERROR", data: null,
                    error: {
                        code: requestedResourceId ? "STAFF_UNAVAILABLE_DUAL" : "INVALID_GAP",
                        message: requestedResourceId
                            ? "El profesional seleccionado ya no cumple el hueco requerido entre fases. Elige otro profesional."
                            : "F2 gap must exactly match ServiciosCatalogo.exposureDuration.",
                        action: requestedResourceId ? "REQUIRES_STAFF_RESELECTION" : undefined,
                        requestedResourceId: requestedResourceId || undefined,
                    },
                };
            }
            f2CandidateResourceIds = candidatesF2.slice();
            candidateResourceIds = candidateResourceIds.filter((id) => candidatesF2.includes(id));
            slotF2 = attachedF2;
        }

        if (!candidateResourceIds.length) {
            return {
                status: "ERROR", data: null,
                error: {
                    code: requestedResourceId ? (isDual ? "STAFF_UNAVAILABLE_DUAL" : "STAFF_UNAVAILABLE_SELECTED") : "STAFF_NOT_AVAILABLE",
                    message: requestedResourceId
                        ? (isDual
                            ? "El profesional seleccionado ya no está disponible para ambas fases. Elige otro profesional."
                            : "El profesional seleccionado ya no está disponible. Elige otro profesional.")
                        : "No staff available for this slot.",
                    action: requestedResourceId ? "REQUIRES_STAFF_RESELECTION" : undefined,
                    requestedResourceId: requestedResourceId || undefined,
                },
            };
        }
        if (requestedResourceId && !candidateResourceIds.includes(requestedResourceId)) {
            return {
                status: "ERROR", data: null,
                error: {
                    code: isDual ? "STAFF_UNAVAILABLE_DUAL" : "STAFF_UNAVAILABLE_SELECTED",
                    message: isDual
                        ? "El profesional seleccionado ya no está disponible para ambas fases. Elige otro profesional."
                        : "El profesional seleccionado ya no está disponible. Elige otro profesional.",
                    action: "REQUIRES_STAFF_RESELECTION",
                    requestedResourceId,
                    candidateResourceIds,
                },
            };
        }
        const finalResourceId = requestedResourceId || (await _pickLeastLoadedResource(candidateResourceIds, dateYMD, traceId));
        if (!finalResourceId) {
            return { status: "ERROR", data: null, error: { code: "STAFF_NOT_AVAILABLE", message: "No staff could be assigned." } };
        }
        const resourceName = (await _getStaffDisplayName(finalResourceId).catch(() => "")) || STAFF_DEFAULT_NAME;
        log.info("STAFF-BALANCE-02: common staff assigned to requested phases", {
            traceId,
            dateYMD,
            serviceId: resolvedServiceId,
            linkedServiceId: isDual ? linkedServiceId : null,
            isDual,
            f1CandidateResourceIds,
            f2CandidateResourceIds,
            commonCandidateResourceIds: candidateResourceIds,
            selectedResourceId: finalResourceId,
            resourceName,
            sameStaffForBothPhases: !isDual || (
                f1CandidateResourceIds.includes(finalResourceId) &&
                f2CandidateResourceIds.includes(finalResourceId)
            ),
        });
        return {
            status: "SUCCESS",
            data: {
                resourceId: finalResourceId,
                resourceName,
                slotF1,
                slotF2,
                candidateResourceIds,
                dateYMD,
            },
            error: null,
        };
    } catch (err) {
        log.error("_resolveStaffForSlotInternal failed", { traceId, error: err?.message, code: err?.code });
        return { status: "ERROR", data: null, error: _toPublicError(err, "STAFF_RESOLVE_FAILED") };
    }
}

/* =============================================================================
 * MOTOR DE SLOTS DUALES + CACHÉ
 * ==========================================================================*/
export async function _cleanExpiredDualSlotsInternal({ limit = 100, traceId = null } = {}) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 100, 100));
    const now = new Date();
    const result = await withTimeout(
        dalQuery(CONTROL_COL).eq("controlType", CT_DUAL_CACHE).gt("expiresAt", new Date(0)).lt("expiresAt", now).limit(safeLimit).find(CONSISTENT_READ),
        WATCHDOG_TIMEOUT_MS,
        "cleanExpiredDualSlotsQuery"
    );
    let retired = 0;
    let failed = 0;
    const errors = [];
    for (const item of result?.items || []) {
        try {
            await withTimeout(removeById(CONTROL_COL, item._id, { expectedControlType: CT_DUAL_CACHE }), WATCHDOG_TIMEOUT_MS, "cleanExpiredDualSlotsRetire");
            retired += 1;
        } catch (error) {
            failed += 1;
            if (errors.length < 10) errors.push({ id: item._id, code: error?.code || error?.message || "DUAL_CACHE_RETIRE_FAILED" });
            log.error("DUAL_CACHE_RETIRE_FAILED", { traceId, recordId: item._id, errorCode: error?.code || error?.message });
        }
    }
    log.info("Expired dual cache entries retired", { retired, failed, traceId });
    return { status: failed ? "PARTIAL" : "SUCCESS", data: { retired, deleted: 0, failed, errors }, error: failed ? { code: "DUAL_CACHE_RETIRE_PARTIAL" } : null };
}

export async function _getCertifiedDualSlotsInternal(serviceId, resourceId, dateYMD, requestedAddonIds = []) {
    const traceId = makeTraceId("dual");
    if (!serviceId || !_isValidMadridYmd(dateYMD)) {
        return { status: "ERROR", data: null, error: { code: "INVALID_PARAMS", message: "serviceId and valid Madrid dateYMD are required" } };
    }
    const resolvedServiceId = await _resolveServiceIdInternal(serviceId);
    if (!resolvedServiceId) {
        return { status: "ERROR", data: null, error: { code: "SERVICE_NOT_FOUND", message: "Service ID not found" } };
    }
    const resourceIdsFilter = _normalizeResourceIdsStrict(resourceId, traceId);
    if (resourceIdsFilter === null) {
        return { status: "ERROR", data: null, error: { code: "INVALID_RESOURCE_ID", message: "Invalid staff identifier." } };
    }
    const serviceRes = await _getServiceBySlugOrIdInternal(resolvedServiceId, traceId);
    if (!serviceRes || serviceRes.status !== "SUCCESS" || !serviceRes.data) {
        const catalogErrorCodes = [
            "INVALID_EXPOSURE_DURATION",
            "INVALID_ALLOW_COMBINE",
            "INVALID_SERVICE_DURATION",
            "INVALID_LINKED_PHASES",
        ];
        const catalogErrorCode = catalogErrorCodes.includes(serviceRes?.error?.code)
            ? serviceRes.error.code
            : null;
        const publicError = _toPublicError(
            serviceRes?.error,
            catalogErrorCode || "SERVICE_NOT_FOUND",
            "No se pudo consultar el catálogo de servicios."
        );
        return {
            status: "ERROR",
            data: null,
            error: { ...publicError, traceId },
        };
    }
    const service = serviceRes.data;
    if (!_isPublicOnlineBookableService(service)) {
        return { status: "ERROR", data: null, error: { code: "SERVICE_NOT_AVAILABLE", message: "Service is not available for booking." } };
    }
    const addonContext = _resolveAddonContext(service, requestedAddonIds);
    const linkedServiceId = _safeTrim(service.linkedPhases || "");
    const allowCombine = parseAllowCombine(service.allowCombine);
    if (allowCombine === null) {
        return {
            status: "ERROR",
            data: null,
            error: {
                code: "INVALID_ALLOW_COMBINE",
                message: "Invalid ServiciosCatalogo.allowCombine value.",
                traceId,
            },
        };
    }
    if (allowCombine && !_looksLikeGuid(linkedServiceId)) {
        return {
            status: "ERROR",
            data: null,
            error: {
                code: "INVALID_LINKED_PHASES",
                message: "Dual service requires a valid linkedPhases GUID.",
                traceId,
            },
        };
    }
    const isDual = allowCombine;
    const exposureMinutes = isDual
        ? normalizeExposureDurationMinutes(service.exposureDuration)
        : null;
    if (isDual && exposureMinutes === null) {
        return {
            status: "ERROR",
            data: null,
            error: {
                code: "INVALID_EXPOSURE_DURATION",
                message: "ServiciosCatalogo.exposureDuration must be an explicit non-negative number of minutes.",
                traceId,
            },
        };
    }
    const rankedCandidateCache = new Map();

    const selectedResourceId = _safeTrim(resourceId) && _looksLikeGuid(resourceId) ? _safeTrim(resourceId) : null;

    async function _rankCandidates(candidateResourceIds) {
        const normalized = Array.from(new Set((candidateResourceIds || []).map(String).filter(Boolean)));
        const key = normalized.slice().sort().join("|");
        if (!key) return [];
        if (rankedCandidateCache.has(key)) return rankedCandidateCache.get(key);
        const ranked = await _rankResourcesByLoad(normalized, dateYMD, traceId);
        rankedCandidateCache.set(key, ranked);
        return ranked;
    }

    const fromLocalDate = `${dateYMD}T00:00:00`;
    const toLocalDate = `${dateYMD}T23:59:59`;

    /* DUAL-PERF-01:
       Antes se consultaba disponibilidad de F2 dentro del bucle de cada slot F1
       y de cada profesional. Una jornada con N slots y M profesionales podía
       disparar N×M llamadas secuenciales a Wix y superar el timeout de 59 s del webMethod.
       Ahora se consulta F1 y F2 una sola vez, en paralelo, y se indexa F2 por
       hora local. La validación de gap exacto y mismo profesional se mantiene. */
    const availabilityStartedAt = Date.now();
    const f1Promise = _listTimeSlotsV2(
        {
            serviceId: resolvedServiceId,
            fromLocalDate,
            toLocalDate,
            resourceIds: resourceIdsFilter,
            nativeAddonIds: addonContext.nativeAddonIds,
        },
        {}
    );
    const f2Promise = isDual
        ? _listTimeSlotsV2(
            {
                serviceId: linkedServiceId,
                fromLocalDate,
                toLocalDate,
                resourceIds: resourceIdsFilter,
                nativeAddonIds: [],
            },
            { internalPhase: true }
        )
        : Promise.resolve([]);

    const [slotsF1, slotsF2] = await Promise.all([f1Promise, f2Promise]);
    const linkedServiceRes = isDual
        ? await _getServiceBySlugOrIdInternal(linkedServiceId, traceId)
        : null;
    if (isDual && (!linkedServiceRes || linkedServiceRes.status !== "SUCCESS" || !linkedServiceRes.data)) {
        return { status: "ERROR", data: null, error: { code: "LINKED_SERVICE_NOT_FOUND", message: "Linked F2 service could not be loaded." } };
    }
    const f1ResourceMap = await _resolveSlotResourceIdsForBatch({
        serviceId: resolvedServiceId,
        service,
        slots: slotsF1,
        fromLocalDate,
        toLocalDate,
        nativeAddonIds: addonContext.nativeAddonIds,
        requestedResourceId: selectedResourceId,
        traceId,
    });
    const f2ResourceMap = isDual
        ? await _resolveSlotResourceIdsForBatch({
            serviceId: linkedServiceId,
            service: linkedServiceRes.data,
            slots: slotsF2,
            fromLocalDate,
            toLocalDate,
            nativeAddonIds: [],
            internalPhase: true,
            requestedResourceId: selectedResourceId,
            traceId,
        })
        : new Map();
    log.info("[dual] disponibilidad F1/F2 consultada", {
        traceId,
        serviceId: resolvedServiceId,
        linkedServiceId: isDual ? linkedServiceId : null,
        dateYMD,
        isDual,
        slotsF1: slotsF1.length,
        slotsF2: slotsF2.length,
        f2AvailabilityMode: isDual ? "INTERNAL_PHASE" : null,
        f2SlotsBookable: (slotsF2 || []).filter((slot) => slot?.bookable === true).length,
        f2SlotsOnlineDisabled: (slotsF2 || []).filter((slot) =>
            slot?.bookingPolicyViolations?.bookOnlineDisabled === true
        ).length,
        elapsedMs: Date.now() - availabilityStartedAt,
    });

    const f2SlotsByStart = new Map();
    if (isDual) {
        for (const slot of slotsF2 || []) {
            const start = _normalizeLocalIsoStr(slot?.localStartDate);
            if (!start) continue;
            const bucket = f2SlotsByStart.get(start) || [];
            bucket.push(slot);
            f2SlotsByStart.set(start, bucket);
        }
    }

    if (!isDual) {
        const out = [];
        for (const s1 of slotsF1 || []) {
            const candidateResourceIds = f1ResourceMap.get(_slotResourceKey(s1)) || _getResourceIdsFromSlot(s1);
            if (selectedResourceId && !candidateResourceIds.includes(selectedResourceId)) continue;
            const rankedCandidates = await _rankCandidates(candidateResourceIds);
            const chosen = selectedResourceId || rankedCandidates[0] || null;
            const pairToken = _generateUUID();
            const forcedSlot = _attachServiceId({ ...s1 }, resolvedServiceId, traceId, "single");
            if (!forcedSlot) continue;
            const localStartDate = _normalizeLocalIsoStr(forcedSlot.localStartDate);
            const localEndDate = _normalizeLocalIsoStr(forcedSlot.localEndDate);
            if (!localStartDate || !localEndDate) continue;
            if (!_isValidSlotRange(localStartDate, localEndDate)) continue;
            out.push({
                slotF1: {
                    localStartDate,
                    localEndDate,
                    slot: _toWidgetSlot(forcedSlot, chosen),
                    resourceId: chosen || null,
                },
                slotF2: null,
                resourceId: chosen || null,
                pairToken,
                candidateResourceIds,
                serviceId: resolvedServiceId,
                dateYMD,
            });
        }
        return { status: "SUCCESS", data: out, error: null };
    }

    const exposureMs = exposureMinutes * 60 * 1000;
    const pairs = [];

    /* DUAL-GAP-02: diagnóstico de por qué no se forman pares. */
    let discardedForNoResources = 0;
    let discardedForNoF2 = 0;
    let discardedForNoExactF2Start = 0;
    let discardedForNoSameStaffF2 = 0;
    let discardedForInvalidF2Slot = 0;

    for (const s1 of slotsF1 || []) {
        const s1EndLocal = _normalizeLocalIsoStr(s1.localEndDate);
        if (!s1EndLocal) continue;
        const s1EndUtc = getUtcDateFromMadridLocal(s1EndLocal);
        if (!s1EndUtc) continue;

        /* Target EXACTO del F2: start = F1.end + exposureDuration. */
        const targetF2Utc = new Date(s1EndUtc.getTime() + exposureMs);
        const targetF2Local = _normalizeLocalIsoStr(
            getMadridLocalStringNoZ(targetF2Utc)
        );

        const candidateResourceIds = f1ResourceMap.get(_slotResourceKey(s1)) || _getResourceIdsFromSlot(s1);
        if (!candidateResourceIds.length) {
            discardedForNoResources++;
            continue;
        }
        if (selectedResourceId && !candidateResourceIds.includes(selectedResourceId)) continue;
        const rankedCandidates = await _rankCandidates(candidateResourceIds);
        const candidatesToTry = selectedResourceId ? [selectedResourceId] : rankedCandidates;
        let chosenResourceId = null;
        let s2 = null;

        const exactF2Candidates = f2SlotsByStart.get(targetF2Local) || [];
        if (exactF2Candidates.length === 0) {
            discardedForNoExactF2Start++;
            discardedForNoF2++;
            continue;
        }
        let hadSameStaffF2Candidate = false;
        for (const candidateResourceId of candidatesToTry) {
            /* DUAL-GAP-01 + DUAL-PERF-01: misma hora exacta, mismo profesional,
               usando la consulta F2 agrupada de la jornada (sin nuevas llamadas
               de disponibilidad dentro del bucle F1×staff). */
            const candidateF2 = exactF2Candidates.find((slot) =>
                (f2ResourceMap.get(_slotResourceKey(slot)) || _getResourceIdsFromSlot(slot)).includes(String(candidateResourceId))
            );
            if (!candidateF2) continue;
            hadSameStaffF2Candidate = true;
            const s2StartLocal = _normalizeLocalIsoStr(candidateF2.localStartDate);
            const s2EndLocal = _normalizeLocalIsoStr(candidateF2.localEndDate);
            if (!_isValidSlotRange(s1.localStartDate, s1.localEndDate) || !_isValidSlotRange(s2StartLocal, s2EndLocal)) continue;
            const s2StartUtc = getUtcDateFromMadridLocal(s2StartLocal);
            if (!s2StartUtc || s2StartUtc.getTime() < s1EndUtc.getTime()) continue;
            const gapMinutes = (s2StartUtc.getTime() - s1EndUtc.getTime()) / 60000;
            if (!exposureGapMatches(gapMinutes, exposureMinutes)) continue;
            const s2Staff = f2ResourceMap.get(_slotResourceKey(candidateF2)) || _getResourceIdsFromSlot(candidateF2);
            if (s2Staff.length === 0 || !s2Staff.includes(String(candidateResourceId))) continue;
            chosenResourceId = candidateResourceId;
            s2 = candidateF2;
            break;
        }
        if (!chosenResourceId || !s2) {
            if (hadSameStaffF2Candidate) {
                discardedForInvalidF2Slot++;
            } else {
                discardedForNoSameStaffF2++;
            }
            discardedForNoF2++;
            continue;
        }

        const pairToken = _generateUUID();
        const forcedF1 = _attachServiceId({ ...s1 }, resolvedServiceId, traceId, "dual:F1");
        const forcedF2 = _attachServiceId({ ...s2 }, linkedServiceId, traceId, "dual:F2");
        if (!forcedF1 || !forcedF2) continue;

        const f1LocalStart = _normalizeLocalIsoStr(forcedF1.localStartDate);
        const f1LocalEnd = _normalizeLocalIsoStr(forcedF1.localEndDate);
        const f2LocalStart = _normalizeLocalIsoStr(forcedF2.localStartDate);
        const f2LocalEnd = _normalizeLocalIsoStr(forcedF2.localEndDate);
        if (!f1LocalStart || !f1LocalEnd || !f2LocalStart || !f2LocalEnd) continue;
        if (!_isValidSlotRange(f1LocalStart, f1LocalEnd) || !_isValidSlotRange(f2LocalStart, f2LocalEnd)) continue;

        const slotF1 = {
            localStartDate: f1LocalStart,
            localEndDate: f1LocalEnd,
            slot: _toWidgetSlot(forcedF1, chosenResourceId),
            resourceId: chosenResourceId,
        };
        const slotF2 = {
            localStartDate: f2LocalStart,
            localEndDate: f2LocalEnd,
            slot: _toWidgetSlot(forcedF2, chosenResourceId),
            resourceId: chosenResourceId,
        };
        pairs.push({
            slotF1,
            slotF2,
            resourceId: chosenResourceId,
            pairToken,
            candidateResourceIds,
            serviceId: resolvedServiceId,
            dateYMD,
        });
    }

    /* DUAL-GAP-02: log de diagnóstico si no se formó ningún par. */
    if (pairs.length === 0 && (slotsF1 || []).length > 0) {
        log.warn("[dual] no se pudieron formar pares F1+F2", {
            traceId,
            serviceId: resolvedServiceId,
            dateYMD,
            totalSlotsF1: (slotsF1 || []).length,
            totalSlotsF2: (slotsF2 || []).length,
            distinctF2StartTimes: f2SlotsByStart.size,
            discardedForNoResources,
            discardedForNoF2,
            discardedForNoExactF2Start,
            discardedForNoSameStaffF2,
            discardedForInvalidF2Slot,
            exposureMinutes,
            linkedServiceId,
            note: "NoExactF2Start: no hay slot F2 en F1.end + exposureDuration. NoSameStaffF2: existe hora F2 pero no comparte resourceId con F1. InvalidF2Slot: hay candidato del mismo staff, pero no supera validación de rango/gap.",
        });
    }

    // Slot availability is intentionally not persisted: it is volatile and
    // is re-read from Wix for each customer-facing request.
    return { status: "SUCCESS", data: pairs, error: null };
}

/* =============================================================================
 * INVALIDACIÓN DE CACHÉS
 * ==========================================================================*/
async function _removeDualCacheForDay(serviceId, dateYmd, resourceId, traceId) {
    const ids = _normalizeResourceIdsStrict(resourceId, traceId);
    if (ids === null) return 0;
    let query = dalQuery(CONTROL_COL)
        .eq("controlType", CT_DUAL_CACHE)
        .gt("expiresAt", new Date(0))
        .eq("serviceId", String(serviceId))
        .eq("dateYmd", String(dateYmd));
    if (ids.length === 1) query = query.eq("resourceId", ids[0]);
    let page = await withTimeout(query.limit(1000).find(CONSISTENT_READ), WATCHDOG_TIMEOUT_MS, "invalidateDualCacheQuery");
    let retired = 0;
    let failed = 0;
    const errors = [];
    while (page) {
        const items = page.items || [];
        const outcomes = await Promise.allSettled(items.map((item) =>
            removeById(CONTROL_COL, item._id, { expectedControlType: CT_DUAL_CACHE })
        ));
        outcomes.forEach((outcome, index) => {
            if (outcome.status === "fulfilled") retired += 1;
            else {
                failed += 1;
                if (errors.length < 10) errors.push({
                    id: items[index]?._id || null,
                    code: outcome.reason?.code || outcome.reason?.message || "DUAL_CACHE_RETIRE_FAILED",
                });
            }
        });
        if (!page.hasNext || !page.hasNext()) break;
        page = await withTimeout(page.next(), WATCHDOG_TIMEOUT_MS, "invalidateDualCacheNext");
    }
    return { retired, failed, errors };
}

export async function _invalidateCachesInternal(serviceId, dateYMD, resourceId, traceId = null) {
    const tId = traceId || makeTraceId("invalidate");
    const resolvedServiceId = (await _resolveServiceIdInternal(serviceId)) || _safeTrim(serviceId);
    const ymd = _safeTrim(dateYMD);
    if (!resolvedServiceId || !_isValidMadridYmd(ymd)) {
        return { ok: true, traceId: tId, skipped: true };
    }

    /* CACHE-03 + CACHE-04: recolectar IDs durante la paginación y retirar
       por estado SOLO al final. No se eliminan registros CMS. */
    const daysPrefix = `DAYSCACHE_${DAYS_CACHE_VERSION}__${String(resolvedServiceId)}__`;
    try {
        const idsToRetire = [];

        let page = await withTimeout(
            dalQuery(CONTROL_COL)
                .eq("controlType", CT_DAYS_CACHE)
                .gt("expiresAt", new Date(0))
                .limit(1000)
                .find(CONSISTENT_READ),
            WATCHDOG_TIMEOUT_MS,
            "invalidateDaysCache"
        );

        while (page) {
            for (const item of page.items || []) {
                if (String(item.dedupeKey || "").startsWith(daysPrefix)) {
                    idsToRetire.push(item._id);
                }
            }
            if (!page.hasNext || !page.hasNext()) break;
            page = await withTimeout(
                page.next(),
                WATCHDOG_TIMEOUT_MS,
                "invalidateDaysCache.next"
            );
        }

        const dayCacheRetirements = await Promise.allSettled(
            idsToRetire.map((id) => removeById(CONTROL_COL, id, { expectedControlType: CT_DAYS_CACHE }))
        );
        const dayCacheFailures = dayCacheRetirements.filter((entry) => entry.status === "rejected");
        if (dayCacheFailures.length) {
            log.error("DAYS_CACHE_RETIRE_PARTIAL", {
                traceId: tId,
                failed: dayCacheFailures.length,
                errorCodes: dayCacheFailures.slice(0, 10).map((entry) =>
                    entry.reason?.code || entry.reason?.message || "DAYS_CACHE_RETIRE_FAILED"
                ),
            });
        }
    } catch (e) {
        log.warn("_invalidateCachesInternal: days cache cleanup skipped", {
            traceId: tId,
            message: e?.message,
        });
    }
    try {
        const retirement = await _removeDualCacheForDay(resolvedServiceId, ymd, resourceId, tId);
        log.info("Dual cache invalidated", { traceId: tId, ...retirement });
    } catch (e) {
        log.warn("_invalidateCachesInternal: dual cache cleanup failed", { traceId: tId, message: e?.message });
    }
    return { ok: true, traceId: tId };
}

export const invalidateCachesInternal = webMethod(
    Permissions.Admin,
    async (serviceId, dateYMD, resourceId) => {
        const traceId = makeTraceId("wm-invalidate-internal");
        try {
            const res = await _invalidateCachesInternal(serviceId, dateYMD, resourceId, traceId);
            return { status: "SUCCESS", data: res, error: null };
        } catch (err) {
            return { status: "ERROR", data: null, error: _toPublicError(err, "INVALIDATE_FAILED") };
        }
    }
);

/* =============================================================================
 * DISPONIBILIDAD PÚBLICA
 * ==========================================================================*/
export const getAvailableDays = webMethod(
    Permissions.Anyone,
    async (serviceId, resourceId, year, month, addonIds = []) => {
        try {
            const visitor = await _getVisitorIdentity();
            const rateKey = _buildRateLimitKey("availability", visitor.memberId, "");
            await _rateLimitOrThrow("availability", rateKey);
            return await _getAvailableDaysInternal({
                serviceId, resourceId, year, month, addonIds,
                traceId: makeTraceId("wm-days"),
            });
        } catch (err) {
            return { status: "ERROR", data: null, error: _toPublicError(err, "DAYS_QUERY_FAILED") };
        }
    }
);

async function _queryAvailableDaysFromSlots(resolvedServiceId, resourceIds, fromLocal, toLocal, nativeAddonIds) {
    const slots = await _listTimeSlotsV2(
        {
            serviceId: resolvedServiceId,
            fromLocalDate: `${fromLocal}T00:00:00`,
            toLocalDate: `${toLocal}T23:59:59`,
            resourceIds,
            nativeAddonIds,
        },
        { timeSlotsPerDay: 1 }
    );
    const dateSet = new Set();
    (slots || []).forEach((s) => {
        if (s.localStartDate) dateSet.add(String(s.localStartDate).slice(0, 10));
    });
    return Array.from(dateSet).sort();
}

async function _queryCustomerAvailableDays(
    resolvedServiceId,
    service,
    resourceIds,
    fromLocal,
    toLocal,
    nativeAddonIds,
    requestedAddonIds
) {
    if (service?.allowCombine !== true) {
        return _queryAvailableDaysFromSlots(
            resolvedServiceId,
            resourceIds,
            fromLocal,
            toLocal,
            nativeAddonIds
        );
    }

    const dates = [];
    let cursor = fromLocal;
    while (cursor <= toLocal) {
        dates.push(cursor);
        cursor = _addDaysYMD(cursor, 1);
    }
    const availableDays = [];
    const selectedResourceId = resourceIds.length ? resourceIds[0] : null;
    // A dual day is offered only when the exact F1 + gap + same-resource F2
    // pair used by the slots endpoint exists. Bound concurrency to protect
    // Wix Bookings and the webMethod execution budget.
    for (let index = 0; index < dates.length; index += 3) {
        const batch = dates.slice(index, index + 3);
        const results = await Promise.all(batch.map(async (dateYmd) => ({
            dateYmd,
            result: await _getCertifiedDualSlotsInternal(
                resolvedServiceId,
                selectedResourceId,
                dateYmd,
                requestedAddonIds
            ),
        })));
        for (const item of results) {
            if (item.result?.status !== "SUCCESS" || !Array.isArray(item.result.data)) {
                throw new Error(item.result?.error?.code || "DUAL_AVAILABILITY_DAY_FAILED");
            }
            if (item.result.data.length > 0) availableDays.push(item.dateYmd);
        }
    }
    return availableDays.sort();
}

async function _readDaysCacheWindow(daysCacheKey) {
    try {
        const page = await withTimeout(
            dalQuery(CONTROL_COL).eq("controlType", CT_DAYS_CACHE).eq("dedupeKey", daysCacheKey).limit(1).find(CONSISTENT_READ),
            WATCHDOG_TIMEOUT_MS,
            "daysCacheRead"
        );
        const item = (page?.items || [])[0];
        if (!item) return null;
        const expiresAtMs = new Date(item.expiresAt).getTime();
        if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
            return null;
        }
        const parsed = readControlPayload(item);
        if (!parsed || !Array.isArray(parsed.availableDaysYmds)) return null;
        return parsed;
    } catch (e) {
        log.warn("_readDaysCacheWindow failed", { message: e?.message });
        return null;
    }
}

async function _writeDaysCacheWindow(daysCacheKey, payload, traceId) {
    const expiresAt = new Date(Date.now() + DAYS_CACHE_CONFIG.TTL_MS);
    const cacheId = `DAYS_${_hashKey(String(daysCacheKey))}`.slice(0, 64);
    const record = {
        _id: cacheId,
        controlType: CT_DAYS_CACHE,
        dedupeKey: String(daysCacheKey),
        traceId: _safeTrim(traceId) || makeTraceId("days-cache"),
        serviceId: String(payload.serviceId || ""),
        resourceId: "",
        dateYmd: String(payload.yearMonth || ""),
        expiresAt,
        payload,
    };
    try {
        await saveItem(CONTROL_COL, record);
    } catch (e) {
        log.warn("_writeDaysCacheWindow failed", { message: e?.message });
    }
}

export async function _getAvailableDaysInternal({ serviceId, resourceId, year, month, addonIds = [], traceId = null }) {
    const tId = traceId || makeTraceId("days-internal");
    const resolved = await _resolveServiceIdInternal(serviceId);
    if (!resolved) {
        return { status: "ERROR", data: null, error: { code: "SERVICE_NOT_FOUND", message: "Service ID not found" } };
    }
    const resourceIds = _normalizeResourceIdsStrict(resourceId, tId);
    if (resourceIds === null) {
        return { status: "ERROR", data: null, error: { code: "INVALID_RESOURCE_ID", message: "Invalid staff identifier." } };
    }
    const svcRes = await _getServiceBySlugOrIdInternal(resolved, tId);
    const service = svcRes?.data;
    if (!service) {
        return { status: "ERROR", data: null, error: { code: "SERVICE_CONFIG_MISSING", message: "Service configuration missing" } };
    }
    if (!_isPublicOnlineBookableService(service)) {
        return { status: "ERROR", data: null, error: { code: "SERVICE_NOT_AVAILABLE", message: "Service is not available for booking." } };
    }
    const addonContext = _resolveAddonContext(service, addonIds);

    /* CACHE-05: resolver la ubicación antes de construir la clave. */
    const location = _resolveAvailabilityLocation(service);
    if (!location) {
        return {
            status: "ERROR",
            data: null,
            error: {
                code: "LOCATION_NOT_CONFIGURED",
                message: "Service has no valid locationId.",
            },
        };
    }
    const locationKey = _safeTrim(location._id);

    const y = Number(year);
    const m = Number(month);
    if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
        return { status: "ERROR", data: null, error: { code: "INVALID_PARAMS", message: "Invalid year/month" } };
    }
    const yearMonth = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
    const todayStr = new Date().toLocaleDateString("sv-SE", { timeZone: SDK_CONFIG.TZ });
    const tomorrowStr = _addDaysYMD(todayStr, 1);
    const maxDateStr = _addDaysYMD(todayStr, DIAS_LIMITE);
    const firstDay = `${yearMonth}-01`;
    const lastDayNum = new Date(y, m, 0).getDate();
    const lastDay = `${yearMonth}-${String(lastDayNum).padStart(2, "0")}`;
    const fromLocal = tomorrowStr > firstDay ? tomorrowStr : firstDay;
    const toLocal = maxDateStr < lastDay ? maxDateStr : lastDay;
    if (fromLocal > toLocal) return { status: "SUCCESS", data: [], error: null };

    /* CACHE-01 + CACHE-05: la clave incluye serviceId, locationId,
       resourceIds, addonIds y yearMonth. */
    const addonKey = addonContext.nativeAddonIds.slice().sort().join(",");
    const daysCacheKey =
        `DAYSCACHE_${DAYS_CACHE_VERSION}__${String(resolved)}__` +
        `${locationKey}__` +
        `${_hashKey(resourceIds.slice().sort().join(","))}__` +
        `${_hashKey(addonKey)}__${yearMonth}__${fromLocal}__${toLocal}`;

    const cachedWindow = await _readDaysCacheWindow(daysCacheKey);
    if (cachedWindow) {
        const emptySet = new Set(cachedWindow.emptyDaysYmds || []);
        const rebuilt = [];
        let cursor = fromLocal;
        while (cursor <= toLocal) {
            if (!emptySet.has(cursor)) rebuilt.push(cursor);
            cursor = _addDaysYMD(cursor, 1);
        }
        return { status: "SUCCESS", data: _filterDaysByLimit(rebuilt.sort()), error: null };
    }
    const slotDays = await _queryCustomerAvailableDays(
        resolved,
        service,
        resourceIds,
        fromLocal,
        toLocal,
        addonContext.nativeAddonIds,
        addonIds
    );
    const slotSet = new Set(slotDays);
    const emptyDaysYmds = [];
    let walk = fromLocal;
    while (walk <= toLocal) {
        if (!slotSet.has(walk)) emptyDaysYmds.push(walk);
        walk = _addDaysYMD(walk, 1);
    }
    await _writeDaysCacheWindow(daysCacheKey, {
        serviceId: resolved,
        locationId: locationKey,
        yearMonth,
        fromLocal,
        toLocal,
        availableDaysYmds: slotDays,
        emptyDaysYmds,
    }, tId);
    return { status: "SUCCESS", data: _filterDaysByLimit(slotDays), error: null };
}

/**
 * DISP-30M-01: reduce visible options without changing actual availability.
 * Internal 5-minute slots remain available for calculations and booking validation.
 * Customers receive the first available start, then the next start at least
 * 30 minutes after the last displayed start.
 */
function _toCustomerVisibleSlots(result, traceId = null) {
    if (result?.status !== "SUCCESS" || !Array.isArray(result.data)) return result;
    const sorted = result.data
        .map((pair, index) => {
            const localStart = _normalizeLocalIsoStr(pair?.slotF1?.localStartDate);
            const startUtc = localStart ? getUtcDateFromMadridLocal(localStart) : null;
            return startUtc && Number.isFinite(startUtc.getTime())
                ? { pair, index, startMs: startUtc.getTime() }
                : null;
        })
        .filter(Boolean)
        .sort((a, b) => a.startMs - b.startMs || a.index - b.index);
    const minimumSeparationMs = DTO_CONFIG.MINUTOS_INTERVALO_INICIO * 60000;
    const visible = [];
    let lastVisibleStartMs = null;
    const toPublicPhase = (phase, serviceId) => {
        if (!phase || typeof phase !== "object") return null;
        const source = phase.slot && typeof phase.slot === "object"
            ? phase.slot
            : phase.slotRef && typeof phase.slotRef === "object"
                ? phase.slotRef
                : phase;
        const localStartDate = _normalizeLocalIsoStr(
            phase.localStartDate || source.localStartDate || source.startDate
        );
        const localEndDate = _normalizeLocalIsoStr(
            phase.localEndDate || source.localEndDate || source.endDate
        );
        if (!localStartDate || !localEndDate) return null;
        return {
            localStartDate,
            localEndDate,
            serviceId: _safeTrim(source.serviceId || phase.serviceId || serviceId || "") || null,
        };
    };
    for (const item of sorted) {
        if (lastVisibleStartMs !== null && item.startMs - lastVisibleStartMs < minimumSeparationMs) continue;
        const pair = item.pair;
        const serviceId = _safeTrim(pair?.serviceId || "");
        const slotF1 = toPublicPhase(pair?.slotF1, serviceId);
        const slotF2 = pair?.slotF2 ? toPublicPhase(pair.slotF2, "") : null;
        if (!slotF1 || (pair?.slotF2 && !slotF2)) continue;
        const pairToken = _safeTrim(pair?.pairToken || "");
        visible.push({
            slotF1: {
                ...slotF1,
                slot: slotF1,
                ...(pairToken ? { pairToken } : {}),
            },
            slotF2: slotF2 ? {
                ...slotF2,
                slot: slotF2,
                ...(pairToken ? { pairToken } : {}),
            } : null,
            ...(pairToken ? { pairToken } : {}),
            serviceId: serviceId || slotF1.serviceId,
            dateYMD: _safeTrim(pair?.dateYMD || slotF1.localStartDate.slice(0, 10)),
        });
        lastVisibleStartMs = item.startMs;
    }
    log.info("[availability] customer slot spacing and privacy DTO applied", {
        traceId, internalSlots: result.data.length, visibleSlots: visible.length,
        minimumStartSeparationMinutes: DTO_CONFIG.MINUTOS_INTERVALO_INICIO,
    });
    return { ...result, data: visible };
}
export const getCertifiedDualSlots = webMethod(
    Permissions.Anyone,
    async (serviceId, resourceId, dateYMD, addonIds = []) => {
        void resourceId; // Legacy positional argument; public callers cannot filter by an internal staff resource.
        try {
            if (!_isPublicBookingDateAllowed(dateYMD)) {
                return { status: "ERROR", data: null, error: { code: "DATE_OUT_OF_RANGE", message: "Booking date is outside the public booking window." } };
            }
            const visitor = await _getVisitorIdentity();
            const rateKey = _buildRateLimitKey("availability", visitor.memberId, "");
            await _rateLimitOrThrow("availability", rateKey);
            const result = await _getCertifiedDualSlotsInternal(serviceId, null, dateYMD, addonIds);
            return _toCustomerVisibleSlots(result);
        } catch (err) {
            return { status: "ERROR", data: null, error: _toPublicError(err, "DUAL_SLOTS_FAILED") };
        }
    }
);

export const getAvailableSlots = webMethod(
    Permissions.Anyone,
    async (serviceId, resourceId, dateYMD, addonIds = []) => {
        void resourceId; // Legacy positional argument; public callers cannot filter by an internal staff resource.
        try {
            if (!_isPublicBookingDateAllowed(dateYMD)) {
                return { status: "ERROR", data: null, error: { code: "DATE_OUT_OF_RANGE", message: "Booking date is outside the public booking window." } };
            }
            const visitor = await _getVisitorIdentity();
            const rateKey = _buildRateLimitKey("availability", visitor.memberId, "");
            await _rateLimitOrThrow("availability", rateKey);
            const result = await _getCertifiedDualSlotsInternal(serviceId, null, dateYMD, addonIds);
            return _toCustomerVisibleSlots(result);
        } catch (err) {
            return { status: "ERROR", data: null, error: _toPublicError(err, "SLOTS_QUERY_FAILED") };
        }
    }
);

/* =============================================================================
 * TOKENS DE VISUALIZACIÓN
 * ==========================================================================*/
function _displayTokenHash(token) {
    return createHash("sha256").update(String(token), "utf8").digest("hex");
}

function _legacyDisplayTokenHash(token) {
    return _hashKey(token);
}

function _isHighEntropyDisplayToken(token) {
    const value = String(token || "");
    const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
    const randomBase64Url = /^[A-Za-z0-9_-]{43}$/.test(value);
    return uuidV4 || randomBase64Url;
}

async function _findDisplayTokenRecord(token) {
    if (!_isHighEntropyDisplayToken(token)) return null;
    const hashes = [_displayTokenHash(token), _legacyDisplayTokenHash(token)];
    for (const tokenHash of [...new Set(hashes)]) {
        const record = await withTimeout(
            dalGet(CONTROL_COL, `DT_${tokenHash}`, "strong"),
            WATCHDOG_TIMEOUT_MS,
            "lookupDisplayToken"
        );
        if (record) return { record, tokenId: `DT_${tokenHash}` };
    }
    return null;
}

async function _generateDisplayToken(bookingId, traceId, serviceId) {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = _displayTokenHash(token);
    const expiresAt = new Date(Date.now() + DISPLAY_TOKEN_CONFIG.TTL_MS);
    try {
        await dalInsert(CONTROL_COL, {
            _id: `DT_${tokenHash}`,
            controlType: CT_DISPLAY_TOKEN,
            dedupeKey: `DISPLAY_TOKEN_${tokenHash}`,
            bookingId: _safeTrim(bookingId),
            serviceId: _looksLikeGuid(serviceId) ? _safeTrim(serviceId) : undefined,
            expiresAt,
            status: "ACTIVE",
            version: 0,
            attempts: 0,
            payload: {
                maxAttempts: DISPLAY_TOKEN_CONFIG.MAX_ATTEMPTS,
                purpose: "BOOKING_DISPLAY",
                tokenVersion: 2,
            },
            traceId,
        });
        return token;
    } catch (e) {
        log.error("_generateDisplayToken failed", { bookingId, traceId, error: e?.message });
        throw new Error("TOKEN_GENERATION_FAILED");
    }
}

async function _validateAndConsumeDisplayToken(token, traceId) {
    try {
        const match = await _findDisplayTokenRecord(token);
        if (!match) return { valid: false, reason: "TOKEN_NOT_FOUND" };
        const { record, tokenId } = match;
        if (record.controlType !== CT_DISPLAY_TOKEN || record.status !== "ACTIVE") {
            return { valid: false, reason: "TOKEN_NOT_FOUND" };
        }
        if (record.payload?.purpose && record.payload.purpose !== "BOOKING_DISPLAY") {
            return { valid: false, reason: "TOKEN_NOT_FOUND" };
        }
        const expiresAtMs = new Date(record.expiresAt).getTime();
        if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) return { valid: false, reason: "TOKEN_NOT_FOUND" };
        const maxAttempts = Number(record.payload?.maxAttempts) || DISPLAY_TOKEN_CONFIG.MAX_ATTEMPTS;
        if (Number(record.attempts) >= maxAttempts) return { valid: false, reason: "TOKEN_NOT_FOUND" };
        const consumed = await _consumeDisplayToken(tokenId, traceId);
        if (!consumed) return { valid: false, reason: "TOKEN_NOT_FOUND" };
        return { valid: true, bookingId: record.bookingId, tokenId };
    } catch (e) {
        log.error("_validateAndConsumeDisplayToken failed", { traceId, error: e?.message });
        return { valid: false, reason: "TOKEN_NOT_FOUND" };
    }
}

async function _consumeDisplayToken(tokenId, traceId) {
    try {
        await removeById(CONTROL_COL, tokenId, { expectedControlType: CT_DISPLAY_TOKEN });
        return true;
    } catch (e) {
        log.warn("_consumeDisplayToken rejected (fail-closed)", {
            tokenId,
            traceId,
            code: e?.code,
            error: e?.message,
        });
        return false;
    }
}

function _toPublicBookingReference(bookingId) {
    const compact = _safeTrim(bookingId).replace(/-/g, "").toUpperCase();
    if (!/^[A-F0-9]{32}$/.test(compact)) return "";
    return `MM-${compact.slice(-12)}`;
}

export const getConfirmedBookingForDisplay = webMethod(
    Permissions.Anyone,
    async ({ bookingId, displayToken } = {}) => {
        const traceId = makeTraceId("wm-display");
        let id;
        let guardMemberId = "";
        let guardViaToken = false;

        if (typeof displayToken === "string" && displayToken.length > 0) {
            const tokenValidation = await _validateAndConsumeDisplayToken(displayToken, traceId);
            if (!tokenValidation.valid) {
                return {
                    ok: false,
                    data: null,
                    error: "NOT_AVAILABLE",
                    message: "La información de la reserva no está disponible.",
                };
            }
            id = _safeTrim(tokenValidation.bookingId);
            if (!id || !_looksLikeGuid(id)) return { ok: false, data: null, error: "INVALID_PAYLOAD" };
            guardViaToken = true;
        } else {
            const idPre = _safeTrim(bookingId);
            if (!idPre || !_looksLikeGuid(idPre)) return { ok: false, data: null, error: "INVALID_PAYLOAD" };
            const visitor = await _getVisitorIdentity();
            if (!visitor.isAuthenticated) {
                return { ok: false, data: null, error: "AUTH_REQUIRED", message: "Display token required for unauthenticated access." };
            }
            id = idPre;
            guardMemberId = visitor.memberId;
        }

        try {
            const res = await withTimeout(
                dalQuery(BUSINESS_COLLECTIONS.CITAS_F2).eq("bookingId", id).limit(1).find(CONSISTENT_READ),
                WATCHDOG_TIMEOUT_MS,
                "getConfirmedBookingForDisplay"
            );
            const rec = res?.items?.[0];
            // Customer-facing confirmation and My Reservations records are F1 only.
            // F2 remains an internal operational booking and is never displayed.
            const customerBookingType = _safeTrim(rec?.bookingType).toUpperCase();
            if (!rec || !["SIMPLE", "DUAL_F1", "DUALF1"].includes(customerBookingType)) {
                return { ok: false, data: null, error: "NOT_AVAILABLE" };
            }

            if (!guardViaToken && guardMemberId) {
                const contactDetails = rec.contactDetails || {};
                const citaMemberId = _safeTrim(contactDetails.memberId || rec.memberId || "");
                if (!citaMemberId || citaMemberId !== guardMemberId) {
                    return { ok: false, data: null, error: "NOT_AVAILABLE" };
                }
            }

            const rawStatus = String(rec.bookingStatus || "").toUpperCase();
            const isConfirmed = rawStatus === CITAS_BOOKING_STATUS?.CONFIRMED || rawStatus === "CONFIRMED";
            if (!isConfirmed) return { ok: false, data: null, error: "NOT_AVAILABLE" };

            // Explicit consumer contract: ConfirmacionReserva reads only these
            // fields. Internal pairing, staff/resource and payment metadata stay private.
            const data = {
                bookingReference: _toPublicBookingReference(id),
                bookingStatus: "CONFIRMED",
                serviceName: _safeTrim(rec.meta?.serviceName || rec.serviceName || "Servicio reservado"),
            };
            for (const key of ["slotStart", "slotEnd"]) {
                if (rec[key] !== undefined && rec[key] !== null) data[key] = rec[key];
            }
            return { ok: true, data, error: null };
        } catch (e) {
            log.warn("getConfirmedBookingForDisplay failed", { bookingId: id, error: e?.message });
            return { ok: false, data: null, error: "INTERNAL_ERROR" };
        }
    }
);

export const generateDisplayToken = webMethod(
    Permissions.Anyone,
    async ({ bookingId, confirmationToken } = {}) => {
        const traceId = makeTraceId("wm-gen-token");
        const visitor = await _getVisitorIdentity();
        const id = _safeTrim(bookingId);
        const credential = _safeTrim(confirmationToken);
        const anonymousIdentity = !visitor.isAuthenticated
            ? `${id || "no-booking"}:${credential ? _displayTokenHash(credential) : "no-credential"}`
            : "";
        const rateKey = _buildRateLimitKey("display-token", visitor.memberId, "", anonymousIdentity);
        await _rateLimitOrThrow("display-token", rateKey);

        if (!id || !_looksLikeGuid(id)) return { ok: false, token: null, error: "INVALID_PAYLOAD" };
        if (!visitor.isAuthenticated && !credential) {
            return {
                ok: false, token: null, error: "AUTH_REQUIRED",
                message: "Membership or confirmation credential required to issue a display token.",
            };
        }
        try {
            let priorCredentialRecord = null;
            let priorCredentialExpiresAtMs = 0;
            let priorCredentialMaxAttempts = DISPLAY_TOKEN_CONFIG.MAX_ATTEMPTS;

            // An anonymous confirmation credential is already a one-time
            // DISPLAY_TOKEN. Reuse it as the display token instead of minting
            // additional bearer tokens from the same credential. This makes
            // retries after a lost response idempotent without storing bearer
            // values in CMS or consuming the credential before display.
            if (!visitor.isAuthenticated) {
                const credentialMatch = await _findDisplayTokenRecord(credential);
                priorCredentialRecord = credentialMatch?.record || null;
                priorCredentialExpiresAtMs = new Date(priorCredentialRecord?.expiresAt || 0).getTime();
                const attempts = Number(priorCredentialRecord?.attempts ?? 0);
                const configuredMaxAttempts = Number(priorCredentialRecord?.payload?.maxAttempts);
                priorCredentialMaxAttempts = Number.isInteger(configuredMaxAttempts) && configuredMaxAttempts > 0
                    ? configuredMaxAttempts
                    : DISPLAY_TOKEN_CONFIG.MAX_ATTEMPTS;
                const credentialMatches = _isHighEntropyDisplayToken(credential) &&
                    priorCredentialRecord?.controlType === CT_DISPLAY_TOKEN &&
                    priorCredentialRecord?.status === "ACTIVE" &&
                    (!priorCredentialRecord?.payload?.purpose ||
                        priorCredentialRecord.payload.purpose === "BOOKING_DISPLAY") &&
                    _safeTrim(priorCredentialRecord?.bookingId) === id &&
                    Number.isFinite(priorCredentialExpiresAtMs) &&
                    priorCredentialExpiresAtMs > Date.now() &&
                    Number.isFinite(attempts) &&
                    attempts < priorCredentialMaxAttempts;
                if (!credentialMatches) {
                    return { ok: false, token: null, error: "TOKEN_UNAVAILABLE" };
                }
            }

            const res = await withTimeout(
                dalQuery(BUSINESS_COLLECTIONS.CITAS_F2).eq("bookingId", id).limit(1).find(CONSISTENT_READ),
                WATCHDOG_TIMEOUT_MS,
                "verifyBookingForToken"
            );
            const rec = res?.items?.[0];
            const customerBookingType = _safeTrim(rec?.bookingType).toUpperCase();
            if (!rec || !["SIMPLE", "DUAL_F1", "DUALF1"].includes(customerBookingType)) {
                return { ok: false, token: null, error: "TOKEN_UNAVAILABLE" };
            }

            // Verify ownership before status to avoid disclosing a booking's
            // existence or state to an authenticated non-owner.
            if (visitor.isAuthenticated) {
                const ownerId = _safeTrim((rec.contactDetails && rec.contactDetails.memberId) || rec.memberId || "");
                if (!ownerId || ownerId !== visitor.memberId) {
                    return { ok: false, token: null, error: "TOKEN_UNAVAILABLE" };
                }
            }

            const rawStatus = String(rec.bookingStatus || "").toUpperCase();
            const isConfirmed = rawStatus === CITAS_BOOKING_STATUS?.CONFIRMED || rawStatus === "CONFIRMED";
            if (!isConfirmed) return { ok: false, token: null, error: "TOKEN_UNAVAILABLE" };

            const token = visitor.isAuthenticated
                ? await _generateDisplayToken(id, traceId, rec.serviceId)
                : credential;
            return {
                ok: true,
                token,
                expiresIn: visitor.isAuthenticated
                    ? DISPLAY_TOKEN_CONFIG.TTL_MS
                    : Math.max(0, priorCredentialExpiresAtMs - Date.now()),
                maxAttempts: visitor.isAuthenticated
                    ? DISPLAY_TOKEN_CONFIG.MAX_ATTEMPTS
                    : priorCredentialMaxAttempts,
                error: null,
            };
        } catch (e) {
            log.error("generateDisplayToken failed", { bookingId: id, traceId, error: e?.message });
            return { ok: false, token: null, error: "TOKEN_GENERATION_FAILED" };
        }
    }
);
