/**
 * MODULE: pages/calendario-2.js
 * VERSION: v5028-DUAL-BOOKING-TIMEOUT-FACTORY
 * BASE: v5027-HARDENED-AUTO-STAFF-DTO-AUTOSEL
 *
 * CORRECCIONES v5028:
 *   - BOOK-TIMEOUT-01 (P1): processDualBooking se entrega a withTimeout como
 *     factory, no como promesa ya iniciada. El watchdog queda armado antes de
 *     invocar el WebMethod. El timeout sigue sin cancelar la operación remota;
 *     se conserva BOOKING_STATUS_UNCERTAIN y la prohibición de reintento ciego.
 *
 * CORRECCIONES v5027:
 *   - LIGHTBOX-03 (P2): lightboxBooking incluye `fecha`, `hora` y `horaF2`
 *     ya formateadas (DD/MM/YYYY y HH:MM). Antes el Velo tenía que parsear
 *     `slotStart` (Madrid local sin Z) con `_toDateSafe`, lo que podía
 *     producir un desfase si el navegador no estaba en Europe/Madrid o si
 *     `_toDateSafe` no era timezone-safe. Al pre-formatear, el Velo usa
 *     `booking.fecha` / `booking.hora` directamente sin tocar `slotStart`.
 *   - DTO-08 (P2): result.recommendedSlots = [] garantizado en el catch
 *     del prefetch (timeout de withTimeout o excepción de red). Antes el
 *     campo podía quedar `undefined` si la precarga lanzaba en lugar de
 *     devolver status !== SUCCESS.
 *
 * FIXES HEREDADOS v5026:
 *   LIGHTBOX-02: import { window as wixWindow }.
 *
 * FIXES HEREDADOS v5025:
 *   LIGHTBOX-01: payload del lightbox enriquecido.
 *
 * FIXES HEREDADOS v5024:
 *   DAYS-02: result.data = days; limpieza de recomendaciones vacías.
 *
 * FIXES HEREDADOS v5023:
 *   ISO-02: isLocalIso valida calendario real.
 *   BOOK-02: buildBookingRequestPayload valida slotF1/slotF2.
 *   PAIR-02: pairToken solo si existe.
 *
 * FIXES HEREDADOS v5022:
 *   DTO-07: _toWidgetSlotDto valida ISO y orden temporal.
 *   COMB-01: serviceAllowsCombine().
 *
 * FIXES HEREDADOS v5021:
 *   DTO-06: _sanitizeSlotsForWidget rechaza pares con DTO null.
 *   PAIR-01: normalizeSlot + buildBookingRequestPayload propagan pairToken.
 *   ISO-01: isLocalIso valida fecha real.
 *   DAYS-01: days filtrados al mes solicitado.
 *
 * FIXES HEREDADOS v5020:
 *   A3/A4/A5: sin resourceId en DTO/slot/payload; ISO estricto.
 *
 * FIXES HEREDADOS v5019:
 *   DTO-05: sanitizeAvailabilityResponse(action).
 *
 * FIXES HEREDADOS v5018:
 *   DATE-01: getMadridYmdOffset robusto (Intl en-CA + Date.UTC mediodía).
 *   DTO-03/DTO-04: sanitize distingue days/slots + slotRef/slot.
 *
 * FIXES HEREDADOS v5017:
 *   AUTOSEL-01: recommendedDay / recommendedSlots.
 *   DTO-01/DTO-02: sanitize antes de reply + slot fallback.
 *   LOG-01: handleAvailability recibe traceId.
 */

import { location } from "@wix/site-location";
import { window as wixWindow } from "@wix/site-window";

import {
    getServiceBySlugOrId,
    getAvailableDays,
    getAvailableSlots,
    getCertifiedDualSlots
} from "backend/reservas.web.js";

import {
    MESSAGE_TYPES,
    URLS,
    UI,
    BOOKINGS_ADDON_CONFIG,
    CHANNEL_TYPE,
    PAYMENT_METHOD,
    makeTraceId,
    getUtcDateFromMadridLocal,
    _safeTrim,
    mergeLocationQuery,
    _looksLikeGuid,
    isDateYmd,
    withTimeout,
    _getMessageType,
    _getPayload,
    _executeWithRetry
} from "public/mmUtils";

import wixMembersFrontend from "wix-members-frontend";
import { createWidgetBridge } from "public/widgetBridge";
import { decodeUrlValue, normalizeLookupValue, normalizeAddOnIds, ensureBookingMemberSession as ensureBookingMemberSessionShared } from "public/bookingPageUtils";
import { processDualBooking, getBookingMemberProfile } from "backend/citasManager.web.js";

let currentServiceId = null;
let currentSlug = null;
let currentService = null;
let bridge = null;
let activeBookingMessageId = "";
let bookingInFlight = false;

const MAX_ADDONS_PER_BOOKING =
    Number(BOOKINGS_ADDON_CONFIG?.MAX_POR_RESERVA) || 21;

async function ensureBookingMemberSession() {
    return ensureBookingMemberSessionShared({
        getMember: () => wixMembersFrontend.currentMember.getMember(),
        promptLogin: () => wixMembersFrontend.authentication.promptLogin({ mode: "login", modal: true })
    });
}

const VALID_PAYMENT_METHODS = Object.freeze(
    new Set(Object.values(PAYMENT_METHOD))
);

const PUBLIC_ERROR_MESSAGE =
    "No se ha podido completar la operación. Inténtalo de nuevo.";
const NON_RETRYABLE_PUBLIC_CODES = new Set([
    "BOOKING_STATUS_UNCERTAIN",
    "BOOKING_RECONCILIATION_PENDING",
    "BOOKING_RESULT_INCOMPLETE",
    "STAFF_ASSIGNMENT_MISMATCH",
    "BOOKING_NOT_CONFIRMED",
    "CHECKOUT_ASSOCIATION_FAILED",
    "CITA_PERSIST_FAILED",
    "EXISTING_BOOKING_REQUIRES_RECONCILIATION",
]);

