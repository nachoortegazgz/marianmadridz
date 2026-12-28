/* global BigInt */
/**
 * MODULE: public/mmUtils.js
 * VERSION: v5014-CLEAN
 * APIS: Intl.DateTimeFormat, crypto.randomUUID, Object.freeze.
 * DOC: https://developer.mozilla.org/es/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat
 *      https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID
 *
 * SSOT de constantes: backend/internalConfig.js (espejo frontend).
 * SSOT de protocolo: public/widgetBridge.js (reexportado, no redefinido).
 */
export {
    PROTOCOL_VERSION,
    MESSAGE_TYPES,
    PROTOCOL_URLS as URLS,
    PROTOCOL_UI as UI,
    WIDGET_ERROR_CODE
} from "public/widgetBridge";

/* --------------------------------------------------------------------------
 * Constantes espejo (frontend-safe) de backend/internalConfig.js
 * -------------------------------------------------------------------------- */
export const SITE = Object.freeze({
    TIMEZONE: "Europe/Madrid",
    CURRENCY: "EUR",
    DECIMALS: 2,
    LOCALE: "es-ES",
    COUNTRY: "ES"
});

export const CURRENCY_CONFIG = Object.freeze({
    MONEDA_VISUALIZACION: SITE.CURRENCY,
    DECIMALES: SITE.DECIMALS
});

// Public mirror of backend/internalConfig.SLOT_SEARCH. Frontend-safe
// module boundaries prevent importing backend config here; BUTIL-CONFIG-01
// locks the values together so the mirror cannot drift silently.
export const SLOT_SEARCH = Object.freeze({
    DIAS_LIMITE: 15,
    MINUTOS_TOLERANCIA: 120,
});

export const BOOKINGS_ADDON_CONFIG = Object.freeze({
    MAX_POR_RESERVA: 21
});

export const CHANNEL_TYPE = Object.freeze({
    ONLINE: "ONLINE",
    PRESENCIAL: "PRESENCIAL"
});

export const PAYMENT_METHOD = Object.freeze({
    EFECTIVO: "EFECTIVO",
    TARJETA: "TARJETA",
    BIZUM: "BIZUM",
    TRANSFERENCIA: "TRANSFERENCIA",
    WIX_PAYMENTS: "WIX_PAYMENTS",
});

/* --------------------------------------------------------------------------
 * Patrones y límites
 * -------------------------------------------------------------------------- */
const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_YMD_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_ISO_PATTERN = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})?$/;
const MAX_TEXT_LENGTH = 5000;
const MAX_ID_LENGTH = 200;
const MAX_GUID_LENGTH = 100;
const MAX_SLUG_LENGTH = 200;
const MAX_TRACE_PREFIX_LENGTH = 40;
const MAX_TRACE_ID_LENGTH = 120;
const DEFAULT_TIMEOUT_MS = 15000;
const MS_PER_MINUTE = 60000;
const SLOT_DURATION_TOLERANCE_MINUTES = 1;

/* --------------------------------------------------------------------------
 * Texto
 * -------------------------------------------------------------------------- */
export function _safeTrim(value, maxLength = MAX_TEXT_LENGTH) {
    if (value === null || value === undefined) return "";
    const limit = Math.max(1, Number(maxLength) || MAX_TEXT_LENGTH);
    return String(value).trim().slice(0, limit);
}

