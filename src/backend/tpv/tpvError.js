import {
    isActionableError,
    toPublicShape,
} from "backend/errors/actionableError";

const SAFE_ERROR_CODE = /^[A-Z][A-Z0-9_]{2,119}$/;

const PUBLIC_ERROR_GUIDANCE = Object.freeze({
    TPV_WIX_ROLE_LOOKUP_FAILED: Object.freeze({
        userMessage: "Wix no ha podido verificar los roles de tu cuenta.",
        remediation: ["Comprueba la sesión y vuelve a intentarlo. Si persiste, revisa la disponibilidad de Wix Members; el acceso permanece bloqueado por seguridad."],
        retryable: true,
    }),
    TPV_AUTHENTICATION_REQUIRED: Object.freeze({
        userMessage: "Inicia sesión con una cuenta Wix autorizada para acceder a la TPV.",
        remediation: ["Inicia sesión como miembro del sitio o colaborador Wix y vuelve a abrir la TPV."],
    }),
    TPV_PAYMENT_BATCH_UNSUPPORTED: Object.freeze({
        userMessage: "Registra un único parcial por operación. Después podrás completar la misma venta con otro medio de pago.",
        remediation: ["No envíes varios medios en una sola petición. Registra el primer parcial y utiliza «Registrar pago restante» para los siguientes."],
    }),
    TPV_WRITE_V1_PAYMENT_BATCH_UNSUPPORTED: Object.freeze({
        userMessage: "Registra un único parcial por operación. Después podrás completar la misma venta con otro medio de pago.",
        remediation: ["No envíes varios medios en una sola petición. Registra el primer parcial y utiliza «Registrar pago restante» para los siguientes."],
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
    TPV_LEDGER_SEQUENCE_IN_PROGRESS: Object.freeze({
        userMessage: "El libro físico de caja está procesando otra operación.",
        remediation: ["Espera a que termine la operación en curso y reintenta una sola vez con la misma clave idempotente."],
        retryable: true,
    }),
    TPV_LEDGER_SEQUENCE_LOCK_RELEASE_FAILED: Object.freeze({
        userMessage: "No se pudo confirmar la liberación del bloqueo del libro de caja.",
        remediation: ["No repitas la operación a ciegas. Comprueba el ledger y el estado de la operación mediante su traceId."],
        requiresReconciliation: true,
    }),
    TPV_LEDGER_SEQUENCE_OPERATION_AND_LOCK_RELEASE_FAILED: Object.freeze({
        userMessage: "La operación del libro de caja terminó con un error de persistencia o bloqueo.",
        remediation: ["No repitas la operación a ciegas. Reconcilia la clave idempotente, la secuencia física y la proyección antes de reintentar."],
        requiresReconciliation: true,
    }),
    TPV_LEDGER_SEQUENCE_LOCK_LOST: Object.freeze({
        userMessage: "Se perdió el bloqueo del libro físico de caja.",
        remediation: ["Comprueba si el evento quedó persistido y reconcilia la secuencia antes de reintentar."],
        requiresReconciliation: true,
    }),
    TPV_CASH_REGISTER_LOCK_RELEASE_FAILED: Object.freeze({
        userMessage: "No se pudo confirmar la liberación del bloqueo de la proyección de CajaActual.",
        remediation: ["No repitas la operación a ciegas. Comprueba CajaActual y ControlOperativo mediante su traceId antes de reintentar."],
        requiresReconciliation: true,
    }),
    TPV_CASH_REGISTER_OPERATION_AND_LOCK_RELEASE_FAILED: Object.freeze({
        userMessage: "La operación de CajaActual falló y tampoco se pudo confirmar la liberación del bloqueo.",
        remediation: ["No repitas la operación a ciegas. Comprueba la causa original, CajaActual y el bloqueo asociado al traceId antes de reintentar."],
        requiresReconciliation: true,
    }),
    TPV_SESSION_LOCK_REQUIRED: Object.freeze({
        userMessage: "La operación no se ha ejecutado dentro del bloqueo de su sesión TPV.",
        remediation: ["Reintenta desde la sesión TPV activa. Si persiste, revisa el traceId y el estado de la sesión."],
    }),
    TPV_CASH_REGISTER_RECONCILIATION_LEDGER_NOT_EMPTY: Object.freeze({
        userMessage: "La caja contiene movimientos reales y no puede reinicializarse automáticamente.",
        remediation: ["Detén la apertura y revisa los movimientos y transacciones reales antes de cualquier reconciliación."],
        requiresReconciliation: true,
    }),
    TPV_CASH_REGISTER_RECONCILIATION_SCOPE_MISMATCH: Object.freeze({
        userMessage: "La caja no coincide con el estado PRUEBA legado esperado.",
        remediation: ["No se ha modificado la caja. Revisa el singleton CajaActual y su origen antes de continuar."],
        requiresReconciliation: true,
    }),
    TPV_CASH_REGISTER_CANONICAL_SESSION_EXISTS: Object.freeze({
        userMessage: "La caja ya contiene una sesión identificada y no puede reinicializarse.",
        remediation: ["No abras otra sesión. Revisa la sesión activa y su cierre correspondiente."],
        requiresReconciliation: true,
    }),
    TPV_CASH_REGISTER_RECONCILIATION_READBACK_INVALID: Object.freeze({
        userMessage: "La reconciliación de la caja no ha superado la lectura de comprobación.",
        remediation: ["No continúes con la apertura. Revisa CajaActual, la secuencia y el traceId."],
        requiresReconciliation: true,
    }),
    TPV_CASH_REGISTER_RECONCILIATION_READBACK_MISSING: Object.freeze({
        userMessage: "No se ha podido verificar la caja después de la reconciliación.",
        remediation: ["No continúes con la apertura. Comprueba el estado persistido en CajaActual."],
        requiresReconciliation: true,
    }),
    TPV_CASH_REGISTER_NOT_PRESEEDED: Object.freeze({
        userMessage: "No existe el singleton canónico de caja.",
        remediation: ["La caja requiere una inicialización administrativa controlada antes de abrir una sesión."],
        requiresReconciliation: true,
    }),
    TPV_Z_COUNT_METHODS_INVALID: Object.freeze({
        userMessage: "El cierre Z requiere el conteo completo de los seis medios de pago.",
        remediation: ["Declara efectivo, tarjeta, Bizum, bono, tarjeta regalo y otros; usa cero cuando no haya importe."],
    }),
    TPV_Z_COUNT_ATTEMPT_INVALID: Object.freeze({
        userMessage: "El intento de conteo del cierre Z no es válido.",
        remediation: ["El flujo admite primer conteo o segundo conteo pendiente."],
    }),
    TPV_COUNT_DIFFERENCE_REASON_REQUIRED: Object.freeze({
        userMessage: "El segundo conteo sigue discrepando. Debes justificar la diferencia antes de cerrar la caja.",
        remediation: ["Introduce el motivo de la diferencia. El cierre conservará como definitivo el segundo conteo declarado."],
    }),
    TPV_WIX_ORDERS_SETTINGS_READ_FAILED: Object.freeze({
        userMessage: "No se pudo leer la configuración de inventario de Wix.",
        remediation: ["No se ha cancelado el pedido. Comprueba Orders Settings y vuelve a intentar la cancelación con el mismo pedido."],
        requiresReconciliation: true,
    }),
    TPV_WIX_INVENTORY_UPDATE_TRIGGER_UNSUPPORTED: Object.freeze({
        userMessage: "La configuración de actualización de inventario de Wix no es reconocible.",
        remediation: ["No se ha cancelado el pedido. Comprueba inventoryUpdateTrigger antes de reintentar."],
        requiresReconciliation: true,
    }),
    TPV_WIX_INVENTORY_RESERVATION_NOT_ENABLED: Object.freeze({
        userMessage: "Wix no está reservando inventario al crear el pedido TPV.",
        remediation: ["Configura Orders Settings en ON_ORDER_PLACED antes de vender productos desde la TPV."],
        requiresReconciliation: true,
    }),
    TPV_CASH_WITHDRAWAL_EXCEEDS_COUNTED_CASH: Object.freeze({
        userMessage: "No puedes retirar más efectivo del que has declarado en el conteo definitivo.",
        remediation: ["Corrige la retirada o el conteo de efectivo. El fondo restante nunca puede ser negativo."],
    }),
    TPV_SESSION_CLOSE_PENDING: Object.freeze({
        userMessage: "La caja está bloqueada a la espera del segundo conteo del cierre Z.",
        remediation: ["Completa el segundo conteo de los seis medios de pago antes de continuar con operaciones."],
    }),
    TPV_SESSION_CLOSE_ALREADY_PENDING: Object.freeze({
        userMessage: "La sesión ya tiene un segundo conteo pendiente.",
        remediation: ["Continúa el cierre pendiente de la sesión activa; no inicies otro conteo."],
    }),
    TPV_Z_FIRST_COUNT_REQUIRED: Object.freeze({
        userMessage: "No existe un primer conteo discrepante que habilite el segundo conteo.",
        remediation: ["Inicia el cierre con el primer conteo completo o recupera el estado de la sesión."],
    }),
    TPV_CLOSE_PENDING_READBACK_FAILED: Object.freeze({
        userMessage: "No se pudo verificar el bloqueo de la caja tras el primer conteo discrepante.",
        remediation: ["No continúes con el segundo conteo hasta comprobar CajaActual y la auditoría mediante el traceId."],
        requiresReconciliation: true,
    }),
    TPV_OPENING_FUND_MISMATCH: Object.freeze({
        userMessage: "El fondo de apertura no coincide con el fondo registrado en el último Cierre Z.",
        remediation: ["No modifiques el fondo heredado. Actualiza el estado de caja y vuelve a abrir con el importe del último cierre."],
        requiresReconciliation: true,
    }),
    TPV_LAST_CLOSE_RECORD_MISSING: Object.freeze({
        userMessage: "No se ha encontrado el Cierre Z que debe respaldar la apertura de caja.",
        remediation: ["No abras la sesión. Comprueba el histórico de cierres y CajaActual mediante el traceId."],
        requiresReconciliation: true,
    }),
    TPV_LAST_CLOSE_RECORD_DUPLICATE: Object.freeze({
        userMessage: "Hay más de un Cierre Z para la última sesión.",
        remediation: ["No abras una nueva sesión. Reconcilia los cierres duplicados antes de continuar."],
        requiresReconciliation: true,
    }),
    TPV_LAST_CLOSE_FUND_INVALID: Object.freeze({
        userMessage: "El fondo del último Cierre Z no es válido.",
        remediation: ["No abras la sesión. Comprueba el importe de fondo persistido en el ticket Z."],
        requiresReconciliation: true,
    }),
    TPV_OPENING_CASH_AMOUNT_INVALID: Object.freeze({
        userMessage: "El fondo de apertura no es un importe válido.",
        remediation: ["Introduce un importe no negativo con un máximo de dos decimales."],
    }),
    TPV_CLOSE_MOVEMENT_DUPLICATE: Object.freeze({
        userMessage: "Hay más de un movimiento CIERRE para la misma sesión.",
        remediation: ["No repitas la operación. Reconcilia los movimientos CIERRE por sessionId."],
        requiresReconciliation: true,
    }),
    TPV_CLOSE_RECORD_DUPLICATE: Object.freeze({
        userMessage: "Hay más de un ticket Z cerrado para la misma sesión.",
        remediation: ["No abras otra sesión. Reconcilia el histórico de cierres por sessionId."],
        requiresReconciliation: true,
    }),
    TPV_IDEMPOTENCY_CONFLICT: Object.freeze({
        userMessage: "La misma operación se ha recibido con datos diferentes.",
        remediation: ["No repitas con otros importes. Recupera el registro persistido y reconcilia mediante traceId."],
        requiresReconciliation: true,
    }),
    TPV_CLOSE_RECORD_TOTALS_INVALID: Object.freeze({
        userMessage: "El Cierre Z persistido no contiene el desglose completo de conciliación.",
        remediation: ["No repitas el cierre. Reconcilia el ticket Z, el movimiento CIERRE y la proyección CajaActual."],
        requiresReconciliation: true,
    }),
    TPV_Z_COUNT_AUDIT_DUPLICATE: Object.freeze({
        userMessage: "Hay registros duplicados de conteo para el cierre Z.",
        remediation: ["No repitas el conteo. Reconcilia la auditoría por clave idempotente y sesión."],
        requiresReconciliation: true,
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
        retryable: guidance?.retryable === true,
        requiresReconciliation: guidance?.requiresReconciliation === true,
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
