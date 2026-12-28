// Public response envelopes and safe error serialization.

import { _safeTrim } from "public/mmUtils";
import { toPublicShape } from "backend/errors/actionableError";

// =============================================================================
// BLOQUE 1 - CONSTANTES
// =============================================================================

const MAX_ERROR_MESSAGE_LENGTH = 500;
const DEFAULT_ERROR_CODE = "INTERNAL_ERROR";
const DEFAULT_ERROR_MESSAGE = "Error interno";
const UNKNOWN_ERROR_CODE = "UNKNOWN_ERROR";
const PUBLIC_ERROR_MESSAGES = Object.freeze({
    INTERNAL_ERROR: "Error interno. Inténtalo más tarde.",
    UNKNOWN_ERROR: "Error interno. Inténtalo más tarde.",
    INVALID_PAYLOAD: "Los datos enviados no son válidos.",
    INVALID_AMOUNT: "El importe debe ser positivo y válido.",
    AUTH_REQUIRED: "Debes iniciar sesión para continuar.",
    ACCESS_DENIED: "No tienes permisos para realizar esta acción.",
    FORBIDDEN: "No tienes permisos para realizar esta acción.",
    UNAUTHORIZED: "Debes iniciar sesión para continuar.",
    RATE_LIMITED: "Has realizado demasiadas solicitudes. Inténtalo más tarde.",
    TOKEN_BUSY: "La operación está en curso. Espera un momento e inténtalo de nuevo.",
    FISCAL_SIGN_FAIL: "No se pudo completar la validación fiscal.",
    FISCAL_VIOLATION: "La operación no cumple las reglas fiscales.",
    BOOKING_CREATION_FAILED: "No se pudo completar la reserva. Inténtalo de nuevo.",
    BOOKING_STATUS_UNCERTAIN: "El resultado de la reserva es incierto. Comprueba la agenda antes de reintentar.",
    CHECKOUT_FAILED: "No se pudo iniciar el pago. Inténtalo de nuevo.",
    INVALID_EMPLOYEE: "El profesional seleccionado no está disponible.",
    INVALID_CLOCK_TYPE: "El tipo de fichaje no es válido.",
    SLOT_UNAVAILABLE: "La franja seleccionada ya no está disponible.",
    STAFF_UNAVAILABLE: "El profesional no está disponible en esa franja.",
    STAFF_NOT_AVAILABLE: "No hay profesionales disponibles para ese horario.",
    SERVICE_NOT_FOUND: "El servicio seleccionado no está disponible.",
    SERVICE_CONFIG_MISSING: "La configuración del servicio no está disponible. Contacta con el centro.",
    SERVICE_NOT_AVAILABLE: "El servicio seleccionado no está disponible para reserva.",
    SERVICE_LOOKUP_AMBIGUOUS: "No se pudo identificar el servicio de forma inequívoca.",
    SERVICE_LINK_CYCLE: "La configuración del servicio no es válida.",
    INVALID_SERVICE_LOOKUP: "El servicio solicitado no es válido.",
    LOCATION_MISMATCH: "La ubicación seleccionada no coincide con el servicio.",
    INVALID_EXPOSURE_DURATION: "La duración de exposición del servicio no es válida.",
    INVALID_ALLOW_COMBINE: "La configuración de combinación del servicio no es válida.",
    INVALID_SERVICE_DURATION: "La duración del servicio no es válida.",
    INVALID_LINKED_PHASES: "La configuración de las fases del servicio no es válida.",
    SERVICE_LOOKUP_FAILED: "No se pudo consultar el servicio. Inténtalo más tarde.",
    SERVICE_RESOLVE_FAILED: "No se pudo identificar el servicio. Inténtalo más tarde.",
    STAFF_RESOLVE_FAILED: "No se pudo asignar el profesional. Inténtalo más tarde.",
    INVALIDATE_FAILED: "No se pudo actualizar la disponibilidad. Inténtalo más tarde.",
    DAYS_QUERY_FAILED: "No se pudo consultar la disponibilidad. Inténtalo más tarde.",
    DUAL_SLOTS_FAILED: "No se pudieron consultar los horarios. Inténtalo más tarde.",
    SLOTS_QUERY_FAILED: "No se pudieron consultar los horarios. Inténtalo más tarde.",
    LOCK_KEY_OR_OWNER_INVALID: "No se pudo validar la operación. Inténtalo de nuevo.",
    LOCK_HELD_BY_ANOTHER_OWNER: "La operación está en curso. Inténtalo más tarde.",
    LOCK_EXPIRED_PENDING_CLEANUP: "La operación está pendiente de recuperación. No la repitas todavía.",
    LOCK_RENEWAL_FAILED: "No se pudo mantener la operación activa. Comprueba el estado antes de reintentar.",
    LOCK_RACE: "La operación está siendo procesada. Actualiza el estado antes de reintentar.",
    LOCK_OWNERSHIP_CHANGED: "La operación cambió de estado. Actualiza y vuelve a intentarlo.",
    LOCK_RELEASE_FAILED: "La operación requiere revisión. No repitas el cobro ni la reserva.",
    LOCK_CONFLICT: "La operación está en curso. Inténtalo más tarde.",
    TRANSACTION_TIMEOUT: "La operación está tardando más de lo esperado. Comprueba su estado antes de reintentar.",
    TRANSACTION_NOT_INITIALIZED: "No se pudo iniciar la operación.",
    TRANSACTION_WRITE_CONFLICT: "La operación está siendo procesada. Actualiza el estado antes de reintentar.",
    PAIR_TOKEN_PAYLOAD_MISMATCH: "Los datos de la reserva no coinciden. Actualiza la página e inténtalo de nuevo.",
    TRANSACTION_PREVIOUSLY_FAILED: "La operación anterior no se completó. Comprueba el estado antes de reintentar.",
    TRANSACTION_REPAIR_REQUIRED: "La operación requiere revisión. No repitas el cobro ni la reserva.",
    INVALID_SLOT_RECHECK: "El horario seleccionado ya no está disponible.",
    DATABASE_ERROR: "No se pudo completar la operación. Inténtalo más tarde.",
    INVALID_DATES: "La fecha u hora seleccionada no es válida.",
    CONFIRM_PAY_FAIL: "No se pudo confirmar el pago. Comprueba el estado antes de reintentar.",
    TAX_SUMMARY_FAIL: "No se pudo consultar el resumen fiscal. Inténtalo más tarde.",
    LIBRO_REGISTRO_FAIL: "No se pudo consultar el libro de facturas. Inténtalo más tarde.",
    LIBRO_REGISTRO_CSV_FAIL: "No se pudo generar el libro de facturas. Inténtalo más tarde.",
    C3_EXPORT_PREPARATION_FAILED: "No se pudo preparar la exportación. Inténtalo más tarde.",
    C3_OUTBOX_READ_FAILED: "No se pudo consultar la cola de integración. Inténtalo más tarde.",
    C3_DELIVERY_RATE_LIMITED: "Has realizado demasiados intentos. Espera antes de volver a intentarlo.",
    C3_OUTBOX_RATE_LIMITED: "Has realizado demasiadas consultas. Espera antes de volver a intentarlo.",
    STAFF_ACCESS_CHECK_FAILED: "No se pudo verificar el acceso.",
    SEC_STAFF_FAIL: "No se pudo verificar el acceso.",
    MEMBER_IDENTITY_PROVIDER_UNAVAILABLE: "No se pudo verificar la identidad en este momento.",
    MEMBER_IDENTITY_RESPONSE_INVALID: "No se pudo verificar la identidad.",
    STAFF_COLLABORATOR_REQUIRED: "Acceso reservado a colaboradores autorizados.",
    STAFF_IDENTITY_UNAVAILABLE: "No se pudo verificar la identidad del colaborador.",
    CLOCK_REGISTER_FAILED: "No se pudo registrar el fichaje.",
    CLOCK_ADJUST_FAILED: "No se pudo registrar el ajuste de jornada.",
    SCHEMA_VIOLATION: "Los datos enviados no cumplen el esquema requerido.",
    NOT_STAFF: "El usuario no tiene una ficha de colaborador activa.",
    INVALID_MONTH_KEY: "El mes solicitado no es válido.",
    INTERNAL: "No se pudo completar la operación.",
});

