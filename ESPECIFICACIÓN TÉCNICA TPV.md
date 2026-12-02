# Especificación técnica de la TPV personalizada

**Estado del documento:** alineado con el código de `main` (`57fc696`, 2026-12-02).
**Nivel de evidencia:** `STATIC` (lectura de código) + `CI offline PASS`. Runtime Wix y Preview **no acreditados**. Release **NO-GO**.
**Regla de precedencia:** el código es la fuente de verdad. Este documento describe lo que el código hace y marca explícitamente lo que aún no existe.

> Este documento sustituye la nomenclatura "recomendada" anterior por los nombres reales de módulos, mensajes, colecciones, campos y estados. Las secciones marcadas **NO IMPLEMENTADO** son contrato pendiente, no funcionalidad disponible.

---

# 0. Correspondencia de nomenclatura

## 0.1 Módulos

| Nombre anterior (spec) | Nombre real en código | Estado |
|---|---|---|
| `tpvDevoluciones.web.js` | `tpvRefunds.web.js` | Implementado |
| `tpvTickets.web.js` | `tpvCierres.web.js` (`generarTicketX`, `generarCierreZ`) | Implementado |
| `tpvOtrosCobrosPagos.web.js` | No existe. Se usan movimientos `ENTRADA` / `SALIDA` / `RETIRADA` en `tpvMovimientos.web.js` | Parcial |
| `tpvPermissions.js` | `tpvPermisos.web.js` | Implementado |
| `tpvIdempotency.js` | `tpvRepository.js` (`insertTpvEvent`, `findByIdempotencyKey`, locks) | Implementado |
| `tpvState.js` | `tpvCaja.web.js` + proyección `CajaActual` | Implementado |
| `tpvErrors.js` | `tpvError.js` + `backend/errors/actionableError` | Implementado |
| `tpvMoney.js` | `tpvUtils.js` (`toMinorUnits`, `fromMinorUnits`) | Implementado |
| `tpvEvents.js` | `tpvRepository.js` (`insertTpvEvent`, `appendTpvAudit`) | Implementado |
| — | `tpvContext.js`, `tpvOperatorContext.js` | Implementado |
| — | `tpvSalePreparation.js`, `tpvSalePreparationCore.js` | Implementado |
| — | `tpvWriteV1Contract.js`, `tpvValidation.js` | Implementado |
| — | `tpvRefundCore.js`, `tpvCierresCore.js`, `tpvMovementContracts.js` | Implementado |
| — | `tpvNativeDirectory.js`, `tpvNativeCommerce.js`, `tpvNativeOrderPayload.js` | Implementado |
| — | `tpvRecordNature.js`, `tpvEnvelope.js` | Implementado |
| — | `src/public/widgetBridge.js` | Implementado |

## 0.2 Mensajes widget → controlador

| Nombre anterior | Nombre real | Nota |
|---|---|---|
| Sobre `TPV_REQUEST` + `requestType` | `type` directo en el sobre | El sobre no tiene `requestType` |
| `TPV_RESPONSE` + `responseType` | `<TYPE>_RES` | Ej. `CASHIER_STATE_RES` |
| `SALE_QUOTE` | `SALE_VALIDATE` | Validación/cotización |
| `PAYMENT_SIMULATE` | **No existe** | Eliminado del contrato |
| `OTHER_PAYMENT_REGISTER` | **No existe** | Se usa `CASH_MOVEMENT` con `movementType` |
| `PRINT_RECEIPT` | **No existe** | Impresión no implementada |
| `CLOSING_Z` | `TICKET_Z` | Cierre Z real |
| `REFUND` | `REFUND` (+ `REFUND_OPTIONS`, `REFUND_CALCULATE`) | Implementado |
| `CATALOG_SERVICES` / `CATALOG_PRODUCTS` | Igual + `CATALOG_VARIANTS`, `CATALOG_STAFF`, `CUSTOMERS_SEARCH`, `CUSTOMER_BOOKINGS` | Implementado |
| `CASHIER_STATE` | `CASHIER_STATE` | Implementado |
| `SESSION_OPEN` | `SESSION_OPEN` | Requiere `expectedSessionId` |
| `SALE_REGISTER` | `SALE_REGISTER` | Implementado |
| — | `SALE_READBACK` | Relectura de venta |
| — | `SESSION_SUMMARY`, `AUDIT_LIST`, `CASH_MOVEMENTS_EXPORT`, `AUDIT_EXPORT` | Implementado |

## 0.3 Colecciones

| Nombre anterior (spec) | Nombre real | Persistencia física |
|---|---|---|
| `TpvCashSessions` | `TPV_LOGICAL_SESIONES_CAJA` | `CajaActual` |
| `TpvSales` | `TPV_LOGICAL_VENTAS` | `TransaccionesTPV` |
| `TpvCashMovements` | `TPV_LOGICAL_MOVIMIENTOS_CAJA` | `MovimientosCaja` |
| `TpvOtherPayments` | **No existe** | `MovimientosCaja` con `movementType` `ENTRADA`/`SALIDA`/`RETIRADA` |
| `TpvRefunds` | `TPV_LOGICAL_REEMBOLSOS` | `MovimientosCaja` |
| `TpvReports` | `TPV_LOGICAL_TICKET_X` / `TPV_LOGICAL_TICKET_Z` | `MovimientosCaja` (solo Z; X es lectura) |
| `TpvAuditLog` | `TPV_LOGICAL_AUDITORIA` | `ControlOperativo` |
| — | `TPV_LOGICAL_VENTA_LINEAS` | No se escribe por separado: las líneas viven en `TransaccionesTPV.lineas` |
| `HistoricoCierresZ` | `HISTORICO_CIERRES_Z` | Legado de `cajas.web.js`; el flujo TPV v3 **no** lo escribe |
| `LibroAsientosContablesDetalle` | `LIBRO_ASIENTOS_CONTABLES_DETALLE` | Proyección contable vía `accountingLedger.js`; no es ledger TPV |

---

# 1. Alcance

TPV personalizada para Wix Classic/Velo, basada en la funcionalidad de **Página de pagos con POS**, ampliada con:

- Gestión de sesión de caja.
- Cajón monedero.
- Entradas y salidas de efectivo.
- Ticket X.
- Cierre Z.
- Devoluciones.
- Auditoría e idempotencia.
- Widget HTML como interfaz operativa.

El widget no es fuente de verdad ni concede permisos. Toda operación económica se valida y persiste en backend.

**Fuera de alcance de esta versión:** impresión física, hardware, cobro real con tarjeta/Bizum, creación de reservas Bookings desde ventas `SERVICIO` y "otros cobros/pagos" como entidad independiente.

---

# 2. Arquitectura real