function getPublicErrorMessage(code) {
    const normalized = _safeTrim(code).toUpperCase();
    if (normalized === "AUTH_REQUIRED") {
        return "Para reservar necesitas iniciar sesión o crear una cuenta en Área Personal. Inicia sesión y vuelve a intentarlo.";
    }
    if (normalized === "INVALID_PARAMS" || normalized === "INVALID_DATES") {
        return "La fecha o los datos del horario no tienen el formato esperado. Vuelve a elegir el día en el calendario; el formato interno requerido es AAAA-MM-DD (por ejemplo, 2026-11-24).";
    }
    if (normalized === "SERVICE_NOT_FOUND") {
        return "No se encuentra el servicio solicitado. Vuelve a la página de servicios y selecciona el servicio desde el catálogo actualizado.";
    }
    if (normalized === "SLOT_UNAVAILABLE") {
        return "Ese horario acaba de dejar de estar disponible. Actualiza los horarios y selecciona otra hora libre.";
    }
    if (normalized === "STAFF_UNAVAILABLE" || normalized === "STAFF_UNAVAILABLE_DUAL") {
        return "El profesional seleccionado no está disponible para todo el servicio. Elige otro profesional o un horario que tenga disponibilidad en ambas fases.";
    }
    if (normalized === "F2_SLOT_REQUIRED") {
        return "Este servicio requiere seleccionar el horario completo de sus dos fases. Vuelve a elegir una de las opciones de horario certificadas que muestra el calendario.";
    }
    if (normalized === "DUAL_NOT_ALLOWED") {
        return "Este servicio no admite la combinación de fases solicitada. Vuelve al catálogo y selecciona una modalidad disponible.";
    }
    if (normalized === "LOCATION_MISMATCH") {
        return "El horario seleccionado pertenece a otra ubicación. Actualiza el calendario y elige un horario de la ubicación del servicio.";
    }
    if (normalized === "RATE_LIMITED") {
        return "Se han realizado demasiadas consultas seguidas. Espera unos segundos y vuelve a actualizar los horarios.";
    }
    if (normalized === "CHECKOUT_FAILED") {
        return "No se ha podido preparar el pago. No se ha confirmado la reserva; vuelve a consultar su estado antes de iniciar otro intento.";
    }
    if (normalized === "BOOKING_CREATION_FAILED") {
        return "Wix no ha confirmado la creación de la reserva. Actualiza el estado y contacta con el salón si no aparece como cancelada; no repitas la operación a ciegas.";
    }
    if (normalized === "EXISTING_BOOKING_REQUIRES_RECONCILIATION") {
        return "Ya existe una reserva para este horario. No vuelvas a intentarlo; contacta con el salón para revisar las reservas existentes.";
    }
    return NON_RETRYABLE_PUBLIC_CODES.has(normalized)
        ? "No hemos podido verificar la reserva. No vuelvas a intentarlo todavía; contacta con el salón para comprobar su estado."
        : PUBLIC_ERROR_MESSAGE;
}

const AVAILABILITY_ATTEMPT_TIMEOUT_MS = 30000;
const CALENDAR_FRONTEND_API_TIMEOUT_MS = 90000;
const RETRYABLE_READ_CODES = new Set([
    "TIMEOUT",
    "RATE_LIMITED",
    "NETWORK_ERROR",
    "ECONNRESET",
    "ETIMEDOUT",
    "SERVICE_UNAVAILABLE",
    "INTERNAL_ERROR",
    "AVAILABILITY_FAILED",
    "WIX_API_UNAVAILABLE"
]);

function isRetryableReadError(error) {
    const code = _safeTrim(error?.code || "").toUpperCase();
    return RETRYABLE_READ_CODES.has(code) || /^(429|5\d{2})$/.test(code);
}

async function runAvailabilityWithRetry(factory, label) {
    return _executeWithRetry(async () => {
        const result = await withTimeout(
            factory,
            AVAILABILITY_ATTEMPT_TIMEOUT_MS,
            label
        );

        if (result?.status === "ERROR") {
            const code = _safeTrim(result?.error?.code || "").toUpperCase();
            if (isRetryableReadError({ code })) {
                const error = new Error(code || label);
                error.code = code || label;
                throw error;
            }
        }

        return result;
    }, 2, 500, isRetryableReadError);
}

function resultError(code) {
    return {
        status: "ERROR",
        data: null,
        error: {
            code,
            message: getPublicErrorMessage(code)
        }
    };
}

function validateBookingResultForConfirmation(result, requestPayload) {
    if (!result || result.status !== "SUCCESS" || !result.data) {
        return { ok: false, code: result?.error?.code || "BOOKING_FAILED" };
    }
    const data = result.data;
    const expectedDual = serviceAllowsCombine(currentService);
    const bookingIds = Array.isArray(data.bookingIds) ? data.bookingIds : [];
    const expectedChannel = _safeTrim(requestPayload?.channelType).toUpperCase();
    if (
        data.reconciliationPending === true ||
        !_looksLikeGuid(data.bookingId) ||
        !_looksLikeGuid(data.resourceId) ||
        !_safeTrim(data.pairToken) ||
        data.isDual !== expectedDual ||
        bookingIds.length !== (expectedDual ? 2 : 1) ||
        bookingIds.some((id) => !_looksLikeGuid(id)) ||
        bookingIds[0] !== data.bookingId ||
        (expectedDual && bookingIds[0] === bookingIds[1])
    ) {
        return { ok: false, code: "BOOKING_RESULT_INCOMPLETE" };
    }
    if (expectedChannel === "ONLINE") {
        if (
            data.channelType !== "ONLINE" ||
            data.requiresPayment !== true ||
            !_looksLikeGuid(data.cartId) ||
            !/^https:\/\//i.test(_safeTrim(data.checkoutUrl))
        ) return { ok: false, code: "CHECKOUT_ASSOCIATION_FAILED" };
    } else if (
        expectedChannel !== "PRESENCIAL" ||
        data.channelType !== "PRESENCIAL" ||
        data.requiresPayment !== false ||
        _safeTrim(data.status).toUpperCase() !== "CONFIRMED"
    ) {
        return { ok: false, code: "BOOKING_NOT_CONFIRMED" };
    }
    return { ok: true, code: null };
}

function normalizePublicError(result) {
    if (
        !result ||
        result.status !== "ERROR" ||
        !result.error
    ) {
        return result;
    }

    return {
        ...result,
        error: {
            ...result.error,
            message: getPublicErrorMessage(result.error.code)
        }
    };
}

function bridgeLogError(traceId, error) {
    console.error("[calendario-2] Error de comunicación", {
        traceId,
        code: error?.code,
        message: error?.message,
        detail: error?.detail
    });
}

/* ============================================================================
 * AUTOSEL-01 + DATE-01: helpers de fecha Madrid y DTO mínimo de slots.
 * ========================================================================== */

/**
 * DATE-01: devuelve YYYY-MM-DD (Europe/Madrid) desplazado `days` días.
 */
function getMadridYmdOffset(days) {
    const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Madrid",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    });

    const parts = Object.fromEntries(
        formatter
            .formatToParts(new Date())
            .filter(({ type }) => type !== "literal")
            .map(({ type, value }) => [type, Number(value)])
    );

    const date = new Date(Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day + Number(days || 0),
        12, 0, 0
    ));

    return date.toISOString().slice(0, 10);
}

/**
 * ISO-02: validación estricta de fechas reales.
 */
function isLocalIso(value) {
    const v = _safeTrim(value);

    const match = v.match(
        /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z)?$/
    );

    if (!match) {
        return false;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6] || 0);

    if (
        month < 1 ||
        month > 12 ||
        hour < 0 ||
        hour > 23 ||
        minute < 0 ||
        minute > 59 ||
        second < 0 ||
        second > 59
    ) {
        return false;
    }

    const daysInMonth = new Date(
        Date.UTC(year, month, 0)
    ).getUTCDate();

    if (day < 1 || day > daysInMonth) {
        return false;
    }

    return Number.isFinite(
        new Date(v).getTime()
    );
}

