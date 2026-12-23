/*
 * MODULE: backend/internalConfig.js
 * VERSION: v12.1-SSOT-EMAIL
 * RESPONSIBILITY: canonical CMS names, business enums and shared configuration.
 * STANDARDS: single source of truth for active backend contracts.
 *
 * CONFIGURATION: only active shared runtime settings are declared here.
 */

export const ROL_WEBSITE = Object.freeze({
  ADMIN: "ADMIN",
  GESTION: "GESTION",
  ESTILISTA: "ESTILISTA",
});

// Custom Wix Site Member roles. Checked server-side with the documented
// wix-members-backend currentMember.getRoles() API; never accepted from clients.
// Existing Wix policy: customers may reschedule only when at least 24h remain.
export const BOOKING_RESCHEDULE_NOTICE_MINUTES = 1440;

export const TPV_MEMBER_ROLES = Object.freeze({
  STAFF: "ROL MIEMBROS STAFF",
  OWNER: "ROL MIEMBROS PROPIETARIO",
});

export const STAFF = Object.freeze({
  IDS: Object.freeze([
    "e556070a-6d6a-402e-8422-11133033ea76",
    "07f7344f-e7e4-4c53-854b-47fd82ac8d40",
    "9b905bfd-1a09-485d-9273-a24a20dfe648",
  ]),
  WEBSITE_ROLE_BY_RESOURCE_ID: Object.freeze({
    "e556070a-6d6a-402e-8422-11133033ea76": ROL_WEBSITE.ADMIN,
    "07f7344f-e7e4-4c53-854b-47fd82ac8d40": ROL_WEBSITE.ESTILISTA,
    "9b905bfd-1a09-485d-9273-a24a20dfe648": ROL_WEBSITE.ESTILISTA,
  }),
});

// Nombre por defecto cuando la identidad staff no se puede resolver via
// Bookings Staff API (staff.js v9, PEND-MAP-01).
// REVIEW-BY: 2027-01-31 (D-2, PEND-MAP-01). Retirar al acreditar
// cobertura completa de los nombres via Bookings Staff Members API.
export const STAFF_DEFAULT_NAME = "STAFF";

// Los writers de jornada permanecen cerrados hasta implementar y validar
// idempotencia, serialización por empleado/día y transiciones concurrentes.
// El UI disabled no es una barrera de seguridad para WebMethods públicos.
export const STAFF_CLOCKING_CONFIG = Object.freeze({
  WRITES_ENABLED: false,
  ADJUSTMENTS_ENABLED: false,
});

// CMS mutation permissions are collection- and state-specific.
// TransaccionesTPV permits constrained updates only to pending commercial intents;
// deletion is denied by both the DAL policy and the CMS beforeRemove hook.

// Logical event discriminators are not CMS collection IDs. Physical drawer events map to MovimientosCaja,
// commercial sales to TransaccionesTPV, audit events to ControlOperativo, and sessions to CajaActual.
export const TPV_COLLECTIONS = Object.freeze({
  VENTAS: "TPV_LOGICAL_VENTAS",
  VENTA_LINEAS: "TPV_LOGICAL_VENTA_LINEAS",
  PAGOS: "TPV_LOGICAL_PAGOS",
  REEMBOLSOS: "TPV_LOGICAL_REEMBOLSOS",
  MOVIMIENTOS_CAJA: "TPV_LOGICAL_MOVIMIENTOS_CAJA",
  SESIONES_CAJA: "TPV_LOGICAL_SESIONES_CAJA",
  TICKET_X: "TPV_LOGICAL_TICKET_X",
  TICKET_Z: "TPV_LOGICAL_TICKET_Z",
  AUDITORIA: "TPV_LOGICAL_AUDITORIA",
});

// Read-only mapping for previously persisted logical collection discriminators.


export const TPV_PAYMENT_METHOD = Object.freeze({
  EFECTIVO: "EFECTIVO",
  TARJETA: "TARJETA",
  BIZUM: "BIZUM",
  BONO: "BONO",
  TARJETA_REGALO: "TARJETA_REGALO",
  OTROS: "OTROS",
});
export const TPV_LEDGER_SOURCE = "TPV_LEDGER";
export const TPV_MIN_LEDGER_VERSION = 1;

// New TPV events use neutral discriminators. Historical SIMULATED_TPV_*
 // values remain read-compatible and are never emitted by new writes.
export const TPV_EVENT_MOVEMENT_TYPES = Object.freeze({
  [TPV_COLLECTIONS.VENTAS]: "TPV_SALE",
  [TPV_COLLECTIONS.VENTA_LINEAS]: "TPV_SALE_LINE",
  [TPV_COLLECTIONS.PAGOS]: "TPV_PAYMENT",
  [TPV_COLLECTIONS.REEMBOLSOS]: "TPV_REFUND",
  [TPV_COLLECTIONS.MOVIMIENTOS_CAJA]: "TPV_CASH_MOVEMENT",
  [TPV_COLLECTIONS.TICKET_X]: "TPV_TICKET_X",
  [TPV_COLLECTIONS.TICKET_Z]: "TPV_TICKET_Z",
  [TPV_COLLECTIONS.AUDITORIA]: "TPV_AUDIT",
});

export const TPV_LEGACY_EVENT_MOVEMENT_TYPES = Object.freeze({
  [TPV_COLLECTIONS.VENTAS]: "SIMULATED_TPV_SALE",
  [TPV_COLLECTIONS.VENTA_LINEAS]: "SIMULATED_TPV_SALE_LINE",
  [TPV_COLLECTIONS.PAGOS]: "SIMULATED_TPV_PAYMENT",
  [TPV_COLLECTIONS.REEMBOLSOS]: "SIMULATED_TPV_REFUND",
  [TPV_COLLECTIONS.MOVIMIENTOS_CAJA]: "SIMULATED_TPV_CASH_MOVEMENT",
  [TPV_COLLECTIONS.TICKET_X]: "SIMULATED_TPV_TICKET_X",
  [TPV_COLLECTIONS.TICKET_Z]: "SIMULATED_TPV_TICKET_Z",
  [TPV_COLLECTIONS.AUDITORIA]: "SIMULATED_TPV_AUDIT",
});

// Canonical Wix eCommerce catalog app IDs. These GUIDs are not webhook app IDs.
export const WIX_CATALOG_APP_IDS = Object.freeze({
  BOOKINGS: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
  STORES: "215238eb-22a5-4c36-9e7b-e7c08025e04e",
});

// Stable TPV-facing names retained for existing consumers; values derive from the canonical map.
export const TPV_CATALOG_APP_IDS = Object.freeze({
  WIX_STORES: WIX_CATALOG_APP_IDS.STORES,
  WIX_BOOKINGS: WIX_CATALOG_APP_IDS.BOOKINGS,
});