```text
Página Wix TPV
    │
    ├── HtmlComponent / iframe
    │       └── #htmlTPV.txt (widget HTML + JS)
    │
    └── src/public/widgetBridge.js
            │  (protocolo, nonce, bridgeId, pendingRequests, timeouts)
            └── src/public/tpvPageController.js
                    │  (dispatch de mensajes → WebMethods)
                    ├── src/backend/tpv/*.web.js
                    │       ├── tpvCaja.web.js
                    │       ├── tpvVentas.web.js
                    │       ├── tpvMovimientos.web.js
                    │       ├── tpvCierres.web.js
                    │       ├── tpvCatalogo.web.js
                    │       ├── tpvRefunds.web.js
                    │       ├── tpvPermisos.web.js
                    │       ├── tpvAuditoria.web.js
                    │       ├── tpvExport.web.js
                    │       └── tpvUtils.web.js
                    │
                    ├── dominio / contratos
                    │       ├── tpvSalePreparation.js + tpvSalePreparationCore.js
                    │       ├── tpvWriteV1Contract.js
                    │       ├── tpvValidation.js
                    │       ├── tpvRefundCore.js
                    │       ├── tpvCierresCore.js
                    │       ├── tpvMovementContracts.js
                    │       └── tpvRecordNature.js / tpvUtils.js / tpvEnvelope.js / tpvError.js
                    │
                    ├── contexto / identidad
                    │       ├── tpvContext.js (resolveTpvContext)
                    │       ├── tpvOperatorContext.js (getTpvOperatorContext)
                    │       └── backend/security.js (getMyCajeroContext)
                    │
                    ├── persistencia
                    │       └── tpvRepository.js
                    │
                    └── adaptadores Wix
                            ├── tpvNativeDirectory.js (CRM/Bookings)
                            ├── tpvNativeCommerce.js (eCommerce/pedidos/pagos)
                            └── tpvNativeOrderPayload.js
```

## 2.1 Capas

### Interfaz

- Widget HTML (`#htmlTPV.txt`): renderizado, validación preliminar y `postMessage`.
- No concede permisos ni construye importes fiscales no confirmados.

### Controlador

- `src/public/tpvPageController.js`: traduce mensajes a WebMethods y devuelve respuestas.
- `src/public/widgetBridge.js`: protocolo, correlación, límites y tiempos.
- No contiene reglas económicas ni autorización definitiva.

### Casos de uso

- `*.web.js`: apertura, venta, movimiento, Ticket X, Cierre Z, devolución, catálogo, permisos, auditoría, exportación.

### Dominio

- Cálculo de totales, cambio, impuestos, validación de importes, estados, diferencias, idempotencia y contratos de respuesta.

### Persistencia y adaptadores

- `tpvRepository.js` + `dataAccess.js` / `data.js` para CMS.
- Adaptadores nativos de Wix para catálogo, Bookings, Stores/eCommerce y contactos.

---

# 3. Módulos reales

## 3.1 WebMethods

| Módulo | WebMethods | Responsabilidad |
|---|---|---|
| `tpvCaja.web.js` | `obtenerEstadoCaja`, `abrirSesionCaja` | Estado de caja y apertura de sesión |
| `tpvVentas.web.js` | `validarVentaBorrador`, `registrarVenta`, `obtenerEstadoVentaTPV` | Validación, pedido nativo, pago offline, ledger, readback |
| `tpvMovimientos.web.js` | `registrarMovimientoCaja`, `obtenerMovimientosCaja`, `exportarMovimientosCaja`, `exportarAuditoriaTPV` | Entradas/salidas de efectivo y exportaciones |
| `tpvCierres.web.js` | `obtenerResumenCaja`, `generarTicketX`, `generarCierreZ` | Resumen, Ticket X y Cierre Z |
| `tpvCatalogo.web.js` | `buscarClientesTPV`, `obtenerReservasClienteTPV`, `obtenerServicios`, `obtenerStaff`, `obtenerProductos`, `obtenerVariantesProducto` | Catálogo, clientes y staff |
| `tpvRefunds.web.js` | `obtenerOpcionesDevolucionTPV`, `calcularDevolucionTPV`, `solicitarDevolucionTPV` | Opciones, cálculo y registro de devolución |
| `tpvPermisos.web.js` | `obtenerPermisosTPV` | Capacidades de UI; falla cerrado |
| `tpvAuditoria.web.js` | `obtenerAuditoriaTPV` | Lectura de auditoría |
| `tpvExport.web.js` | `exportarMovimientos` | Exportación de movimientos |
| `tpvUtils.web.js` | `obtenerConfiguracionTPV` | Moneda, zona horaria y configuración |

> Todos los WebMethods usan `Permissions.Anyone` y autorizan en backend mediante `resolveTpvContext`, `requireTpvOperator` o `getMyCajeroContext`. La superficie pública no implica acceso público.

## 3.2 Dominio y contratos

| Módulo | Responsabilidad |
|---|---|
| `tpvSalePreparation.js` / `tpvSalePreparationCore.js` | Resolución de catálogo, normalización, importes e impuestos |
| `tpvWriteV1Contract.js` | Elegibilidad de escritura: una tasa de IVA, un medio de pago, sin split tender |
| `tpvValidation.js` | Validación del borrador de venta |
| `tpvRefundCore.js` | Cálculo y elegibilidad de devolución |
| `tpvCierresCore.js` | `buildTpvSessionSummary` |
| `tpvMovementContracts.js` | Contratos de movimiento de caja |
| `tpvRecordNature.js` | `recordTimestamp` UTC |
| `tpvUtils.js` | Céntimos, IDs, fingerprints, utilidades |
| `tpvEnvelope.js` | Envoltorios `SUCCESS` / `PENDING` / `ERROR` |
| `tpvError.js` | Normalización de errores públicos |

## 3.3 Persistencia y adaptadores

| Módulo | Responsabilidad |
|---|---|
| `tpvRepository.js` | `insertTpvEvent`, `appendTpvAudit`, locks, proyección `CajaActual`, consultas |
| `tpvContext.js` | `resolveTpvContext` (operador + site/ledger) |
| `tpvOperatorContext.js` | `getTpvOperatorContext` |
| `tpvNativeDirectory.js` | Contactos CRM, staff Bookings, reservas |
| `tpvNativeCommerce.js` | Pedido nativo, pago offline, cancelación, refundability |
| `tpvNativeOrderPayload.js` | Payload del pedido nativo |
| `src/backend/security.js` | `getMyCajeroContext`, rate limiter GCRA |

---

# 4. Modelo de datos

## 4.1 Discriminadores lógicos → colección física

En `src/backend/internalConfig.js`:

```js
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
```

`TPV_LOGICAL_*` **no son IDs de colección CMS**. Son discriminadores que `tpvRepository.js` traduce:

| Discriminador lógico | Colección física | `movementType` en ledger | Uso real |
|---|---|---|---|
| `TPV_LOGICAL_VENTAS` | `TransaccionesTPV` | — | Cabecera comercial; escritura directa obligatoria |
| `TPV_LOGICAL_VENTA_LINEAS` | — | `TPV_SALE_LINE` | Reservado; las líneas se guardan en `venta.lineas` |
| `TPV_LOGICAL_PAGOS` | `MovimientosCaja` | `TPV_PAYMENT` | Pago aplicado |
| `TPV_LOGICAL_REEMBOLSOS` | `MovimientosCaja` | `TPV_REFUND` | Intención y confirmación de devolución |
| `TPV_LOGICAL_MOVIMIENTOS_CAJA` | `MovimientosCaja` | `TPV_CASH_MOVEMENT` | Entradas, salidas y retiradas |
| `TPV_LOGICAL_SESIONES_CAJA` | `CajaActual` | — | Proyección de sesión |
| `TPV_LOGICAL_TICKET_X` | `MovimientosCaja` | `TPV_TICKET_X` | Reservado; Ticket X es lectura y no escribe |
| `TPV_LOGICAL_TICKET_Z` | `MovimientosCaja` | `TPV_TICKET_Z` | Cierre Z inmutable |
| `TPV_LOGICAL_AUDITORIA` | `ControlOperativo` | `TPV_AUDIT` | Auditoría append-only |

Reglas de `tpvRepository.js`:

- `insertTpvEvent(TPV_COLLECTIONS.VENTAS, ...)` falla con `TPV_COMMERCIAL_SALES_MUST_USE_TRANSACCIONES_TPV`.
- Las ventas comerciales se escriben directamente en `TransaccionesTPV`.
- `TPV_COLLECTIONS.SESIONES_CAJA` se proyecta sobre `CajaActual` bajo lock.
- `TPV_COLLECTIONS.AUDITORIA` se deriva a `appendTpvAudit` sobre `ControlOperativo`.

## 4.2 `CajaActual` — proyección de sesión

Singleton `singletonKey = CAJA_PRINCIPAL`. Campos reales escritos por `_sessionCajaPatch`, `initializeTpvCaja` y `_writeCajaProjection`:

```js
{
  _id,
  singletonKey,
  cashRegisterStatus,        // "ABIERTA" | "CERRADA" | "DESCONOCIDO"
  snapshotSource,            // "TPV_LEDGER"
  operationDateHour,
  openedAt,
  openedBy,
  closedAt,
  closedBy,
  openingCashAmount,         // euros
  openingCardAmount,
  openingBizumAmount,
  openingOtherAmount,
  cashAmount,                // euros
  cardAmount,
  bizumAmount,
  otherAmount,
  expectedCash,              // euros
  countedCash,               // euros
  difference,                // euros
  differenceReason,
  salesCount,
  cashMovementId,
  lastMovementAt,
  ticketSequence,
  sequenceCounters,
  lastOperationId,
  lastOperationType,         // p.ej. "TPV_SESSION_OPEN" | "TPV_SESSION_CLOSE"
  lastOperationAmount,
  lastOperationPaymentMethod,
  lastOperationAt,
  lastOperationStatus,       // "REGISTRADO"
  traceId,
  recordTimestamp,
  conceptOperations: {
    tpvRuntime: {
      sourceType,            // "TPV"
      siteId,
      ledgerVersion,         // "TPV_LEDGER_V3"
      schemaVersion,         // 3
      sessionId,
      eventHash,
      appliedMovementIds,
      lastProjectedAt,
      closedAt,
      closedBy
    }
  }
}
```

La sesión no se guarda en un campo `sessionId` de nivel superior: se lee de `conceptOperations.tpvRuntime.sessionId`.

`readTpvCajaSnapshot()` devuelve:

```js
{
  projectionStatus,          // "CANONICAL" | "CANONICAL_BOOTSTRAP" | "LEGACY_UNVERIFIED" | "NOT_INITIALIZED"
  canStartSession,
  cashRegisterStatus,
  snapshotSource,
  sessionId,
  openedAt,
  openedBy
}
```

`CajaActual` es **proyección**, no ledger. No se corrige editando el saldo: se genera un movimiento compensatorio auditado.

## 4.3 `TransaccionesTPV` — cabecera comercial

Registro real de `registrarVenta`:

```js
{
  _id,                       // idempotencyKey (UUID v4)
  sessionId,
  orderId,                   // pedido nativo Wix
  lineas: [...],
  subtotalNeto,              // euros
  impuestosTotal,            // euros
  impuestosTotalMinor,       // céntimos
  totalVenta,                // euros
  totalVentaMinor,           // céntimos
  medioPago,                 // null o medio único
  paymentSelection: [...],
  operatorId,
  operatorResourceId,
  status,                    // "PENDING_PAYMENT" | "CONFIRMADA"
  sourceType,                // "TPV"
  requiresReconciliation,
  draftOrderReason,
  requestFingerprint,
  currency,
  traceId,
  recordTimestamp,
  createdAt,
  _createdDate
}
```

Línea real (`tpvSalePreparationCore.js`):

```js
{
  tipoLinea,                 // "SERVICIO" | "PRODUCTO"
  itemId,
  appId,
  currency,
  varianteId,                // solo productos
  concepto,
  cantidad,
  precioUnitario,            // euros
  descuentoImporte,          // euros
  subtotalNeto,              // euros
  impuestosImporte,          // euros
  totalLinea,                // euros
  taxIncludedInPrice,
  taxGroupId,
  desgloseImpuestos: [...],
  profesionalId,
  stockAfectado
}
```

`paymentSelection` confirmado:

```js
{
  medioPago,                 // EFECTIVO | TARJETA | BIZUM | BONO | TARJETA_REGALO | OTROS
  amountMinor,
  confirmed,
  writeStatus,               // "NOT_STARTED" | "STARTED" | "CONFIRMED"
  paymentId,
  ledgerMovementId,          // "TPV_<sha256>"
  paymentStatus,
  externalReference,         // null en efectivo
  externalPaymentConfirmed   // null en efectivo
}
```

Estados observados: `PENDING_PAYMENT`, `CONFIRMADA`. `requiresReconciliation = true` señala resultado incierto.

## 4.4 `MovimientosCaja` — ledger físico

`_buildTpvLedgerItem` genera el registro físico:

```js
{
  _id,                       // transactionId "TPV_<sha256>"
  transactionId,
  hash,
  previousRecordHash,
  sequenceNumber,
  recordTimestamp,
  schemaVersion,             // "3"
  traceId,
  movementType,              // TPV_SALE_LINE | TPV_PAYMENT | TPV_REFUND | TPV_CASH_MOVEMENT | TPV_TICKET_X | TPV_TICKET_Z
  totalAmount,
  amount,
  taxBase,
  taxAmount,
  paymentMethod,
  channelType,               // "PRESENCIAL"
  operationDescription,
  staffResourceId,
  recordSource,              // "TPV_LEDGER"
  payloadFiscal: {           // envoltorio inmutable
    sourceType,
    siteId,
    ledgerVersion,
    schemaVersion,
    sessionId,
    logicalCollection,
    idempotencyKey,
    requestFingerprint,
    ledgerRecord: {...}
  },
  lineItems: { ledgerRecord: [...] }
}
```