/**
 * COMB-01: normaliza `allowCombine` (true o "true").
 */
function serviceAllowsCombine(service) {
    return (
        service?.allowCombine === true ||
        service?.allowCombine === "true"
    );
}

/**
 * LIGHTBOX-03: extrae { fecha: "DD/MM/YYYY", hora: "HH:MM" } de un
 * localStartDate ISO ("YYYY-MM-DDTHH:MM:SS"). Sin new Date(), sin TZ.
 * Devuelve "" en los campos si el formato no encaja.
 */
function _splitLocalIsoDateTime(localIso) {
    const v = _safeTrim(localIso);
    const match = v.match(
        /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/
    );
    if (!match) {
        return { fecha: "", hora: "" };
    }
    return {
        fecha: `${match[3]}/${match[2]}/${match[1]}`,
        hora: `${match[4]}:${match[5]}`,
    };
}

/**
 * A3 + DTO-07: DTO mínimo de slot para el widget.
 */
function _toWidgetSlotDto(slot) {
    if (!slot || typeof slot !== "object") {
        return null;
    }

    const start = _safeTrim(
        slot.localStartDate || slot.startDate || ""
    );

    const end = _safeTrim(
        slot.localEndDate || slot.endDate || ""
    );

    if (
        !isLocalIso(start) ||
        !isLocalIso(end)
    ) {
        return null;
    }

    const startTime = new Date(start).getTime();
    const endTime = new Date(end).getTime();

    if (
        !Number.isFinite(startTime) ||
        !Number.isFinite(endTime) ||
        startTime >= endTime
    ) {
        return null;
    }

    return {
        localStartDate: start,
        localEndDate: end,
        serviceId: _safeTrim(
            slot.serviceId || ""
        ) || null
    };
}

/**
 * DTO-06: reduce cada par a DTO mínimo.
 */
function _sanitizeSlotsForWidget(pairs, requireDual = false) {
    if (!Array.isArray(pairs)) return [];
    return pairs
        .map((pair) => {
            if (!pair || typeof pair !== "object") return null;
            const f1 = pair.slotF1 && typeof pair.slotF1 === "object" ? pair.slotF1 : null;
            const f2 = pair.slotF2 && typeof pair.slotF2 === "object" ? pair.slotF2 : null;
            if (!f1 || (requireDual && !f2)) return null;

            const f1Src = f1.slot || f1.slotRef || f1;
            const f2Src = f2 ? (f2.slot || f2.slotRef || f2) : null;

            const f1Dto = _toWidgetSlotDto(f1Src);
            const f2Dto = f2Src ? _toWidgetSlotDto(f2Src) : null;

            if (!f1Dto || (f2 && !f2Dto)) return null;

            const pairToken = _safeTrim(
                pair.pairToken ||
                f1.pairToken ||
                f1Src.pairToken ||
                f2?.pairToken ||
                f2Src?.pairToken ||
                ""
            );

            return {
                slotF1: {
                    ...f1Dto,
                    slot: f1Dto,
                    ...(pairToken ? { pairToken } : {}),
                },
                slotF2: f2
                    ? {
                        ...f2Dto,
                        slot: f2Dto,
                        ...(pairToken ? { pairToken } : {}),
                    }
                    : null,
                pairToken,
                serviceId: _safeTrim(pair.serviceId || "") || null,
                dateYMD: _safeTrim(pair.dateYMD || ""),
            };
        })
        .filter(Boolean);
}

/**
 * DUAL-AVAILABILITY-01: a catalog service marked as dual must never expose an
 * F1-only slot to the widget. Backend booking validation already requires both
 * phases; this keeps the availability UI consistent with that contract.
 */
function sanitizeAvailabilityResponse(result, action = "") {
    if (!result || typeof result !== "object") return result;

    const sanitized = { ...result };
    const requireDual = serviceAllowsCombine(currentService);

    if (
        action === "slots" &&
        Array.isArray(sanitized.data)
    ) {
        const rawSlots = sanitized.data;
        sanitized.data = _sanitizeSlotsForWidget(rawSlots, requireDual);

        if (requireDual && rawSlots.length > 0 && sanitized.data.length === 0) {
            return {
                ...sanitized,
                status: "ERROR",
                data: null,
                error: {
                    code: "DUAL_AVAILABILITY_INCOMPLETE",
                    message: "No se puede mostrar disponibilidad porque Wix no ha devuelto las dos fases del tratamiento. Actualiza la página o contacta con el salón.",
                },
            };
        }
    }

    if (Array.isArray(sanitized.recommendedSlots)) {
        sanitized.recommendedSlots = _sanitizeSlotsForWidget(
            sanitized.recommendedSlots,
            requireDual
        );
    }

    return sanitized;
}

/* ============================================================================
 * CONTEXTO DEL SERVICIO
 * ========================================================================== */

async function parseUrlParams() {
    let query = typeof location.query === "function"
        ? await location.query()
        : location.query;

    if (!query || typeof query !== "object" || Array.isArray(query)) {
        query = {};
    }

    try {
        query = mergeLocationQuery(query, location.url);
    } catch (error) {
        console.warn("[calendario-2] No se pudo leer la query de la URL", {
            message: error?.message
        });
    }

    const rawServiceId = decodeUrlValue(query?.serviceId);
    const rawSlug = decodeUrlValue(query?.slug);
    const rawAddOnIds = decodeUrlValue(query?.addOnIds);

    return {
        serviceId: _looksLikeGuid(rawServiceId)
            ? rawServiceId.toLowerCase()
            : "",
        slug: normalizeLookupValue(rawSlug),
        referral: _safeTrim(decodeUrlValue(query?.referral)),
        addOnIds: rawAddOnIds
            .split(",")
            .map((value) => _safeTrim(decodeUrlValue(value)))
            .filter(Boolean)
    };
}

async function resolveServiceFromParams(params) {
    if (
        params?.serviceId &&
        _looksLikeGuid(params.serviceId)
    ) {
        return {
            serviceId: params.serviceId.toLowerCase(),
            slug: params.slug || null,
            source: "query.serviceId"
        };
    }

    if (params?.slug) {
        return {
            serviceId: null,
            slug: params.slug,
            source: "query.slug"
        };
    }

    const path = await location.path();
    const segments = Array.isArray(path) ? path : [];
    const normalizedSegments = segments
        .map(normalizeLookupValue)
        .filter(Boolean);
    const routeSegments = new Set([
        "booking-calendar",
        "calendario-2",
        "calendario-de-reservas-2"
    ]);

    const serviceSlug = [...normalizedSegments]
        .reverse()
        .find((segment) => !routeSegments.has(segment));

    if (serviceSlug) {
        return {
            serviceId: null,
            slug: serviceSlug,
            source: "location.path"
        };
    }

    return null;
}

const SERVICE_LOOKUP_ATTEMPT_TIMEOUT_MS = 18000;