export const TPV_RUNTIME_POLICY = Object.freeze({
  SOURCE_TYPE: "TPV",
  SITE_ID: "188bed94-177c-4bc9-a9f0-35080d874f3e",
  LEDGER_VERSION: "TPV_LEDGER_V3",
  SCHEMA_VERSION: 3,
  TAX_COUNTRY: "ES",
  HARDWARE_ENABLED: false,
  CASH_REGISTER_SOURCE: TPV_LEDGER_SOURCE,
});

/**
 * Read-only compatibility contract for records created before the unified
 * TPV flow. Never use these values to authorize, write, reconcile or filter
 * current operational transactions.
 */


export const CATALOG_ENTRY_TYPE = Object.freeze({
  SERVICE: "SERVICE",
  PRICING_PLAN: "PRICING_PLAN",
});

export const BUSINESS_COLLECTIONS = Object.freeze({
  CAJA_ACTUAL: "CajaActual",
  CITAS_F2: "CitasF2",
  COMPLEMENTOS_CATALOGO: "ComplementosCatalogo",
  CONTROL_OPERATIVO: "ControlOperativo",
  HISTORICO_CIERRES_Z: "HistoricoCierresZ",
  LIBRO_ASIENTOS_CONTABLES_DETALLE: "LibroAsientosContablesDetalle",
  MAPA_STAFF: "MapaStaff",
  MOVIMIENTOS_CAJA: "MovimientosCaja",
  TRANSACCIONES_TPV: "TransaccionesTPV",
  REGISTROS_HORARIOS_STAFF: "RegistrosHorariosStaff",
  REGISTRO_INTEGRACION: "RegistroIntegracion",
  SERVICIOS_CATALOGO: "ServiciosCatalogo",
  QA_E2E_ANNOTATIONS: "QAE2ESimulaciones",
});

// Operational lock and idempotency state is centralized in ControlOperativo.
export const OPERATIONAL_COLLECTIONS = Object.freeze({
  CONTROL_OPERATIVO: "ControlOperativo",
});

// Campos retirados de ControlOperativo. Se rechazan en nuevas escrituras;
// no existe compatibilidad de lectura ni migracion automatica porque CMS no contiene valores.
export const CONTROL_OPERATIVO_NON_CANONICAL_FIELDS = Object.freeze([
  "payloadJson",
  "attempt",
  "leaseExpiresAt",
  "leasesExpireAt",
  "ownerToken",
  "recordNature",
  "retryAfter",
  "nextRetryAt",
  "createdAt",
  "updatedAt",
]);

// ITEM_NATURE canonico v12.0+ (SSOT-08). Los valores historical observados en la
// exportacion real del CMS (SERVICIO_PROPIO, PRODUCTO_VENTA, PRODUCTO_USO,
// GASTO_FIJO) se aceptan en lectura via data.js VALID_ITEM_NATURES pero NO
// forman parte del enum canonico de escritura.
export const ITEM_NATURE = Object.freeze({
  SERVICIO: "SERVICIO",
  PRODUCTO: "PRODUCTO",
});

export const FORBIDDEN_COLLECTIONS = Object.freeze([
  "AsientosContables",
  "EventosSistemaFacturacion",
  "FacturasRecibidas",
  "ConfiguracionFiscal",
  "LibroRegistroFacturasRecibidas",
  "PlanCuentasContables",
  "CategoriasServicio",
  "LibroRegistroFacturasExpedidas",
]);

export const RECORD_TYPE = Object.freeze({
  STAFF: "STAFF",
  GESTORIA: "GESTORIA",
  TERCERO: "TERCERO",
  CONFIG_SISTEMA: "CONFIG_SISTEMA",
});
/* CERO-DEUDA H-03/H-04 (2026-10-20): eliminados RECORDTYPECONFIGSISTEMA y el
   alias paraguas COLLECTIONS ({...BUSINESS, ...OPERATIONAL}). Cero consumidores
   en src/. SSOT canonicos: RECORD_TYPE y los grupos BUSINESS_COLLECTIONS /
   OPERATIONAL_COLLECTIONS por separado. */

export const API = Object.freeze({
  STAFF_RESOURCE_TYPE_ID: "1cd44cf8-756f-41c3-bd90-3e2ffcaf1155",
});

/* ===========================================================================
 * SDK_CONFIG — configuracion transversal de SDKs y servicios externos.
 * v12.1: TIMEOUTS y EMAIL declarados como SSOT. Cualquier modulo que
 * necesite estos valores debe leerlos aqui; cero fallbacks hard-coded en
 * los consumidores.
 * =========================================================================*/
export const SDK_CONFIG = Object.freeze({
  TZ: "Europe/Madrid",
  // Canonical Wix site currency verified from the live site properties.
  // Refund writers fail closed for orders outside this currency.
  CURRENCY_CODE: "EUR",
  LOCATION_ID: "7a12abfd-bf30-4847-bcdf-00dc573d4802",

  TIMEOUTS: Object.freeze({
    CMS_MS: 15000,
    API_MS: 15000,
    CHECKOUT_MS: 20000,
    BOOKING_CREATION_MS: 25000,
    WATCHDOG_MS: 15000,
    WEBHOOK_MS: 30000,
  }),

  CACHE: Object.freeze({
    STAFF_TTL_MS: 300000,
    STAFF_MAX_ENTRIES: 100,
    SERVICES_TTL_MS: 120000,
    SERVICES_MAX_ENTRIES: 500,
    DAYS_CACHE_VERSION: "v1",
  }),

  SECURITY: Object.freeze({
    SECRET_CACHE_TTL_MS: 300000,
  }),

  EVENTS: Object.freeze({
    RETRY_ATTEMPTS: 3,
    RETRY_BASE_BACKOFF_MS: 1000,
  }),

  JOBS: Object.freeze({
    AUDIT_RETENTION_DAYS: 90,
    // Límite de registros DUAL_CACHE expirados a retirar lógicamente por ejecución.
    // La evidencia CMS se conserva; el estado/TTL se invalida mediante CAS.
    DUAL_CACHE_CLEANUP_LIMIT: 500,
    DAYS_CACHE_CLEANUP_LIMIT: 500,
    FISCAL_RECOVERY_BATCH_SIZE: 25,
    FISCAL_DAILY_MAX_PAGES: 50,
  }),

});

/** Fiscal registry exports remain read-only pending their separate AEAT/SIF approval. */
export const FISCAL_EXTERNAL_INTEGRATION_READ_ONLY = true;

/**
 * TPV fiscal ledger/outbox writes stay disabled until AEAT contracts, CMS
 * collection readiness and isolated TEST_EXTERNAL write evidence are approved.
 * This gate does not disable commercial sale recording or cash-session logic.
 */