`ledgerRecord` conserva el registro de dominio. Para movimientos de caja, `ledgerRecord.movementType` es:

```text
APERTURA | ENTRADA | SALIDA | RETIRADA
```

El `movementType` de nivel superior es el discriminador `TPV_*`; el subtipo operativo vive dentro de `ledgerRecord`.

Protecciones: append-only, `transactionId` obligatorio, secuencia fiscal, cadena hash, locks, relectura tras resultado incierto y bloqueo de periodos cerrados.

## 4.5 `ControlOperativo` — locks, auditoría e idempotencia

Registro de auditoría (`appendTpvAudit`):

```js
{
  _id,                       // "TPVAUDIT-<sha256[0..32]>"
  controlType,               // CONTROL_TYPE.TPV_AUDIT_EVENT
  dedupeKey,
  traceId,
  eventId,
  eventType,                 // "TPV_AUDIT"
  processedAt,
  status,                    // "COMPLETED"
  operationDescription,      // action
  payload: {
    action,
    actorId,
    entityType,
    entityId,
    source,                  // "TPV_WEB_METHOD"
    traceId,
    auditFingerprint,
    ...payload
  }
}
```

También aloja locks y estados de operación (`recordType`, `controlType`, `ownerToken`, `lockExpiresAt`, etc. según el contrato de `assertControlOperativo`).

No es ledger económico.

## 4.6 Catálogo y adaptadores

- **Wix Stores**: catálogo nativo V3 (`obtenerProductos`, `obtenerVariantesProducto`). No se copia a CMS salvo necesidad justificada.
- **Wix Bookings**: servicios y staff (`obtenerServicios`, `obtenerStaff`, `obtenerReservasClienteTPV`).
- **CRM**: contactos (`buscarClientesTPV`, `resolveTpvContact`).
- **`ServiciosCatalogo` / `ComplementosCatalogo`**: declaradas; el flujo TPV prioriza las APIs nativas. Verificar uso efectivo antes de escribir en ellas.

## 4.7 Colecciones declaradas no usadas por el flujo TPV v3

- `HISTORICO_CIERRES_Z`: usado por `cajas.web.js` (legado). El Cierre Z de `tpvCierres.web.js` persiste en `MovimientosCaja` como `TPV_TICKET_Z`.
- `LIBRO_ASIENTOS_CONTABLES_DETALLE`: proyección contable de `accountingLedger.js`; no sustituye a `MovimientosCaja`.
- `TPV_LOGICAL_VENTA_LINEAS` y `TPV_LOGICAL_TICKET_X`: reservados; no se escriben en el flujo actual.

---

# 5. Estados

## 5.1 Acceso

```text
UNKNOWN
ALLOWED
READ_ONLY
DENIED
```

Origen: `permissions.access` en `MM_CONTEXT` (`tpvPageController.js`). `DENIED` es el fallback ante error de permisos.

## 5.2 Sesión de caja

```text
SIN_SESION
ABIERTA
CERRADA
```

- `CajaActual.cashRegisterStatus`: `ABIERTA` / `CERRADA`.
- `sessionId`: `TPV-SESSION-YYYYMMDD` (día natural en `Europe/Madrid`).
- `projectionStatus`: `CANONICAL`, `CANONICAL_BOOTSTRAP`, `LEGACY_UNVERIFIED`, `NOT_INITIALIZED`.

## 5.3 Venta

```text
PENDING_PAYMENT
CONFIRMADA
```

- `PENDING_PAYMENT`: intención comercial persistida; puede existir pedido nativo sin pago aplicado.
- `CONFIRMADA`: pago offline aplicado y ledger escrito.
- `requiresReconciliation = true`: resultado incierto; no reintentar a ciegas.

## 5.4 Devolución

```text
PENDIENTE
WIX_REFUND_STARTING
WIX_REFUND_CONFIRMED
REEMBOLSO_CONFIRMADO
CONFIRMADO
```

- `PENDIENTE`: intención persistida.
- `WIX_REFUND_STARTING`: devolución nativa iniciada; resultado aún incierto.
- `WIX_REFUND_CONFIRMED`: Wix confirmó la devolución.
- `REEMBOLSO_CONFIRMADO`: proyección de caja actualizada.
- `CONFIRMADO`: estado final del registro de devolución.

## 5.5 Movimiento de caja

```text
CONFIRMADO
```

## 5.6 Operación

```text
PENDING
CONFIRMED
UNKNOWN
```

Una operación `CONFIRMED` solo se asigna tras confirmación persistida del backend.

---

# 6. Protocolo widget–página Wix

## 6.1 Sobre real

```js
{
  type: "SESSION_OPEN",
  payload: {},
  messageId: "req-...",
  requestId: "req-...",
  version: 1,
  bridgeId: "tpv-bridge-..."
}
```

No existe `TPV_REQUEST` ni `requestType`.

## 6.2 Handshake

```js
// widget → controlador
{ type: "MM_READY", payload: { nonce }, messageId, requestId, version: 1, bridgeId }
```

```js
// controlador → widget
{
  type: "MM_CONTEXT",
  payload: {
    nonce,
    status: "SUCCESS",
    data: {
      component: "htmlTPV",
      protocolVersion: 1,
      contextRefresh: false,
      currency: "EUR",
      timeZone: "Europe/Madrid",
      configurationStatus: "SUCCESS",
      configurationError: null,
      role: "ADMIN",
      access: "ALLOWED",
      canRead: true,
      canOperate: true,
      permissions: {
        access: "ALLOWED",
        canRead: true,
        canOperate: true,
        roles: ["ADMIN"],
        isCollaborator: true,
        reason: null
      },
      capabilities: { ... },
      permissionsStatus: "SUCCESS",
      operationalWritesAvailable: true,
      operationalWritesUnavailableReason: null,
      bootstrap: {
        cashierState: {...},
        services: {...},
        products: {...},
        staff: {...}
      }
    },
    error: null
  },
  messageId,
  requestId,
  version: 1,
  bridgeId
}
```

## 6.3 Respuesta

```js
{
  type: "CASHIER_STATE_RES",
  payload: {
    status: "SUCCESS",
    data: {},
    error: null,
    traceId
  },
  messageId,
  requestId,
  version: 1,
  bridgeId
}
```

Sufijo de respuesta: `_RES`. En error, `status: "ERROR"` y `error` con `code`, `userMessage`, `remediation`, `technicalDetail`, `retryable`.

## 6.4 Reglas de seguridad