async function loadServiceContext(params, traceId = "") {
    const candidates = [];
    if (_looksLikeGuid(params?.serviceId)) {
        candidates.push({
            kind: "serviceId",
            value: params.serviceId.toLowerCase()
        });
    }
    if (params?.slug) {
        candidates.push({
            kind: "slug",
            value: normalizeLookupValue(params.slug)
        });
    }

    const uniqueCandidates = candidates.filter((candidate, index, all) =>
        candidate.value &&
        all.findIndex((item) =>
            item.kind === candidate.kind && item.value === candidate.value
        ) === index
    );

    if (uniqueCandidates.length === 0) {
        throw new Error("No se recibió un identificador válido del servicio.");
    }

    const failures = [];
    let service = null;

    for (let index = 0; index < uniqueCandidates.length; index += 1) {
        const candidate = uniqueCandidates[index];
        const attempt = index + 1;

        console.info("[calendario-2] Consulta de servicio", {
            traceId,
            attempt,
            attemptsAvailable: uniqueCandidates.length,
            lookupKind: candidate.kind,
            lookupValue: candidate.value
        });

        try {
            const result = await withTimeout(
                () => getServiceBySlugOrId(candidate.value),
                SERVICE_LOOKUP_ATTEMPT_TIMEOUT_MS,
                "SERVICE_LOOKUP_TIMEOUT"
            );

            if (
                !result ||
                result.status !== "SUCCESS" ||
                !result.data ||
                typeof result.data !== "object"
            ) {
                const error = new Error(
                    result?.error?.message || "No se encontró el servicio."
                );
                error.code = result?.error?.code || "SERVICE_LOOKUP_FAILED";
                throw error;
            }

            const candidateService = result.data;
            const returnedServiceId = _safeTrim(candidateService.serviceId || "");
            const returnedSlug = normalizeLookupValue(candidateService.slug || "");

            if (!_looksLikeGuid(returnedServiceId)) {
                const error = new Error("El servicio devuelto no tiene un GUID válido.");
                error.code = "INVALID_SERVICE_ID";
                throw error;
            }

            if (
                candidate.kind === "serviceId" &&
                returnedServiceId.toLowerCase() !== candidate.value
            ) {
                const error = new Error("El GUID devuelto no coincide con el solicitado.");
                error.code = "SERVICE_ID_MISMATCH";
                throw error;
            }
            if (
                candidate.kind === "slug" &&
                returnedSlug !== candidate.value
            ) {
                const error = new Error("El slug devuelto no coincide con el solicitado.");
                error.code = "SERVICE_SLUG_MISMATCH";
                throw error;
            }

            service = candidateService;
            console.info("[calendario-2] Servicio localizado", {
                traceId,
                attempt,
                lookupKind: candidate.kind,
                serviceId: returnedServiceId,
                slug: returnedSlug
            });
            break;
        } catch (error) {
            failures.push({
                attempt,
                lookupKind: candidate.kind,
                code: error?.code || "SERVICE_LOOKUP_FAILED",
                message: error?.message || String(error)
            });
            console.warn("[calendario-2] Falló consulta de servicio", {
                traceId,
                attempt,
                lookupKind: candidate.kind,
                lookupValue: candidate.value,
                code: error?.code || "SERVICE_LOOKUP_FAILED",
                message: error?.message || String(error),
                willRetry: index + 1 < uniqueCandidates.length
            });
        }
    }

    if (!service) {
        const error = new Error("No se pudo localizar el servicio por GUID ni por el slug explícito.");
        error.code = "SERVICE_LOOKUP_EXHAUSTED";
        error.detail = failures;
        throw error;
    }

    const catalogEntryType = _safeTrim(
        service.catalogEntryType || "SERVICE"
    ).toUpperCase();

    if (catalogEntryType !== "SERVICE") {
        throw new Error("La entrada seleccionada no es un servicio reservable.");
    }

    currentService = service;
    currentServiceId = _safeTrim(service.serviceId);
    currentSlug = normalizeLookupValue(service.slug || "") || null;

    return {
        ...service,
        catalogEntryType: "SERVICE",
        serviceId: currentServiceId,
        slug: currentSlug,
        referral: params?.referral || "",
        addOnIds: params?.addOnIds || []
    };
}

/* ============================================================================
 * NAVEGACIÓN
 * ========================================================================== */

async function handleNavigation(payload) {
    const target = _safeTrim(
        payload?.target || ""
    ).toUpperCase();

    if (target === "SERVICIOS") {
        await location.to(
            URLS?.SERVICIOS || "/reserva-online"
        );
        return true;
    }

    if (target === "PRIVACY") {
        await location.to(
            URLS?.PRIVACY_POLICY ||
            "/politica-privacidad-texto"
        );
        return true;
    }

    return false;
}

/* ============================================================================
 * NORMALIZACIÓN Y VALIDACIÓN
 * ========================================================================== */

function normalizeAvailabilityResult(result) {
    if (!result || typeof result !== "object") {
        return resultError(
            "EMPTY_AVAILABILITY_RESPONSE"
        );
    }

    if (result.status === "ERROR") {
        return normalizePublicError(result);
    }

    if (Array.isArray(result.data)) {
        return result;
    }

    return resultError(
        "INVALID_AVAILABILITY_RESPONSE"
    );
}

function validateAllowedAddonSelections(rawSelections, service) {
    const catalog = Array.isArray(service?.addOnOptions) ? service.addOnOptions : [];
    const selections = Array.isArray(rawSelections) ? rawSelections : [];
    const normalized = [], seen = new Set(), groupCounts = new Map();
    for (const raw of selections) {
        const selection = typeof raw === "string" ? { addOnId: raw } : (raw || {});
        const addOnId = _safeTrim(selection.addOnId || selection.addonId || selection.id);
        const requestedGroupId = _safeTrim(selection.groupId);
        const matches = catalog.filter((item) =>
            _safeTrim(item?.addonId || item?.addOnId || item?.id) === addOnId &&
            (!requestedGroupId || _safeTrim(item?.groupId) === requestedGroupId)
        );
        if (matches.length !== 1) {
            const error = new Error("El complemento no pertenece a un grupo válido del servicio.");
            error.code = "INVALID_ADDON_SELECTION";
            throw error;
        }
        const option = matches[0], groupId = _safeTrim(option.groupId);
        const duration = Number(option.durationInMinutes || option.addOnInfo?.durationInMinutes);
        const maxQuantity = Number(option.maxQuantity || option.addOnInfo?.maxQuantity);
        const durationBased = Number.isSafeInteger(duration) && duration > 0;
        const quantity = durationBased ? 1 : Number(selection.quantity === undefined ? 1 : selection.quantity);
        if (!groupId || !_looksLikeGuid(groupId) || !Number.isSafeInteger(quantity) || quantity < 1 ||
            (!durationBased && Number.isSafeInteger(maxQuantity) && maxQuantity > 0 && quantity > maxQuantity) ||
            (durationBased && selection.quantity !== undefined && Number(selection.quantity) !== 1) ||
            option.serviceSetupMismatch === true) {
            const error = new Error("La cantidad o configuración del complemento no es válida.");
            error.code = "INVALID_ADDON_QUANTITY";
            throw error;
        }
        const key = groupId + ":" + addOnId;
        if (seen.has(key)) continue;
        seen.add(key);
        normalized.push({ addOnId, groupId, ...(durationBased ? {} : { quantity }) });
        groupCounts.set(groupId, (groupCounts.get(groupId) || 0) + 1);
    }
    if (normalized.length > MAX_ADDONS_PER_BOOKING) {
        const error = new Error("Se ha superado el máximo de complementos permitido por Wix.");
        error.code = "TOO_MANY_ADDONS";
        throw error;
    }
    for (const [groupId, count] of groupCounts.entries()) {
        const option = catalog.find((item) => _safeTrim(item?.groupId) === groupId);
        const max = option?.groupMaxNumberOfAddOns ?? option?.maxNumberOfAddOns;
        if (max !== undefined && max !== null && count > Number(max)) {
            const error = new Error("Has superado el máximo de complementos del grupo " + (_safeTrim(option?.groupName) || "") + ".");
            error.code = "ADDON_GROUP_LIMIT_EXCEEDED";
            throw error;
        }
    }
    return normalized;
}