export const AEAT_TPV_FISCAL_WRITES_ENABLED = false;

/** Legacy caja fiscal writers are retired; keep their compatibility endpoints disabled. */
export const LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false;

/** All outbound AEAT gateway/worker communication stays disconnected. */
export const AEAT_EXTERNAL_COMMUNICATIONS_ENABLED = false;

/**
 * Booking participant notifications remain disabled until a separately reviewed
 * production release explicitly enables the customer-notification path.
 * QA/Preview bookings must never inherit notifications from the cutover date.
 */
export const BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false;

export const PRODUCTION_CUTOVER_DATE = "2027-01-01";

export function isProductionDate(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SDK_CONFIG.TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const localDate = fields.year + "-" + fields.month + "-" + fields.day;
  return localDate >= PRODUCTION_CUTOVER_DATE;
}

export const BOOKING_STATUS = Object.freeze({
  CREATED: "CREATED",
  PENDING: "PENDING",
  CONFIRMED: "CONFIRMED",
  DECLINED: "DECLINED",
  WAITING_LIST: "WAITING_LIST",
  CANCELED: "CANCELED",
  REFUNDED: "REFUNDED",
});

/* CERO-DEUDA H-05 (2026-10-20): INACTIVE_BOOKING_STATUSES eliminado. Cero
   consumidores en src/; los filtros de estados inactivos se declaran inline
   donde son necesarios (unica fuente de verdad: BOOKING_STATUS + dominio
   CITAS_BOOKING_STATUS). */

export const PAYMENT_STATUS = Object.freeze({
  UNDEFINED: "UNDEFINED",
  NOT_PAID: "NOT_PAID",
  // FASE1-P0 (MATRIZ alias F): el alias UNPAID queda ERRADICADO. El valor
  // canonico es NOT_PAID; CITAS_PAYMENT_STATUS.UNPAID es dominio de lectura
  // historical del CMS y no sustituye este enum.
  PENDING_PAYMENT: "PENDING_PAYMENT",
  PENDING_LEDGER: "PENDING_LEDGER",
  PAID: "PAID",
  PARTIALLY_PAID: "PARTIALLY_PAID",
  REFUNDED: "REFUNDED",
  PARTIALLY_REFUNDED: "PARTIALLY_REFUNDED",
  EXEMPT: "EXEMPT",
});

/* ===========================================================================
 * BLOQUE RESTAURADO (v5010.11): constantes consumidas por los modulos de
 * src/. Valores verificados contra los usos reales (comparaciones con
 * literales del ledger fiscal, espejo publico mmUtils.js, enums citados por
 * validation.js/cajas.web.js/crons.js y fixtures de las suites node --test).
 * =========================================================================*/

// Identidad de apps Wix usada por events.js / citasManager.web.js /
// bookingSaga.js al filtrar webhooks y crear bookings.
export const APP_IDS = Object.freeze({
  BOOKINGS: "bookings",
});

// CERO-DEUDA ZC-07: export JWT eliminado (generateJWT/verifyJWT ya no
// existen en securityEngine.js; no hay consumidores de config JWT).

// SSOT backend de busqueda de slots. public/mmUtils.js mantiene un espejo
// frontend-safe cuya paridad queda cubierta por BUTIL-CONFIG-01.
export const SLOT_SEARCH = Object.freeze({
  DIAS_LIMITE: 15,
  MINUTOS_TOLERANCIA: 120,
});

// Capa 1 — reservas: constantes de presentacion y caducidad.
export const DTO_CONFIG = Object.freeze({
  MINUTOS_INTERVALO_INICIO: 30,
});

export const DAYS_CACHE_CONFIG = Object.freeze({
  TTL_MS: 300000,
});

export const DISPLAY_TOKEN_CONFIG = Object.freeze({
  TTL_MS: 1800000,
  MAX_ATTEMPTS: 5,
});

// Rate limiting GCRA por superficie; security.js consume estas políticas.
// TPV_READ reserva margen para las lecturas CASHIER_STATE previas/posteriores a escrituras.
export const RATE_LIMITS = Object.freeze({
  DEFAULT: Object.freeze({ MAX_REQUESTS: 20, WINDOW_MS: 5000 }),
  PUBLIC_BOOKING: Object.freeze({ MAX_REQUESTS: 5, WINDOW_MS: 10000 }),
  RESERVAS: Object.freeze({ MAX_REQUESTS: 20, WINDOW_MS: 5000 }),
  AVAILABILITY: Object.freeze({ MAX_REQUESTS: 12, WINDOW_MS: 5000 }),
  DISPLAY_TOKEN: Object.freeze({ MAX_REQUESTS: 5, WINDOW_MS: 60000 }),
  TPV_WRITE: Object.freeze({ MAX_REQUESTS: 20, WINDOW_MS: 5000 }),
  TPV_READ: Object.freeze({ MAX_REQUESTS: 60, WINDOW_MS: 5000 }),
});

// Parametros de concurrencia/transaccion (bookingCore.js BCORE-*, crons.js).
export const CONCURRENCY = Object.freeze({
  DEFAULT_DURATION_MIN: 60,
  MS_LATIDO: 15000,
  MS_TTL_MUTEX: 300000,
  TRANSACTION_LEASE_MS: 300000,
  TRANSACTION_MAX_WAIT_MS: 3000,
  TRANSACTION_POLL_BASE_MS: 250,
});

// Global mutex for append-only MovimientosCaja sequence/hash-chain writes.
export const FISCAL_LEDGER_LOCK_CONFIG = Object.freeze({
  ID: "FISCAL_LEDGER_CHAIN_LOCK",
  DEDUPE_KEY: "FISCAL_LEDGER_HASH_SEQUENCE",
  TTL_MS: 600000,
  WAIT_MS: 3000,
  POLL_MS: 100,
  SERVICE_ID: "00000000-0000-4000-8000-000000000001",
  RESOURCE_ID: "00000000-0000-4000-8000-000000000002",
});
export const ACCOUNTING_LEDGER_LOCK_CONFIG = Object.freeze({
  ID: "ACCOUNTING_LEDGER_LOCK_GLOBAL",
  DEDUPE_KEY: "ACCOUNTING_LEDGER_LOCK_GLOBAL",
  SERVICE_ID: "00000000-0000-4000-8000-000000000001",
  RESOURCE_ID: "00000000-0000-4000-8000-000000000002",
  TTL_MS: 300000,
  WAIT_MS: 3000,
  POLL_MS: 100,
});


// Singleton ids de caja (cajas.web.js ALN-04, eventLog.js).
export const SINGLETONS = Object.freeze({
  CAJA_PRINCIPAL: "CAJA_PRINCIPAL",
  CAJA_ACTUAL_ITEM_ID: "SINGLE_ITEM_ID",
});