- Validar `bridgeId` y versión.
- Validar `nonce` en `MM_CONTEXT`.
- Rechazar tipos fuera de la allowlist.
- Rechazar mensajes con tamaño o payload excesivos.
- Mantener `pendingRequests` y timeout por operación.
- No reintentar ante acceso denegado.
- No incluir secretos ni datos de tarjeta en logs.
- No permitir que el widget fabrique permisos: el backend reautoriza cada WebMethod.

Allowlist del widget (`#htmlTPV.txt`):

```text
Lectura:  CASHIER_STATE, CATALOG_SERVICES, CATALOG_PRODUCTS, CATALOG_VARIANTS,
          CATALOG_STAFF, CUSTOMERS_SEARCH, SALE_VALIDATE, SALE_READBACK,
          REFUND_OPTIONS, REFUND_CALCULATE, SESSION_SUMMARY, AUDIT_LIST,
          TICKET_X, CASH_MOVEMENTS_EXPORT, AUDIT_EXPORT
Escritura: SESSION_OPEN, SALE_REGISTER, CASH_MOVEMENT, REFUND, TICKET_Z
```

---

# 7. Operaciones funcionales

## 7.0 Mapa mensaje → WebMethod

| Mensaje | WebMethod | Tipo |
|---|---|---|
| `CASHIER_STATE` | `obtenerEstadoCaja` | Lectura |
| `SESSION_OPEN` | `abrirSesionCaja` | Escritura |
| `CATALOG_SERVICES` | `obtenerServicios` | Lectura |
| `CATALOG_PRODUCTS` | `obtenerProductos` | Lectura |
| `CATALOG_VARIANTS` | `obtenerVariantesProducto` | Lectura |
| `CATALOG_STAFF` | `obtenerStaff` | Lectura |
| `CUSTOMERS_SEARCH` | `buscarClientesTPV` | Lectura |
| `CUSTOMER_BOOKINGS` | `obtenerReservasClienteTPV` | Lectura |
| `SALE_VALIDATE` | `validarVentaBorrador` | Lectura/cálculo |
| `SALE_REGISTER` | `registrarVenta` | Escritura |
| `SALE_READBACK` | `obtenerEstadoVentaTPV` | Lectura |
| `CASH_MOVEMENT` | `registrarMovimientoCaja` | Escritura |
| `REFUND_OPTIONS` | `obtenerOpcionesDevolucionTPV` | Lectura |
| `REFUND_CALCULATE` | `calcularDevolucionTPV` | Lectura/cálculo |
| `REFUND` | `solicitarDevolucionTPV` | Escritura |
| `TICKET_X` | `generarTicketX` | Lectura |
| `TICKET_Z` | `generarCierreZ` | Escritura |
| `SESSION_SUMMARY` | `obtenerResumenCaja` | Lectura |
| `AUDIT_LIST` | `obtenerAuditoriaTPV` | Lectura |
| `CASH_MOVEMENTS_EXPORT` | `exportarMovimientosCaja` | Lectura |
| `AUDIT_EXPORT` | `exportarAuditoriaTPV` | Lectura |

## 7.1 `CASHIER_STATE`

No modifica datos.

Devuelve: estado de sesión, operador autenticado, fondo inicial, efectivo esperado, totales por método, `nextSessionPreview` y `operationalWritesAvailable`.

> La lectura **no** inicializa `CajaActual`. El bootstrap es efecto explícito de `SESSION_OPEN`.

## 7.2 `SESSION_OPEN`

Payload real:

```js
{
  expectedSessionId,         // obligatorio: "TPV-SESSION-YYYYMMDD"
  openingCash,               // euros, entero no negativo
  terminalId,                // opcional, por defecto "TPV"
  reason,                    // opcional
  idempotencyKey             // generado por el controlador
}
```

Validaciones:

- Operador autorizado (`resolveTpvContext`).
- `expectedSessionId` presente y vigente (`TPV_SESSION_PREVIEW_REQUIRED` / `TPV_SESSION_PREVIEW_STALE`).
- No existe sesión abierta incompatible.
- No existe Cierre Z previo para la misma sesión.
- Importe válido.
- Idempotencia `SESSION_OPEN:<dayKey>`.

Efectos:

1. `initializeTpvCaja` (bootstrap explícito).
2. `insertTpvEvent(TPV_LOGICAL_SESIONES_CAJA, ...)` → `CajaActual`.
3. Movimiento `APERTURA` en `MovimientosCaja`.
4. Auditoría `APERTURA_CAJA`.

Resultado: `sessionId`, `status`, `operationalStatus`, `canOpenSession: false`, `openingCash`, datos del operador.

## 7.3 Catálogo y clientes

- `CATALOG_SERVICES` / `CATALOG_PRODUCTS` / `CATALOG_VARIANTS`: catálogo vendible; el precio se revalida al registrar la venta.
- `CATALOG_STAFF`: profesionales.
- `CUSTOMERS_SEARCH`: búsqueda de contactos; exige longitud mínima.
- `CUSTOMER_BOOKINGS`: reservas del cliente.

El precio recibido del widget nunca se acepta como definitivo.

## 7.4 `SALE_VALIDATE`

Calcula subtotal, impuestos, total y bloqueos fiscales. No registra venta ni mueve caja.

Payload: `sessionId`, `customerId`, `profesionalId`, `lines`, `payments`, `changeMinor` (según contrato del controlador).

## 7.5 `SALE_REGISTER`

Payload real (normalizado por el controlador):

```js
{
  sessionId,
  customerId,
  profesionalId,
  lines,
  payments,
  changeMinor,
  idempotencyKey           // UUID v4
}
```

Validaciones:

- Sesión abierta y operador autorizado.
- Líneas válidas con desglose fiscal verificable.
- Una única tasa de IVA y un único medio de pago (sin split tender).
- Precios e impuestos recalculados en backend.
- Total de pagos correcto.
- Solo efectivo admite cambio.
- Tarjeta/Bizum: referencia externa y confirmación explícita.
- Idempotencia por `_id = idempotencyKey`.

Flujo:

```text
SALE_VALIDATE (opcional)
→ insert TransaccionesTPV (PENDING_PAYMENT)
→ createTpvNativeOrder
→ addTpvNativeOfflinePayment
→ insert TPV_LOGICAL_PAGOS (TPV_PAYMENT)
→ TransaccionesTPV.status = CONFIRMADA
→ auditoría
```

Resultado: `saleId`, `status`, `totalMinor`/`totalVenta`, `payments`, `changeMinor`, `orderId`, `requiresReconciliation`.

**Límite conocido:** una venta `SERVICIO` no crea reserva Bookings (falta selección de slot y consentimiento).

## 7.6 `SALE_READBACK`

`obtenerEstadoVentaTPV` relee la venta y su estado de pago/ledger. Se usa tras timeout o resultado incierto.

## 7.7 `CASH_MOVEMENT`

Payload real:

```js
{
  sessionId,
  movementType,             // "ENTRADA" | "SALIDA" | "RETIRADA"
  amount,                   // euros
  paymentMethod,            // solo "EFECTIVO"
  reason,                   // obligatorio, 3..500
  profesionalId,            // opcional
  idempotencyKey
}
```