function resolveChannelType(bookingData) {
    const raw = _safeTrim(
        bookingData?.channelType || ""
    ).toUpperCase();

    if (
        raw === CHANNEL_TYPE.ONLINE ||
        raw === CHANNEL_TYPE.PRESENCIAL
    ) {
        return raw;
    }

    return null;
}

function isPaymentChannelAllowed(
    channelType,
    service
) {
    if (
        !service ||
        typeof service !== "object"
    ) {
        return false;
    }

    if (
        channelType === CHANNEL_TYPE.ONLINE
    ) {
        return service.onlinePayment !== false;
    }

    if (
        channelType === CHANNEL_TYPE.PRESENCIAL
    ) {
        return service.inPersonPayment !== false;
    }

    return false;
}

/**
 * PAIR-01: acepta `slot` como fallback de `slotRef`; preserva pairToken.
 */
function normalizeSlot(slot) {
    if (
        !slot ||
        typeof slot !== "object" ||
        Array.isArray(slot)
    ) {
        return null;
    }

    const localStartDate = _safeTrim(
        slot.localStartDate || ""
    );

    const localEndDate = _safeTrim(
        slot.localEndDate || ""
    );

    const slotRef =
        slot.slotRef &&
        typeof slot.slotRef === "object" &&
        !Array.isArray(slot.slotRef)
            ? slot.slotRef
            : slot.slot &&
              typeof slot.slot === "object" &&
              !Array.isArray(slot.slot)
            ? slot.slot
            : null;

    if (
        !localStartDate ||
        !localEndDate ||
        !slotRef
    ) {
        return null;
    }

    const pairToken = _safeTrim(
        slot.pairToken ||
        slotRef.pairToken ||
        ""
    );

    return {
        localStartDate,
        localEndDate,
        slotRef,
        slot: slotRef,
        ...(pairToken ? { pairToken } : {}),
    };
}

/**
 * ISO-01 + ISO-02: isValidBookingSlot valida isLocalIso(start/end).
 */
function isValidBookingSlot(slot) {
    if (
        !slot ||
        typeof slot !== "object" ||
        Array.isArray(slot)
    ) {
        return false;
    }

    const ref =
        slot.slotRef &&
        typeof slot.slotRef === "object" &&
        !Array.isArray(slot.slotRef)
            ? slot.slotRef
            : slot.slot &&
              typeof slot.slot === "object" &&
              !Array.isArray(slot.slot)
            ? slot.slot
            : null;

    if (!ref) {
        return false;
    }

    const start = _safeTrim(
        slot.localStartDate || ""
    );

    const end = _safeTrim(
        slot.localEndDate || ""
    );

    if (!isLocalIso(start) || !isLocalIso(end)) {
        return false;
    }

    return new Date(start).getTime() < new Date(end).getTime();
}

/* ============================================================================
 * PAYLOAD DE RESERVA
 * ========================================================================== */

/**
 * BOOK-02: valida slotF1/slotF2 antes de construir el payload.
 * PAIR-02: pairToken solo si existe.
 */
// Increment this identifier whenever the booking privacy notice/copy changes.
const BOOKING_PRIVACY_NOTICE_VERSION = "RESERVAS_PRIVACIDAD_2026-11-05_V1";

function buildBookingRequestPayload(
    bookingData,
    fallbackTraceId
) {
    const slotF1 = normalizeSlot(
        bookingData.slotF1
    );

    const slotF2 = bookingData.slotF2
        ? normalizeSlot(bookingData.slotF2)
        : null;

    if (
        !slotF1 ||
        !isValidBookingSlot(slotF1)
    ) {
        const error = new Error(
            "Slot F1 inválido."
        );

        error.code = "INVALID_SLOT_F1";
        throw error;
    }

    if (
        bookingData.slotF2 &&
        (
            !slotF2 ||
            !isValidBookingSlot(slotF2)
        )
    ) {
        const error = new Error(
            "Slot F2 inválido."
        );

        error.code = "INVALID_SLOT_F2";
        throw error;
    }

    const pairToken = _safeTrim(
        bookingData.pairToken ||
        bookingData.slotF1?.pairToken ||
        bookingData.slotF2?.pairToken ||
        slotF1.pairToken ||
        slotF2?.pairToken ||
        ""
    );

    const rawAddonSelections = Array.isArray(bookingData.addOnSelections) ? bookingData.addOnSelections :
        normalizeAddOnIds(bookingData.addOnIds, MAX_ADDONS_PER_BOOKING).map((addOnId) => ({ addOnId }));
    const addOnSelections = validateAllowedAddonSelections(rawAddonSelections, currentService);
    const addOnIds = Array.from(new Set(addOnSelections.map((selection) => selection.addOnId)));

    const channelType = resolveChannelType(
        bookingData
    );

    const rawPaymentMethod = _safeTrim(
        bookingData.paymentMethod || ""
    ).toUpperCase();

    const paymentMethod =
        VALID_PAYMENT_METHODS.has(
            rawPaymentMethod
        )
            ? rawPaymentMethod
            : null;

    const payload = {
        serviceId: currentServiceId,
        slug: currentSlug,
        slotF1,
        slotF2,
        addOnIds,
        addOnSelections,
        email: _safeTrim(
            bookingData.email || ""
        ),
        firstName: _safeTrim(
            bookingData.firstName || ""
        ),
        lastName: _safeTrim(
            bookingData.lastName || ""
        ),
        phone: _safeTrim(
            bookingData.phone || ""
        ),
        appointmentNote: _safeTrim(
            bookingData.appointmentNote ||
            bookingData.preferences ||
            ""
        ).slice(0, 200),
        channelType,
        rgpdConsent:
            bookingData.rgpdConsent === true,
        privacyNoticeVersion: BOOKING_PRIVACY_NOTICE_VERSION,
        traceId:
            _safeTrim(
                fallbackTraceId || ""
            ) ||
            makeTraceId("calendario-book")
    };

    if (pairToken) {
        payload.pairToken = pairToken;
    }

    if (paymentMethod) {
        payload.paymentMethod =
            paymentMethod;
    }

    return payload;
}

