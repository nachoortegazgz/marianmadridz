import {
    isActionableError,
    toPublicShape,
} from "backend/errors/actionableError";

const SAFE_ERROR_CODE = /^[A-Z][A-Z0-9_]{2,119}$/;

const PUBLIC_ERROR_GUIDANCE = Object.freeze({
    TPV_SPLIT_TENDER_UNSUPPORTED: Object.freeze({
        userMessage: "Esta versión admite un único medio de pago por venta.",
        remediation: ["Selecciona efectivo, tarjeta externa o Bizum para cubrir el total completo."],
    }),
    TPV_PAYMENT_METHOD_UNSUPPORTED: Object.freeze({
        userMessage: "El medio de pago seleccionado no está habilitado.",
        remediation: ["Utiliza efectivo, tarjeta con cobro externo confirmado o Bizum externo."],
    }),
    TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED: Object.freeze({
        userMessage: "Falta la referencia del cobro externo.",
        remediation: ["Introduce la referencia del datáfono o Bizum; no introduzcas datos de tarjeta."],
    }),
    TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED: Object.freeze({
        userMessage: "El cobro externo todavía no está confirmado.",
        remediation: ["Confirma solo cuando el datáfono o Bizum muestre la operación aprobada y completada."],
    }),
    TPV_EXTERNAL_PAYMENT_CHANGE_UNSUPPORTED: Object.freeze({
        userMessage: "No se admite cambio en pagos con tarjeta o Bizum.",
        remediation: ["El importe del cobro externo debe coincidir con el total de la venta."],
    }),
    TPV_REFUND_PAYMENT_METHOD_UNSUPPORTED: Object.freeze({
        userMessage: "Esta versión solo permite registrar devoluciones de ventas pagadas en efectivo.",
        remediation: ["Las devoluciones de tarjeta y Bizum deben realizarse fuera del TPV hasta que se integre su flujo específico."],
    }),
    TPV_REFUND_CASH_CONFIRMATION_REQUIRED: Object.freeze({
        userMessage: "Confirma la devolución solo después de entregar físicamente el efectivo al cliente.",
        remediation: ["Comprueba el importe y entrega el efectivo antes de confirmar la operación en el TPV."],
    }),
    TPV_WIX_REFUND_READBACK_PENDING: Object.freeze({
        userMessage: "Wix no ha confirmado todavía el registro de la devolución.",
        remediation: ["No repitas la entrega de efectivo. Consulta la operación y su traceId antes de reintentar."],
    }),
});

export function normalizeTpvError(
    error,
    fallbackCode = "TPV_OPERATION_FAILED"
) {
    if (isActionableError(error)) {
        return {
            ...toPublicShape(error),
            // technicalDetail may contain provider payloads or credentials.
            // Expose only the stable code; the backend trace retains diagnostics.
            technicalDetail: error.code,
            retryable: error.retryable === true,
        };
    }

    const message = typeof error?.message === "string" ? error.message.trim() : "";
    const messageIsCode = SAFE_ERROR_CODE.test(message);
    const candidateCode = typeof error === "string"
        ? (SAFE_ERROR_CODE.test(error.trim()) ? error.trim() : "")
        : error?.code || (messageIsCode ? message : "");
    const code = SAFE_ERROR_CODE.test(String(candidateCode || ""))
        ? String(candidateCode)
        : (SAFE_ERROR_CODE.test(String(fallbackCode || "")) ? fallbackCode : "TPV_OPERATION_FAILED");

    const guidance = PUBLIC_ERROR_GUIDANCE[code];
    return {
        code,
        userMessage: guidance?.userMessage || "No se pudo completar la operación TPV.",
        remediation: guidance?.remediation || [
            "Revisar el estado de la operación mediante su traceId.",
            "Comprobar la sesión, los permisos y la configuración requerida.",
            "Corregir la causa antes de reintentar.",
        ],
        // Never forward raw Error.message or provider details to the browser.
        technicalDetail: code,
        retryable: false,
    };
}

export function errorResult(
    error,
    fallbackCode,
    traceId,
    extra = {}
) {
    return {
        status: "ERROR",
        data: null,
        error: normalizeTpvError(error, fallbackCode),
        traceId,
        ...extra,
    };
}