Validaciones:

- Caja abierta y sesión coincidente.
- Operador autorizado.
- Tipo válido y método `EFECTIVO`.
- Importe positivo.
- Motivo obligatorio.
- Salida/retirada compatible con el saldo (vía resumen).
- Idempotencia.

Efecto: `insertTpvEvent(TPV_LOGICAL_MOVIMIENTOS_CAJA, ...)` con `status: "CONFIRMADO"`, `affectsPhysicalCash: true`, y auditoría `MOVIMIENTO_CAJA_<TIPO>`.

## 7.8 "Otros cobros/pagos" — **NO IMPLEMENTADO**

No existe `OTHER_PAYMENT_REGISTER` ni colección `TpvOtherPayments`. El contrato actual solo cubre entradas, salidas y retiradas de efectivo mediante `CASH_MOVEMENT`.

## 7.9 `TICKET_X`

Es una consulta de control y **no modifica la caja**.

- No escribe ledger, auditoría ni proyección.
- No exige conteo físico.
- No cierra la sesión.

Resultado real (`generarTicketX`):

```js
{
  ticketType: "TICKET_X",
  sessionId,
  sessionDate,
  timeZone,
  openedAt,
  issuedAt,
  cashRegisterStatus: "ABIERTA",
  openedBy,
  issuedBy,
  issuedByMemberId,
  operatorResourceId,
  openingCash,
  expectedCash,
  cashIn,
  cashOut,
  totalCollected,
  totalRefunds,
  refundCount,
  pendingRefundsCount,
  pendingSalesCount,
  pendingSalesGross,
  reconciliationOk,
  reconciliationStatus,     // "MATCHED" | "MISMATCH" | "PENDING_REFUNDS"
  integrityStatus,          // "NO_KNOWN_INCIDENTS" | "INCOMPLETE"
  incidences: [],
  readOnly: true,
  closesSession: false,
  totales: {
    totalVentas, totalEfectivo, totalTarjeta, totalOtros
  },
  desglose: {
    EFECTIVO, TARJETA, BIZUM, BONO, TARJETA_REGALO, OTROS
  },
  totalOperations,
  truncated: false,
  nOperaciones
}
```

No existe colección independiente de Ticket X. Si se necesita histórico, debe añadirse explícitamente; hoy no se persiste.

## 7.10 `TICKET_Z`

Payload real:

```js
{
  sessionId,
  countedCash,              // euros
  differenceReason,         // obligatorio si hay diferencia
  idempotencyKey
}
```

Flujo:

1. Verificar sesión abierta y operador autorizado.
2. Bloquear la sesión (`withTpvSessionLock`).
3. Rechazar devoluciones pendientes (`TPV_PENDING_REFUNDS_PREVENT_CLOSE`).
4. Calcular resumen (`buildTpvSessionSummary`).
5. Exigir conciliación (`reconciliationOk === true`).
6. Calcular diferencia y exigir motivo si no es cero.
7. `insertTpvEvent(TPV_LOGICAL_TICKET_Z, ...)` con `status: "CERRADO"`, `closed: true` y `totals`.
8. `persistTpvSessionClose` → `CajaActual.cashRegisterStatus = "CERRADA"`.
9. Auditoría `TICKET_Z_CLOSED`.

Resultado: `reportId`, `sessionId`, `expectedCash`, `countedCash`, `difference`, `pendingSalesCount`, `pendingSalesGross`, `closed`, `operationalStatus: "CERRADA"`, `fiscalLedgerWritten: false`.

> El Cierre Z usa `TPV_LOGICAL_TICKET_Z` → `MovimientosCaja`. **No** escribe `HistoricoCierresZ` (legado de `cajas.web.js`).

## 7.11 Devoluciones

### `REFUND_OPTIONS`

Devuelve líneas devolubles y máximo reembolsable desde la refundability nativa de Wix.

### `REFUND_CALCULATE`

Calcula importe y líneas sin persistir.

### `REFUND`

Payload real:

```js
{
  saleId,
  sessionId,
  lineItems: [{ lineItemId, quantity }],
  expectedAmountMinor,
  reason,                   // 3..200
  cashReturnedConfirmed,    // obligatorio true
  externalRefundReference,  // tarjeta/Bizum
  externalRefundConfirmed,  // tarjeta/Bizum
  idempotencyKey            // UUID v4
}
```

Validaciones:

- Venta existente y pagada.
- Sesión abierta.
- Importe igual al calculado (`TPV_REFUND_AMOUNT_MISMATCH`).
- Motivo obligatorio.
- Confirmación de entrega física de efectivo.
- Solo efectivo está habilitado; tarjeta/Bizum se rechazan (`TPV_REFUND_PAYMENT_METHOD_UNSUPPORTED`).
- Idempotencia y lock por venta.

Flujo:

```text
withTpvSaleLock
→ intención PENDIENTE
→ devolución nativa (WIX_REFUND_STARTING → WIX_REFUND_CONFIRMED)
→ REEMBOLSO_CONFIRMADO en ledger
→ CONFIRMADO
→ CajaActual
```

Estados: `PENDIENTE`, `WIX_REFUND_STARTING`, `WIX_REFUND_CONFIRMED`, `REEMBOLSO_CONFIRMADO`, `CONFIRMADO`.

## 7.12 `PRINT_RECEIPT` — **NO IMPLEMENTADO**

No existe WebMethod ni mensaje de impresión. El comprobante no se persiste ni se marca como impreso. Cualquier impresión futura debe usar datos confirmados por backend.

## 7.13 Lecturas y exportaciones

- `SESSION_SUMMARY` → `obtenerResumenCaja`.
- `AUDIT_LIST` → `obtenerAuditoriaTPV`.
- `CASH_MOVEMENTS_EXPORT` → `exportarMovimientosCaja`.
- `AUDIT_EXPORT` → `exportarAuditoriaTPV`.

---

# 8. Reglas monetarias

**Persistencia:** todos los importes económicos se guardan en céntimos enteros.

```js
totalVentaMinor: 1250   // 12,50 €
amountMinor: 1250
```

**Entrada de WebMethods:** los importes de entrada (`openingCash`, `amount`, `countedCash`, `precioUnitario`) se expresan en **euros** y se convierten con `toMinorUnits`. No se acepta `float` como valor persistido.

Reglas:

- Rechazar `NaN`, infinitos, precisión inválida y negativos no permitidos.
- Redondear solo en puntos definidos (`tpvUtils.js`).
- Comparar importes en céntimos.
- Formatear a euros solo en la interfaz (`fromMinorUnits`).
- Una venta admite un único medio de pago; no hay split tender.
- Tarjeta/Bizum requieren referencia externa y confirmación; no se cobran desde el TPV.

---

# 9. Idempotencia y locking