export function _cleanText(value, maxLength = MAX_TEXT_LENGTH) {
    return _safeTrim(value, maxLength).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

export function _normalizeIdPart(value, maxLength = MAX_ID_LENGTH) {
    return _cleanText(value, maxLength).replace(/[^a-zA-Z0-9._:-]/g, "_");
}

function _normalizeAscii(value) {
    return String(value != null ? value : "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function _safeSlugOrId(value) {
    const raw = _safeTrim(value, MAX_SLUG_LENGTH);
    if (!raw) return "";
    if (_looksLikeGuid(raw)) return raw.toLowerCase();
    const normalized = _normalizeAscii(raw);
    if (normalized.includes("/") || normalized.includes("\\")) return "";
    const slug = normalized.replace(/\s+/g, "-").toLowerCase();
    return /^[a-z0-9]+(?:[._:-]?[a-z0-9]+)*$/.test(slug) ? slug : "";
}

/**
 * Merge Wix location.query() with explicit URL search parameters.
 * URL parameters win so a Preview route slug cannot shadow serviceId/slug
 * passed by the service widget in the canonical booking URL.
 */
export function mergeLocationQuery(locationQuery, locationUrl) {
    const merged = locationQuery && typeof locationQuery === "object" && !Array.isArray(locationQuery)
        ? { ...locationQuery }
        : {};

    if (typeof locationUrl !== "string" || !locationUrl.trim()) {
        return merged;
    }

    const url = new URL(locationUrl);
    for (const key of ["serviceId", "slug", "addOnIds", "referral"]) {
        if (url.searchParams.has(key)) {
            merged[key] = url.searchParams.get(key);
        }
    }

    return merged;
}

/* --------------------------------------------------------------------------
 * Identificadores
 * -------------------------------------------------------------------------- */
export function _looksLikeGuid(value) {
    return GUID_PATTERN.test(_safeTrim(value, MAX_GUID_LENGTH));
}

export function cleanGuidList(value) {
    const source = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
    const guids = source
        .map((entry) => _safeTrim(getReferenceIdFromValue(entry), MAX_GUID_LENGTH))
        .filter(_looksLikeGuid);
    return Array.from(new Set(guids));
}

export function cleanGuidListByKey(value, key) {
    const cleanKey = _safeTrim(key, MAX_ID_LENGTH);
    if (!cleanKey) return [];
    const source = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
    const guids = source
        .map((entry) => {
            if (typeof entry === "string") return _safeTrim(entry, MAX_GUID_LENGTH);
            if (entry && typeof entry === "object") return _safeTrim(entry[cleanKey], MAX_GUID_LENGTH);
            return "";
        })
        .filter(_looksLikeGuid);
    return Array.from(new Set(guids));
}

function getReferenceIdFromValue(value) {
    if (!value) return "";
    if (typeof value === "string") return _safeTrim(value, MAX_ID_LENGTH);
    if (Array.isArray(value)) return value.length > 0 ? getReferenceIdFromValue(value[0]) : "";
    if (typeof value === "object") {
        return _safeTrim(value._id || value.id || value.referenceId || value.value, MAX_ID_LENGTH);
    }
    return "";
}

/* --------------------------------------------------------------------------
 * Números y dinero
 * -------------------------------------------------------------------------- */
const DECIMAL_NUMBER_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

/** Common strict numeric reader. Boundary adapters retain explicit legacy policies. */
export function parseFiniteNumber(value) {
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    if (typeof value !== "string" || value.trim() === "") return null;
    const clean = value.trim();
    if (!DECIMAL_NUMBER_PATTERN.test(clean)) return null;
    const parsed = Number(clean);
    return Number.isFinite(parsed) ? parsed : null;
}

export function toFiniteNumber(value, fallback = 0) {
    return parseFiniteNumber(value) ?? fallback;
}

/** Convert a decimal amount to safe integer minor units without EPSILON heuristics.
 * Numeric values may use their canonical JS exponent notation; string inputs must
 * follow parseFiniteNumber's strict decimal grammar. requireExact rejects fractions
 * smaller than the requested currency precision instead of rounding them.
 */
export function toMinorUnitsExact(value, decimals = CURRENCY_CONFIG.DECIMALES, requireExact = false) {
    const parsed = parseFiniteNumber(value);
    if (parsed === null || typeof decimals !== "number" ||
        !Number.isInteger(decimals) || decimals < 0 || decimals > 15 ||
        typeof requireExact !== "boolean") return null;

    const raw = typeof value === "number" ? value.toString() : value.trim();
    if (raw.length > 128) return null;
    const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d+))?$/i.exec(raw);
    if (!match) return null;

    const negative = match[1] === "-";
    const integerPart = match[2] || "0";
    const fractionPart = match[3] ?? match[4] ?? "";
    const exponent = Number(match[5] || 0);
    if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 100) return null;

    const digits = (integerPart + fractionPart).replace(/^0+(?=\d)/, "");
    const scale = fractionPart.length - exponent;
    const shift = scale - decimals;
    let magnitude = BigInt(digits || "0");
    if (shift <= 0) {
        magnitude *= 10n ** BigInt(-shift);
    } else {
        const divisor = 10n ** BigInt(shift);
        const quotient = magnitude / divisor;
        const remainder = magnitude % divisor;
        if (requireExact && remainder !== 0n) return null;
        const midpoint = remainder * 2n;
        const roundUp = !requireExact && (midpoint > divisor || (!negative && midpoint === divisor));
        magnitude = quotient + (roundUp ? 1n : 0n);
    }

    const signed = negative ? -magnitude : magnitude;
    if (signed > BigInt(Number.MAX_SAFE_INTEGER) || signed < BigInt(Number.MIN_SAFE_INTEGER)) return null;
    return Number(signed);
}