/* ============================================================================
 * DISPONIBILIDAD
 * ========================================================================== */

async function handleAvailability(
    payload,
    reply,
    traceId = ""
) {
    if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload)
    ) {
        reply(MESSAGE_TYPES.AVAIL, {
            ...resultError(
                "INVALID_AVAILABILITY_REQUEST"
            ),
            action: "",
            requestSequence: 0
        });

        return;
    }

    const action = _safeTrim(
        payload.action || ""
    ).toLowerCase();

    const requestSequence =
        Number(payload.requestSequence) || 0;

    let addOnSelections;

    try {
        const rawAddonSelections = Array.isArray(payload.addOnSelections) ? payload.addOnSelections :
            normalizeAddOnIds(payload.addOnIds, MAX_ADDONS_PER_BOOKING).map((addOnId) => ({ addOnId }));
        addOnSelections = validateAllowedAddonSelections(rawAddonSelections, currentService);
    } catch (error) {
        reply(MESSAGE_TYPES.AVAIL, {
            ...resultError(
                error.code ||
                "INVALID_ADDON_SELECTION"
            ),
            action,
            requestSequence
        });

        return;
    }

    let result;

    try {
        if (action === "days") {
            const year = Number(payload.year);
            const month = Number(payload.month);

            if (
                !Number.isInteger(year) ||
                !Number.isInteger(month) ||
                month < 1 ||
                month > 12
            ) {
                result = resultError(
                    "INVALID_DATE_RANGE"
                );
            } else {
                result = await withTimeout(
                    () => runAvailabilityWithRetry(
                        () => getAvailableDays(
                            currentServiceId || currentSlug,
                            null,
                            year,
                            month,
                            addOnSelections
                        ),
                        "getAvailableDays"
                    ),
                    CALENDAR_FRONTEND_API_TIMEOUT_MS,
                    "getAvailableDays"
                );

                /* DAYS-01 + DAYS-02: filtro al mes + asignación a data. */
                if (
                    result?.status === "SUCCESS" &&
                    Array.isArray(result.data) &&
                    result.data.length > 0
                ) {
                    try {
                        const expectedPrefix =
                            `${year}-${String(month).padStart(2, "0")}-`;

                        const days = result.data
                            .map((d) =>
                                _safeTrim(
                                    typeof d === "string"
                                        ? d
                                        : d?.dateYMD || d?.dateYmd || ""
                                )
                            )
                            .filter((d) =>
                                /^\d{4}-\d{2}-\d{2}$/.test(d) &&
                                d.startsWith(expectedPrefix)
                            );

                        result.data = days;

                        if (days.length === 0) {
                            delete result.recommendedDay;
                            delete result.recommendedSlots;
                        } else {
                            const tomorrowYmd = getMadridYmdOffset(1);
                            const recommendedDay = days.includes(tomorrowYmd)
                                ? tomorrowYmd
                                : days[0];

                            result.recommendedDay = recommendedDay;

                            const loadRecommended = () =>
                                serviceAllowsCombine(currentService)
                                    ? getCertifiedDualSlots(
                                          currentServiceId || currentSlug,
                                          null,
                                          recommendedDay,
                                          addOnSelections
                                      )
                                    : getAvailableSlots(
                                          currentServiceId || currentSlug,
                                          null,
                                          recommendedDay,
                                          addOnSelections
                                      );

                            const slotsResult = await withTimeout(
                                () => runAvailabilityWithRetry(
                                    loadRecommended,
                                    "getRecommendedSlots"
                                ),
                                CALENDAR_FRONTEND_API_TIMEOUT_MS,
                                "getRecommendedSlots"
                            );

                            if (
                                slotsResult?.status === "SUCCESS" &&
                                Array.isArray(slotsResult.data)
                            ) {
                                result.recommendedSlots =
                                    _sanitizeSlotsForWidget(
                                        slotsResult.data
                                    );
                            } else {
                                result.recommendedSlots = [];
                            }
                        }
                    } catch (prefetchError) {
                        console.warn(
                            "[calendario-2] Prefetch de slots recomendados falló (no bloqueante)",
                            {
                                traceId,
                                code: prefetchError?.code,
                                message: prefetchError?.message
                            }
                        );
                        /* DTO-08: garantizar recommendedSlots = [] incluso
                           cuando el prefetch lanza (timeout de withTimeout
                           o excepción de red). Antes el campo podía quedar
                           undefined si withTimeout lanzaba en lugar de
                           devolver status !== SUCCESS. */
                        if (!Array.isArray(result.recommendedSlots)) {
                            result.recommendedSlots = [];
                        }
                    }
                }
            }
        } else if (action === "slots") {
            const dateYmd = _safeTrim(
                payload.dateYmd || ""
            );

            if (!isDateYmd(dateYmd)) {
                result = resultError(
                    "INVALID_DATE"
                );
            } else {
                const loadSlots = () => serviceAllowsCombine(currentService)
                    ? getCertifiedDualSlots(
                        currentServiceId || currentSlug,
                        null,
                        dateYmd,
                        addOnSelections
                    )
                    : getAvailableSlots(
                        currentServiceId || currentSlug,
                        null,
                        dateYmd,
                        addOnSelections
                    );

                result = await withTimeout(
                    () => runAvailabilityWithRetry(loadSlots, "getAvailableSlots"),
                    CALENDAR_FRONTEND_API_TIMEOUT_MS,
                    "getAvailableSlots"
                );
            }
        } else {
            result = resultError(
                "INVALID_AVAILABILITY_REQUEST"
            );
        }
    } catch (error) {
        console.error(
            "[calendario-2] Error de disponibilidad",
            {
                traceId,
                code: error?.code,
                message: error?.message
            }
        );

        result = resultError(
            error?.code === "INVALID_ADDON_SELECTION"
                ? error.code
                : "AVAILABILITY_FAILED"
        );
    }

    const normalizedResult =
        normalizeAvailabilityResult(result);

    const safeResult = sanitizeAvailabilityResponse(
        normalizedResult,
        action
    );

    reply(MESSAGE_TYPES.AVAIL, {
        ...safeResult,
        action,
        requestSequence
    });
}

/* ============================================================================
 * RESERVA
 * ========================================================================== */

/**
 * Wix Members native login gate for the custom booking flow.
 * Called only from the booking widget message event, after page readiness.
 * The backend still enforces Permissions.SiteMember and validates member/contact IDs.
 */