// Enum de estados de caja. Canonico: ABIERTA/CERRADA.
export const CASH_REGISTER_STATUS = Object.freeze({
  ABIERTA: "ABIERTA",
  CERRADA: "CERRADA",
  // Explicit simulation sentinel used only by the isolated test bank.
  SIMULACION: "SIMULACION",
});

// Tipos de cita internos (ledger CitasF2). CERO-ALIAS v13.0: el dominio de
// persistencia CitasF2 usa EXACTAMENTE el mismo vocabulario canonico que el
// plano interno PAYMENT_STATUS/BOOKING_STATUS (ingles, mayusculas, sin
// traducciones es). Mapear dos enums distintos sobre la misma coleccion era
// una divergencia SSOT real: bookingCore escribia PENDING/NOT_PAID mientras
// las proyecciones leian ESPANOL -> filas invisibles para cualquier guard.
// Ahora hay UN solo estado canonicoy _toCms* son identity-safe.
export const CITAS_BOOKING_STATUS = Object.freeze({
  PENDING: "PENDING",
  CONFIRMED: "CONFIRMED",
  COMPLETED: "COMPLETED",
  CANCELED: "CANCELED",
  // UNIT-ENUM-01 fix: el SDK BOOKING_STATUS.REFUNDED debe traducirse a un
  // estado CMS canonico. Sin esta clave, _toCmsBookingStatus("REFUNDED")
  // caia al fallback literal y violaba el contrato de pertenencia al enum.
  REFUNDED: "REFUNDED",
  NO_SHOW: "NO_SHOW",
});

export const CITAS_PAYMENT_STATUS = Object.freeze({
  NOT_PAID: "NOT_PAID",
  PENDING_PAYMENT: "PENDING_PAYMENT",
  PENDING_LEDGER: "PENDING_LEDGER",
  PAID: "PAID",
  PARTIALLY_PAID: "PARTIALLY_PAID",
  REFUNDED: "REFUNDED",
  PARTIALLY_REFUNDED: "PARTIALLY_REFUNDED",
  EXEMPT: "EXEMPT",
  UNDEFINED: "UNDEFINED",
});

// Tipo de booking (SIMPLE / DUAL F1 / DUAL F2). SSOT-KEYFIELD v13 CitasF2
// Apartado 2 (decisión de usuario, cierra ADR P2): canones FISICOS en la
// coleccion son DUAL_F1 / DUAL_F2. Las variantes sin guion (DUALF1/DUALF2)
// quedan ERRADICADAS como ID historical: se promueven al canon en toda escritura
// via normalizeBookingType (frontera unica de entrada).
export const BOOKING_TYPE = Object.freeze({
  SIMPLE: "SIMPLE",
  DUAL_F1: "DUAL_F1",
  DUAL_F2: "DUAL_F2",
});

// Normaliza los valores historicos DUALF1/DUALF2 al formato canonico persistido.
export function normalizeBookingType(value) {
  const s = String(value == null ? "" : value).trim().toUpperCase();
  // Los valores historicos DUALF1/DUALF2 se convierten al formato canonico con guion.
  if (s === "DUALF1") return BOOKING_TYPE.DUAL_F1;
  if (s === "DUALF2") return BOOKING_TYPE.DUAL_F2;
  if (s === "DUAL-F1") return BOOKING_TYPE.DUAL_F1;
  if (s === "DUAL-F2") return BOOKING_TYPE.DUAL_F2;
  if (s === BOOKING_TYPE.DUAL_F1 || s === BOOKING_TYPE.DUAL_F2 || s === BOOKING_TYPE.SIMPLE) {
    return s;
  }
  // Missing values stay missing: the write-boundary validator must reject them.
  // SIMPLE is a business decision and must be supplied explicitly by the caller.
  return s;
}

export function isDualBookingType(value) {
  const t = normalizeBookingType(value);
  return t === BOOKING_TYPE.DUAL_F1 || t === BOOKING_TYPE.DUAL_F2;
}

// Canal de origen de la operacion (events.js, validaciones).
export const CHANNEL_TYPE = Object.freeze({
  ONLINE: "ONLINE",
  PRESENCIAL: "PRESENCIAL",
});

// Opciones nativas de pago de Wix Bookings Writer V2.
// La fase F2 sin coste usa OFFLINE; no se inventa un enum NO_FEE:
// noFee es un booleano de metadata en la proyeccion CMS.
export const BOOKING_PAYMENT_OPTION = Object.freeze({
  ONLINE: "ONLINE",
  OFFLINE: "OFFLINE",
});

// Valores canonicos admitidos para MovimientosCaja.paymentMethod.
// ONLINE identifica el canal de origen y nunca es un metodo de pago.
// Wix Payments se persiste como WIX_PAYMENTS.
export const PAYMENT_METHOD = Object.freeze({
  EFECTIVO: "EFECTIVO",
  TARJETA: "TARJETA",
  BIZUM: "BIZUM",
  TRANSFERENCIA: "TRANSFERENCIA",
  WIX_PAYMENTS: "WIX_PAYMENTS",
});

// Tipos de movimiento del ledger de caja (cajas.web.js). Default historico:
// "VENTA" (cajas.web.js L544).
export const MOVEMENT_TYPE = Object.freeze({
  VENTA: "VENTA",
  VENTA_ONLINE: "VENTA_ONLINE",
  ANTICIPO: "ANTICIPO",
  REEMBOLSO: "REEMBOLSO",
  DEVOLUCION: "DEVOLUCION",
  DEVOLUCION_SERVICIO: "DEVOLUCION_SERVICIO",
  PROPINA: "PROPINA",
  AJUSTE: "AJUSTE",
});

// Estados del registro de control operativo (ControlOperativo, ADR-05).
export const CONTROL_STATUS = Object.freeze({
  PENDING: "PENDING",
  ACTIVE: "ACTIVE",
  OPEN: "OPEN",
  EXECUTED: "EXECUTED",
  COMPLETED: "COMPLETED",
  CLOSED: "CLOSED",
  RESOLVED: "RESOLVED",
  FAILED: "FAILED",
});