export function roundMoney(value, decimals = CURRENCY_CONFIG.DECIMALES) {
    if (typeof decimals !== "number" || !Number.isInteger(decimals) || decimals < 0 || decimals > 15) {
        const error = new TypeError("INVALID_MONEY_DECIMALS");
        error.code = "INVALID_MONEY_DECIMALS";
        throw error;
    }
    const minor = toMinorUnitsExact(value, decimals, false);
    if (minor === null) {
        const error = new TypeError("INVALID_MONEY_AMOUNT");
        error.code = "INVALID_MONEY_AMOUNT";
        throw error;
    }
    return minor / (10 ** decimals);
}


function numberOrZero(value, minimum = 0) {
    const parsed = parseFiniteNumber(value);
    const floor = parseFiniteNumber(minimum) ?? 0;
    return parsed !== null && parsed >= floor ? parsed : 0;
}

/**
 * Read an explicit, finite, non-negative duration in minutes.
 * Missing, blank, unsupported and invalid values are never coerced to zero.
 */
export function readNonNegativeMinutes(value) {
    if (
        value === null ||
        value === undefined ||
        (typeof value !== "number" && typeof value !== "string") ||
        (typeof value === "string" && value.trim() === "")
    ) {
        return null;
    }
    const minutes = parseFiniteNumber(value);
    return minutes !== null && minutes >= 0 ? minutes : null;
}

/**
 * Parse the catalog dual-service flag without inferring it from linkedPhases.
 * Boolean false is the explicit simple-service value; only true and "true"
 * enable dual service. Any other supplied representation is invalid.
 */
export function parseAllowCombine(value) {
    if (value === undefined || value === null) return false;
    if (value === true || value === "true") return true;
    if (value === false) return false;
    return null;
}

export function _roundMoney(value, decimals = CURRENCY_CONFIG.DECIMALES) {
    const parsed = parseFiniteNumber(value);
    if (parsed === null) {
        const error = new TypeError("INVALID_MONEY_AMOUNT");
        error.code = "INVALID_MONEY_AMOUNT";
        throw error;
    }
    const precision = typeof decimals === "number" ? parseFiniteNumber(decimals) : null;
    if (precision === null || !Number.isInteger(precision) || precision < 0 || precision > 15) {
        const error = new TypeError("INVALID_MONEY_DECIMALS");
        error.code = "INVALID_MONEY_DECIMALS";
        throw error;
    }
    // Preserve the established EUR-major-unit contract while using exact decimal rounding.
    return roundMoney(parsed, precision);
}


/* --------------------------------------------------------------------------
 * Fechas — Europe/Madrid
 * -------------------------------------------------------------------------- */
function formatMadridParts(date, options) {
    const dt = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(dt.getTime())) return null;
    return new Intl.DateTimeFormat("sv-SE", {
        timeZone: SITE.TIMEZONE,
        hourCycle: "h23",
        ...options
    })
        .formatToParts(dt)
        .reduce((result, part) => {
            result[part.type] = part.value;
            return result;
        }, {});
}

export function _normalizeLocalIsoStr(value) {
    const raw = _safeTrim(value, 80);
    if (!raw) return "";
    const normalized = raw.replace(/\s+/, "T");
    if (!LOCAL_ISO_PATTERN.test(normalized)) return "";
    const match = normalized.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})?$/i);
    if (!match || !isDateYmd(match[1])) return "";

    const hour = Number(match[2]);
    const minute = Number(match[3]);
    const second = Number(match[4] ?? 0);
    if (hour > 23 || minute > 59 || second > 59) return "";

    // Offset-free wall-clock strings are syntax only here. Parsing them with
    // new Date(string) would make acceptance depend on the host's local TZ/DST.
    if (hasExplicitOffset(normalized)) {
        const date = new Date(normalized);
        if (Number.isNaN(date.getTime())) return "";
    }
    return normalized;
}