async function handleBooking(
    message,
    reply,
    traceId
) {
    const bookingData = _getPayload(message);

    if (
        !bookingData ||
        typeof bookingData !== "object" ||
        Array.isArray(bookingData)
    ) {
        reply(
            MESSAGE_TYPES.BOOK,
            resultError(
                "INVALID_BOOKING_PAYLOAD"
            )
        );

        return;
    }

    const messageId = _safeTrim(
        message?.messageId || ""
    );

    if (!messageId) {
        reply(
            MESSAGE_TYPES.BOOK,
            resultError("MISSING_MESSAGE_ID")
        );

        return;
    }

    if (
        bookingInFlight ||
        messageId === activeBookingMessageId
    ) {
        reply(
            MESSAGE_TYPES.BOOK,
            resultError("DUPLICATE_REQUEST")
        );

        return;
    }

    if (!currentServiceId) {
        reply(
            MESSAGE_TYPES.BOOK,
            resultError("SERVICE_NOT_READY")
        );

        return;
    }

    let requestPayload;

    try {
        requestPayload =
            buildBookingRequestPayload(
                bookingData,
                bookingData.traceId || traceId
            );
    } catch (error) {
        reply(
            MESSAGE_TYPES.BOOK,
            resultError(
                error.code ||
                "INVALID_BOOKING_PAYLOAD"
            )
        );

        return;
    }

    if (!requestPayload.channelType) {
        reply(
            MESSAGE_TYPES.BOOK,
            resultError("INVALID_CHANNEL_TYPE")
        );

        return;
    }

    if (
        !isPaymentChannelAllowed(
            requestPayload.channelType,
            currentService
        )
    ) {
        reply(
            MESSAGE_TYPES.BOOK,
            resultError(
                "PAYMENT_CHANNEL_NOT_ALLOWED"
            )
        );

        return;
    }

    if (
        !requestPayload.serviceId &&
        !requestPayload.slug
    ) {
        reply(
            MESSAGE_TYPES.BOOK,
            resultError("MISSING_SERVICE")
        );

        return;
    }

    if (
        requestPayload.slotF2 &&
        !serviceAllowsCombine(currentService)
    ) {
        reply(
            MESSAGE_TYPES.BOOK,
            resultError(
                "DUAL_BOOKING_NOT_ALLOWED"
            )
        );

        return;
    }

    if (
        !requestPayload.email ||
        !requestPayload.firstName ||
        !requestPayload.phone ||
        requestPayload.rgpdConsent !== true
    ) {
        reply(
            MESSAGE_TYPES.BOOK,
            resultError("INVALID_CONTACT_DATA")
        );

        return;
    }

    activeBookingMessageId = messageId;
    bookingInFlight = true;

    try {
        // Open the native Wix Members login dialog before making the booking
        // request. Keep the backend SiteMember permission as the security boundary.
        const memberSessionReady = await ensureBookingMemberSession();
        if (!memberSessionReady) {
            // No booking request reached the backend; release this message ID
            // so the visitor can retry after cancelling or reopening login.
            activeBookingMessageId = "";
            reply(
                MESSAGE_TYPES.BOOK,
                resultError("AUTH_REQUIRED")
            );
            return;
        }

        const result = await withTimeout(
            () => processDualBooking(requestPayload),
            55000,
            "processDualBooking"
        );

        const bookingResult =
            normalizePublicError(
                result ||
                resultError(
                    "EMPTY_BOOKING_RESPONSE"
                )
            );

        const bookingValidation = validateBookingResultForConfirmation(
            bookingResult,
            requestPayload
        );
        if (!bookingValidation.ok) {
            reply(
                MESSAGE_TYPES.BOOK,
                resultError(bookingValidation.code)
            );
            return;
        }

        reply(MESSAGE_TYPES.BOOK, bookingResult);

        if (bookingResult.data.requiresPayment === true) {
            await location.to(
                bookingResult.data.checkoutUrl
            );

            return;
        }

        /* LIGHTBOX-01 + LIGHTBOX-03: enriquecer el payload del lightbox.
           - LIGHTBOX-01: fechas (slotStart/End), contacto, add-ons
             legibles, duracion, precio, channel.
           - LIGHTBOX-03: también `fecha`/`hora`/`horaF2` ya formateadas
             (DD/MM/YYYY, HH:MM) para que el Velo no tenga que parsear
             slotStart con new Date() (posible desfase de TZ). */
        const addonF1Start = getUtcDateFromMadridLocal(requestPayload.slotF1?.localStartDate);
        const addonF1End = getUtcDateFromMadridLocal(requestPayload.slotF1?.localEndDate);
        const addonPhase1Minutes = addonF1Start && addonF1End && addonF1End.getTime() > addonF1Start.getTime()
            ? (addonF1End.getTime() - addonF1Start.getTime()) / 60000
            : Number(currentService?.phase1Duration) || 0;
        const addOnsRich = (Array.isArray(requestPayload.addOnSelections) ? requestPayload.addOnSelections : [])
            .map((selection) => {
                const fromCatalog = (currentService?.addOnOptions || []).find((option) =>
                    _safeTrim(option?.addonId || option?.addOnId || option?.id) === selection.addOnId &&
                    _safeTrim(option?.groupId) === selection.groupId
                );
                const quantity = Number(selection.quantity) || 1;
                const unitPrice = Number(fromCatalog?.price) || 0;
                const chargeUnit = _safeTrim(fromCatalog?.chargeUnit || "ONCE").toUpperCase();
                const multiplier = chargeUnit === "PER_HOUR" ? addonPhase1Minutes / 60 :
                    chargeUnit === "PER_DAY" ? addonPhase1Minutes / 1440 : 1;
                return {
                    addonId: selection.addOnId, groupId: selection.groupId, groupName: fromCatalog?.groupName || "",
                    name: fromCatalog?.name || selection.addOnId, quantity, chargeUnit,
                    durationInMinutes: Number(fromCatalog?.durationInMinutes) || 0,
                    unitPrice, price: unitPrice * quantity * multiplier,
                };
            });

        const extrasText =
            addOnsRich.length > 0
                ? addOnsRich
                      .map((a) =>
                          a.price > 0
                              ? `${a.name}${a.quantity > 1 ? ` ×${a.quantity}` : ""} (+${a.price.toFixed(2)} €)`
                              : a.name
                      )
                      .join(", ")
                : "Ninguno";

        const bookingIdsArr = Array.isArray(
            bookingResult.data.bookingIds
        )
            ? bookingResult.data.bookingIds
            : [];

        const bookingIdF1 =
            bookingResult.data.bookingId ||
            bookingIdsArr[0] ||
            "";
        const bookingIdF2 =
            bookingResult.data.isDual === true &&
            bookingIdsArr.length > 1
                ? bookingIdsArr[1]
                : "";

        /* LIGHTBOX-03: fecha y hora formateadas a partir de los ISO
           locales (sin new Date(), sin TZ). */
        const slotF1Parts = _splitLocalIsoDateTime(
            requestPayload.slotF1?.localStartDate
        );
        const resolvedF2Start =
            requestPayload.slotF2?.localStartDate ||
            bookingResult.data.f2Start ||
            null;
        const resolvedF2End =
            requestPayload.slotF2?.localEndDate ||
            bookingResult.data.f2End ||
            null;
        const slotF2Parts = _splitLocalIsoDateTime(resolvedF2Start);

        const lightboxBooking = {
            ...bookingResult.data,
            bookingIdF1,
            bookingIdF2,
            slotStart:
                requestPayload.slotF1?.localStartDate || null,
            slotEnd:
                requestPayload.slotF1?.localEndDate || null,
            slotF2Start:
                resolvedF2Start,
            slotF2End:
                resolvedF2End,
            /* Pre-formateados: el Velo los usará sin tocar slotStart. */
            fecha: slotF1Parts.fecha,
            hora: slotF1Parts.hora,
            horaF2: slotF2Parts.hora,
            firstName: requestPayload.firstName || "",
            lastName: requestPayload.lastName || "",
            email: requestPayload.email || "",
            phone: requestPayload.phone || "",
            appointmentNote:
                requestPayload.appointmentNote || "",
            addOns: addOnsRich,
            extrasText,
            duracion:
                currentService?.totalDuration ||
                currentService?.phase1Duration ||
                null,
            total: Number(currentService?.price) || 0,
            currency:
                currentService?.currency || "EUR",
            isCombined: bookingResult.data.isDual === true,
            channelLabel:
                requestPayload.channelType === "ONLINE"
                    ? "Pago online"
                    : "Pago en el salón",
        };

        try {
            await wixWindow.openLightbox(
                "ConfirmacionReserva",
                {
                    booking: lightboxBooking,
                    bookingId: bookingIdF1,
                    service: currentService,
                    traceId
                }
            );
        } catch (error) {
            console.error(
                "[calendario-2] No se pudo abrir ConfirmacionReserva; se entrega confirmación alternativa",
                {
                    traceId,
                    bookingId: bookingIdF1,
                    message: error?.message
                }
            );
            // Booking already succeeded. Never invite a retry because a visual
            // lightbox failed; return an explicit reference in the widget.
            reply(MESSAGE_TYPES.BOOK, {
                ...bookingResult,
                confirmationFallback: true,
                confirmationReference: bookingIdF1,
                confirmationDate: slotF1Parts.fecha,
                confirmationTime: slotF1Parts.hora,
                confirmationService: currentService?.title || "",
            });
        }
    } catch (error) {
        const isTimeout =
            error?.code === "TIMEOUT" ||
            String(
                error?.message || ""
            )
                .toUpperCase()
                .includes("TIMEOUT");

        const errorCode = _safeTrim(error?.code || "").toUpperCase();
        const errorText = _safeTrim(error?.message || "").toLowerCase();
        const memberAccessDenied =
            /AUTH|MEMBER|PERMISSION|ACCESS_DENIED|UNAUTHORIZED/.test(errorCode) ||
            /member authentication|site member|permission denied|not authorized/.test(errorText);

        reply(
            MESSAGE_TYPES.BOOK,
            resultError(
                isTimeout
                    ? "BOOKING_STATUS_UNCERTAIN"
                    : memberAccessDenied
                      ? "AUTH_REQUIRED"
                      : error?.code ||
                        "BOOKING_FAILED"
            )
        );
    } finally {
        bookingInFlight = false;
    }
}