// Tipos de registro de ControlOperativo.
// La Biblia SSOT v10.0 entregada exige RATE_LIMIT persistido en esta coleccion.
// Las referencias a una supuesta v13.0 en comentarios historicos no tienen
// un documento normativo v13.0 en el repositorio ni entre las fuentes aportadas;
// por tanto no prevalecen sobre la SSOT aprobada disponible.
// DISPLAY_TOKEN tiene ciclo de vida propio; DEDUPE_KEY y LEDGER_IDEMPOTENCY
// son claims durables y quedan fuera de la purga de IDEMPOTENCY a 24 h.
export const CONTROL_TYPE = Object.freeze({
  ALERT: "ALERT",
  COMPENSATION: "COMPENSATION",
  DAYS_CACHE: "DAYS_CACHE",
  DISPLAY_TOKEN: "DISPLAY_TOKEN",
  DUAL_CACHE: "DUAL_CACHE",
  // Durable deduplication claims are not eligible for the 24h booking-control purge.
  DEDUPE_KEY: "DEDUPE_KEY",
  LEDGER_IDEMPOTENCY: "LEDGER_IDEMPOTENCY",
  IDEMPOTENCY: "IDEMPOTENCY",
  SLOT_LOCK: "SLOT_LOCK",
  RATE_LIMIT: "RATE_LIMIT",
  SYSTEM_FLAG: "SYSTEM_FLAG",
  WEBHOOK_CLAIM: "WEBHOOK_CLAIM",
  WEBHOOK_EVENT: "WEBHOOK_EVENT",
  TPV_REFUND_LOCK: "TPV_REFUND_LOCK",
  TPV_SESSION_LOCK: "TPV_SESSION_LOCK",
  TPV_PHYSICAL_LEDGER_LOCK: "TPV_PHYSICAL_LEDGER_LOCK",
  TPV_AUDIT_EVENT: "TPV_AUDIT_EVENT",
});

export const WEBHOOK_CLAIM_STATUS = Object.freeze({
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  FAILED_RETRYABLE: "FAILED_RETRYABLE",
});

// Least-privilege policy for mutable operational CAS consumers.
// WEBHOOK_EVENT remains append-only; only WEBHOOK_CLAIM stores mutable claim state.
// Every patch must target a mutable ControlOperativo record type and carry
// its compare-and-swap condition. Append-only WEBHOOK_EVENT and ledgers are
// deliberately excluded.
export const DATA_ACCESS_BULK_PATCH_POLICY = Object.freeze({
  [OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO]: Object.freeze({
    [CONTROL_TYPE.IDEMPOTENCY]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType"]),
      anyConditionFields: Object.freeze(["heartbeatAt", "version"]),
      allowedConditionFields: Object.freeze(["controlType", "heartbeatAt", "version"]),
      fields: Object.freeze({
        payload: Object.freeze(["SET_FIELD"]),
        expiresAt: Object.freeze(["SET_FIELD"]),
        heartbeatAt: Object.freeze(["SET_FIELD"]),
        attempts: Object.freeze(["SET_FIELD"]),
        serviceId: Object.freeze(["SET_FIELD"]),
        traceId: Object.freeze(["SET_FIELD"]),
        version: Object.freeze(["SET_FIELD", "INCREMENT_FIELD"]),
        bookingId: Object.freeze(["SET_FIELD", "REMOVE_FIELD"]),
      }),
    }),
    [CONTROL_TYPE.RATE_LIMIT]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType", "version"]),
      anyConditionFields: Object.freeze([]),
      allowedConditionFields: Object.freeze(["controlType", "version"]),
      fields: Object.freeze({
        payload: Object.freeze(["SET_FIELD"]),
        requestCount: Object.freeze(["INCREMENT_FIELD"]),
        version: Object.freeze(["INCREMENT_FIELD"]),
        expiresAt: Object.freeze(["SET_FIELD"]),
      }),
    }),
    [CONTROL_TYPE.DUAL_CACHE]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType"]),
      anyConditionFields: Object.freeze(["expiresAt"]),
      allowedConditionFields: Object.freeze(["controlType", "expiresAt"]),
      fields: Object.freeze({
        status: Object.freeze(["SET_FIELD"]),
        expiresAt: Object.freeze(["SET_FIELD"]),
      }),
    }),
    [CONTROL_TYPE.DAYS_CACHE]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType"]),
      anyConditionFields: Object.freeze(["expiresAt"]),
      allowedConditionFields: Object.freeze(["controlType", "expiresAt"]),
      fields: Object.freeze({
        status: Object.freeze(["SET_FIELD"]),
        expiresAt: Object.freeze(["SET_FIELD"]),
      }),
    }),
    [CONTROL_TYPE.DISPLAY_TOKEN]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType"]),
      anyConditionFields: Object.freeze(["expiresAt"]),
      allowedConditionFields: Object.freeze(["controlType", "expiresAt"]),
      fields: Object.freeze({
        status: Object.freeze(["SET_FIELD"]),
        expiresAt: Object.freeze(["SET_FIELD"]),
        version: Object.freeze(["SET_FIELD", "INCREMENT_FIELD"]),
      }),
    }),
    [CONTROL_TYPE.SLOT_LOCK]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType"]),
      anyConditionFields: Object.freeze(["version", "expiresAt"]),
      allowedConditionFields: Object.freeze(["controlType", "version", "status", "expiresAt"]),
      fields: Object.freeze({
        status: Object.freeze(["SET_FIELD"]),
        expiresAt: Object.freeze(["SET_FIELD"]),
        heartbeatAt: Object.freeze(["SET_FIELD"]),
        payload: Object.freeze(["SET_FIELD"]),
        version: Object.freeze(["SET_FIELD", "INCREMENT_FIELD"]),
        serviceId: Object.freeze(["SET_FIELD"]),
      }),
    }),
    [CONTROL_TYPE.SYSTEM_FLAG]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType", "version"]),
      anyConditionFields: Object.freeze([]),
      allowedConditionFields: Object.freeze(["controlType", "version"]),
      fields: Object.freeze({
        payload: Object.freeze(["SET_FIELD"]),
        version: Object.freeze(["INCREMENT_FIELD"]),
        traceId: Object.freeze(["SET_FIELD"]),
      }),
    }),
    [CONTROL_TYPE.WEBHOOK_CLAIM]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType", "status", "traceId", "version"]),
      anyConditionFields: Object.freeze([]),
      allowedConditionFields: Object.freeze(["controlType", "status", "traceId", "version"]),
      fields: Object.freeze({
        status: Object.freeze(["SET_FIELD"]),
        payload: Object.freeze(["SET_FIELD"]),
        attempts: Object.freeze(["SET_FIELD"]),
        expiresAt: Object.freeze(["SET_FIELD"]),
        version: Object.freeze(["INCREMENT_FIELD"]),
        traceId: Object.freeze(["SET_FIELD"]),
      }),
    }),
    [CONTROL_TYPE.TPV_REFUND_LOCK]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType", "version", "status"]),
      anyConditionFields: Object.freeze([]),
      allowedConditionFields: Object.freeze(["controlType", "version", "status", "expiresAt"]),
      fields: Object.freeze({
        status: Object.freeze(["SET_FIELD"]),
        payload: Object.freeze(["SET_FIELD"]),
        expiresAt: Object.freeze(["SET_FIELD"]),
        traceId: Object.freeze(["SET_FIELD"]),
        version: Object.freeze(["INCREMENT_FIELD"]),
      }),
    }),
    [CONTROL_TYPE.TPV_SESSION_LOCK]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType", "version", "status"]),
      anyConditionFields: Object.freeze([]),
      allowedConditionFields: Object.freeze(["controlType", "version", "status", "expiresAt"]),
      fields: Object.freeze({
        status: Object.freeze(["SET_FIELD"]),
        payload: Object.freeze(["SET_FIELD"]),
        expiresAt: Object.freeze(["SET_FIELD"]),
        traceId: Object.freeze(["SET_FIELD"]),
        version: Object.freeze(["INCREMENT_FIELD"]),
      }),
    }),
    [CONTROL_TYPE.TPV_PHYSICAL_LEDGER_LOCK]: Object.freeze({
      requiredConditionFields: Object.freeze(["controlType", "version", "status"]),
      anyConditionFields: Object.freeze([]),
      allowedConditionFields: Object.freeze(["controlType", "version", "status", "expiresAt"]),
      fields: Object.freeze({
        status: Object.freeze(["SET_FIELD"]),
        payload: Object.freeze(["SET_FIELD"]),
        expiresAt: Object.freeze(["SET_FIELD"]),
        traceId: Object.freeze(["SET_FIELD"]),
        version: Object.freeze(["INCREMENT_FIELD"]),
      }),
    }),
  }),
});