function hasExplicitOffset(value) {
    return /(?:Z|[+-]\d{2}:\d{2})$/i.test(_safeTrim(value, 80));
}

export function getUtcDateFromMadridLocal(value, options = {}) {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
    const raw = _normalizeLocalIsoStr(value);
    if (!raw) return null;
    // A trailing Z is an absolute UTC instant (used by native Wix Bookings
    // timestamps), not a claim that the wall-clock fields are Madrid local time.
    if (/Z$/i.test(raw)) {
        if (options?.rejectUtcZ === true) return null;
        const utc = new Date(raw);
        return Number.isNaN(utc.getTime()) ? null : utc;
    }
    if (hasExplicitOffset(raw)) {
        const explicit = new Date(raw);
        if (Number.isNaN(explicit.getTime())) return null;
        const localText = raw.replace(/(?:Z|[+-]\d{2}:\d{2})$/i, "");
        const target = (localText.length === 16 ? `${localText}:00` : localText).slice(0, 19);
        const parts = formatMadridParts(explicit, {
            year: "numeric", month: "2-digit", day: "2-digit",
            hour: "2-digit", minute: "2-digit", second: "2-digit"
        });
        const actualLocal = parts
            ? `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`
            : "";
        // A numeric offset may disambiguate the autumn overlap, but must
        // represent the same wall-clock time in the business timezone.
        return actualLocal === target ? explicit : null;
    }
    const wallClock = raw.length === 16 ? `${raw}:00` : raw;
    const wallClockSeconds = wallClock.replace(/\.\d{1,3}$/, "");
    const naive = new Date(`${wallClock}Z`);
    if (Number.isNaN(naive.getTime())) return null;

    // A wall-clock value must map to exactly one instant in Europe/Madrid.
    // Zero candidates means a spring DST gap; two candidates means an autumn fold.
    const offsets = new Set([
        madridOffsetMinutes(new Date(naive.getTime() - 12 * 60 * 60 * 1000)),
        madridOffsetMinutes(new Date(naive.getTime() + 12 * 60 * 60 * 1000)),
    ]);
    const candidates = Array.from(offsets)
        .map((offset) => new Date(naive.getTime() - offset * MS_PER_MINUTE))
        .filter((candidate) => getMadridLocalStringNoZ(candidate) === wallClockSeconds);
    return candidates.length === 1 ? candidates[0] : null;
}

function parseDate(value) {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
    const raw = _normalizeLocalIsoStr(value);
    if (!raw) return null;
    return getUtcDateFromMadridLocal(raw);
}

export function _toDateSafe(value) {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    return parseDate(value);
}

export function _readDate(value) {
    const clean = _safeTrim(value, 40);
    if (DATE_YMD_PATTERN.test(clean)) return isDateYmd(clean) ? clean : null;
    const date = _toDateSafe(value);
    if (!date) return null;
    return getMadridDateYmd(date);
}