## 9.1 Claves reales

| Operación | Clave |
|---|---|
| Apertura | `SESSION_OPEN:<dayKey>` |
| Movimiento de apertura | `SESSION_OPEN:<dayKey>:MOVEMENT` |
| Venta | `idempotencyKey` (UUID v4) como `_id` de `TransaccionesTPV` |
| Pago | `<idempotencyKey>` en `TPV_LOGICAL_PAGOS` |
| Devolución | `<idempotencyKey>:INTENT` y claves de confirmación |
| Cierre Z | `TICKET_Z:<siteId>:<sessionId>` |
| Auditoría | `<clave>:AUDIT` |

## 9.2 Comportamiento

Si se repite una solicitud con la misma clave:

- No se crea una segunda operación.
- Se devuelve el resultado original.
- Se registra el reintento.
- Se mantiene el mismo identificador económico.

Si el payload difiere con la misma clave: `TPV_IDEMPOTENCY_CONFLICT`.

## 9.3 Locks

- `withTpvSaleLock(saleId, ...)`: serializa devoluciones por venta.
- `withTpvSessionLock(sessionId, ...)`: serializa movimientos y cierre por sesión.
- `withCajaActualProjectionLock(...)`: serializa bootstrap y proyección de `CajaActual`.
- Locks persistidos en `ControlOperativo`, con expiración y liberación auditada.

---

# 10. Auditoría

Cada escritura relevante registra en `ControlOperativo` (`appendTpvAudit`):

- Acción.
- Actor (`actorId`).
- Entidad (`entityType`, `entityId`).
- Sesión.
- Fecha y hora.
- Importe, cuando aplica.
- Resultado.
- Motivo.
- Clave de idempotencia.
- `traceId`.
- `auditFingerprint`.

Acciones observadas:

```text
APERTURA_CAJA
MOVIMIENTO_CAJA_ENTRADA
MOVIMIENTO_CAJA_SALIDA
MOVIMIENTO_CAJA_RETIRADA
VENTA_TPV_REGISTRADA
PEDIDO_WIX_TPV_VINCULADO
PAGO_TPV_CONFIRMADO
DEVOLUCION_TPV
DEVOLUCION_TPV_REGISTRADA
TICKET_Z_CLOSED
```

No se guardan secretos, tokens ni datos de tarjeta.

---

# 11. Errores funcionales

El backend normaliza a:

```js
{
  code,
  userMessage,
  remediation: [...],
  technicalDetail,          // solo el código
  retryable
}
```

Códigos reales (selección representativa):

**Acceso / contexto**
```text
ACCESS_DENIED
TPV_OPERATOR_REQUIRED
TPV_CONTEXT_REQUIRED
TPV_OPERATOR_CONTEXT_UNAVAILABLE
TPV_PERMISSION_READ_FAILED
TPV_STAFF_NOT_ALLOWED
TPV_STAFF_MAPPING_AMBIGUOUS
```

**Sesión / caja**
```text
TPV_SESSION_REQUIRED
TPV_SESSION_NOT_OPEN
TPV_SESSION_CLOSED
TPV_SESSION_MISMATCH
TPV_SESSION_PREVIEW_REQUIRED
TPV_SESSION_PREVIEW_STALE
TPV_SESSION_ALREADY_CLOSED_TODAY
TPV_PREVIOUS_SESSION_NOT_CLOSED
TPV_CASH_REGISTER_NOT_PRESEEDED
TPV_CASH_REGISTER_NOT_SEEDED
TPV_CASH_REGISTER_INTEGRITY_FAILED
TPV_PENDING_REFUNDS_PREVENT_CLOSE
TPV_RECONCILIATION_FAILED
TPV_COUNT_DIFFERENCE_REASON_REQUIRED
```

**Venta / pago**
```text
TPV_INVALID_SALE
TPV_LINES_REQUIRED
TPV_INVALID_LINE
TPV_INVALID_PAYMENT
TPV_INVALID_PAYMENT_METHOD
TPV_INVALID_PAYMENTS
TPV_INVALID_PAYMENT_AMOUNT
TPV_CASH_MOVEMENT_AMOUNT_INVALID
TPV_OVERPAYMENT
TPV_CHANGE_REQUIRES_CASH
TPV_CHANGE_EXCEEDS_CASH_RECEIVED
TPV_SPLIT_TENDER_UNSUPPORTED
TPV_WRITE_V1_MULTI_VAT_UNSUPPORTED
TPV_WRITE_V1_PAYMENT_TOTAL_MISMATCH
TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED
TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED
TPV_ORDER_CREATE_PENDING
TPV_ORDER_CREATE_UNKNOWN
TPV_ORDER_RECONCILIATION_REQUIRED
TPV_SALE_RECONCILIATION_REQUIRED
```

**Devolución**
```text
TPV_REFUND_SALE_NOT_FOUND
TPV_REFUND_SALE_NOT_PAID
TPV_REFUND_AMOUNT_INVALID
TPV_REFUND_AMOUNT_MISMATCH
TPV_REFUND_REASON_REQUIRED
TPV_REFUND_REASON_INVALID
TPV_REFUND_CASH_CONFIRMATION_REQUIRED
TPV_REFUND_PAYMENT_METHOD_UNSUPPORTED
TPV_REFUND_RECONCILIATION_REQUIRED
```

**Ledger / idempotencia**
```text
TPV_COLLECTION_NOT_ALLOWED
TPV_COMMERCIAL_SALES_MUST_USE_TRANSACCIONES_TPV
TPV_IDEMPOTENCY_CONFLICT
TPV_IDEMPOTENCY_KEY_INVALID
TPV_LEDGER_SEQUENCE_OR_PREVIOUS_HASH_REQUIRED
TPV_LEDGER_TYPE_COLLECTION_MISMATCH
TPV_PHYSICAL_LEDGER_CHAIN_BROKEN
TPV_RECORD_TIMESTAMP_INVALID
TPV_QUERY_LIMIT_EXCEEDED
```

**Protocolo**
```text
WIDGET_PROTOCOL_VERSION_UNSUPPORTED
WIDGET_BRIDGE_ID_REQUIRED
WIDGET_BRIDGE_ID_INVALID
WIDGET_MESSAGE_TYPE_NOT_ALLOWED
WIDGET_MESSAGE_ID_INVALID
WIDGET_HANDSHAKE_TIMEOUT
WIDGET_CONTEXT_TIMEOUT
TPV_TIMEOUT
TPV_PARENT_ORIGIN_UNAVAILABLE
```

El widget traduce estos códigos a mensajes comprensibles sin mostrar información interna.

---

# 12. Matriz de permisos

Capacidades reales de `obtenerPermisosTPV`:

```js
{
  read, readCatalog, searchCustomers, readCashSummary, readAudit,
  createSale, acceptPayment, printReceipt, openSession,
  registerCashMovement, requestRefund, issueTicketX, issueTicketZ,
  exportMovements, exportAudit,
  customerNotifications, physicalHardware
}
```