/*
 * Central CMS write allowlist. TransaccionesTPV permits constrained updates only;
 * append-only ledgers and TPV commercial intents are excluded from removal.
 * No physical bulk deletion is permitted; ephemeral controls are retired by CAS.
 */
export const DATA_ACCESS_WRITE_POLICY = Object.freeze({
  insertCollections: Object.freeze([
    BUSINESS_COLLECTIONS.CONTROL_OPERATIVO,
    BUSINESS_COLLECTIONS.CITAS_F2,
    BUSINESS_COLLECTIONS.MAPA_STAFF,
    BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF,
    BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
    BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
    BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z,
    BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE,
    BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION,
    BUSINESS_COLLECTIONS.CAJA_ACTUAL,
    "AeatFiscalLedger",
    "AeatFiscalOutbox",
  ]),
  updateCollections: Object.freeze([
    BUSINESS_COLLECTIONS.MAPA_STAFF,
    BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
    BUSINESS_COLLECTIONS.CONTROL_OPERATIVO,
    BUSINESS_COLLECTIONS.CAJA_ACTUAL,
    BUSINESS_COLLECTIONS.CITAS_F2,
    "AeatFiscalOutbox",
  ]),
  saveCollections: Object.freeze([
    BUSINESS_COLLECTIONS.CONTROL_OPERATIVO,
    BUSINESS_COLLECTIONS.CAJA_ACTUAL,
  ]),
  removeCollections: Object.freeze([
    BUSINESS_COLLECTIONS.CONTROL_OPERATIVO,
  ]),
  bulkRemoveCollections: Object.freeze([]),
  mutableControlTypes: Object.freeze([
    CONTROL_TYPE.ALERT,
    CONTROL_TYPE.COMPENSATION,
    CONTROL_TYPE.DEDUPE_KEY,
    CONTROL_TYPE.IDEMPOTENCY,
    CONTROL_TYPE.SYSTEM_FLAG,
    CONTROL_TYPE.DISPLAY_TOKEN,
    CONTROL_TYPE.DUAL_CACHE,
    CONTROL_TYPE.DAYS_CACHE,
  ]),
  removableControlTypes: Object.freeze([
    CONTROL_TYPE.DAYS_CACHE,
    CONTROL_TYPE.DISPLAY_TOKEN,
    CONTROL_TYPE.DUAL_CACHE,
    CONTROL_TYPE.RATE_LIMIT,
    CONTROL_TYPE.SLOT_LOCK,
  ]),
});

// Estados de proyeccion del log fiscal (eventLog.js).
export const PROJECTION_STATUS = Object.freeze({
  OK: "OK",
  ERROR: "ERROR",
  PENDIENTE: "PENDIENTE",
});

// Tipos de evento del log fiscal (eventLog.js, events.js).
export const EVENT_TYPE = Object.freeze({
  VENTA_LINEA: "VENTA_LINEA",
  COMPRA_LINEA: "COMPRA_LINEA",
  RECTIFICATIVA: "RECTIFICATIVA",
  AJUSTE: "AJUSTE",
  CIERRE_Z: "CIERRE_Z",
});

// Rol fiscal del tercero (Veri*factu).
export const FISCAL_ROLE = Object.freeze({
  EMISOR: "EMISOR",
  RECEPTOR: "RECEPTOR",
});

// Tipos de tercero.
export const THIRD_PARTY_TYPE = Object.freeze({
  CLIENTE: "CLIENTE",
  STAFF: "STAFF",
  PROVEEDOR: "PROVEEDOR",
  EMISOR: "EMISOR",
});

// Tipos de factura SII (events.js usa F1/F2/R1; audit.e2e admite serie completa).
export const TIPO_FACTURA = Object.freeze({
  F1: "F1",
  F2: "F2",
  F3: "F3",
  R1: "R1",
  R2: "R2",
  R3: "R3",
  R4: "R4",
  R5: "R5",
});

// Tipos de compensacion del saga (bookingSaga.js).
export const COMPENSATION_KIND = Object.freeze({
  CANCEL_BOOKING: "CANCEL_BOOKING",
});

export const COMPENSATION_STATUS = Object.freeze({
  PENDING: "PENDING",
  EXECUTED: "EXECUTED",
  FAILED: "FAILED",
});

// Motivos de correccion contable (events.js).
export const CORRECTION_REASON = Object.freeze({
  OTRAS: "OTRAS",
});

// Tipos de fichaje (horario.web.js, validation.js).
export const CLOCK_EVENT_TYPE = Object.freeze({
  ENTRADA: "ENTRADA",
  SALIDA: "SALIDA",
  PAUSA_INICIO: "PAUSA_INICIO",
  PAUSA_FIN: "PAUSA_FIN",
});

export const CLOCK_REGISTERED_BY = Object.freeze({
  SELF: "SELF",
  MANAGER: "MANAGER",
});

// Tipos de registro horario (horario.web.js).
export const RECORD_TYPE_HORARIOS = Object.freeze({
  REGULAR: "REGULAR",
  AJUSTE: "AJUSTE",
});

