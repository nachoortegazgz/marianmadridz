/**
 * TPV page controller — HTML Component bridge to canonical operational WebMethods.
 * Business validation and persistence rules remain in backend.
 * Commercial sale persistence and cash-session state are independent of fiscal-ledger availability.
 * Cash requires physical receipt; card/Bizum require an external reference and explicit operator confirmation.
 * HTML Component contract: MM_READY/MM_CONTEXT and request/response pairs.
 */
import { createWidgetBridge, MESSAGE_TYPES, PROTOCOL_UI, PROTOCOL_VERSION } from "public/widgetBridge";
import { toMinorUnitsExact } from "public/mmUtils";
import { obtenerEstadoCaja, abrirSesionCaja, reconciliarCajaLegacy } from "backend/tpv/tpvCaja.web";
import {
    validarVentaBorrador,
    registrarVenta,
    registrarCobroVentaPendiente,
    cancelarVentaPendienteTPV,
    obtenerEstadoVentaTPV,
} from "backend/tpv/tpvVentas.web";
import { registrarMovimientoCaja } from "backend/tpv/tpvMovimientos.web";
import { exportarMovimientosCaja, exportarAuditoriaTPV } from "backend/tpv/tpvExport.web";
import { obtenerResumenCaja, generarTicketX, generarCierreZ } from "backend/tpv/tpvCierres.web";
import { obtenerAuditoriaTPV as obtenerAuditoriaTPVLista } from "backend/tpv/tpvAuditoria.web";
import { obtenerServicios, obtenerProductos, obtenerVariantesProducto, buscarClientesTPV } from "backend/tpv/tpvCatalogo.web";
import { obtenerConfiguracionTPV } from "backend/tpv/tpvUtils.web";
import { createQaE2eAnnotation } from "backend/qaE2eAnnotations.web";
import { obtenerOpcionesDevolucionTPV, calcularDevolucionTPV, solicitarDevolucionTPV } from "backend/tpv/tpvRefunds.web";

const REQUEST_TYPES = Object.freeze([
    "CASHIER_STATE",
    "SESSION_RECONCILE",
    "SESSION_OPEN",
    "CATALOG_SERVICES",
    "CATALOG_PRODUCTS",
    "CATALOG_VARIANTS",
    "CUSTOMERS_SEARCH",
    "SALE_VALIDATE",
    "SALE_REGISTER",
    "SALE_READBACK",
    "SALE_COLLECT_PAYMENT",
    "SALE_CANCEL_PENDING",
    "CASH_MOVEMENT",
    "REFUND",
    "REFUND_OPTIONS",
    "REFUND_CALCULATE",
    "TICKET_X",
    "TICKET_Z",
    "SESSION_SUMMARY",
    "AUDIT_LIST",
    "CASH_MOVEMENTS_EXPORT",
    "AUDIT_EXPORT",
    "QA_ANNOTATION_CREATE",
]);
const activeBridges = new WeakMap();
const CONTROLLER_BUILD = "TPV_BRIDGE_SESSION_OPEN_BOOTSTRAP_2026-12-06";
const MAX_KEY_LEN = 120;

function optionalString(value, maxLength = MAX_KEY_LEN) {
    if (value === null || value === undefined || value === "") return null;
    const result = String(value).trim();
    if (!result) return null;
    if (result.length > maxLength) throw new Error("TPV_VALUE_TOO_LONG");
    return result;
}

function boundedInteger(value, field, min, max) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < min || number > max) {
        throw new Error("TPV_INVALID_" + field);
    }
    return number;
}

function normalizeSalePayments(value) {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) throw new Error("TPV_INVALID_PAYMENT");
    if (value.length > 1) throw new Error("TPV_PAYMENT_BATCH_UNSUPPORTED");
    return value.map((payment) => {
        const medioPago = optionalString(payment?.method, 32)?.toUpperCase();
        if (!["EFECTIVO", "TARJETA", "BIZUM"].includes(medioPago)) {
            throw new Error("TPV_PAYMENT_METHOD_UNSUPPORTED");
        }
        const importe = numeric(payment?.amount, "PAYMENT_AMOUNT", { allowZero: false });
        const importeCambio = numeric(payment?.change ?? 0, "PAYMENT_CHANGE");
        if (importeCambio > importe) throw new Error("TPV_INVALID_PAYMENT_CHANGE");
        if (medioPago === "EFECTIVO") return { medioPago, importe, importeCambio };
        const externalReference = optionalString(payment?.externalReference, 100);
        if (!externalReference || externalReference.length < 4) {
            throw new Error("TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED");
        }
        if (payment?.externalPaymentConfirmed !== true) {
            throw new Error("TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED");
        }
        if (importeCambio !== 0) throw new Error("TPV_EXTERNAL_PAYMENT_CHANGE_UNSUPPORTED");
        return {
            medioPago,
            importe,
            importeCambio: 0,
            externalReference,
            externalPaymentConfirmed: true,
        };
    });
}

function normalizeRefundLineItems(value) {
    if (!Array.isArray(value) || value.length === 0 || value.length > 300) {
        throw new Error("TPV_REFUND_LINE_ITEMS_INVALID");
    }
    const seen = new Set();
    return value.map((entry) => {
        const lineItemId = optionalString(entry?.lineItemId, 64);
        const quantity = Number(entry?.quantity);
        if (!lineItemId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lineItemId) ||
            !Number.isSafeInteger(quantity) || quantity < 1 || seen.has(lineItemId)) {
            throw new Error("TPV_REFUND_LINE_ITEMS_INVALID");
        }
        seen.add(lineItemId);
        return { lineItemId, quantity };
    });
}

function envelope(result) {
    if (
        result &&
        ["SUCCESS", "PENDING", "ERROR"].includes(result.status) &&
        Object.prototype.hasOwnProperty.call(result, "data") &&
        Object.prototype.hasOwnProperty.call(result, "error")
    ) {
        return result;
    }

    return {
        status: "SUCCESS",
        data: result ?? null,
        error: null,
    };
}

const SIMPLE_VALIDATION_ERROR = Object.freeze({
    message: "Los datos de la operación no son válidos o la caja no está en el estado requerido.",
    solution: "Corrige los datos, comprueba el estado de la sesión y vuelve a intentarlo. No se ha detectado un resultado de pago incierto.",
    recoverable: true,
    retryable: false,
    requiresReconciliation: false,
});