/* ============================================================================
 * INICIALIZACIÓN
 * ========================================================================== */

$w.onReady(() => {
    const traceId = makeTraceId("calendario");
    const widget = $w("#html1");

    if (
        !widget ||
        typeof widget.postMessage !== "function" ||
        typeof widget.onMessage !== "function"
    ) {
        console.error("[calendario-2] Widget HTML no disponible", { traceId });
        return;
    }

    try {
        bridge = createWidgetBridge(widget, {
                 component: "html1",
            traceId,
            // Wix HtmlComponent transport is scoped to #html1; nonce and peer bridge ID bind this iframe session.
            transport: "wix-html-component",
            usePeerBridgeId: true,
            requireNonce: true,
            handshakeTimeoutMs: 45000,
            contextTimeoutMs: 150000,
            contextAttemptTimeoutMs: 45000,

            onContextReady: async (readyMessage) => {
                const params = await parseUrlParams();
                const resolved = await resolveServiceFromParams(params);

                if (!resolved) {
                    const error = new Error("No se pudo resolver el servicio desde la URL.");
                    error.code = "SERVICE_IDENTIFIER_MISSING";
                    throw error;
                }

                const contextParams = {
                    ...params,
                    serviceId: resolved.serviceId || params.serviceId || "",
                    slug: resolved.slug || params.slug || ""
                };

                currentServiceId = contextParams.serviceId || null;
                currentSlug = contextParams.slug || null;

                console.info("[calendario-2] Identificador de servicio resuelto", {
                    traceId,
                    source: resolved.source,
                    hasServiceId: Boolean(contextParams.serviceId),
                    hasSlug: Boolean(contextParams.slug),
                    slug: contextParams.slug || null
                });

                const serviceContext = await loadServiceContext(contextParams, traceId);
                return {
                    ...serviceContext,
                    nonce: typeof readyMessage?.payload?.nonce === "string"
                        ? readyMessage.payload.nonce
                        : null
                };
            },

            onWidgetMessage: async (message, reply) => {
                const type = _getMessageType(message);
                const payload = _getPayload(message);

                if (type === MESSAGE_TYPES.READY) {
                    const profileResult = await getBookingMemberProfile().catch(() => null);
                    if (profileResult?.status === "SUCCESS" && profileResult.data) {
                        reply("MM_PROFILE", profileResult.data);
                    }
                    return;
                }

                if (type === MESSAGE_TYPES.NAV) {
                    const handled = await handleNavigation(payload);
                    if (!handled) {
                        reply(MESSAGE_TYPES.NAV, resultError("INVALID_NAV_TARGET"));
                    }
                    return;
                }

                if (type === MESSAGE_TYPES.AVAIL) {
                    if (!currentServiceId || !currentService) {
                        reply(MESSAGE_TYPES.AVAIL, {
                            ...resultError("SERVICE_NOT_READY"),
                            action: _safeTrim(payload?.action || "").toLowerCase(),
                            requestSequence: Number(payload?.requestSequence) || 0
                        });
                        return;
                    }

                    await handleAvailability(payload, reply, traceId);
                    return;
                }

                if (type === MESSAGE_TYPES.BOOK) {
                    await handleBooking(message, reply, traceId);
                    return;
                }

                if (type !== MESSAGE_TYPES.READY && type !== MESSAGE_TYPES.CONTEXT) {
                    console.warn("[calendario-2] Mensaje no soportado", {
                        traceId,
                        type
                    });
                }
            },

            onError: (error) => bridgeLogError(traceId, error)
        });

        if (!bridge) {
            throw new Error("No se pudo inicializar el bridge.");
        }
    } catch (error) {
        console.error("[calendario-2] Error de inicialización", {
            traceId,
            code: error?.code,
            message: error?.message
        });
    }
});