// Nombres de campos de RegistrosHorariosStaff (horario.web.js F.*).
export const REGISTROS_HORARIOS_FIELDS = Object.freeze({
  RESOURCE_ID: "resourceId",
  MEMBER_ID: "memberId",
  STAFF_NAME: "staffName",
  RECORD_ID: "recordId",
  CLOCK_EVENT_TYPE: "clockEventType",
  RECORD_TYPE: "recordType",
  SOURCE: "source",
  RECORDED_AT: "recordedAt",
  RECORDED_TIME: "recordedTime",
  WORK_DATE: "workDate",
  DAY_KEY: "dayKey",
  MONTH_KEY: "monthKey",
  TIME_ZONE: "timeZone",
  REGISTERED_BY: "registeredBy",
  REGISTERED_BY_MEMBER_ID: "registeredByMemberId",
  ADJUSTMENT_REASON: "adjustmentReason",
  DEVICE_IP_ADDRESS: "deviceIpAddress",
  META: "meta",
  RECORD_HASH: "recordHash",
  SCHEMA_VERSION: "schemaVersion",
  TRACE_ID: "traceId",
  SIGNATURE: "signature",
  PREVIOUS_RECORD_HASH: "previousRecordHash",
});

export const CLOCK_RECORD_SOURCE = Object.freeze({
  WIX_WEB_METHOD: "WIX_WEB_METHOD",
});

export const TIMECLOCK_SCHEMA_VERSION = "1";

// Logical booking field identifiers consumed by bookingCore.js,
// citasManager.web.js and events.js. CASH_MOVEMENT_ID and ORDER_ID remain
// active writer/reader fields; do not remove them based on the superseded v14
// note below. Their physical CMS presence must be confirmed from the current
// collection schema before claiming Wix Runtime compatibility.
// SSOT-KEYFIELD-01: bookingStatus is canonical; status is not an alias.
// MATRIZ v15: staffResourceId, startDate and endDate are retired; resourceId,
// slotStart and slotEnd are the canonical fields.
export const BOOKING_FIELDS = Object.freeze({
  BOOKING_ID: "bookingId",
  BOOKING_TYPE: "bookingType",
  CATALOG_ID: "catalogId",
  CASH_MOVEMENT_ID: "cashMovementId",
  CONTACT_DETAILS: "contactDetails",
  DATE_YMD: "dateYmd",
  META: "meta",
  ORDER_ID: "orderId",
  PAIR_TOKEN: "pairToken",
  PAYMENT_STATUS: "paymentStatus",
  RESOURCE_ID: "resourceId",
  REVISION: "revision",
  SCHEDULE_ID: "scheduleId",
  SERVICE_ID: "serviceId",
  SLOT_END: "slotEnd",
  SLOT_START: "slotStart",
  TIME_ZONE: "timeZone",
  STATUS: "bookingStatus",
  THIRD_PARTY_ID: "thirdPartyId",
  TOTAL_AMOUNT: "totalAmount",
  TRACE_ID: "traceId",
});

// SSOT-KEYFIELD-02 / v14 (Matriz MovimientosCaja Apartado 2, decision de
// usuario 2026-10-20): el contrato vivo de claves del ledger son las literales
// canonicas AEAT/SSOT escritas directamente por los escritores
// (numSerieFactura, fechaExpedicionFactura, totalAmount, recordHash, ...) y el
// mapa unico MOVEMENT_HISTORICAL_READ_ALIASES de abajo. El antiguo espejo
// MOVEMENT_FIELDS quedo ERRADICADO por codigo muerto (0 consumidores verificados
// por grep; duplicaba literales ya presentes en los writers).

// =============================================================================
// SSOT-KEYFIELD-02 (Matriz MovimientosCaja, Apartado 2): mapa canon -> aliases
// historical tolerados SOLO en lectura de documentos historicos pre-migracion.
// Fuente unica de verdad para los helpers de lectura dual (data.js y
// cajas.web.js comparten este contrato; cero duplicacion de listas).
// JAMAS usar las claves alias en escrituras nuevas: normalizeMovementKeys,
// invocada por MovimientosCaja_beforeInsert, rechaza las claves historical.
// =============================================================================
// REVIEW-BY: 2027-01-31. Re-evaluar fallback de lectura tras medir
// consumo de aliases historicos en MovimientosCaja; no usar en escrituras.
export const MOVEMENT_HISTORICAL_READ_ALIASES = Object.freeze({
  // MATRIZ v15 Bloque 1 apartado 5 (MovimientosCaja) + decision de usuario:
  // amount y totalAmount COEXISTEN como claves canonicas propias hasta cerrar
  // el ADR de la formula fiscal (amount = importe base; totalAmount = total
  // cobrado con impuestos). Ninguna es alias de la otra: no se promueven ni
  // destruyen entre si. "importeTotal" sigue siendo alias historical de lectura.
  // Clave canonica "amount" propia (no figuran en este mapa: es clave SSOT,
  // no alias); solo sus literales historical se toleran en lectura historica.
  amount: ["importe", "baseImponible"],
  totalAmount: ["importeTotal"],
  numSerieFactura: ["invoiceNumber", "numTicketFactura"],
  fechaExpedicionFactura: ["invoiceIssueDate"],
  taxBase: ["baseImponibleOImporteNoSujeto", "taxableBaseOrNonSubjectAmount", "taxableAmount"],
  // MATRIZ v15 Bloque 2 (campos eliminados): cuotaTotal queda ERRADICADA del
  // ledger; la cuota fiscal canónica es taxAmount. Los docs históricos con
  // cuotaTotal se leen via este contrato de tolerancia (nunca se reescriben).
  taxAmount: ["cuotaRepercutida", "cuotaIva"],
  tipoImpositivo: ["taxRate", "tasaIva"],
  tipoFactura: ["invoiceType", "claveRegistroFactura"],
  nifEmisor: ["issuerTaxId"],
  nifDestinatario: ["recipientTaxId", "nifTercero"],
  recipientLegalName: ["nombreRazonDestinatario", "razonSocialTercero"],
  claveRegimen: ["regimeKey"],
  calificacionOperacion: ["operationClassification"],
  operacionExenta: ["exemptOperation"],
  inversionSujetoPasivo: ["reverseCharge"],
  irpfWithholdingAmount: ["importeRetencionIRPF"],
  surchargeAmount: ["cuotaRecargoEquivalencia", "importeRecargoEquivalencia"],
  previousInvoiceId: ["idFacturaAnterior", "idFacturaRectificada"],
  tipoRectificativa: ["correctionType"],
  fechaOperacion: ["operationDate", "diaKey"],
  recordTimestamp: ["registeredAt", "fechaHoraHusoGenRegistro"],
  operationDescription: ["concept", "concepto", "descripcionOperacion", "description"],
  payloadFiscal: ["fiscalPayload"],
  desgloseDetallado: ["detailedBreakdown", "desgloseImpuestos"],
  linkedBookingIds: ["reservaIdVinculada", "reservationIdLinked"],
  movementType: ["tipoMovimiento"],
  paymentMethod: ["medioPago"],
  // MATRIZ v15 Bloque 2 (campos eliminados): recordHash queda ERRADICADA como
  // clave fisica de MovimientosCaja; la huella canónica del dominio caja/
  // fiscal es "hash". El alias NO se tolera en lectura: el hook promueve
  // docs históricos a "hash" en su próximo update autorizado y los lectores
  // usan readMovementHash (clave directa). Dominio contable: recordHash sigue
  // siendo canónico (LIBRO_HISTORICAL_WRITE_FIELDS); por dominio, no duplicidad.
  hash: ["currentRecordHash", "hashCadena", "huella"],
  operationNature: ["naturalezaOperacion"],
  recordSource: ["origen"],
});