const ERROR_CATALOG = Object.freeze({
    TPV_LEDGER_SEQUENCE_IN_PROGRESS: Object.freeze({
        message: "El libro físico de caja está procesando otra operación.",
        solution: "Espera a que termine y reintenta una sola vez con la misma clave idempotente.",
        recoverable: true,
        retryable: true,
        requiresReconciliation: false,
    }),
    TPV_LEDGER_SEQUENCE_LOCK_RELEASE_FAILED: Object.freeze({
        message: "No se pudo confirmar la liberación del bloqueo del libro de caja.",
        solution: "No repitas la operación a ciegas; comprueba el ledger y el traceId.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_LEDGER_SEQUENCE_OPERATION_AND_LOCK_RELEASE_FAILED: Object.freeze({
        message: "La operación del libro de caja terminó con un error de persistencia o bloqueo.",
        solution: "Reconcilia la clave idempotente, la secuencia física y la proyección antes de reintentar.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_CASH_REGISTER_LOCK_RELEASE_FAILED: Object.freeze({
        message: "No se pudo confirmar la liberación del bloqueo de la proyección de CajaActual.",
        solution: "No repitas la operación a ciegas. Comprueba CajaActual y ControlOperativo mediante su traceId antes de reintentar.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_CASH_REGISTER_OPERATION_AND_LOCK_RELEASE_FAILED: Object.freeze({
        message: "La operación de CajaActual falló y tampoco se pudo confirmar la liberación del bloqueo.",
        solution: "Comprueba la causa original, CajaActual y el bloqueo asociado al traceId antes de reintentar.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_VALUE_TOO_LONG: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_LINE_TYPE: SIMPLE_VALIDATION_ERROR,
    TPV_CATALOG_ITEM_ID_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_TAX_CATALOG_APP_NOT_ALLOWED: SIMPLE_VALIDATION_ERROR,
    TPV_CATALOG_CURRENCY_MISMATCH: SIMPLE_VALIDATION_ERROR,
    TPV_TAX_SETTINGS_UNAVAILABLE: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_LINE_AMOUNT: SIMPLE_VALIDATION_ERROR,
    TPV_DISCOUNT_NOT_CONFIGURED: SIMPLE_VALIDATION_ERROR,
    TPV_LINE_SUBTOTAL_REQUIRED_FOR_TAX_INCLUDED: SIMPLE_VALIDATION_ERROR,
    TPV_LINE_TOTAL_MISMATCH: SIMPLE_VALIDATION_ERROR,
    TPV_LINE_SUBTOTAL_MISMATCH: SIMPLE_VALIDATION_ERROR,
    TPV_VARIANT_ONLY_FOR_PRODUCTS: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_VARIANT_ID: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_CONCEPT: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_PAYMENTS: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_PAYMENT_METHOD: SIMPLE_VALIDATION_ERROR,
    TPV_CHANGE_REQUIRES_CASH: SIMPLE_VALIDATION_ERROR,
    TPV_CHANGE_EXCEEDS_CASH_RECEIVED: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_APPLIED_PAYMENT_AMOUNT: SIMPLE_VALIDATION_ERROR,
    TPV_OVERPAYMENT: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_SALE: SIMPLE_VALIDATION_ERROR,
    TPV_SALE_SUBTOTAL_MISMATCH: SIMPLE_VALIDATION_ERROR,
    TPV_SALE_TAX_MISMATCH: SIMPLE_VALIDATION_ERROR,
    TPV_SALE_TOTAL_MISMATCH: SIMPLE_VALIDATION_ERROR,
    TPV_SESSION_PREVIEW_REQUIRED: SIMPLE_VALIDATION_ERROR,
    TPV_SESSION_PREVIEW_STALE: SIMPLE_VALIDATION_ERROR,
    TPV_PREVIOUS_SESSION_NOT_CLOSED: SIMPLE_VALIDATION_ERROR,
    TPV_SESSION_ALREADY_CLOSED_TODAY: SIMPLE_VALIDATION_ERROR,
    TPV_SESSION_OPENED_AT_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_OPERATOR_CONTEXT_UNAVAILABLE: SIMPLE_VALIDATION_ERROR,
    TPV_IDEMPOTENCY_KEY_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_SESSION_ID_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_CUSTOMER_CONTACT_ID_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_CUSTOMER_CONTACT_MISMATCH: SIMPLE_VALIDATION_ERROR,
    TPV_SALE_NOT_FOUND: SIMPLE_VALIDATION_ERROR,
    TPV_ORDER_CANCELLATION_CONFIRMATION_REQUIRED: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_CATALOG_PAGING: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_PRODUCT_PAGING: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_PRODUCT_ID: SIMPLE_VALIDATION_ERROR,
    TPV_SESSION_MISMATCH: SIMPLE_VALIDATION_ERROR,
    TPV_CLOSE_TIMESTAMP_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_SESSION_CLOSED: SIMPLE_VALIDATION_ERROR,
    TPV_PENDING_SALES_PREVENT_CLOSE: Object.freeze({
        message: "No se puede cerrar la caja mientras haya ventas pendientes.",
        solution: "No fuerces el cierre; resuelve y concilia cada pedido pendiente mediante el procedimiento autorizado y vuelve a generar Ticket Z.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_PENDING_SALES_COUNT_INVALID: Object.freeze({
        message: "No se ha podido verificar si quedan ventas pendientes.",
        solution: "No cierres la caja. Actualiza el resumen y solicita conciliación si el problema continúa.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_PENDING_REFUNDS_PREVENT_CLOSE: SIMPLE_VALIDATION_ERROR,
    TPV_Z_COUNT_ATTEMPT_INVALID: Object.freeze({
        message: "El intento de conteo Z no es válido.",
        solution: "El cierre admite primer conteo o segundo conteo pendiente.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_Z_COUNT_METHODS_INVALID: Object.freeze({
        message: "El cierre Z requiere los seis medios de pago.",
        solution: "Declara efectivo, tarjeta, Bizum, bono, tarjeta regalo y otros; usa cero si no hay importe.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_Z_FIRST_COUNT_REQUIRED: SIMPLE_VALIDATION_ERROR,
    TPV_CASH_WITHDRAWAL_EXCEEDS_COUNTED_CASH: Object.freeze({
        message: "La retirada de efectivo supera el efectivo contado.",
        solution: "Reduce la retirada o corrige el conteo. El fondo restante no puede ser negativo.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_SESSION_CLOSE_PENDING: Object.freeze({
        message: "La caja está bloqueada a la espera del segundo conteo Z.",
        solution: "Completa el segundo conteo de los seis medios antes de continuar.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_SESSION_CLOSE_ALREADY_PENDING: SIMPLE_VALIDATION_ERROR,
    TPV_CLOSE_PENDING_INPUT_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_CLOSE_PENDING_READBACK_FAILED: Object.freeze({
        message: "No se pudo verificar el bloqueo tras el primer conteo discrepante.",
        solution: "No continúes hasta comprobar CajaActual y la auditoría mediante traceId.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_Z_COUNT_AUDIT_DUPLICATE: Object.freeze({
        message: "Hay registros duplicados de conteo para el cierre Z.",
        solution: "Reconcilia la auditoría por sessionId y clave idempotente antes de reintentar.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_CLOSE_RECORD_TOTALS_INVALID: Object.freeze({
        message: "El ticket Z no contiene un desglose de cierre íntegro.",
        solution: "No abras otra sesión. Reconcilia ticket Z, movimiento CIERRE y CajaActual.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_Z_COUNT_INPUT_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_CASH_WITHDRAWN: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_COUNTED_EFECTIVO: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_COUNTED_TARJETA: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_COUNTED_BIZUM: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_COUNTED_BONO: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_COUNTED_TARJETA_REGALO: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_COUNTED_OTROS: SIMPLE_VALIDATION_ERROR,
    TPV_Z_EXPECTED_EFECTIVO_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_Z_EXPECTED_TARJETA_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_Z_EXPECTED_BIZUM_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_Z_EXPECTED_BONO_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_Z_EXPECTED_TARJETA_REGALO_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_Z_EXPECTED_OTROS_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_Z_COUNTED_TOTAL_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_Z_EXPECTED_TOTAL_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_OPENING_FUND_MISMATCH: Object.freeze({
        message: "El fondo de apertura no coincide con el último Cierre Z.",
        solution: "Usa el fondo heredado del cierre anterior; no lo sobrescribas manualmente.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_OPENING_CASH_AMOUNT_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_LAST_CLOSE_RECORD_MISSING: Object.freeze({
        message: "No se ha encontrado el Cierre Z que respalda el fondo de apertura.",
        solution: "No abras la caja. Comprueba el histórico de cierres y la proyección CajaActual mediante el traceId.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_LAST_CLOSE_RECORD_DUPLICATE: Object.freeze({
        message: "La última sesión tiene más de un Cierre Z.",
        solution: "Detén la apertura y reconcilia los registros duplicados.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_LAST_CLOSE_FUND_INVALID: Object.freeze({
        message: "El fondo del último Cierre Z no es válido.",
        solution: "No abras la caja. Comprueba el fondo persistido y el traceId.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_CLOSE_MOVEMENT_DUPLICATE: Object.freeze({
        message: "El libro contiene más de un movimiento de cierre para esta sesión.",
        solution: "No repitas el cierre. Reconcilia los movimientos CIERRE y el ticket Z.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_CLOSE_RECORD_DUPLICATE: Object.freeze({
        message: "El histórico contiene más de un ticket Z para esta sesión.",
        solution: "No repitas el cierre. Reconcilia el histórico por sessionId e idempotencyKey.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_COUNT_DIFFERENCE_REASON_REQUIRED: SIMPLE_VALIDATION_ERROR,
    TPV_Z_RECORD_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_CASH_MOVEMENT_REQUIRES_CASH: SIMPLE_VALIDATION_ERROR,
    TPV_CASH_MOVEMENT_AMOUNT_INVALID: SIMPLE_VALIDATION_ERROR,
    TPV_REASON_REQUIRED: SIMPLE_VALIDATION_ERROR,
    TPV_INVALID_MOVEMENTS_LIMIT: SIMPLE_VALIDATION_ERROR,
    TPV_PAYMENT_LEDGER_ID_INVALID: SIMPLE_VALIDATION_ERROR,
    AUTH_REQUIRED: Object.freeze({
        message: "Se requiere una sesión activa de colaborador Staff autorizado o de Dirección para esta operación.",
        solution: "Inicia sesión con una cuenta Wix vinculada a Bookings Staff; para funciones de Dirección, solicita la autorización correspondiente.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    UNAUTHORIZED: Object.freeze({
        message: "Se requiere una sesión activa de colaborador Staff autorizado o de Dirección para esta operación.",
        solution: "Inicia sesión con una cuenta Wix vinculada a Bookings Staff; para funciones de Dirección, solicita la autorización correspondiente.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    FORBIDDEN: Object.freeze({
        message: "Tu cuenta no tiene permisos de colaborador Staff para esta operación.",
        solution: "Solicita al administrador que vincule tu identidad con Bookings Staff y, si corresponde, que confirme tu autorización de Dirección. No es un problema de conciliación de caja.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: false,
    }),
    ACCESS_DENIED: Object.freeze({
        message: "Tu cuenta no tiene el rol de Dirección requerido para esta operación.",
        solution: "Solicita autorización a Marian o a un administrador. El acceso se valida también en backend; la visibilidad nativa de Wix no concede permisos operativos.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: false,
    }),
    STAFF_IDENTITY_NOT_CONNECTED: Object.freeze({
        message: "Los perfiles de personal de Wix Bookings no están vinculados a cuentas de usuario.",
        solution: "En Wix > Bookings > Personal, conecta Marian, Andrea y Alba con sus respectivas cuentas Wix. Después vuelve a cargar la TPV.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_INVALID_INPUT: Object.freeze({
        message: "La solicitud de venta no contiene datos válidos.",
        solution: "Comprueba la sesión, la clave UUID v4 y las líneas de producto.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_SALE_NOT_READY: Object.freeze({
        message: "La venta todavía no está autorizada para cobrar.",
        solution: "Revisa el desglose fiscal, la configuración de precios, la confirmación del pago y el estado del writer TPV.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_INVALID_IDEMPOTENCY_KEY: Object.freeze({
        message: "La clave idempotente de la venta no es válida.",
        solution: "Genera una nueva clave UUID v4 para la operación.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_LINES_REQUIRED: Object.freeze({
        message: "La venta no contiene líneas.",
        solution: "Añade al menos una línea de producto o servicio del catálogo.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_ARRAY_TOO_LARGE: Object.freeze({
        message: "La venta supera el número máximo de líneas permitido.",
        solution: "Reduce la venta a un máximo de 100 líneas.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_CATALOG_LINE_REQUIRED: Object.freeze({
        message: "La línea no identifica un producto o servicio válido.",
        solution: "Selecciona una línea existente del catálogo Wix.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_INVALID_LINE: Object.freeze({
        message: "Una de las líneas de venta no tiene un formato válido.",
        solution: "Elimina la línea incorrecta y vuelve a seleccionarla desde el catálogo.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_INVALID_PAYMENT: Object.freeze({
        message: "El desglose de medios de pago contiene una línea no válida.",
        solution: "Revisa los importes y medios de pago declarados.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_INVALID_PAYMENT_AMOUNT: Object.freeze({
        message: "El importe de efectivo recibido no es válido.",
        solution: "Introduce un importe numérico positivo con un máximo de dos decimales.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_INVALID_PAYMENT_CHANGE: Object.freeze({
        message: "El cambio indicado no es válido.",
        solution: "Comprueba que el cambio sea numérico, no negativo y no supere el efectivo recibido.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_PAYMENT_METHOD_UNSUPPORTED: Object.freeze({
        message: "El medio de pago no está habilitado en el contrato de escritura V1.",
        solution: "Utiliza efectivo, tarjeta con cobro confirmado en datáfono externo o Bizum externo; bonos y tarjetas regalo siguen fuera de alcance.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED: Object.freeze({
        message: "Falta la referencia de la operación externa.",
        solution: "Introduce la referencia del datáfono o Bizum; no introduzcas número de tarjeta, caducidad ni CVV.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED: Object.freeze({
        message: "El cobro externo no está confirmado.",
        solution: "Confirma únicamente después de que el datáfono o Bizum muestre la operación aprobada y completada.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_EXTERNAL_PAYMENT_CHANGE_UNSUPPORTED: Object.freeze({
        message: "No se admite cambio en pagos con tarjeta o Bizum.",
        solution: "El importe externo debe coincidir exactamente con el total de la venta.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_OFFLINE_PAYMENT_AMOUNT_INVALID: Object.freeze({
        message: "El importe del cobro externo no es válido.",
        solution: "El importe debe coincidir con el total exacto de la venta.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_OFFLINE_PAYMENT_RECONCILIATION_REQUIRED: Object.freeze({
        message: "El pago Wix está pendiente de conciliación.",
        solution: "No repitas el cobro externo. Comprueba el pedido Wix y la referencia del datáfono/Bizum antes de continuar.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_OFFLINE_PAYMENT_READBACK_MISMATCH: Object.freeze({
        message: "El pedido Wix no confirma el mismo medio de pago que el TPV.",
        solution: "No repitas el cobro externo. Revisa el pedido y concilia la operación antes de cerrar caja.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_OFFLINE_PAYMENT_DUPLICATED: Object.freeze({
        message: "Wix devuelve más de un pago externo coincidente para el pedido.",
        solution: "No vuelvas a cobrar. Revisa el pedido y concilia los pagos duplicados.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_OFFLINE_PAYMENT_NOT_APPROVED: Object.freeze({
        message: "El registro de pago externo en Wix no está aprobado.",
        solution: "Comprueba el estado del pedido y la confirmación del terminal externo antes de continuar.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_OFFLINE_PAYMENT_NOT_FOUND_AFTER_WRITE: Object.freeze({
        message: "No se ha encontrado el pago externo tras el intento de registro.",
        solution: "No repitas el cobro en el terminal. Comprueba el pedido Wix y utiliza la misma operación para recuperar el resultado.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_OFFLINE_PAYMENT_WRITE_UNKNOWN: Object.freeze({
        message: "El resultado del registro de pago externo en Wix es incierto.",
        solution: "No repitas el cobro. Comprueba el pedido y concilia la operación antes de crear otro pago.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_OFFLINE_PAYMENT_READBACK_PENDING: Object.freeze({
        message: "Wix todavía no confirma el pago externo.",
        solution: "Espera a que se actualice el pedido y no repitas el cobro en el terminal.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_OFFLINE_PAYMENT_ID_INVALID: Object.freeze({
        message: "Wix no ha devuelto una referencia de pago válida.",
        solution: "Revisa el pedido y concilia el registro antes de cerrar caja.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_CASH_PAYMENT_AMOUNT_INVALID: Object.freeze({
        message: "El importe en efectivo no es válido.",
        solution: "Comprueba el importe recibido y vuelve a preparar el cobro.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_WIX_CASH_PAYMENT_DUPLICATED: Object.freeze({
        message: "Wix devuelve varios pagos en efectivo coincidentes.",
        solution: "No repitas el cobro. Revisa el pedido y concilia los registros duplicados.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_CASH_PAYMENT_NOT_APPROVED: Object.freeze({
        message: "El pago en efectivo no está aprobado en Wix.",
        solution: "Revisa el estado del pedido antes de continuar.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_CASH_PAYMENT_NOT_FOUND_AFTER_WRITE: Object.freeze({
        message: "No se ha encontrado el pago en efectivo tras el intento de registro.",
        solution: "No repitas la operación. Comprueba el pedido Wix y recupera el resultado con la misma venta.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_CASH_PAYMENT_WRITE_UNKNOWN: Object.freeze({
        message: "El resultado del registro del pago en efectivo es incierto.",
        solution: "No repitas el cobro. Comprueba el pedido y concilia la operación.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_CASH_PAYMENT_READBACK_PENDING: Object.freeze({
        message: "Wix todavía no confirma el pago en efectivo.",
        solution: "Espera a que se actualice el pedido y recupera la misma venta; no crees otro pago.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_CASH_PAYMENT_ID_INVALID: Object.freeze({
        message: "Wix no ha devuelto una referencia válida del pago en efectivo.",
        solution: "Revisa el pedido y concilia el registro antes de cerrar caja.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_ORDER_ID_INVALID: Object.freeze({
        message: "La referencia del pedido Wix no es válida.",
        solution: "Recupera la venta por su identificador TPV; no crees un segundo pedido.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_ORDER_NOT_FOUND: Object.freeze({
        message: "No se encuentra el pedido Wix asociado a la venta.",
        solution: "Comprueba el pedido por su referencia externa y recupera la misma venta.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_ORDER_CURRENCY_MISMATCH: Object.freeze({
        message: "La moneda del pedido Wix no coincide con la moneda del TPV.",
        solution: "No registres el pago. Revisa el pedido y la configuración de moneda.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_ORDER_ALREADY_HAS_PAYMENTS: Object.freeze({
        message: "El pedido Wix ya contiene otro pago.",
        solution: "No añadas un segundo pago. Revisa el pedido y concilia el medio registrado.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_ORDER_NOT_PAYABLE: Object.freeze({
        message: "El pedido Wix no está en un estado que permita registrar el pago.",
        solution: "Comprueba el estado del pedido y recupera la misma venta antes de continuar.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_ORDER_PAYMENT_STATUS_PENDING: Object.freeze({
        message: "Wix todavía no refleja el pedido como pagado.",
        solution: "No repitas el cobro. Espera la actualización de Wix y recupera la misma venta.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_PAYMENT_BATCH_UNSUPPORTED: Object.freeze({
        message: "Registra un único parcial por operación. Después podrás completar la misma venta con otro medio.",
        solution: "No envíes varios medios en una sola petición. Registra el primer parcial y utiliza «Registrar pago restante» para los siguientes.",
    }),
    TPV_WRITE_V1_PAYMENT_BATCH_UNSUPPORTED: Object.freeze({
        message: "Registra un único parcial por operación. Después podrás completar la misma venta con otro medio.",
        solution: "No envíes varios medios en una sola petición. Registra el primer parcial y utiliza «Registrar pago restante» para los siguientes.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_LAST_TICKET_NOT_FOUND: Object.freeze({
        message: "No hay un comprobante TPV disponible para reimprimir en esta sesión del navegador.",
        solution: "Registra una venta o devolución en esta sesión, o consulta el historial para localizar el comprobante original.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_SALE_NOT_FOUND: Object.freeze({
        message: "No se encuentra la venta original en el registro TPV.",
        solution: "Comprueba el identificador de venta del ticket; no introduzcas el identificador del pedido Wix.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_SALE_NOT_PAID: Object.freeze({
        message: "La venta original no está confirmada o requiere conciliación.",
        solution: "Resuelve primero la venta pendiente; no registres una devolución sobre un cobro no confirmado.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_SALE_RECONCILIATION_REQUIRED: Object.freeze({
        message: "La venta original tiene una operación pendiente de conciliación.",
        solution: "Resuelve la venta original antes de devolver dinero.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_REFUND_PAYMENT_METHOD_UNSUPPORTED: Object.freeze({
        message: "Solo se admiten devoluciones en efectivo de ventas cobradas en efectivo.",
        solution: "Las devoluciones de tarjeta no están conectadas; tramítalas en el terminal externo y no las registres como efectivo.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_AMOUNT_MISMATCH: Object.freeze({
        message: "El importe calculado por Wix no coincide con la selección confirmada.",
        solution: "Vuelve a consultar las líneas reembolsables y calcula de nuevo antes de entregar el efectivo.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_CASH_CONFIRMATION_REQUIRED: Object.freeze({
        message: "Falta confirmar la entrega física del efectivo al cliente.",
        solution: "Marca la confirmación únicamente después de entregar el importe calculado al cliente.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_RECONCILIATION_REQUIRED: Object.freeze({
        message: "La devolución está iniciada, pero todavía no está conciliada en todos los registros.",
        solution: "No repitas la devolución. Comprueba el pedido y las transacciones en Wix; la operación permanece pendiente y bloquea el Cierre Z.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_REFUND_READBACK_PENDING: Object.freeze({
        message: "Wix no ha confirmado la devolución en la lectura de comprobación.",
        solution: "No vuelvas a entregar efectivo ni repitas la operación. Comprueba el pedido Wix y conserva la operación pendiente para conciliación.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_CASH_PAYMENT_NOT_MANUALLY_REFUNDABLE: Object.freeze({
        message: "El pago original no está identificado por Wix como pago manual reembolsable.",
        solution: "Comprueba el pago original en el pedido Wix; no registres una devolución manual si no coincide.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_INPUT_INVALID: Object.freeze({
        message: "Faltan datos válidos para preparar la devolución.",
        solution: "Introduce el ID de la venta original y selecciona al menos una línea reembolsable.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_LINE_ITEMS_INVALID: Object.freeze({
        message: "La selección de líneas o cantidades no es válida.",
        solution: "Selecciona líneas disponibles y cantidades enteras dentro del máximo indicado por Wix.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_REASON_REQUIRED: Object.freeze({
        message: "El motivo de la devolución es obligatorio.",
        solution: "Introduce un motivo de al menos tres caracteres.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_REASON_INVALID: Object.freeze({
        message: "El motivo de la devolución supera la longitud admitida.",
        solution: "Reduce el motivo a 200 caracteres como máximo.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_OPTIONS_FAILED: Object.freeze({
        message: "No se han podido consultar las líneas reembolsables del pedido.",
        solution: "Comprueba el pedido Wix y su estado de pago antes de continuar.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_CALCULATION_FAILED: Object.freeze({
        message: "Wix no ha podido calcular el importe de la selección.",
        solution: "Actualiza las líneas reembolsables y vuelve a calcular.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_AMOUNT_INVALID: Object.freeze({
        message: "El importe calculado para la devolución no es válido.",
        solution: "Vuelve a consultar y calcular las líneas en Wix.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_SALE_ID_INVALID: Object.freeze({
        message: "El identificador de venta no tiene el formato esperado.",
        solution: "Utiliza el ID de transacción TPV que aparece en el ticket original.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_ORDER_REFERENCE_MISSING: Object.freeze({
        message: "La venta no tiene un pedido Wix vinculado.",
        solution: "No se puede reembolsar una venta sin referencia nativa de pedido.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_WIX_REFUNDABLE_AMOUNT_UNAVAILABLE: Object.freeze({
        message: "Wix no devuelve líneas ni saldo reembolsable para este pedido.",
        solution: "Comprueba el estado del pedido y sus devoluciones en Wix antes de continuar.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_WIX_REFUND_ITEMS_NOT_AVAILABLE: Object.freeze({
        message: "Wix no permite reembolsar la selección de líneas indicada.",
        solution: "Actualiza las líneas reembolsables y vuelve a calcular el importe.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_WIX_CASH_PAYMENT_NOT_VERIFIED: Object.freeze({
        message: "No se ha podido verificar que el pago original sea un cobro en efectivo.",
        solution: "Comprueba el pago original del pedido Wix; no continúes con un reembolso manual.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_REFUND_FAILED: Object.freeze({
        message: "No se ha podido completar la devolución.",
        solution: "Comprueba los datos y vuelve a intentarlo; si existe una operación pendiente, utiliza su misma clave idempotente.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_INVALID_QUANTITY: Object.freeze({
        message: "La cantidad de una línea no es válida.",
        solution: "Introduce una cantidad entera positiva.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_INVALID_DISCOUNT: Object.freeze({
        message: "El descuento indicado no es válido.",
        solution: "Retira el descuento; todavía no existe una política de descuentos autorizada en backend.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_PAYMENT_PENDING: Object.freeze({
        message: "El pago está pendiente de confirmación.",
        solution: "Consulta el estado antes de repetir la operación.",
        recoverable: false,
        retryable: true,
        requiresReconciliation: false,
    }),
    TPV_PAYMENT_FAILED: Object.freeze({
        message: "El pago no se ha confirmado.",
        solution: "Comprueba el medio de pago antes de volver a intentarlo.",
        recoverable: true,
        retryable: true,
        requiresReconciliation: false,
    }),
    TPV_RECONCILIATION_REQUIRED: Object.freeze({
        message: "La operación necesita comprobación.",
        solution: "No la repitas; solicita una conciliación.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_IDEMPOTENCY_CONFLICT: Object.freeze({
        message: "La misma operación se ha recibido con datos diferentes.",
        solution: "No reintentes con importes distintos. Recupera el registro persistido y reconcilia mediante traceId.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_SALE_NOT_PERSISTED: Object.freeze({
        message: "No se ha podido confirmar que la venta esté persistida.",
        solution: "La clave de idempotencia se conserva. Consulta la venta y no inicies una nueva operación hasta verificar el resultado.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_SALE_READBACK_NOT_FOUND: Object.freeze({
        message: "No se encontró la venta solicitada.",
        solution: "Comprueba la clave de operación y el identificador de sesión.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_SALE_PAYMENT_RECONCILIATION_REQUIRED: Object.freeze({
        message: "La venta ya tiene una selección de pago persistida y no se puede cancelar por esta ruta.",
        solution: "Reintenta el registro del pago existente o solicita conciliación; no inicies otro cobro.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_ORDER_HAS_PAYMENTS_REQUIRES_REFUND: Object.freeze({
        message: "El pedido Wix tiene un pago registrado y no puede cancelarse como impagado.",
        solution: "Concilia el pago o usa la ruta de devolución autorizada; no repitas el cobro.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_WIX_ORDER_NOT_CANCELLABLE: Object.freeze({
        message: "El pedido Wix no está en un estado cancelable.",
        solution: "Consulta el pedido nativo y concilia su estado antes de continuar.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    }),
    TPV_OPERATIONAL_LEDGER_NOT_CONFIGURED: Object.freeze({
        message: "La escritura del ledger fiscal continúa deshabilitada.",
        solution: "El registro comercial y los movimientos físicos de caja son independientes; no se ha realizado ningún cobro fiscal ni emisión de factura.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_SESSION_NOT_OPEN: Object.freeze({
        message: "No hay una sesión de caja abierta.",
        solution: "Consulta el estado de caja y abre una sesión cuando el backend autorice la operación.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_SESSION_REQUIRED: Object.freeze({
        message: "La operación requiere una sesión de caja identificada.",
        solution: "Selecciona la sesión de caja activa y repite la operación con su identificador.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
    TPV_CASH_MOVEMENT_TYPE_INVALID: Object.freeze({
        message: "El tipo de movimiento de caja no es válido.",
        solution: "Usa uno de los tipos permitidos: ENTRADA, SALIDA o RETIRADA.",
        recoverable: true,
        retryable: false,
        requiresReconciliation: false,
    }),
});

function errorEnvelope(error, field = null) {
    const code = String(error?.code || error?.message || "TPV_OPERATION_FAILED");
    const definition = ERROR_CATALOG[code] || {
        message: "No se pudo completar la operación.",
        solution: "Consulta el estado y solicita conciliación antes de repetirla.",
        recoverable: false,
        retryable: false,
        requiresReconciliation: true,
    };
    return {
        status: "ERROR",
        data: null,
        error: {
            code,
            message: definition.message,
            solution: definition.solution,
            field,
            recoverable: definition.recoverable === true,
            retryable: definition.retryable === true,
            requiresReconciliation: definition.requiresReconciliation === true,
        },
    };
}

function numeric(value, field, { allowZero = true, allowEmpty = allowZero } = {}) {
    if (value === "" || value === null || value === undefined) {
        if (allowEmpty) return 0;
        throw new Error("TPV_INVALID_" + field);
    }
    let amount;
    if (typeof value === "number") {
        amount = value;
    } else if (typeof value === "string") {
        let raw = value.trim().replace(/\s+/g, "").replace(/€$/i, "");
        if (!raw || !/^\d+(?:[.,]\d+)*$/.test(raw)) {
            throw new Error("TPV_INVALID_" + field);
        }
        const comma = raw.lastIndexOf(",");
        const dot = raw.lastIndexOf(".");
        let integerPart = raw;
        let fractionPart = "";
        if (comma >= 0 && dot >= 0) {
            const decimal = comma > dot ? "," : ".";
            const grouping = decimal === "," ? "." : ",";
            const parts = raw.split(decimal);
            const groups = parts[0].split(grouping);
            if (parts.length !== 2 || !/^\d{1,2}$/.test(parts[1]) ||
                !/^\d{1,3}$/.test(groups[0]) ||
                !groups.slice(1).every((part) => /^\d{3}$/.test(part))) {
                throw new Error("TPV_INVALID_" + field);
            }
            integerPart = groups.join("");
            fractionPart = parts[1];
        } else if (comma >= 0 || dot >= 0) {
            const separator = comma >= 0 ? "," : ".";
            const parts = raw.split(separator);
            if (parts.length === 2 && parts[1].length >= 1 && parts[1].length <= 2) {
                integerPart = parts[0];
                fractionPart = parts[1];
            } else if (parts.length > 2 && /^\d{1,3}$/.test(parts[0]) &&
                parts.slice(1).every((part) => /^\d{3}$/.test(part))) {
                integerPart = parts.join("");
            } else {
                throw new Error("TPV_INVALID_" + field);
            }
        }
        amount = Number(integerPart + (fractionPart ? "." + fractionPart : ""));
    } else {
        throw new Error("TPV_INVALID_" + field);
    }
    const minor = toMinorUnitsExact(amount, 2, true);
    if (minor === null || amount < 0 || (!allowZero && minor === 0)) {
        throw new Error("TPV_INVALID_" + field);
    }
    return minor / 100;
}

function idempotencyKey(message, payload = {}) {
    const supplied = String(payload.idempotencyKey || "").trim();
    if (supplied) {
        if (!/^[A-Za-z0-9:_-]{8,100}$/.test(supplied)) {
            throw new Error("TPV_INVALID_IDEMPOTENCY_KEY");
        }
        return supplied;
    }
    const messageId = String(message?.messageId || "").replace(/[^A-Za-z0-9:_-]/g, "").slice(0, 70);
    if (messageId.length < 8) throw new Error("TPV_MESSAGE_ID_REQUIRED_FOR_IDEMPOTENCY");
    return ("TPV_UI_" + String(message.type || "OP") + "_" + messageId).slice(0, 100);
}

function saleUuidV4Key(value) {
    const candidate = String(value || "").split("_").pop().replace(/-/g, "");
    if (!/^[0-9a-f]{32}$/i.test(candidate)) throw new Error("TPV_INVALID_IDEMPOTENCY_KEY");
    const uuid = candidate.replace(
        /^([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})$/i,
        "$1-$2-$3-$4-$5"
    );
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid)) {
        throw new Error("TPV_INVALID_IDEMPOTENCY_KEY");
    }
    return uuid;
}

async function dispatch(message) {
    const payload = message.payload && typeof message.payload === "object" && !Array.isArray(message.payload)
        ? message.payload
        : {};
    const key = idempotencyKey(message, payload);

    switch (message.type) {
        case "QA_ANNOTATION_CREATE": {
            const evidenceJson = payload.evidenceJson && typeof payload.evidenceJson === "object" &&
                !Array.isArray(payload.evidenceJson) ? payload.evidenceJson : {};
            return createQaE2eAnnotation({
                testRunId: optionalString(payload.testRunId, 36),
                scenarioId: optionalString(payload.scenarioId, 80),
                qaMarker: optionalString(payload.qaMarker, 32),
                status: optionalString(payload.status, 12),
                commitSha: optionalString(payload.commitSha, 40),
                traceId: optionalString(payload.traceId, 128) || undefined,
                evidenceJson,
            });
        }
        case "CASHIER_STATE":
            return obtenerEstadoCaja();
        case "SESSION_RECONCILE":
            return reconciliarCajaLegacy();
        case "SESSION_OPEN": {
            const expectedSessionId = optionalString(payload.expectedSessionId, 160);
            if (!expectedSessionId) throw new Error("TPV_SESSION_PREVIEW_REQUIRED");
            return abrirSesionCaja({
                idempotencyKey: key,
                expectedSessionId,
                openingCash: payload.openingCash === undefined || payload.openingCash === null || payload.openingCash === ""
                    ? undefined
                    : numeric(payload.openingCash, "OPENING_CASH", { allowEmpty: false }),
                terminalId: optionalString(payload.terminalId, 80) || "TPV",
                reason: optionalString(payload.reason, 200) || "Apertura desde TPV",
            });
        }
        case "CATALOG_SERVICES":
            return obtenerServicios({
                limit: boundedInteger(payload.limit ?? 100, "CATALOG_LIMIT", 1, 100),
                offset: boundedInteger(payload.offset ?? 0, "CATALOG_OFFSET", 0, Number.MAX_SAFE_INTEGER),
            });
        case "CATALOG_PRODUCTS":
            return obtenerProductos({
                limit: boundedInteger(payload.limit ?? 100, "CATALOG_LIMIT", 1, 100),
                cursor: optionalString(payload.cursor, 16000),
            });
        case "CATALOG_VARIANTS": {
            const productId = optionalString(payload.productId);
            if (!productId) throw new Error("TPV_PRODUCT_ID_REQUIRED");
            return obtenerVariantesProducto({ productId });
        }
        case "CUSTOMERS_SEARCH":
            return buscarClientesTPV({ search: optionalString(payload.search, 100) || "" });
        case "SALE_VALIDATE": {
            if (!Array.isArray(payload.lineItems) || payload.lineItems.length === 0) {
                throw new Error("TPV_LINES_REQUIRED");
            }

            if (payload.lineItems.length > 100) {
                throw new Error("TPV_ARRAY_TOO_LARGE");
            }

            const lineas = payload.lineItems.map((line) => {
                if (!line || typeof line !== "object" || Array.isArray(line)) {
                    throw new Error("TPV_INVALID_LINE");
                }

                const tipoLinea = String(line.tipoLinea || "").trim().toUpperCase();
                const itemId = optionalString(line.itemId, 160);
                const varianteId = optionalString(line.varianteId, 160);

                if (!["PRODUCTO", "SERVICIO"].includes(tipoLinea) || !itemId) {
                    throw new Error("TPV_CATALOG_LINE_REQUIRED");
                }

                const cantidad = Number(line.cantidad);

                if (!Number.isSafeInteger(cantidad) || cantidad <= 0) {
                    throw new Error("TPV_INVALID_QUANTITY");
                }

                return {
                    tipoLinea,
                    itemId,
                    ...(varianteId ? { varianteId } : {}),
                    cantidad,
                };
            });

            return validarVentaBorrador({
                lineas,
                pagos: normalizeSalePayments(payload.payments),
                recordMarker: optionalString(payload.recordMarker, 32) || "",
            });
        }
        case "SALE_REGISTER": {
            if (!Array.isArray(payload.lineItems) || payload.lineItems.length === 0) {
                throw new Error("TPV_LINES_REQUIRED");
            }

            if (payload.lineItems.length > 100) {
                throw new Error("TPV_ARRAY_TOO_LARGE");
            }

            const sessionId = optionalString(payload.sessionId, 160);

            if (!sessionId) {
                throw new Error("TPV_SESSION_REQUIRED");
            }

            const lineas = payload.lineItems.map((line) => {
                if (!line || typeof line !== "object" || Array.isArray(line)) {
                    throw new Error("TPV_INVALID_LINE");
                }

                const tipoLinea = String(line.tipoLinea || "").trim().toUpperCase();
                const itemId = optionalString(line.itemId, 160);
                const varianteId = optionalString(line.varianteId, 160);

                if (!["PRODUCTO", "SERVICIO"].includes(tipoLinea) || !itemId) {
                    throw new Error("TPV_CATALOG_LINE_REQUIRED");
                }

                const cantidad = Number(line.cantidad);

                if (!Number.isSafeInteger(cantidad) || cantidad <= 0) {
                    throw new Error("TPV_INVALID_QUANTITY");
                }

                return {
                    tipoLinea,
                    itemId,
                    ...(varianteId ? { varianteId } : {}),
                    cantidad,
                };
            });

            return registrarVenta({
                sessionId,
                idempotencyKey: saleUuidV4Key(payload.idempotencyKey),
                lineas,
                pagos: normalizeSalePayments(payload.payments),
                contactId: optionalString(payload.contactId, 64) || null,
                recordMarker: optionalString(payload.recordMarker, 32) || "",
            });
        }
        case "SALE_READBACK": {
            const sessionId = optionalString(payload.sessionId, 160);
            if (!sessionId) throw new Error("TPV_SESSION_REQUIRED");
            return obtenerEstadoVentaTPV({
                sessionId,
                idempotencyKey: saleUuidV4Key(payload.idempotencyKey),
            });
        }
        case "SALE_COLLECT_PAYMENT": {
            const sessionId = optionalString(payload.sessionId, 160);
            if (!sessionId) throw new Error("TPV_SESSION_REQUIRED");
            const paymentInput = {
                sessionId,
                saleId: saleUuidV4Key(payload.saleId),
                paymentIntentId: saleUuidV4Key(payload.paymentIntentId),
            };
            const method = optionalString(payload.method, 32);
            if (method) paymentInput.method = method.toUpperCase();
            if (payload.amount !== undefined && payload.amount !== null) {
                paymentInput.amount = numeric(payload.amount, "PAYMENT_AMOUNT", { allowZero: false });
            }
            const externalReference = optionalString(payload.externalReference, 100);
            if (externalReference) paymentInput.externalReference = externalReference;
            if (payload.externalPaymentConfirmed === true) paymentInput.externalPaymentConfirmed = true;
            if (payload.cashReceivedConfirmed === true) paymentInput.cashReceivedConfirmed = true;
            return registrarCobroVentaPendiente(paymentInput);
        }
        case "SALE_CANCEL_PENDING": {
            const sessionId = optionalString(payload.sessionId, 160);
            if (!sessionId) throw new Error("TPV_SESSION_REQUIRED");
            return cancelarVentaPendienteTPV({
                sessionId,
                saleId: saleUuidV4Key(payload.saleId),
                cancellationConfirmed: payload.cancellationConfirmed === true,
            });
        }
        case "CASH_MOVEMENT": {
            const sessionId = optionalString(payload.sessionId, 160);

            if (!sessionId) {
                throw new Error("TPV_SESSION_REQUIRED");
            }

            const movementType = (
                optionalString(payload.movementType, 40) || ""
            ).toUpperCase();

            if (!["ENTRADA", "SALIDA", "RETIRADA"].includes(movementType)) {
                throw new Error("TPV_CASH_MOVEMENT_TYPE_INVALID");
            }

            return registrarMovimientoCaja({
                idempotencyKey: key,
                sessionId,
                movementType,
                paymentMethod: (
                    optionalString(payload.paymentMethod, 40) || "EFECTIVO"
                ).toUpperCase(),
                amount: numeric(payload.amount, "CASH_MOVEMENT", {
                    allowZero: false,
                }),
                reason: optionalString(payload.reason, 500) || "",
            });
        }
        case "REFUND_OPTIONS":
            return obtenerOpcionesDevolucionTPV({
                saleId: optionalString(payload.saleId, 64),
                sessionId: optionalString(payload.sessionId, 160),
            });
        case "REFUND_CALCULATE":
            return calcularDevolucionTPV({
                saleId: optionalString(payload.saleId, 64),
                sessionId: optionalString(payload.sessionId, 160),
                lineItems: normalizeRefundLineItems(payload.lineItems),
            });
        case "REFUND":
            return solicitarDevolucionTPV({
                saleId: optionalString(payload.saleId, 64),
                sessionId: optionalString(payload.sessionId, 160),
                idempotencyKey: saleUuidV4Key(payload.idempotencyKey),
                lineItems: normalizeRefundLineItems(payload.lineItems),
                expectedAmountMinor: boundedInteger(
                    payload.expectedAmountMinor,
                    "REFUND_AMOUNT_MINOR",
                    1,
                    Number.MAX_SAFE_INTEGER
                ),
                reason: optionalString(payload.reason, 200) || "",
                cashReturnedConfirmed: payload.cashReturnedConfirmed === true,
            });
        case "TICKET_X":
            return generarTicketX({ sessionId: optionalString(payload.sessionId, 160) || "" });
        case "TICKET_Z":
            return generarCierreZ({
                sessionId: optionalString(payload.sessionId, 160) || "",
                idempotencyKey: key,
                countedByPaymentMethod: payload.countedByPaymentMethod,
                cashWithdrawn: numeric(payload.cashWithdrawn, "CASH_WITHDRAWN", {
                    allowZero: true,
                    allowEmpty: false,
                }),
                countAttempt: boundedInteger(payload.countAttempt ?? 1, "Z_COUNT_ATTEMPT", 1, 2),
                differenceReason: optionalString(payload.differenceReason, 500) || "",
                recordMarker: optionalString(payload.recordMarker, 32) || "",
            });
        case "SESSION_SUMMARY":
            return obtenerResumenCaja({ sessionId: optionalString(payload.sessionId, 160) || "" });
        case "AUDIT_LIST":
            return obtenerAuditoriaTPVLista({
                sessionId: optionalString(payload.sessionId, 160) || "",
                limit: boundedInteger(payload.limit ?? 50, "AUDIT_LIMIT", 1, 100),
            });
        case "CASH_MOVEMENTS_EXPORT":
            return exportarMovimientosCaja({
                sessionId: optionalString(payload.sessionId, 160) || "",
                exportRunId: optionalString(payload.exportRunId, 32) || "",
                cursor: optionalString(payload.cursor, 2048),
            });
        case "AUDIT_EXPORT":
            return exportarAuditoriaTPV({
                sessionId: optionalString(payload.sessionId, 160) || "",
                exportRunId: optionalString(payload.exportRunId, 32) || "",
                cursor: optionalString(payload.cursor, 2048),
            });
        default:
            throw new Error("UNKNOWN_MESSAGE");
    }
}

export function initializeTpvPage(widget) {
    const previous = activeBridges.get(widget);
    if (previous) previous.destroy();

    const bridge = createWidgetBridge(widget, {
                   component: "htmlTPV",
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT, ...REQUEST_TYPES],
        transport: "wix-html-component", // Wix onMessage is the trust boundary; its documented event contract exposes event.data, not event.origin.
        usePeerBridgeId: true,
        requireNonce: true,
        handshakeTimeoutMs: 65000,
        contextTimeoutMs: PROTOCOL_UI.CONTEXT_TIMEOUT_MS,
        contextAttemptTimeoutMs: PROTOCOL_UI.CONTEXT_ATTEMPT_TIMEOUT_MS,
        onContextReady: async (readyMessage) => {
            const readContextSource = async (operation, fallbackCode) => {
                try {
                    return envelope(await operation());
                } catch (error) {
                    return {
                        status: "ERROR",
                        data: null,
                        error: {
                            code: String(error?.code || error?.message || fallbackCode),
                            message: fallbackCode,
                            traceId: error?.traceId || error?.details?.traceId || null,
                        },
                        traceId: error?.traceId || error?.details?.traceId || null,
                    };
                }
            };
            const [
                configResult,
                cashierStateResult,
                servicesResult,
                productsResult,
            ] = await Promise.all([
                readContextSource(obtenerConfiguracionTPV, "TPV_CONFIGURATION_UNAVAILABLE"),
                // Bootstrap reads are independent: a catalog outage must not suppress a valid member/session context.
                readContextSource(obtenerEstadoCaja, "TPV_CASHIER_STATE_UNAVAILABLE"),
                readContextSource(() => obtenerServicios({ limit: 100, offset: 0 }), "TPV_SERVICES_READ_FAILED"),
                readContextSource(() => obtenerProductos({ limit: 100 }), "TPV_PRODUCTS_READ_FAILED"),
            ]);
            const config = envelope(configResult);
            // Wix native page permissions control who can open the TPV page.
            // Backend WebMethods independently require SiteMember and connected
            // Bookings Staff authorization; denied bootstrap calls remain isolated
            // so the bridge can report a stable context and preserve per-source errors.
            const contextStatus = "SUCCESS";
            return {
                // Echo only the nonce from the READY request; it remains at the MM_CONTEXT envelope level.
                nonce: typeof readyMessage?.payload?.nonce === "string" ? readyMessage.payload.nonce : null,
                status: contextStatus,
                data: {
                    component: "htmlTPV",
                    protocolVersion: PROTOCOL_VERSION,
                    contextRefresh: readyMessage?.payload?.refresh === true,
                    currency: config.status === "SUCCESS" ? config.data?.currency : null,
                    timeZone: config.status === "SUCCESS" ? config.data?.timeZone : null,
                    configurationStatus: config.status,
                    configurationError: config.error || null,
                    cashierStateStatus: cashierStateResult?.status || "ERROR",
                    bootstrap: {
                        cashierState: cashierStateResult,
                        services: servicesResult,
                        products: productsResult,
                    },
                },
                error: null,
            };
        },
        onWidgetMessage: async (message, reply) => {
            if (message.type === MESSAGE_TYPES.READY) {
                reply(MESSAGE_TYPES.CONTEXT, {
                    nonce: typeof message.payload?.nonce === "string" ? message.payload.nonce : null,
                    status: "PENDING",
                    data: {
                        component: "htmlTPV",
                        protocolVersion: PROTOCOL_VERSION,
                        contextTimeoutMs: PROTOCOL_UI.CONTEXT_TIMEOUT_MS,
                    },
                    error: null,
                }, message);
                return;
            }
            try {
                const result = envelope(await dispatch(message));
                reply(message.type + "_RES", result, message);
            } catch (error) {
                reply(message.type + "_RES", errorEnvelope(error), message);
            }
        },
        onError: (error, reportedDetail) => {
            const detail = reportedDetail && typeof reportedDetail === "object"
                ? reportedDetail
                : (error?.detail && typeof error.detail === "object" ? error.detail : {});
            const allowedTypes = Array.isArray(detail.allowedTypes)
                ? detail.allowedTypes.filter((value) => typeof value === "string").slice(0, 40)
                : bridge?.allowedTypes || [];
            console.error("[TPV] Widget bridge error", {
                code: String(error?.code || "WIDGET_BRIDGE_ERROR").slice(0, 80),
                receivedType: typeof detail.receivedType === "string" ? detail.receivedType.slice(0, 40) : null,
                attemptedType: typeof detail.attemptedType === "string" ? detail.attemptedType.slice(0, 40) : null,
                allowedTypes,
                causeCode: typeof detail.causeCode === "string"
                    ? detail.causeCode.slice(0, 80)
                    : (typeof error?.cause?.code === "string" ? error.cause.code.slice(0, 80) : null),
                controllerBuild: CONTROLLER_BUILD,
            });
        },
    });

    activeBridges.set(widget, bridge);
    return bridge;
}