export function isDateYmd(value) {
    const clean = _safeTrim(value, 10);
    if (!DATE_YMD_PATTERN.test(clean)) return false;
    const parts = clean.split("-").map(Number);
    const year = parts[0], month = parts[1], day = parts[2];
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function getMadridLocalStringNoZ(value) {
    const parts = formatMadridParts(value, {
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit"
    });
    if (!parts) return "";
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

export function getMadridDateYmd(date = new Date()) {
    const parts = formatMadridParts(date, { year: "numeric", month: "2-digit", day: "2-digit" });
    if (!parts) return "";
    return `${parts.year}-${parts.month}-${parts.day}`;
}

export function madridOffsetMinutes(date = new Date()) {
    const source = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(source.getTime())) return 0;
    const parts = formatMadridParts(source, {
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit"
    });
    if (!parts) return 0;
    const madridAsUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
    return Math.round((madridAsUtc - source.getTime()) / MS_PER_MINUTE);
}

export function toUtcRange(startLocal, endLocal) {
    const startUtc = getUtcDateFromMadridLocal(startLocal);
    const endUtc = getUtcDateFromMadridLocal(endLocal);
    if (!startUtc || !endUtc || endUtc <= startUtc) return null;
    return Object.freeze({ startUtc, endUtc });
}


/* --------------------------------------------------------------------------
 * Duraciones y slots
 * -------------------------------------------------------------------------- */
export function readDurationRange(item = {}) {
    const constraints = item.availabilityConstraints || item.data?.availabilityConstraints || item.fields?.availabilityConstraints;
    const range = constraints?.durationRange || item.durationRange || item.data?.durationRange || item.fields?.durationRange;
    if (!range || typeof range !== "object") return null;
    const min = numberOrZero(range.minDuration ?? range.min);
    const rawMax = numberOrZero(range.maxDuration ?? range.max);
    const max = rawMax > 0 ? rawMax : Infinity;
    if (min <= 0 && max === Infinity) return null;
    if (max !== Infinity && max <= min) return null;
    return Object.freeze({ min, max });
}

export function resolveExpectedSlotMinutes(serviceConfig = {}) {
    if (serviceConfig.allowCombine === true) return numberOrZero(serviceConfig.phase1Duration);
    return numberOrZero(serviceConfig.phase1Duration || serviceConfig.totalDuration || serviceConfig.metadata?.timing?.estimatedTotal);
}

export function computeTotalDuration(serviceConfig = {}) {
    const allowCombine = parseAllowCombine(serviceConfig.allowCombine);
    const phase1 = readNonNegativeMinutes(serviceConfig.phase1Duration);
    if (allowCombine === null || phase1 === null) return null;
    if (!allowCombine) return phase1;

    const exposure = readNonNegativeMinutes(serviceConfig.exposureDuration);
    const phase2 = readNonNegativeMinutes(serviceConfig.phase2Duration);
    const total = readNonNegativeMinutes(serviceConfig.totalDuration);
    if (exposure === null || phase2 === null || total === null) return null;

    const expectedTotal = phase1 + exposure + phase2;
    return total === expectedTotal ? expectedTotal : null;
}

export function validateSlotDuration({ serviceConfig = {}, startLocal, endLocal } = {}) {
    const base = Object.freeze({ ok: true, code: null, actualMinutes: 0, expectedMinutes: null, min: null, max: null });
    const range = toUtcRange(startLocal, endLocal);
    if (!range) return { ...base, ok: false, code: "INVALID_SLOT_RANGE" };
    const actualMinutes = Math.round((range.endUtc.getTime() - range.startUtc.getTime()) / MS_PER_MINUTE);
    const result = { ...base, actualMinutes };
    const limits = readDurationRange(serviceConfig);
    if (limits) {
        result.min = limits.min;
        result.max = limits.max === Infinity ? null : limits.max;
        if (actualMinutes < limits.min || (limits.max !== Infinity && actualMinutes > limits.max)) {
            return { ...result, ok: false, code: "SLOT_DURATION_OUT_OF_RANGE" };
        }
        return result;
    }
    const expected = resolveExpectedSlotMinutes(serviceConfig);
    if (expected > 0) {
        result.expectedMinutes = expected;
        if (Math.abs(actualMinutes - expected) > SLOT_DURATION_TOLERANCE_MINUTES) {
            return { ...result, ok: false, code: "SLOT_DURATION_MISMATCH" };
        }
    }
    return result;
}

/* --------------------------------------------------------------------------
 * Objetos
 * -------------------------------------------------------------------------- */
export function _cloneDeep(value) {
    if (value === null || typeof value !== "object") return value;
    if (value instanceof Date) return new Date(value.getTime());
    if (Array.isArray(value)) return value.map(_cloneDeep);
    return Object.entries(value).reduce((result, [key, child]) => {
        Object.defineProperty(result, key, {
            value: _cloneDeep(child),
            enumerable: true,
            configurable: true,
            writable: true,
        });
        return result;
    }, {});
}

export function _stableSerialize(value) {
    if (value === null || value === undefined) return String(value);
    if (Array.isArray(value)) return `[${value.map(_stableSerialize).join(",")}]`;
    if (value instanceof Date) return `"${value.toISOString()}"`;
    if (typeof value === "object") {
        return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${_stableSerialize(value[key])}`).join(",")}}`;
    }
    return JSON.stringify(value);
}

/* --------------------------------------------------------------------------
 * Trazabilidad
 * -------------------------------------------------------------------------- */
export function _generateUUID() {
    const globalCrypto = typeof crypto !== "undefined" ? crypto : undefined;
    if (globalCrypto && typeof globalCrypto.randomUUID === "function") {
        try { return globalCrypto.randomUUID(); } catch (_) { /* fallback */ }
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
        const random = (Math.random() * 16) | 0;
        const value = character === "x" ? random : (random & 0x3) | 0x8;
        return value.toString(16);
    });
}