// Lista plana alias->canon derivada del mapa anterior (inversion). Unica
// fuente para readMovementField y para la normalizacion destructiva del hook
// MovimientosCaja_beforeInsert; agregar un alias al mapa basta para que
// lectura dual, normalizacion y guardia de coherencia lo conozcan (cero
// listas paralelas). Los escritores internos (POS/cajas) entregan claves de
// dominio (invoiceNumber, taxRate, ...); el hook las PROMUEVE a su canon SSOT
// antes de persistir: ningun alias sobrevive al ledger.
export const MOVEMENT_ALIAS_TO_CANON = Object.freeze(
  Object.entries(MOVEMENT_HISTORICAL_READ_ALIASES).reduce((acc, [canon, aliases]) => {
    for (const a of aliases) acc[a] = canon;
    return acc;
  }, {})
);

// Normalizacion destructiva de entrada (unica implementacion, compartida por
// el motor fiscal eventLog.registrarEventoEconomico y el hook
// data.MovimientosCaja_beforeInsert — SSOT-KEYFIELD-02 / HOOK-CAJA-06):
// promueve cada alias de su dominio al valor canonico SSOT y elimina el
// alias del documento. Reglas:
//   - canon presente + alias igual  -> se elimina el alias (idempotente).
//   - canon presente + alias distinto -> prevalece el valor canonico.
//   - solo alias                     -> se promueve a la clave canonica.
// Despues de esta funcion el objeto NO contiene ninguna clave historical del
// dominio MovimientosCaja. Devuelve el mismo objeto (mutacion controlada en
// copias locales del caller).
export function normalizeMovementKeys(item) {
  if (!item || typeof item !== "object") return item;
  // MATRIZ v15 (recordHash ERRADICADA del ledger): migracion explicita de
  // docs historicos que aun entregan recordHash como huella de caja. Se
  // promueve ANTES del mapa de aliases porque recordHash ya no figura en el
  // contrato de lectura (erradicacion total, sin tolerancia pasiva).
  if ("recordHash" in item) {
    const historicalVal = item.recordHash;
    delete item.recordHash;
    if (historicalVal !== undefined && historicalVal !== null && historicalVal !== "" &&
        (item.hash === undefined || item.hash === null || item.hash === "")) {
      item.hash = historicalVal;
    }
  }
  for (const [alias, canonicalKey] of Object.entries(MOVEMENT_ALIAS_TO_CANON)) {
    if (!(alias in item)) continue;
    const aliasVal = item[alias];
    delete item[alias];
    if (aliasVal === undefined || aliasVal === null || aliasVal === "") continue;
    const canonVal = item[canonicalKey];
    if (canonVal === undefined || canonVal === null || canonVal === "") {
      item[canonicalKey] = aliasVal;
    }
  }
  return item;
}

// Tipos impositivos IVA Espana (rigor fiscal Ley 28/2014 RDL).
export const IVA_RATES = Object.freeze({
  GENERAL: 0.21,
  REDUCIDO: 0.10,
  SUPERREDUCIDO: 0.04,
  CERO: 0,
});

// Patron GUID canonico (VAL-R3-05: SSOT unico, validation.js/staff.js).
const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidGuid(value) {
  return typeof value === "string" && GUID_REGEX.test(value.trim());
}

/* buildInvoiceNumber no pertenece a esta SSOT: no hay consumidor activo
   que justifique un helper de numeración fiscal aquí. Mantener la numeración
   dentro del módulo fiscal propietario del contrato vigente. */

/** Central AEAT environment gate; production approval remains deliberately false. */
export const AEAT_ENVIRONMENT_CONFIG = Object.freeze({
  DEFAULT_ENVIRONMENT: "TEST_EXTERNAL",
  PRODUCTION_APPROVED: false,
  ALLOWED_ENVIRONMENTS: Object.freeze(["TEST_EXTERNAL"]),
});

export function resolveAeatEnvironment(requestedEnvironment) {
  const requested = typeof requestedEnvironment === "string" && requestedEnvironment.trim()
    ? requestedEnvironment.trim()
    : AEAT_ENVIRONMENT_CONFIG.DEFAULT_ENVIRONMENT;
  if (requested === "TEST_EXTERNAL" &&
      AEAT_ENVIRONMENT_CONFIG.ALLOWED_ENVIRONMENTS.includes(requested)) {
    return "TEST_EXTERNAL";
  }
  throw new TypeError("AEAT_ENVIRONMENT_NOT_ENABLED");
}


// CMS manual maintenance is enabled only while the site remains in Draft.
// MUST be set to false before publishing the site to Live.
export const CMS_DRAFT_MAINTENANCE_ENABLED = true;
// Automatic QA markers are opt-in; explicit caller markers remain supported.
export const QA_RECORD_MARKERS_ENABLED = false;
// Explicit allowlist of the 16 first-party collections; Wix App collections are excluded.
export const CMS_DRAFT_OWN_COLLECTIONS = Object.freeze([
  "AeatFiscalLedger",
  "AeatFiscalOutbox",
  "CajaActual",
  "CitasF2",
  "ComplementosCatalogo",
  "ConfigRegistroJornada",
  "ControlOperativo",
  "HistoricoCierresZ",
  "LibroAsientosContablesDetalle",
  "MapaStaff",
  "MovimientosCaja",
  "RegistroIntegracion",
  "RegistrosHorariosStaff",
  "ServiciosCatalogo",
  "TransaccionesTPV",
  "QAE2ESimulaciones"
]);


export const SHAREPOINT_SYNC_CONFIG = Object.freeze({
  ENABLED: false,
  // Manual, owner-authorized Graph sync of PII-free QA annotations only.
  // This does not enable the business-domain sync or its cron.
  QA_ANNOTATIONS_ENABLED: true,
  TIME_BUDGET_MS: 120000,
  BATCH_LIMIT: 25,
  LOCK_TTL_MS: 240000,
  OVERLAP_WINDOW_MS: 900000,
  SAFETY_LAG_MS: 60000,
});