`customerNotifications` y `physicalHardware` se derivan de `TPV_RUNTIME_POLICY` y hoy son `false`.

| Operación | Capacidad | Lectura | Escritura |
|---|---|:---:|:---:|
| Estado de caja | `read` / `readCashSummary` | Sí | No |
| Catálogo | `readCatalog` | Sí | No |
| Clientes | `searchCustomers` | Sí | No |
| Historial / auditoría | `readAudit` | Sí | No |
| Ticket X | `issueTicketX` | Sí | No |
| Exportaciones | `exportMovements` / `exportAudit` | Sí | No |
| Abrir caja | `openSession` | No | Sí |
| Registrar venta | `createSale` / `acceptPayment` | No | Sí |
| Entrada/salida de efectivo | `registerCashMovement` | No | Sí |
| Devolución | `requestRefund` | No | Sí |
| Cierre Z | `issueTicketZ` | No | Sí |
| Impresión | `printReceipt` | — | No implementado |
| Notificaciones al cliente | `customerNotifications` | — | No (política `false`) |
| Hardware físico | `physicalHardware` | — | No (política `false`) |

Roles:

```text
ADMIN | GESTION | ESTILISTA
```

Resolución:

- `USER` activo → colaborador (`ADMIN`).
- `MEMBER` activo → resuelto por `MapaStaff.memberId`; rol desde `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID`.
- `VISITOR`, inactivo, sin GUID o mapeo ambiguo → `ACCESS_DENIED`.

La UI usa `permissions` / `capabilities` solo para presentación. Cada WebMethod reautoriza en backend.

---

# 13. Nomenclatura obligatoria

Eliminado y prohibido en widget, código y contratos:

```text
Arqueo parcial
PARTIAL_CASH_COUNT
partialCount
partialCountCash
partialCountReason
```

Nombres vigentes:

```text
Ticket X
TICKET_X
generarTicketX
ticketX
ticketType: "TICKET_X"
```

Otros nombres canónicos:

| Concepto | Nombre real |
|---|---|
| Cierre Z | `TICKET_Z`, `generarCierreZ`, `reportId: "Z-<sessionId>"` |
| Apertura | `SESSION_OPEN`, `abrirSesionCaja` |
| Venta | `SALE_REGISTER`, `registrarVenta` |
| Movimiento | `CASH_MOVEMENT`, `registrarMovimientoCaja` |
| Devolución | `REFUND`, `solicitarDevolucionTPV` |
| Sesión | `TPV-SESSION-YYYYMMDD` |
| Ledger | `MovimientosCaja` |
| Proyección | `CajaActual` |
| Cabecera comercial | `TransaccionesTPV` |
| Auditoría | `ControlOperativo` |

El conteo de efectivo pertenece exclusivamente al **Cierre Z**, no al Ticket X.

---

# 14. Pruebas mínimas

## Widget

- Handshake válido e inválido.
- Nonce incorrecto.
- `bridgeId` incorrecto.
- Tipo fuera de allowlist.
- Timeout.
- Respuesta duplicada.
- Doble clic en operaciones.
- Estado de solo lectura.
- Desconexión durante una venta.
- Limpieza del ticket durante una operación.
- Cálculo de cambio.

## Backend (offline)

- Apertura duplicada.
- Venta duplicada.
- Movimiento duplicado.
- Cierre duplicado.
- Devolución superior al cobrado.
- Salida superior al saldo.
- Diferencia sin motivo.
- Sesión cerrada.
- Dos operadores simultáneos.
- Reintento después de timeout.
- Integridad de auditoría.
- Rechazo de venta directa por `TPV_LOGICAL_VENTAS`.
- `USER` / `MEMBER` / `VISITOR` / inactivo / mapeo ambiguo.

## Runtime (Wix Preview)

Debe probarse con sesión, permisos, catálogo, persistencia, ventas y movimientos reales, Ticket X, Cierre Z, devolución e impresión.

**Las pruebas offline no demuestran por sí solas el funcionamiento del runtime Wix.**

---

# 15. Criterio de aceptación

La TPV se considerará operativa cuando:

1. El widget se conecta y recibe contexto válido.
2. Los permisos se aplican correctamente en UI y backend.
3. Una sesión puede abrirse una sola vez por día.
4. Las ventas se registran sin duplicados.
5. El cajón refleja ventas, cobros y pagos.
6. Ticket X informa sin cerrar la caja.
7. Cierre Z bloquea y finaliza la sesión correctamente.
8. Las diferencias quedan justificadas y auditadas.
9. Las devoluciones actualizan la caja.
10. Los comprobantes usan datos confirmados.
11. Los reintentos no duplican movimientos.
12. Las operaciones denegadas no modifican datos.
13. El término "Arqueo parcial" ha desaparecido del widget, código y contratos.
14. El flujo se ha acreditado en Wix Preview con evidencia `RUNTIME`.

Cumplir solo CI offline acredita `VERIFIED — CI`, no `VERIFIED — RUNTIME`.

---

# 16. Límites conocidos y estado de release

## 16.1 Implementado y verificado por CI offline

- Identidad de operador (`USER` / `MEMBER`) y autorización por WebMethod.
- Apertura de sesión y proyección `CajaActual`.
- Venta con pedido nativo y pago offline (efectivo/tarjeta/Bizum registrados, no cobrados).
- Movimientos de caja `ENTRADA` / `SALIDA` / `RETIRADA`.
- Ticket X de solo lectura.
- Cierre Z con conciliación y motivo de diferencia.
- Devoluciones de efectivo con refundability nativa.
- Auditoría e idempotencia.

## 16.2 Pendiente / no acreditado

1. **Runtime Wix**: sin `storageState` autenticado no hay E2E real.
2. **Reserva Bookings en ventas `SERVICIO`**: no se crea slot ni se recoge consentimiento.
3. **Tarjeta/Bizum**: registro manual con referencia; no hay cobro ni devolución integrados.
4. **Impresión**: no implementada.
5. **Hardware**: no habilitado (`HARDWARE_ENABLED: false`).
6. **"Otros cobros/pagos"**: sin entidad propia.
7. **Histórico de Ticket X**: no se persiste.
8. **`HistoricoCierresZ`**: no lo escribe el flujo TPV v3.
9. **Perfiles Bookings**: Marian, Andrea y Alba figuran `DISCONNECTED`; requiere asociación manual en Wix Bookings.
10. **Rate limit**: la resolución de identidad en WebMethods públicos no tiene límite explícito por operador.

## 16.3 Veredicto

```text
Código:        VERIFIED — CI
Preview:       NO ACREDITADO
Runtime:       NO ACREDITADO
Release:       NO-GO
```

Este documento describe el contrato actual del código; no autoriza escrituras reales, cobros reales ni un GO de producción.