const PROVIDER_ERROR_CODE = /^(?:WDE\d{4}|WD_[A-Z0-9_]+|WIX_[A-Z0-9_]+)$/i;

// Internal helpers.

function _cloneMeta(value) {
    if (!value || typeof value !== "object" || value instanceof Date) return {};

    const ancestors = new WeakMap();
    const cloneValue = (current) => {
        if (current === null) return null;
        if (typeof current === "bigint") return current.toString();
        if (typeof current === "number") return Number.isFinite(current) ? current : null;
        if (typeof current === "function" || typeof current === "symbol") return undefined;
        if (typeof current !== "object") return current;
        if (current instanceof Date) {
            return Number.isNaN(current.getTime()) ? null : current.toISOString();
        }
        if (ancestors.has(current)) return "[Circular]";

        ancestors.set(current, true);
        let cloned;
        if (Array.isArray(current)) {
            cloned = current.map((entry) => cloneValue(entry));
        } else {
            cloned = {};
            for (const [key, entry] of Object.entries(current)) {
                if (key === "__proto__" || key === "constructor" || key === "prototype") {
                    continue;
                }
                const safeValue = cloneValue(entry);
                if (safeValue !== undefined) cloned[key] = safeValue;
            }
        }
        ancestors.delete(current);
        return cloned;
    };

    try {
        return cloneValue(value);
    } catch {
        return { details: "Metadata could not be cloned safely." };
    }
}