export function makeTraceId(prefix = "trace") {
    const safePrefix = _normalizeIdPart(prefix, MAX_TRACE_PREFIX_LENGTH) || "trace";
    return `${safePrefix}-${Date.now().toString(36)}-${_generateUUID()}`.slice(0, MAX_TRACE_ID_LENGTH);
}

export function _hashKey(value) {
    const stringValue = String(value ?? "");
    let hash1 = 0xdeadbeef ^ stringValue.length;
    let hash2 = 0x41c6ce57 ^ stringValue.length;
    for (let index = 0; index < stringValue.length; index += 1) {
        const character = stringValue.charCodeAt(index);
        hash1 = Math.imul(hash1 ^ character, 2654435761);
        hash2 = Math.imul(hash2 ^ character, 1597334677);
    }
    hash1 = Math.imul(hash1 ^ (hash1 >>> 16), 2246822507) ^ Math.imul(hash2 ^ (hash2 >>> 13), 3266489909);
    hash2 = Math.imul(hash2 ^ (hash2 >>> 16), 2246822507) ^ Math.imul(hash1 ^ (hash1 >>> 13), 3266489909);
    return (hash2 >>> 0).toString(16).padStart(8, "0") + (hash1 >>> 0).toString(16).padStart(8, "0");
}

/* --------------------------------------------------------------------------
 * Mensajería de widget (helpers compartidos por pages)
 * -------------------------------------------------------------------------- */
export function _getMessageType(message) {
    if (!message || typeof message !== "object") return "";
    return String(message.type || "").trim().toUpperCase();
}

export function _getPayload(message) {
    if (message && message.payload && typeof message.payload === "object" && !Array.isArray(message.payload)) {
        return message.payload;
    }
    return {};
}

/* --------------------------------------------------------------------------
 * Enmascarado de PII
 * -------------------------------------------------------------------------- */
export function _maskEmail(value) {
    const email = _safeTrim(value, 254);
    const at = email.indexOf("@");
    if (at <= 1) return "[REDACTED_EMAIL]";
    return `${email[0]}***${email.slice(at - 1)}`;
}

export function _maskPhone(value) {
    const phone = _safeTrim(value, 40);
    return phone.length > 4 ? `***${phone.slice(-4)}` : "[REDACTED_PHONE]";
}

export function _maskName(value) {
    const name = _safeTrim(value, 120);
    return name ? `${name[0]}***` : "[REDACTED_NAME]";
}

/* --------------------------------------------------------------------------
 * Asincronía
 * -------------------------------------------------------------------------- */
export function withTimeout(promiseOrFactory, timeoutMs, label = "OPERATION_TIMEOUT") {
    const factory = typeof promiseOrFactory === "function" ? promiseOrFactory : () => promiseOrFactory;
    const timeout = Math.max(1, toFiniteNumber(timeoutMs, DEFAULT_TIMEOUT_MS));
    return new Promise((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            const error = new Error(label);
            error.code = "TIMEOUT";
            error.outcomeUnknown = true;
            error.operationMayContinue = true;
            error.retryable = false;
            reject(error);
        }, timeout);
        Promise.resolve().then(factory).then((value) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(value);
        }).catch((error) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(error);
        });
    });
}

export async function _executeWithRetry(fn, maxRetries = 2, delayMs = 300, isRetryable = null) {
    const retries = Math.max(0, toFiniteNumber(maxRetries, 0));
    const baseDelay = Math.max(0, toFiniteNumber(delayMs, 0));
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
        try { return await fn(); } catch (error) {
            lastError = error;
            const retryable = error?.code !== "TIMEOUT" &&
                typeof isRetryable === "function" &&
                isRetryable(error) === true;
            if (!retryable || attempt >= retries) break;
            await new Promise((resolve) => { setTimeout(resolve, baseDelay * 2 ** attempt); });
        }
    }
    throw lastError;
}