function _normalizeMessageText(value) {
    if (value instanceof Error) {
        return typeof value.message === "string" && value.message.trim()
            ? value.message
            : DEFAULT_ERROR_MESSAGE;
    }
    if (typeof value === "string") return value;
    if (value && typeof value === "object") {
        for (const key of ["message", "error", "reason"]) {
            if (typeof value[key] === "string" && value[key].trim()) {
                return value[key];
            }
        }
        return DEFAULT_ERROR_MESSAGE;
    }
    if (value === null || value === undefined) return DEFAULT_ERROR_MESSAGE;
    return String(value);
}

function _truncateMessage(value) {
    const rawMessage = _normalizeMessageText(value);
    const safeMessage = _safeTrim(rawMessage);

    if (safeMessage.length <= MAX_ERROR_MESSAGE_LENGTH) {
        return safeMessage;
    }

    return `${safeMessage.slice(0, MAX_ERROR_MESSAGE_LENGTH)}...`;
}

function _extractErrorValues(code, message) {
    if (code instanceof Error || (code && typeof code === "object")) {
        return _toPublicError(code, DEFAULT_ERROR_CODE, DEFAULT_ERROR_MESSAGE);
    }

    if (typeof message === "object" && message !== null) {
        return _toPublicError(message, code || DEFAULT_ERROR_CODE, DEFAULT_ERROR_MESSAGE);
    }

    if (typeof code === "string" && (message === undefined || message === null)) {
        return {
            code: UNKNOWN_ERROR_CODE,
            message: DEFAULT_ERROR_MESSAGE,
        };
    }

    if (typeof code === "string" && typeof message === "string") {
        // Explicit string pairs are authored public copy. Error objects must
        // pass through _toPublicError so provider messages are never trusted.
        return { code, message };
    }

    return {
        code: DEFAULT_ERROR_CODE,
        message: DEFAULT_ERROR_MESSAGE,
    };
}


export function successResponse(data = null, metaExtra = {}) {
    const extra = _cloneMeta(metaExtra);

    return {
        status: "SUCCESS",
        meta: {
            timestamp: new Date().toISOString(),
            ...extra,
        },
        data,
        error: null,
    };
}

export function errorResponse(
    code = DEFAULT_ERROR_CODE,
    message = DEFAULT_ERROR_MESSAGE,
    metaExtra = {}
) {
    const extracted = _extractErrorValues(code, message);
    const safeMessage =
        _truncateMessage(extracted.message) || DEFAULT_ERROR_MESSAGE;

    const extra = _cloneMeta(metaExtra);

    return {
        status: "ERROR",
        meta: {
            timestamp: new Date().toISOString(),
            ...extra,
        },
        data: null,
        error: {
            code: String(extracted.code || DEFAULT_ERROR_CODE),
            message: safeMessage,
        },
    };
}


export function _toPublicError(
    err,
    fallbackCode = DEFAULT_ERROR_CODE,
    fallbackMessage = DEFAULT_ERROR_MESSAGE
) {
    const actionable = toPublicShape(err);
    if (actionable) {
        return {
            code: String(actionable.code || fallbackCode),
            message: _truncateMessage(actionable.userMessage) || fallbackMessage,
        };
    }

    const candidateCode = String(err?.code || err?.errorCode || "").trim();
    const usableCode = candidateCode &&
        /^[A-Z][A-Z0-9_]{1,63}$/.test(candidateCode) &&
        !PROVIDER_ERROR_CODE.test(candidateCode);
    const code = usableCode ? candidateCode : fallbackCode;
    const message = PUBLIC_ERROR_MESSAGES[code] || fallbackMessage;

    return {
        code: String(code || DEFAULT_ERROR_CODE),
        message: _truncateMessage(message) || DEFAULT_ERROR_MESSAGE,
    };
}

