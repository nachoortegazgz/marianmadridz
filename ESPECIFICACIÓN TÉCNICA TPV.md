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



# ANEXO DE DIRECTRICES TEORICAS. PENDIENTE DE REVISION Y ALINEACION CON NUESTRO PROYECTO PERSONALIZADO

## Matriz de dependencias del TPV

| Proceso del TPV | Proceso nativo Wix | App Wix integrada | Colección CMS propia | Dependencia |
|---|---|---|---|---|
| Identificar cajero | Members / colaboradores | Wix Members Area | `UsuariosTPV` o `SesionesTPV` | Alta |
| Validar permisos | Roles de colaboradores | Wix Members Area | `PermisosTPV` | Alta |
| Abrir caja | No existe caja TPV general | Velo/backend propio | `Cajas` | Alta |
| Cerrar sesión | Sesión propia | Velo/backend | `SesionesTPV` | Alta |
| Obtener servicios | Bookings Services | Wix Bookings | Opcional: `CatalogoTPV` | Alta |
| Obtener productos | Catalog V3 | Wix Stores | Opcional: `CatalogoTPV` | Alta |
| Obtener variantes | Catalog V3 | Wix Stores | Opcional: `VariantesTPV` | Alta |
| Consultar stock | Inventory | Wix Stores | Opcional: `StockTPV` | Alta |
| Buscar cliente | Contacts | Wix CRM | Opcional: `ClientesTPV` | Alta |
| Consultar reservas | Bookings | Wix Bookings | `ReservasTPV` solo como relación | Alta |
| Crear ticket | Cart / Order | Wix eCommerce | `TicketsTPV` | Crítica |
| Añadir líneas | Cart line items | Wix eCommerce | `LineasTicketTPV` | Crítica |
| Calcular subtotal | Pricing del carrito | Wix eCommerce | `TicketsTPV` | Alta |
| Calcular IVA incluido | Tax settings / factura | Wix Stores / Invoices V1 | `DesgloseFiscalTPV` | Crítica |
| Asociar cliente | Contact ID | Wix CRM | `TicketsTPV` | Alta |
| Confirmar venta | Orders | Wix eCommerce | `VentasTPV` | Crítica |
| Actualizar stock | Inventory adjustment | Wix Stores | `MovimientosStockTPV` | Crítica |
| Pago con tarjeta | Checkout / Payments | Wix Payments | `PagosTPV` | Crítica |
| Pago manual | Offline payment | Wix Payments / Offline | `PagosTPV` | Alta |
| Pago mixto | No estándar | Velo/backend propio | `PagosTPV` | Alta |
| Reembolso | Refund | Wix eCommerce / Wix Payments | `DevolucionesTPV` | Crítica |
| Emitir factura | Invoices V1 | Wix Invoices V1 | `FacturasTPV` como referencia | Crítica |
| Numerar operaciones | Parcialmente nativo en facturas | Wix Invoices V1 | `SecuenciasTPV` | Crítica |
| Registrar entrada/salida de caja | No existe proceso general | Velo/backend propio | `MovimientosCaja` | Alta |
| Arqueo parcial | No existe proceso general | Velo/backend propio | `ArqueosTPV` | Crítica |
| Arqueo final | No existe proceso general | Velo/backend propio | `ArqueosTPV` | Crítica |
| Cierre Z | No existe cierre TPV nativo confirmado | Velo/backend propio | `CierresTPV` | Crítica |
| Libro fiscal | No confirmado como proceso nativo del TPV | Wix Invoices + integración fiscal pendiente | `LibroFiscalTPV` | Crítica |
| Veri*Factu | No confirmado | Integración específica pendiente | `EventosFiscalTPV` | Crítica |
| Anulación | Order/invoice según documento | Wix eCommerce / Invoices | `AnulacionesTPV` | Crítica |
| Recuperación de errores | Lectura del estado del pedido/pago | APIs Wix + backend | `OperacionesTPV` | Crítica |
| Idempotencia | No nativa para el TPV personalizado | Velo/backend propio | `IdempotenciaTPV` | Crítica |
| Auditoría | Registros Wix + backend | Velo/backend propio | `AuditoriaTPV` | Crítica |
| Conciliación de pagos | Orders / Payments | Wix Payments | `ConciliacionTPV` | Alta |
| Conciliación de caja | No existe proceso general | Velo/backend propio | `ConciliacionCaja` | Alta |

## Dependencias por aplicación Wix

| App o servicio | Funciones que proporciona | Funciones que no proporciona por sí solo |
|---|---|---|
| Wix Members Area | Identidad y miembros | Caja, arqueos y permisos operativos detallados |
| Wix Bookings | Servicios, disponibilidad y reservas | Ticket TPV completo y cierre de caja |
| Wix Stores V3 | Productos, variantes, precios y stock | Arqueo y cierre Z |
| Wix eCommerce | Carrito, checkout, pedidos y devoluciones | Libro fiscal propio del TPV |
| Wix Payments | Cobros y reembolsos compatibles | Integración automática con cualquier TPV personalizado |
| Wix Invoices V1 | Facturas y documentos de facturación | Garantía de cumplimiento Veri*Factu del TPV |
| Wix CRM Contacts | Clientes y contactos | Historial TPV completo sin relación propia |
| CMS / Wix Data | Persistencia de datos propios | Cálculos fiscales o control normativo automático |
| Velo/backend | Orquestación y reglas del TPV | Sustitución de una integración de pagos real |

## Colecciones CMS recomendadas

| Colección | Finalidad | Datos principales |
|---|---|---|
| `SesionesTPV` | Sesiones de cajero | usuario, rol, apertura, cierre, estado |
| `Cajas` | Estado de cada caja | fondo inicial, saldo esperado, estado |
| `TicketsTPV` | Tickets en curso | líneas, cliente, subtotal, IVA, total |
| `VentasTPV` | Ventas confirmadas | pedido Wix, usuario, fecha, importes |
| `LineasTicketTPV` | Detalle de productos y servicios | referencia, cantidad, precio, IVA |
| `PagosTPV` | Pagos y métodos | importe, método, estado, referencia |
| `MovimientosCaja` | Entradas y salidas | tipo, importe, motivo, usuario |
| `ArqueosTPV` | Conteos parciales y finales | esperado, contado, diferencia |
| `CierresTPV` | Cierre diario/Z | resumen, secuencia, estado |
| `FacturasTPV` | Relación con facturas Wix | factura, venta, serie, numeración |
| `DesgloseFiscalTPV` | Base e IVA | tipo, base, cuota, total |
| `AnulacionesTPV` | Anulaciones y devoluciones | venta, motivo, autorización |
| `OperacionesTPV` | Idempotencia y recuperación | clave, estado, reintentos |
| `AuditoriaTPV` | Trazabilidad | acción, usuario, fecha, datos anteriores/nuevos |
| `ConciliacionTPV` | Comparación entre sistemas | venta, pago, caja, diferencia |

## Dependencias críticas

1. **Venta:** Bookings/Stores → ticket propio → eCommerce → pago → stock → factura.
2. **Fiscalidad:** ticket propio → desglose IVA → factura → registro fiscal.
3. **Caja:** pagos confirmados → movimientos de caja → arqueo → cierre.
4. **Seguridad:** Members/roles → autorización → auditoría.
5. **Recuperación:** operación propia → estado de Wix → reintento idempotente.
6. **Veri*Factu:** venta/factura → registro fiscal inalterable → integración normativa específica.

**Conclusión:** Wix proporciona los procesos comerciales principales; las colecciones CMS deben cubrir caja, arqueos, cierres, trazabilidad, idempotencia y conciliación. Esos procesos no deben considerarse nativos de Wix hasta comprobar su implementación real.


## Diagrama de arquitectura del TPV

```mermaid
flowchart TD
    A[Cajero / TPV personal] --> B[Autenticación y permisos]
    B --> C[Backend Velo]
    C --> D[Sesiones y trazabilidad]

    C --> E[Wix Bookings]
    C --> F[Wix Stores Catalog V3]
    C --> G[Wix CRM Contacts]

    E --> H[Servicios y reservas]
    F --> I[Productos, variantes y stock]
    G --> J[Clientes]

    H --> K[Ticket TPV]
    I --> K
    J --> K

    K --> L[Cálculo de subtotal, IVA 21% y total]
    L --> M[Idempotencia y validaciones]
    M --> N{Método de pago}

    N -->|Tarjeta| O[Wix Checkout]
    O --> P[Wix Payments]
    P --> Q[Estado del pago]

    N -->|Efectivo| R[Pagos manuales / Offline]
    R --> Q

    Q --> S[Wix eCommerce Orders]
    S --> T[Actualización de inventario]
    S --> U[Wix Invoices V1]
    S --> V[Registro de venta]

    V --> W[PagosTPV]
    V --> X[DesgloseFiscalTPV]
    V --> Y[AuditoriaTPV]

    R --> Z[MovimientosCaja]
    W --> Z
    Z --> AA[ArqueosTPV]
    AA --> AB[CierresTPV]

    AB --> AC[ConciliaciónTPV]
    S --> AC
    P --> AC

    AB --> AD[LibroFiscalTPV]
    AD --> AE[Integración Veri*Factu pendiente]

    V --> AF[Devoluciones y anulaciones]
    AF --> P
    AF --> S
    AF --> AG[DevolucionesTPV]
```

## Flujo de datos paso a paso

1. **El cajero accede al TPV**
   - Wix Members y roles de colaboradores validan la identidad.
   - Velo registra la sesión y genera trazabilidad.

2. **El TPV carga información**
   - Wix Bookings aporta servicios y reservas.
   - Wix Stores Catalog V3 aporta productos, variantes, precios y stock.
   - Wix CRM aporta los datos del cliente.

3. **Se crea el ticket**
   - El backend combina servicios, productos y cliente.
   - Calcula subtotal, base imponible, IVA del 21 % incluido y total.
   - Guarda el ticket temporalmente en `TicketsTPV`.

4. **Se valida la operación**
   - `OperacionesTPV` controla idempotencia.
   - Se evita crear ventas duplicadas por reintentos o errores de red.

5. **Se procesa el pago**
   - Tarjeta: Checkout → Wix Payments.
   - Efectivo: método Offline → registro propio de caja.
   - El resultado se almacena en `PagosTPV`.

6. **Se confirma la venta**
   - Se crea o actualiza el pedido en Wix eCommerce.
   - Se actualiza el stock en Wix Stores.
   - Se registra la venta en `VentasTPV`.

7. **Se genera el documento**
   - Wix Invoices V1 emite la factura o recibo si corresponde.
   - `FacturasTPV` relaciona el documento con la venta.
   - `DesgloseFiscalTPV` conserva base, tipo de IVA y cuota.

8. **Se actualiza la caja**
   - Los pagos generan movimientos en `MovimientosCaja`.
   - El cajero realiza arqueos parciales o finales.
   - `ArqueosTPV` compara saldo esperado y efectivo contado.

9. **Se ejecuta el cierre**
   - `CierresTPV` agrupa ventas, pagos, devoluciones y movimientos.
   - El cierre queda auditado y no debe modificarse sin autorización.

10. **Se concilian los sistemas**
    - Se comparan ventas del TPV con pedidos de Wix.
    - Se comparan pagos con Wix Payments.
    - Se comparan efectivo, arqueos y cierres.

11. **Se registra la parte fiscal**
    - El cierre alimenta `LibroFiscalTPV`.
    - La integración Veri*Factu permanece pendiente hasta validar su conexión efectiva.

## Separación de responsabilidades

- **Wix nativo:** clientes, reservas, catálogo, stock, checkout, pagos, pedidos y facturas.
- **Backend TPV:** orquestación, permisos operativos, caja, arqueos, cierres, idempotencia y conciliación.
- **CMS:** persistencia de operaciones propias y referencias a los registros nativos de Wix.
- **Fiscalidad:** cálculo y trazabilidad del IVA; Veri*Factu requiere validación específica.


## Arquitectura detallada del TPV

```mermaid
flowchart TB

%% =========================
%% ACTOR Y CLIENTE
%% =========================
subgraph CLIENTE["Capa de usuario"]
    Cajero["Cajero / colaborador"]
    TPV["Interfaz TPV personalizada"]
end

Cajero --> TPV

%% =========================
%% WIX
%% =========================
subgraph WIX["LÍMITE WIX — servicios nativos y apps"]
    
    subgraph IDENTIDAD["Identidad y acceso"]
        Members["Wix Members Area"]
        Roles["Roles y permisos de colaboradores"]
    end

    subgraph BOOKINGS["Wix Bookings"]
        Services["Servicios"]
        Reservations["Reservas"]
        Availability["Disponibilidad"]
    end

    subgraph STORES["Wix Stores — Catalog V3"]
        Products["Productos"]
        Variants["Variantes"]
        Inventory["Inventario"]
    end

    subgraph CRM["Wix CRM"]
        Contacts["Contactos y clientes"]
    end

    subgraph ECOMMERCE["Wix eCommerce"]
        Cart["Carrito / checkout"]
        Orders["Pedidos"]
        Refunds["Devoluciones"]
    end

    subgraph PAYMENTS["Wix Payments / proveedor conectado"]
        PaymentMethods["Métodos de pago"]
        PaymentStatus["Estado del pago"]
    end

    subgraph INVOICES["Wix Invoices V1"]
        Invoice["Factura o recibo"]
    end
end

%% =========================
%% VELO
%% =========================
subgraph VELO["LÍMITE VELO — lógica y backend del TPV"]
    
    Frontend["Página TPV"]
    Auth["Validación de sesión y permisos"]
    Orchestrator["Orquestador de operaciones"]
    CatalogService["Servicio de catálogo"]
    BookingService["Servicio de reservas"]
    CustomerService["Servicio de clientes"]
    Pricing["Cálculo de precios e IVA incluido"]
    PaymentService["Servicio de cobros"]
    StockService["Servicio de inventario"]
    FiscalService["Servicio fiscal"]
    CashService["Servicio de caja"]
    Reconciliation["Servicio de conciliación"]
    Idempotency["Control de idempotencia"]
    AuditService["Auditoría y trazabilidad"]
    ErrorHandler["Recuperación y gestión de errores"]
end

%% =========================
%% CMS
%% =========================
subgraph CMS["LÍMITE CMS — persistencia propia del TPV"]
    
    Sessions[("SesionesTPV")]
    StaffMap[("MapaStaff")]
    Tickets[("TicketsTPV")]
    TicketLines[("LineasTicketTPV")]
    Sales[("VentasTPV")]
    Payments[("PagosTPV")]
    CashMovements[("MovimientosCaja")]
    CashCounts[("ArqueosTPV")]
    Closures[("CierresTPV")]
    FiscalLedger[("LibroFiscalTPV")]
    TaxBreakdown[("DesgloseFiscalTPV")]
    Invoices[("FacturasTPV")]
    RefundLog[("DevolucionesTPV")]
    Operations[("OperacionesTPV")]
    Audit[("AuditoriaTPV")]
    ReconciliationData[("ConciliacionTPV")]
end

%% =========================
%% FLUJO DE ACCESO
%% =========================
TPV --> Frontend
Frontend --> Auth
Auth --> Members
Members --> Roles
Auth --> Sessions
Auth --> StaffMap

%% =========================
%% CONSULTA DE DATOS WIX
%% =========================
Orchestrator --> CatalogService
Orchestrator --> BookingService
Orchestrator --> CustomerService

CatalogService --> Products
CatalogService --> Variants
CatalogService --> Inventory

BookingService --> Services
BookingService --> Reservations
BookingService --> Availability

CustomerService --> Contacts

%% =========================
%% CREACIÓN DEL TICKET
%% =========================
Frontend --> Orchestrator
Orchestrator --> Tickets
Orchestrator --> TicketLines

Orchestrator --> Pricing
Pricing --> TaxBreakdown
Pricing --> Tickets

%% =========================
%% VALIDACIÓN Y PAGO
%% =========================
Orchestrator --> Idempotency
Idempotency --> Operations

Orchestrator --> PaymentService
PaymentService --> Cart
Cart --> PaymentMethods
PaymentMethods --> PaymentStatus
PaymentStatus --> Payments

%% =========================
%% CONFIRMACIÓN DE VENTA
%% =========================
PaymentStatus --> Orders
Orders --> Sales

Sales --> StockService
StockService --> Inventory

Sales --> FiscalService
FiscalService --> Invoice
FiscalService --> Invoices
FiscalService --> FiscalLedger

%% =========================
%% CAJA
%% =========================
PaymentStatus --> CashService
CashService --> CashMovements
CashService --> CashCounts
CashService --> Closures

%% =========================
%% DEVOLUCIONES
%% =========================
Orders --> Refunds
Refunds --> RefundLog
Refunds --> PaymentStatus
Refunds --> CashMovements

%% =========================
%% AUDITORÍA Y CONCILIACIÓN
%% =========================
Orchestrator --> AuditService
PaymentService --> AuditService
CashService --> AuditService
FiscalService --> AuditService

AuditService --> Audit

Reconciliation --> Orders
Reconciliation --> Payments
Reconciliation --> CashMovements
Reconciliation --> Closures
Reconciliation --> ReconciliationData

ErrorHandler --> Operations
ErrorHandler --> Audit
```

## Límites de responsabilidad

### Wix

Wix conserva la responsabilidad sobre:

- Identidad y colaboradores.
- Servicios, reservas y disponibilidad de Bookings.
- Productos, variantes y stock de Stores.
- Contactos del CRM.
- Carrito, checkout y pedidos.
- Estado real de los pagos.
- Facturas gestionadas por Wix Invoices V1.
- Devoluciones procesadas por el sistema de pagos o eCommerce.

### Velo

Velo actúa como capa de coordinación:

- Controla el flujo del TPV.
- Valida permisos operativos.
- Consulta servicios, reservas, productos y clientes.
- Calcula el IVA del 21 % incluido.
- Crea y confirma tickets.
- Coordina pagos, pedidos, stock y facturación.
- Gestiona idempotencia, errores y reintentos.
- Ejecuta arqueos y cierres.
- Registra auditoría.

### CMS

CMS almacena únicamente la información específica del TPV:

- Sesiones de caja.
- Tickets y líneas.
- Relación con ventas y pedidos de Wix.
- Pagos y movimientos de caja.
- Arqueos y cierres.
- Desglose fiscal.
- Libro fiscal interno.
- Auditoría e idempotencia.
- Conciliación.

## Flujo principal de datos

```mermaid
sequenceDiagram
    participant U as Cajero
    participant V as Velo
    participant W as Wix
    participant C as CMS

    U->>V: Inicia sesión TPV
    V->>W: Valida identidad y permisos
    V->>C: Guarda SesionesTPV

    U->>V: Selecciona servicio/producto
    V->>W: Consulta Bookings, Stores y CRM
    V->>C: Guarda Ticket y líneas

    V->>V: Calcula IVA incluido del 21 %
    V->>C: Guarda desglose fiscal
    V->>C: Registra clave de idempotencia

    U->>V: Confirma pago
    V->>W: Inicia checkout o pago manual
    W-->>V: Devuelve estado del pago
    V->>C: Guarda PagosTPV

    V->>W: Crea pedido
    W-->>V: Devuelve pedido confirmado
    V->>C: Guarda VentasTPV

    V->>W: Actualiza inventario
    V->>W: Genera factura o recibo
    V->>C: Registra factura y libro fiscal

    V->>C: Registra movimiento de caja
    U->>V: Ejecuta arqueo
    V->>C: Guarda arqueo y cierre

    V->>V: Concilia pedido, pago y caja
    V->>C: Guarda resultado y auditoría
```

**Nota:** esta arquitectura representa el diseño propuesto del TPV. No confirma por sí sola que todas las colecciones, procesos fiscales o integraciones estén implementados actualmente en el sitio.


## Arquitectura detallada del TPV

```mermaid
flowchart TB

%% =========================
%% ACTOR Y CLIENTE
%% =========================
subgraph CLIENTE["Capa de usuario"]
    Cajero["Cajero / colaborador"]
    TPV["Interfaz TPV personalizada"]
end

Cajero --> TPV

%% =========================
%% WIX
%% =========================
subgraph WIX["LÍMITE WIX — servicios nativos y apps"]
    
    subgraph IDENTIDAD["Identidad y acceso"]
        Members["Wix Members Area"]
        Roles["Roles y permisos de colaboradores"]
    end

    subgraph BOOKINGS["Wix Bookings"]
        Services["Servicios"]
        Reservations["Reservas"]
        Availability["Disponibilidad"]
    end

    subgraph STORES["Wix Stores — Catalog V3"]
        Products["Productos"]
        Variants["Variantes"]
        Inventory["Inventario"]
    end

    subgraph CRM["Wix CRM"]
        Contacts["Contactos y clientes"]
    end

    subgraph ECOMMERCE["Wix eCommerce"]
        Cart["Carrito / checkout"]
        Orders["Pedidos"]
        Refunds["Devoluciones"]
    end

    subgraph PAYMENTS["Wix Payments / proveedor conectado"]
        PaymentMethods["Métodos de pago"]
        PaymentStatus["Estado del pago"]
    end

    subgraph INVOICES["Wix Invoices V1"]
        Invoice["Factura o recibo"]
    end
end

%% =========================
%% VELO
%% =========================
subgraph VELO["LÍMITE VELO — lógica y backend del TPV"]
    
    Frontend["Página TPV"]
    Auth["Validación de sesión y permisos"]
    Orchestrator["Orquestador de operaciones"]
    CatalogService["Servicio de catálogo"]
    BookingService["Servicio de reservas"]
    CustomerService["Servicio de clientes"]
    Pricing["Cálculo de precios e IVA incluido"]
    PaymentService["Servicio de cobros"]
    StockService["Servicio de inventario"]
    FiscalService["Servicio fiscal"]
    CashService["Servicio de caja"]
    Reconciliation["Servicio de conciliación"]
    Idempotency["Control de idempotencia"]
    AuditService["Auditoría y trazabilidad"]
    ErrorHandler["Recuperación y gestión de errores"]
end

%% =========================
%% CMS
%% =========================
subgraph CMS["LÍMITE CMS — persistencia propia del TPV"]
    
    Sessions[("SesionesTPV")]
    StaffMap[("MapaStaff")]
    Tickets[("TicketsTPV")]
    TicketLines[("LineasTicketTPV")]
    Sales[("VentasTPV")]
    Payments[("PagosTPV")]
    CashMovements[("MovimientosCaja")]
    CashCounts[("ArqueosTPV")]
    Closures[("CierresTPV")]
    FiscalLedger[("LibroFiscalTPV")]
    TaxBreakdown[("DesgloseFiscalTPV")]
    Invoices[("FacturasTPV")]
    RefundLog[("DevolucionesTPV")]
    Operations[("OperacionesTPV")]
    Audit[("AuditoriaTPV")]
    ReconciliationData[("ConciliacionTPV")]
end

%% =========================
%% FLUJO DE ACCESO
%% =========================
TPV --> Frontend
Frontend --> Auth
Auth --> Members
Members --> Roles
Auth --> Sessions
Auth --> StaffMap

%% =========================
%% CONSULTA DE DATOS WIX
%% =========================
Orchestrator --> CatalogService
Orchestrator --> BookingService
Orchestrator --> CustomerService

CatalogService --> Products
CatalogService --> Variants
CatalogService --> Inventory

BookingService --> Services
BookingService --> Reservations
BookingService --> Availability

CustomerService --> Contacts

%% =========================
%% CREACIÓN DEL TICKET
%% =========================
Frontend --> Orchestrator
Orchestrator --> Tickets
Orchestrator --> TicketLines

Orchestrator --> Pricing
Pricing --> TaxBreakdown
Pricing --> Tickets

%% =========================
%% VALIDACIÓN Y PAGO
%% =========================
Orchestrator --> Idempotency
Idempotency --> Operations

Orchestrator --> PaymentService
PaymentService --> Cart
Cart --> PaymentMethods
PaymentMethods --> PaymentStatus
PaymentStatus --> Payments

%% =========================
%% CONFIRMACIÓN DE VENTA
%% =========================
PaymentStatus --> Orders
Orders --> Sales

Sales --> StockService
StockService --> Inventory

Sales --> FiscalService
FiscalService --> Invoice
FiscalService --> Invoices
FiscalService --> FiscalLedger

%% =========================
%% CAJA
%% =========================
PaymentStatus --> CashService
CashService --> CashMovements
CashService --> CashCounts
CashService --> Closures

%% =========================
%% DEVOLUCIONES
%% =========================
Orders --> Refunds
Refunds --> RefundLog
Refunds --> PaymentStatus
Refunds --> CashMovements

%% =========================
%% AUDITORÍA Y CONCILIACIÓN
%% =========================
Orchestrator --> AuditService
PaymentService --> AuditService
CashService --> AuditService
FiscalService --> AuditService

AuditService --> Audit

Reconciliation --> Orders
Reconciliation --> Payments
Reconciliation --> CashMovements
Reconciliation --> Closures
Reconciliation --> ReconciliationData

ErrorHandler --> Operations
ErrorHandler --> Audit
```

## Límites de responsabilidad

### Wix

Wix conserva la responsabilidad sobre:

- Identidad y colaboradores.
- Servicios, reservas y disponibilidad de Bookings.
- Productos, variantes y stock de Stores.
- Contactos del CRM.
- Carrito, checkout y pedidos.
- Estado real de los pagos.
- Facturas gestionadas por Wix Invoices V1.
- Devoluciones procesadas por el sistema de pagos o eCommerce.

### Velo

Velo actúa como capa de coordinación:

- Controla el flujo del TPV.
- Valida permisos operativos.
- Consulta servicios, reservas, productos y clientes.
- Calcula el IVA del 21 % incluido.
- Crea y confirma tickets.
- Coordina pagos, pedidos, stock y facturación.
- Gestiona idempotencia, errores y reintentos.
- Ejecuta arqueos y cierres.
- Registra auditoría.

### CMS

CMS almacena únicamente la información específica del TPV:

- Sesiones de caja.
- Tickets y líneas.
- Relación con ventas y pedidos de Wix.
- Pagos y movimientos de caja.
- Arqueos y cierres.
- Desglose fiscal.
- Libro fiscal interno.
- Auditoría e idempotencia.
- Conciliación.

## Flujo principal de datos

```mermaid
sequenceDiagram
    participant U as Cajero
    participant V as Velo
    participant W as Wix
    participant C as CMS

    U->>V: Inicia sesión TPV
    V->>W: Valida identidad y permisos
    V->>C: Guarda SesionesTPV

    U->>V: Selecciona servicio/producto
    V->>W: Consulta Bookings, Stores y CRM
    V->>C: Guarda Ticket y líneas

    V->>V: Calcula IVA incluido del 21 %
    V->>C: Guarda desglose fiscal
    V->>C: Registra clave de idempotencia

    U->>V: Confirma pago
    V->>W: Inicia checkout o pago manual
    W-->>V: Devuelve estado del pago
    V->>C: Guarda PagosTPV

    V->>W: Crea pedido
    W-->>V: Devuelve pedido confirmado
    V->>C: Guarda VentasTPV

    V->>W: Actualiza inventario
    V->>W: Genera factura o recibo
    V->>C: Registra factura y libro fiscal

    V->>C: Registra movimiento de caja
    U->>V: Ejecuta arqueo
    V->>C: Guarda arqueo y cierre

    V->>V: Concilia pedido, pago y caja
    V->>C: Guarda resultado y auditoría
```

**Nota:** esta arquitectura representa el diseño propuesto del TPV. No confirma por sí sola que todas las colecciones, procesos fiscales o integraciones estén implementados actualmente en el sitio.


## Diagrama con seguridad y permisos

```mermaid
flowchart TB

subgraph USER["Usuario"]
    Cajero["Cajero / colaborador"]
    TPV["Interfaz TPV"]
end

subgraph SECURITY["LÍMITE DE SEGURIDAD"]
    Auth["Autenticación Wix Members"]
    RBAC["Roles y permisos"]
    Session["Sesión TPV segura"]
    CSRF["Protección CSRF"]
    RateLimit["Límite de solicitudes"]
    Audit["Auditoría y trazabilidad"]
end

subgraph VELO["LÍMITE VELO — backend autorizado"]
    Frontend["Página TPV"]
    Authz["Autorización en backend"]
    Validate["Validación de entrada"]
    Orchestrator["Orquestador TPV"]
    Idempotency["Idempotencia"]
    Secrets["Secretos y credenciales"]
    Errors["Errores sin datos sensibles"]
end

subgraph WIX["LÍMITE WIX — servicios nativos"]
    Bookings["Wix Bookings"]
    Stores["Wix Stores Catalog V3"]
    CRM["Wix CRM"]
    Checkout["Wix Checkout"]
    Payments["Wix Payments / proveedor"]
    Orders["Wix eCommerce Orders"]
    Invoices["Wix Invoices V1"]
end

subgraph CMS["LÍMITE CMS — datos propios del TPV"]
    CMSAuth["Permisos de colección"]
    Sessions[("SesionesTPV")]
    Staff[("MapaStaff")]
    Tickets[("TicketsTPV")]
    Sales[("VentasTPV")]
    Cash[("MovimientosCaja")]
    Closures[("Arqueos y Cierres")]
    Fiscal[("LibroFiscalTPV")]
    AuditData[("AuditoriaTPV")]
end

Cajero --> TPV
TPV --> Auth
Auth --> RBAC
RBAC --> Session
Session --> Frontend

Frontend --> CSRF
Frontend --> RateLimit
Frontend --> Authz

Authz -->|Solo operaciones permitidas| Validate
Validate -->|Campos, importes, IVA y referencias| Orchestrator
Orchestrator --> Idempotency
Orchestrator --> Secrets
Orchestrator --> Errors
Orchestrator --> Audit

Authz --> CMSAuth
CMSAuth --> Sessions
CMSAuth --> Staff
CMSAuth --> Tickets
CMSAuth --> Sales
CMSAuth --> Cash
CMSAuth --> Closures
CMSAuth --> Fiscal
CMSAuth --> AuditData

Orchestrator --> Bookings
Orchestrator --> Stores
Orchestrator --> CRM
Orchestrator --> Checkout

Checkout --> Payments
Payments --> Orders
Orders --> Stores
Orders --> Invoices

Bookings --> Orchestrator
Stores --> Orchestrator
CRM --> Orchestrator

Payments --> Sales
Orders --> Sales
Sales --> Cash
Sales --> Fiscal
Sales --> AuditData
Closures --> AuditData

subgraph DATA_PROTECTION["Protección de datos"]
    MinData["Minimización de datos"]
    PII["Protección de datos personales"]
    NoSecrets["No guardar tarjetas ni credenciales"]
    Retention["Conservación y eliminación controlada"]
end

CRM --> PII
Tickets --> MinData
Sales --> MinData
Payments --> NoSecrets
AuditData --> Retention
```

## Controles añadidos

### Acceso y permisos

- Autenticación mediante Wix Members.
- Autorización en backend, nunca solo en la interfaz.
- Roles separados para:
  - Cajero.
  - Encargado.
  - Administrador.
  - Auditor.
- Permisos diferenciados para cobrar, devolver, abrir caja, cerrar caja y consultar fiscalidad.
- Revalidación del rol en cada operación sensible.
- Prohibición de que un colaborador eleve sus propios permisos.

### Seguridad del backend

- Validación de todos los importes, productos, servicios, impuestos e identificadores.
- Protección contra duplicados mediante idempotencia.
- Protección CSRF en operaciones con cambios.
- Límites de frecuencia para evitar abusos.
- No exponer claves ni credenciales en el frontend.
- No registrar datos completos de tarjetas.
- Mensajes de error sin información interna.
- Registro de usuario, fecha, operación y resultado.

### Protección del CMS

- Permisos de lectura y escritura por colección.
- El frontend no debe escribir directamente en colecciones sensibles.
- Las escrituras pasan por funciones backend autorizadas.
- Separación entre datos operativos, fiscales y auditoría.
- No permitir que el cajero modifique cierres ya confirmados.
- No permitir borrar ventas, pagos, arqueos o registros fiscales: deben anularse mediante una operación trazable.

### Protección de datos

- Guardar únicamente los datos personales necesarios.
- Separar datos de clientes, pagos y fiscalidad.
- No almacenar números completos de tarjeta, CVV ni credenciales.
- Limitar el acceso a datos de clientes según el rol.
- Definir conservación y eliminación conforme a la política aplicable.
- Registrar accesos y modificaciones sobre datos sensibles.

### Límites críticos

- **Wix Payments** mantiene los datos y el estado real del pago.
- **Velo** coordina la operación, pero no debe simular un pago confirmado.
- **CMS** conserva trazabilidad del TPV, pero no sustituye al registro oficial de Wix.
- Un pedido solo debe confirmarse después de recibir un estado de pago válido.
- Los permisos deben comprobarse en backend antes de cobros, devoluciones, arqueos y cierres.

> Estos controles están incorporados como arquitectura recomendada; el diagrama no confirma todavía que todos estén implementados en el código actual.


```mermaid
flowchart TB

%% =========================
%% USUARIOS
%% =========================
subgraph USUARIOS["Usuarios"]
    Cajero["Cajero"]
    Encargado["Encargado"]
    Admin["Administrador"]
    Auditor["Auditor"]
end

%% =========================
%% CAPA DE PRESENTACIÓN
%% =========================
subgraph FRONTEND["LÍMITE FRONTEND — TPV"]
    TPV["Interfaz TPV"]
    SessionClient["Estado de sesión"]
    InputClient["Validaciones visuales"]
end

%% =========================
%% SEGURIDAD
%% =========================
subgraph SECURITY["LÍMITE DE SEGURIDAD"]
    Authentication["Autenticación Wix Members"]
    MFA["MFA si está disponible"]
    SessionControl["Sesión segura y expiración"]
    Authorization["Autorización por rol"]
    PermissionMatrix["Matriz de permisos"]
    CSRF["Protección CSRF"]
    RateLimit["Límite de solicitudes"]
    InputValidation["Validación de entradas"]
end

%% =========================
%% VELO
%% =========================
subgraph VELO["LÍMITE VELO — lógica backend"]
    Backend["Backend Velo"]
    Guard["Guardas de seguridad"]
    RoleCheck["Comprobación de rol en backend"]
    OperationRules["Reglas de operación"]
    Idempotency["Idempotencia"]
    FiscalCalc["Cálculo IVA incluido"]
    PaymentFlow["Flujo de pago"]
    CashFlow["Flujo de caja"]
    Reconciliation["Conciliación"]
    ErrorControl["Errores controlados"]
    SecretManager["Secretos y credenciales protegidos"]
end

%% =========================
%% WIX
%% =========================
subgraph WIX["LÍMITE WIX — servicios nativos"]
    Members["Wix Members"]
    Collaborators["Colaboradores y roles Wix"]
    Bookings["Wix Bookings"]
    Stores["Wix Stores Catalog V3"]
    CRM["Wix CRM"]
    Checkout["Wix Checkout"]
    Payments["Wix Payments / proveedor"]
    Orders["Wix eCommerce Orders"]
    Invoices["Wix Invoices V1"]
end

%% =========================
%% CMS
%% =========================
subgraph CMS["LÍMITE CMS — persistencia del TPV"]
    CollectionPermissions["Permisos de colecciones"]
    Sessions[("SesionesTPV")]
    Staff[("MapaStaff")]
    Tickets[("TicketsTPV")]
    TicketLines[("LineasTicketTPV")]
    Sales[("VentasTPV")]
    Payments[("PagosTPV")]
    CashMovements[("MovimientosCaja")]
    CashCounts[("ArqueosTPV")]
    Closures[("CierresTPV")]
    FiscalLedger[("LibroFiscalTPV")]
    AuditLog[("AuditoriaTPV")]
    Operations[("OperacionesTPV")]
end

%% =========================
%% PROTECCIÓN DE DATOS
%% =========================
subgraph DATA_PROTECTION["Protección de datos"]
    DataMinimization["Minimización de datos"]
    PIIProtection["Protección de datos personales"]
    PaymentData["No almacenar tarjetas ni CVV"]
    Encryption["Cifrado en tránsito"]
    Retention["Conservación controlada"]
    Deletion["Eliminación o anonimización controlada"]
end

%% =========================
%% FLUJO DE IDENTIDAD
%% =========================
Cajero --> TPV
Encargado --> TPV
Admin --> TPV
Auditor --> TPV

TPV --> SessionClient
SessionClient --> Authentication
Authentication --> MFA
Authentication --> SessionControl
Authentication --> Members

Members --> Collaborators
Collaborators --> Authorization
Authorization --> PermissionMatrix
PermissionMatrix --> RoleCheck

%% =========================
%% CONTROLES FRONTEND
%% =========================
TPV --> InputClient
TPV --> CSRF
TPV --> RateLimit
InputClient --> InputValidation

%% =========================
%% ACCESO A VELO
%% =========================
SessionControl --> Backend
Authorization --> Guard
CSRF --> Guard
RateLimit --> Guard
InputValidation --> Guard

Guard --> RoleCheck
RoleCheck --> OperationRules
OperationRules --> Idempotency

%% =========================
%% OPERACIONES AUTORIZADAS
%% =========================
Backend --> Bookings
Backend --> Stores
Backend --> CRM
Backend --> Checkout

Bookings --> Backend
Stores --> Backend
CRM --> Backend

%% =========================
%% PAGOS Y PEDIDOS
%% =========================
Backend --> PaymentFlow
PaymentFlow --> Checkout
Checkout --> Payments
Payments --> Orders
Orders --> Stores
Orders --> Invoices

%% =========================
%% FISCALIDAD Y CAJA
%% =========================
Backend --> FiscalCalc
FiscalCalc --> FiscalLedger

Orders --> Sales
Sales --> CashFlow
CashFlow --> CashMovements
CashFlow --> CashCounts
CashCounts --> Closures

%% =========================
%% CONCILIACIÓN
%% =========================
Payments --> Reconciliation
Orders --> Reconciliation
CashMovements --> Reconciliation
Closures --> Reconciliation
Reconciliation --> Operations

%% =========================
%% PERMISOS CMS
%% =========================
Guard --> CollectionPermissions

CollectionPermissions --> Sessions
CollectionPermissions --> Staff
CollectionPermissions --> Tickets
CollectionPermissions --> TicketLines
CollectionPermissions --> Sales
CollectionPermissions --> Payments
CollectionPermissions --> CashMovements
CollectionPermissions --> CashCounts
CollectionPermissions --> Closures
CollectionPermissions --> FiscalLedger
CollectionPermissions --> AuditLog
CollectionPermissions --> Operations

%% =========================
%% AUDITORÍA
%% =========================
Backend --> AuditLog
PaymentFlow --> AuditLog
CashFlow --> AuditLog
FiscalCalc --> AuditLog
Reconciliation --> AuditLog
ErrorControl --> AuditLog

AuditLog --> Operations

%% =========================
%% PROTECCIÓN DE DATOS
%% =========================
CRM --> PIIProtection
Tickets --> DataMinimization
TicketLines --> DataMinimization
Sales --> DataMinimization
Payments --> PaymentData
Backend --> Encryption
AuditLog --> Retention
Retention --> Deletion

%% =========================
%% SECRETOS Y ERRORES
%% =========================
SecretManager --> PaymentFlow
SecretManager --> Backend
Backend --> ErrorControl
ErrorControl --> AuditLog
```

### Controles representados

- **Autenticación:** Wix Members, MFA cuando esté disponible y expiración de sesión.
- **Autorización:** roles de cajero, encargado, administrador y auditor.
- **Backend:** comprobación de permisos en cada operación sensible.
- **CMS:** permisos de colección y bloqueo de escrituras directas desde el frontend.
- **Protección de datos:** minimización, cifrado en tránsito, conservación controlada y anonimización o eliminación.
- **Pagos:** prohibición de almacenar tarjetas, CVV o credenciales.
- **Auditoría:** registro de usuario, rol, operación, fecha, resultado, errores e identificadores de correlación.
- **Integridad:** idempotencia, conciliación entre pago, pedido, caja y cierre.
- **Errores:** mensajes seguros sin exponer secretos, tokens, datos internos o información personal.


He revisado el diagrama. La sintaxis era prácticamente válida; he corregido las construcciones más sensibles, especialmente nodos con formas anidadas y etiquetas complejas.

```mermaid
flowchart TB

subgraph USUARIOS["Usuarios"]
    Cajero["Cajero"]
    Encargado["Encargado"]
    Admin["Administrador"]
    Auditor["Auditor"]
end

subgraph FRONTEND["Límite frontend - TPV"]
    TPV["Interfaz TPV"]
    SessionClient["Estado de sesión"]
    InputClient["Validaciones visuales"]
end

subgraph SECURITY["Límite de seguridad"]
    Authentication["Autenticación Wix Members"]
    MFA["MFA si está disponible"]
    SessionControl["Sesión segura y expiración"]
    Authorization["Autorización por rol"]
    PermissionMatrix["Matriz de permisos"]
    CSRF["Protección CSRF"]
    RateLimit["Límite de solicitudes"]
    InputValidation["Validación de entradas"]
end

subgraph VELO["Límite Velo - lógica backend"]
    Backend["Backend Velo"]
    Guard["Guardas de seguridad"]
    RoleCheck["Comprobación de rol en backend"]
    OperationRules["Reglas de operación"]
    Idempotency["Idempotencia"]
    FiscalCalc["Cálculo IVA incluido"]
    PaymentFlow["Flujo de pago"]
    CashFlow["Flujo de caja"]
    Reconciliation["Conciliación"]
    ErrorControl["Errores controlados"]
    SecretManager["Secretos y credenciales protegidos"]
end

subgraph WIX["Límite Wix - servicios nativos"]
    Members["Wix Members"]
    Collaborators["Colaboradores y roles Wix"]
    Bookings["Wix Bookings"]
    Stores["Wix Stores Catalog V3"]
    CRM["Wix CRM"]
    Checkout["Wix Checkout"]
    Payments["Wix Payments o proveedor"]
    Orders["Wix eCommerce Orders"]
    Invoices["Wix Invoices V1"]
end

subgraph CMS["Límite CMS - persistencia del TPV"]
    CollectionPermissions["Permisos de colecciones"]
    Sessions[("SesionesTPV")]
    Staff[("MapaStaff")]
    Tickets[("TicketsTPV")]
    TicketLines[("LineasTicketTPV")]
    Sales[("VentasTPV")]
    PaymentsCMS[("PagosTPV")]
    CashMovements[("MovimientosCaja")]
    CashCounts[("ArqueosTPV")]
    Closures[("CierresTPV")]
    FiscalLedger[("LibroFiscalTPV")]
    AuditLog[("AuditoriaTPV")]
    Operations[("OperacionesTPV")]
end

subgraph DATA_PROTECTION["Protección de datos"]
    DataMinimization["Minimización de datos"]
    PIIProtection["Protección de datos personales"]
    PaymentData["No almacenar tarjetas ni CVV"]
    Encryption["Cifrado en tránsito"]
    Retention["Conservación controlada"]
    Deletion["Eliminación o anonimización controlada"]
end

Cajero --> TPV
Encargado --> TPV
Admin --> TPV
Auditor --> TPV

TPV --> SessionClient
SessionClient --> Authentication
Authentication --> MFA
Authentication --> SessionControl
Authentication --> Members

Members --> Collaborators
Collaborators --> Authorization
Authorization --> PermissionMatrix
PermissionMatrix --> RoleCheck

TPV --> InputClient
TPV --> CSRF
TPV --> RateLimit
InputClient --> InputValidation

SessionControl --> Backend
Authorization --> Guard
CSRF --> Guard
RateLimit --> Guard
InputValidation --> Guard

Guard --> RoleCheck
RoleCheck --> OperationRules
OperationRules --> Idempotency

Backend --> Bookings
Backend --> Stores
Backend --> CRM
Backend --> Checkout

Bookings --> Backend
Stores --> Backend
CRM --> Backend

Backend --> PaymentFlow
PaymentFlow --> Checkout
Checkout --> Payments
Payments --> Orders
Orders --> Stores
Orders --> Invoices

Backend --> FiscalCalc
FiscalCalc --> FiscalLedger

Orders --> Sales
Sales --> CashFlow
CashFlow --> CashMovements
CashFlow --> CashCounts
CashCounts --> Closures

Payments --> Reconciliation
Orders --> Reconciliation
CashMovements --> Reconciliation
Closures --> Reconciliation
Reconciliation --> Operations

Guard --> CollectionPermissions

CollectionPermissions --> Sessions
CollectionPermissions --> Staff
CollectionPermissions --> Tickets
CollectionPermissions --> TicketLines
CollectionPermissions --> Sales
CollectionPermissions --> PaymentsCMS
CollectionPermissions --> CashMovements
CollectionPermissions --> CashCounts
CollectionPermissions --> Closures
CollectionPermissions --> FiscalLedger
CollectionPermissions --> AuditLog
CollectionPermissions --> Operations

Backend --> AuditLog
PaymentFlow --> AuditLog
CashFlow --> AuditLog
FiscalCalc --> AuditLog
Reconciliation --> AuditLog
ErrorControl --> AuditLog

AuditLog --> Operations

CRM --> PIIProtection
Tickets --> DataMinimization
TicketLines --> DataMinimization
Sales --> DataMinimization
PaymentsCMS --> PaymentData
Backend --> Encryption
AuditLog --> Retention
Retention --> Deletion

SecretManager --> PaymentFlow
SecretManager --> Backend
Backend --> ErrorControl
ErrorControl --> AuditLog
```

También renombré `PaymentsCMS` para evitar confusión entre los pagos de Wix y la colección `PagosTPV` del CMS.



Apliqué estas correcciones al diagrama:

1. **Eliminé caracteres potencialmente conflictivos**
   - Sustituí guiones largos `—` por guiones simples `-` en los nombres de los límites.
   - Evité símbolos innecesarios dentro de las etiquetas.

2. **Resolví la colisión del identificador `Payments`**
   - `Payments` queda reservado para Wix Payments/proveedor.
   - La colección CMS pasó a llamarse `PaymentsCMS`, representada como `PagosTPV`.

3. **Mantuve identificadores Mermaid simples**
   - Los identificadores internos no contienen espacios, tildes ni caracteres especiales.
   - Las tildes se conservan únicamente en el texto visible de las etiquetas.

4. **Conservé las formas de los nodos CMS**
   - Las colecciones siguen usando la sintaxis:
   ```mermaid
   Sessions[("SesionesTPV")]
   ```

5. **Verifiqué los subdiagramas**
   - Cada `subgraph` tiene su cierre correspondiente con `end`.
   - No quedan conexiones hacia identificadores inexistentes.

6. **Separé claramente los límites**
   - Frontend.
   - Seguridad.
   - Velo/backend.
   - Servicios nativos de Wix.
   - CMS.
   - Protección de datos.

7. **No cambié la arquitectura funcional**
   - No añadí integraciones nuevas.
   - No eliminé controles de seguridad.
   - No confirmé que esos controles estén implementados en el código real; la corrección fue únicamente del diagrama y su sintaxis.
  
Sí. Además de la sintaxis, detecto estos posibles errores lógicos:

1. **Mezcla de usuarios y colaboradores**
   - `Wix Members` representa usuarios del sitio.
   - Los colaboradores del dashboard pertenecen a la gestión del sitio.
   - No debería asumirse que ambos sistemas proporcionan los mismos roles o permisos.

2. **MFA presentado como obligatorio**
   - El diagrama muestra `MFA` dentro del flujo normal.
   - Debería aparecer como control condicional: “si está habilitado/disponible”, no como requisito garantizado por Velo.

3. **CSRF probablemente mal ubicado**
   - `CSRF` se representa como control general del frontend.
   - En Wix, la protección efectiva debe depender del mecanismo de sesión, permisos y validaciones del backend. No debe darse por implementada solo por incluirla en el diagrama.

4. **Autorización duplicada**
   - Aparecen `Authorization`, `PermissionMatrix`, `Guard` y `RoleCheck`, pero no se distingue cuál decide realmente.
   - Conviene establecer una única decisión final en backend:
   `sesión válida → rol resuelto → permiso comprobado → operación autorizada`.

5. **Permisos CMS insuficientemente definidos**
   - `CollectionPermissions` aparece después de `Guard`, pero no se especifica si el acceso al CMS es:
     - directo desde el frontend,
     - mediante backend,
     - o mediante permisos propios de la colección.
   - Para datos sensibles, el flujo debería impedir escrituras directas desde el frontend.

6. **Lectura y escritura del CMS están mezcladas**
   - El mismo nodo `CollectionPermissions` parece controlar todas las operaciones.
   - Deben diferenciarse permisos de lectura, creación, modificación y anulación.

7. **El pago no debería crear automáticamente un pedido**
   - El diagrama muestra:
     `Payments → Orders`.
   - Solo debería crearse o confirmarse el pedido cuando el estado del pago sea válido y confirmado, no simplemente iniciado o pendiente.

8. **El inventario aparece vinculado a cualquier pedido**
   - `Orders → Stores` puede provocar una interpretación de actualización automática del stock.
   - Debe aclararse que el inventario se actualiza únicamente según el estado de pedido y las reglas de Wix.

9. **La factura no debe darse por garantizada**
   - `Orders → Invoices` sugiere que todo pedido genera automáticamente una factura.
   - En realidad, depende de la configuración, del proceso de facturación y de la integración concreta de Wix Invoices.

10. **El cálculo fiscal está demasiado aislado**
    - `FiscalCalc → FiscalLedger` no demuestra que el importe calculado coincida con:
      - precio bruto,
      - base imponible,
      - IVA incluido,
      - descuentos,
      - redondeos,
      - devoluciones.
    - Debería conectarse también con la venta, sus líneas y el desglose fiscal.

11. **El libro fiscal del CMS no equivale a un registro fiscal oficial**
    - `FiscalLedger` puede ser un registro interno del TPV.
    - No debe presentarse como sustituto de una factura válida, del sistema de facturación aplicable o de Veri*Factu.

12. **Arqueo y cierre aparecen como pasos lineales**
    - `CashCounts → Closures` no muestra:
      - diferencias,
      - aprobación,
      - reapertura,
      - cierre parcial,
      - cierre definitivo.
    - También falta impedir que se modifique un cierre confirmado.

13. **La conciliación está demasiado simplificada**
    - `Payments`, `Orders`, `CashMovements` y `Closures` no siempre tienen correspondencia uno a uno.
    - Puede haber pagos pendientes, parciales, devoluciones, anulaciones o pagos manuales.

14. **Las devoluciones no están representadas**
    - Falta un flujo específico:
      `solicitud de devolución → autorización → devolución real → ajuste de pedido → ajuste de caja → auditoría`.
    - Una devolución no debería modificar directamente el estado del pago desde el TPV.

15. **La auditoría se muestra como almacenamiento, pero no como control de integridad**
    - Faltan:
      - identificador de operación,
      - usuario ejecutor,
      - fecha,
      - estado anterior y nuevo,
      - motivo,
      - resultado,
      - relación con ticket, pedido y pago.
    - También debería indicarse que los registros no se eliminan ni sobrescriben.

16. **El gestor de secretos está conectado al backend de forma demasiado amplia**
    - `SecretManager → Backend` puede interpretarse como acceso general a secretos.
    - Debería limitarse a las operaciones que realmente necesitan credenciales y nunca exponerlas al frontend o a los registros.

17. **“Cifrado en tránsito” no representa protección completa**
    - Falta distinguir:
      - cifrado en tránsito,
      - protección de datos almacenados,
      - control de acceso,
      - minimización,
      - retención.
    - No debe afirmarse cifrado en reposo si no está confirmado.

18. **El control de errores solo registra, pero no revierte**
    - `ErrorControl → AuditLog` es insuficiente.
    - En operaciones compuestas deben aparecer compensaciones o estados pendientes para evitar:
      - pago sin pedido,
      - pedido sin venta,
      - venta sin movimiento de caja,
      - stock actualizado sin pago confirmado.

19. **La idempotencia está demasiado pronto en el flujo**
    - Debe aplicarse a las operaciones críticas y conservarse con una clave única.
    - No basta con pasar por `Idempotency` antes del orquestador.

20. **El diagrama mezcla diseño propuesto con comportamiento confirmado**
    - El esquema presenta pagos, facturación, auditoría y conciliación como si ya funcionaran.
    - Debería marcarse cada componente como:
      - implementado,
      - pendiente de verificar,
      - recomendado,
      - o no disponible.

La corrección principal sería separar claramente los estados de **solicitud**, **autorización**, **pago**, **pedido**, **venta**, **facturación**, **caja**, **cierre** y **auditoría**, en lugar de representarlos como una cadena lineal.


## Mapa de botones del widget TPV

### 1. Acceso, sesión y caja

| Botón | Identificador | Función asociada | Operación/control |
|---|---|---|---|
| Actualizar permisos | `refreshPermissions` | `requestContextRefresh()` | Solicita de nuevo contexto, sesión y permisos |
| Actualizar permisos | `refreshAccess` | `requestContextRefresh()` | Igual que el anterior; existe duplicidad funcional |
| Abrir caja | `openCash` | Consulta estado y abre sesión | `CASHIER_STATE` → `SESSION_OPEN` |
| Control X | `ticketX` | Genera informe de control sin cerrar caja | `TICKET_X` |
| Cierre Z | `ticketZ` | Cuenta efectivo, cierra la sesión y genera comprobante | `TICKET_Z` |
| Imprimir ticket de apertura | `printOpeningTicket` | Imprime el comprobante de apertura | `window.print()` |
| Imprimir Control X | `printTicketX` | Imprime o guarda el informe X | `window.print()` |
| Imprimir Cierre Z | `printTicketZ` | Imprime o guarda el informe Z | `window.print()` |
| Reimprimir último comprobante | `printLast` | Recupera el último ticket guardado en memoria o `sessionStorage` | Impresión local |

**Permisos relacionados:**

- `openCash`: escritura TPV y permiso de apertura.
- `ticketX`: sesión abierta y permiso de lectura/control.
- `ticketZ`: escritura TPV y permiso de cierre.
- `printLast`: comprobante persistido y sesión autorizada.

---

### 2. Catálogo

| Botón | Identificador | Función asociada | Operación |
|---|---|---|---|
| Servicios | `tabServicios` | `loadCatalog("SERVICES")` | `CATALOG_SERVICES` |
| Productos | `tabProductos` | `loadCatalog("PRODUCTS")` | `CATALOG_PRODUCTS` |
| Tarifa personalizada | `tabPersonalizada` | Muestra aviso de indisponibilidad | No ejecuta operación |
| Actualizar catálogo | `refreshCatalog` | Recarga el catálogo activo | `CATALOG_SERVICES` o `CATALOG_PRODUCTS` |
| Elemento de catálogo | `.catalog-item` | Selecciona servicio o producto | Puede llamar a `CATALOG_VARIANTS` |
| Seleccionar variante | `variantChoice` | Selecciona una variante de producto | Forma parte de la selección de catálogo |
| Aumentar cantidad | `data-action="plus"` | Incrementa unidades de una línea | Recalcula presupuesto |
| Reducir cantidad | `data-action="minus"` | Reduce unidades de una línea | Recalcula presupuesto |

**Correspondencia Wix:**

- Servicios: Wix Bookings.
- Productos y variantes: Wix Stores Catalog V3.
- Precios e impuestos: cotización calculada por el backend.
- El frontend no debería ser la autoridad final del precio.

---

### 3. Cliente

| Botón | Identificador | Función asociada | Operación |
|---|---|---|---|
| Cliente | `selectClient` | Abre selector y buscador de clientes | `CUSTOMERS_SEARCH` |
| Buscar | `searchCustomers` | Busca por nombre o correo | `CUSTOMERS_SEARCH` |
| Seleccionar cliente | `data-customer-index` | Asigna el cliente al ticket | Estado local de la venta |
| Quitar cliente | `clearCustomer` | Elimina el cliente seleccionado | Limpia `customerIdentityId` y etiqueta |
| Vaciar ticket | `clearTicket` | Borra las líneas, pagos y cliente | Estado local; no debería borrar datos persistidos |

**Correspondencia Wix:**

- Cliente: Wix CRM/Contacts.
- El identificador utilizado se describe en el código como un `_id` nativo de Contacts.
- La búsqueda debe seguir siendo solo lectura hasta que la venta se registre.

---

### 4. Pagos

| Botón | Identificador | Función asociada | Operación |
|---|---|---|---|
| Efectivo | `data-method="EFECTIVO"` | Selecciona pago en efectivo | Preparación local |
| Tarjeta externa | `data-method="TARJETA"` | Selecciona pago con datáfono externo | Preparación local |
| Bizum externo | `data-method="BIZUM"` | Selecciona pago externo | Preparación local |
| Bono | `data-method="BONO"` | Actualmente deshabilitado | No disponible |
| Tarjeta regalo | `data-method="TARJETA_REGALO"` | Actualmente deshabilitado | No disponible |
| Otros | `data-method="OTROS"` | Actualmente deshabilitado | No incluido en V1 |
| 10 €, 20 €, 50 € | `data-cash` | Introduce importe rápido de efectivo | Actualiza el importe recibido |
| Exacto | `data-cash="exact"` | Rellena el total calculado | Requiere cotización fiscal válida |
| Añadir pago | `addPayment` | Valida y prepara el pago | No persiste todavía |
| Quitar pago | `data-remove-payment` | Elimina el pago preparado | Estado local |
| Registrar venta | `saveSale` | Confirma el cobro y persiste la venta | `SALE_REGISTER` |

### Reglas importantes

- Solo se admite un medio de pago por venta.
- Efectivo:
  - valida importe recibido;
  - calcula cambio;
  - exige confirmación física.
- Tarjeta y Bizum:
  - no se cobran desde el widget;
  - requieren confirmación externa;
  - exigen referencia externa;
  - se registran como pago externo/offline.
- `saveSale` ejecuta `persistSale()` y utiliza `keyedAction()` para idempotencia.
- El pago real no lo ejecuta este HTML; depende del terminal externo o del backend autorizado.

---

### 5. Movimientos de caja

| Botón | Identificador | Función asociada | Operación |
|---|---|---|---|
| Entrada de efectivo | `cashIn` | `openCashMovement("ENTRADA")` | `CASH_MOVEMENT` |
| Salida de efectivo | `cashOut` | `openCashMovement("SALIDA")` | `CASH_MOVEMENT` |
| Confirmar movimiento | `modalConfirm` | Valida importe y concepto | `CASH_MOVEMENT` |
| Cancelar movimiento | `modalCancel` | Cierra el diálogo | No escribe datos |

### Validaciones

- La caja debe estar abierta.
- El importe debe ser positivo.
- El concepto debe tener al menos tres caracteres.
- Se envía el `sessionId` actual.
- La respuesta debe confirmar:
  - `persisted === true`;
  - identificador del movimiento;
  - misma sesión;
  - caja todavía abierta.

---

### 6. Devoluciones

| Botón | Identificador | Función asociada | Operación |
|---|---|---|---|
| Devolución en efectivo | `refund` | Abre flujo de devolución | Requiere sesión abierta |
| Consultar venta | `refundLoadOptions` | Carga las líneas reembolsables | `REFUND_OPTIONS` |
| Seleccionar línea | `data-refund-line` | Marca línea a devolver | Estado del formulario |
| Calcular devolución | `refundCalculate` | Calcula importe elegible | `REFUND_CALCULATE` |
| Entrega física | `refundCashDelivered` | Confirma entrega física del efectivo | Requisito de confirmación |
| Confirmar devolución | `modalConfirm` | Ejecuta la devolución | `REFUND` |
| Cancelar | `modalCancel` | Cierra el flujo | No escribe datos |

### Controles

- Se parte del identificador de la venta original.
- Las líneas e importes deben proceder del pedido/venta original.
- El usuario debe indicar motivo.
- Debe confirmar que entregó físicamente el efectivo.
- La devolución debe ser idempotente.
- El texto del HTML indica que no se debe repetir la operación si queda pendiente.

---

### 7. Consultas de caja y auditoría

| Botón | Identificador | Función asociada | Operación |
|---|---|---|---|
| Resumen de caja | `cashSummary` | Obtiene resumen de la sesión | `SESSION_SUMMARY` |
| Historial | `audit` | Consulta eventos de auditoría | `AUDIT_LIST` |
| Exportar movimientos | `exportMovements` | Descarga CSV de movimientos | `CASH_MOVEMENTS_EXPORT` |
| Exportar auditoría | `exportAudit` | Descarga CSV de auditoría | `AUDIT_EXPORT` |

### Observaciones

- Las exportaciones se generan localmente mediante `Blob`.
- `exportData()` bloquea la descarga si el backend indica `truncated === true`.
- La auditoría muestra:
  - acción;
  - tipo de entidad;
  - identificador;
  - operador;
  - fecha.
- La auditoría completa también puede incluir `traceId`, filtros y detalles en el CSV.

---

### 8. Botones modales genéricos

| Botón | Identificador | Función |
|---|---|---|
| Cerrar | `modalClose` | Cierra el modal |
| Cancelar | `modalCancel` | Cancela el flujo actual |
| Confirmar | `modalConfirm` | Ejecuta el callback configurado por cada operación |
| Quitar pago | `data-remove-payment` | Elimina un pago local |
| Seleccionar cliente | `data-customer-index` | Selecciona un resultado de búsqueda |

`modalConfirm` no representa una única operación fija. Su acción cambia según el modal abierto:

- abrir caja;
- confirmar cobro;
- confirmar devolución;
- imprimir;
- cerrar un informe;
- ejecutar cierre Z.

---

## Correspondencia con permisos

El código define estas capacidades:

```text
createSale              → saveSale
registerCashMovement     → cashIn, cashOut
requestRefund            → refund
issueTicketX             → ticketX
issueTicketZ             → ticketZ
readCashSummary          → cashSummary
readAudit                → audit
exportMovements          → exportMovements
exportAudit              → exportAudit
printReceipt             → printLast
readCatalog              → servicios, productos, actualizar catálogo
searchCustomers          → Cliente, Buscar
```

Las operaciones de escritura identificadas son:

```text
SESSION_OPEN
SALE_REGISTER
CASH_MOVEMENT
REFUND
TICKET_Z
```

Las operaciones de lectura identificadas son:

```text
CASHIER_STATE
CATALOG_SERVICES
CATALOG_PRODUCTS
CATALOG_VARIANTS
CATALOG_STAFF
CUSTOMERS_SEARCH
SALE_VALIDATE
SALE_READBACK
REFUND_OPTIONS
REFUND_CALCULATE
SESSION_SUMMARY
AUDIT_LIST
TICKET_X
CASH_MOVEMENTS_EXPORT
AUDIT_EXPORT
```

## Inconsistencias o puntos a verificar

1. `refreshPermissions` y `refreshAccess` ejecutan aparentemente la misma función.
2. `cashSummary`, `audit` y algunos botones de lectura no tienen `data-requires-tpv-write`, pero necesitan permisos de capacidad.
3. Los botones de medios de pago aparecen inicialmente con `disabled`; dependen de `updateControlAvailability()`.
4. `Tarifa personalizada`, bonos, tarjetas regalo y otros están visibles pero no operativos.
5. `Reimprimir último comprobante` usa `sessionStorage`; no sustituye una consulta histórica al backend.
6. La devolución se muestra como “en efectivo”, pero el backend debe confirmar cómo se materializa y registra el reembolso.
7. El HTML representa la interfaz y el transporte mediante `postMessage`; la autorización final debe continuar en Velo/backend.
8. El texto “Wix” en impuestos no demuestra que la configuración fiscal nativa de Wix esté calculando realmente el IVA: el backend debe confirmarlo mediante `SALE_VALIDATE` o la operación equivalente.
9. `saveSale` debe impedir que una venta quede registrada si el pago está pendiente, duplicado o no confirmado.
10. El diagrama funcional debería separar los estados:
    `preparado → validado → confirmado → persistido → conciliado`.

Este mapa describe lo que el HTML expone y los nombres de operación que utiliza. No confirma por sí solo que cada operación tenga una implementación backend correcta o que todas las escrituras estén actualmente desplegadas.


## Matriz de pruebas funcionales del TPV

### 1. Acceso y permisos

| ID | Elemento | Prueba | Resultado esperado |
|---|---|---|---|
| SEC-01 | `refreshAccess` | Cargar la interfaz sin contexto válido | La interfaz permanece bloqueada |
| SEC-02 | `refreshPermissions` | Actualizar permisos con usuario autorizado | Se muestran capacidades actualizadas |
| SEC-03 | `refreshPermissions` | Actualizar permisos con usuario no autorizado | Las operaciones de escritura siguen deshabilitadas |
| SEC-04 | Todos los botones sensibles | Manipular el HTML para habilitar un botón bloqueado | El backend rechaza la operación |
| SEC-05 | Sesión | Dejar expirar o cerrar la sesión | Las operaciones requieren nueva autenticación |
| SEC-06 | Repetición | Pulsar dos veces rápidamente un botón de escritura | Solo se registra una operación |

---

### 2. Caja

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| CAJ-01 | `openCash` | Abrir caja con importe válido | Se crea una sesión abierta y ticket de apertura |
| CAJ-02 | `openCash` | Introducir importe vacío, negativo o inválido | No se crea la sesión |
| CAJ-03 | `openCash` | Intentar abrir una caja ya abierta | El backend rechaza la segunda apertura |
| CAJ-04 | `cashIn` | Registrar entrada con importe y concepto válidos | Se crea movimiento de entrada |
| CAJ-05 | `cashOut` | Registrar salida válida | Se crea movimiento de salida |
| CAJ-06 | `cashOut` | Intentar retirar más efectivo del disponible | La operación se rechaza |
| CAJ-07 | `cashIn/cashOut` | Dejar el concepto vacío o demasiado corto | No se permite confirmar |
| CAJ-08 | `ticketX` | Generar Control X con caja abierta | Se muestra informe sin cerrar la caja |
| CAJ-09 | `ticketX` | Generar Control X sin sesión abierta | Se rechaza la operación |
| CAJ-10 | `ticketZ` | Cerrar con efectivo contado correcto | Caja cerrada y comprobante generado |
| CAJ-11 | `ticketZ` | Cerrar con diferencia | Se exige motivo y queda registrada la diferencia |
| CAJ-12 | `ticketZ` | Intentar cerrar dos veces | El segundo cierre es rechazado |
| CAJ-13 | `printOpeningTicket` | Imprimir ticket de apertura | Se imprime únicamente el comprobante válido |
| CAJ-14 | `printTicketX/printTicketZ` | Imprimir informe generado | Se imprime el informe correspondiente |

---

### 3. Catálogo y ticket

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| CAT-01 | `tabServicios` | Abrir servicios | Se cargan servicios disponibles |
| CAT-02 | `tabProductos` | Abrir productos | Se cargan productos disponibles |
| CAT-03 | `refreshCatalog` | Actualizar el catálogo | Se reemplazan los datos por la respuesta actual |
| CAT-04 | `.catalog-item` | Añadir un servicio | Se crea una línea con precio correcto |
| CAT-05 | `.catalog-item` | Añadir un producto | Se crea una línea con producto e inventario asociado |
| CAT-06 | Variante | Seleccionar una variante | Se usa el precio y variante seleccionados |
| CAT-07 | `plus` | Incrementar cantidad | Se actualiza cantidad y total |
| CAT-08 | `minus` | Reducir cantidad | Se actualiza cantidad sin permitir valores inválidos |
| CAT-09 | `clearTicket` | Vaciar un ticket no persistido | Se eliminan líneas y pagos locales |
| CAT-10 | `clearTicket` | Vaciar después de guardar una venta | No se borra la venta persistida |
| CAT-11 | `tabPersonalizada` | Pulsar tarifa personalizada | Se muestra aviso y no se crea una línea |

---

### 4. Cliente

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| CLI-01 | `selectClient` | Abrir selector | Aparece buscador de clientes |
| CLI-02 | `searchCustomers` | Buscar por nombre válido | Se muestran coincidencias |
| CLI-03 | `searchCustomers` | Buscar por correo válido | Se muestran coincidencias correctas |
| CLI-04 | Resultado | Seleccionar un cliente | El cliente queda asociado al ticket |
| CLI-05 | `clearCustomer` | Quitar cliente | El ticket queda sin cliente |
| CLI-06 | Búsqueda | Introducir texto excesivo o inválido | Se valida y no se ejecuta una consulta insegura |
| CLI-07 | Permisos | Buscar clientes sin permiso | El backend rechaza la consulta |

---

### 5. Fiscalidad y totales

| ID | Elemento | Prueba | Resultado esperado |
|---|---|---|---|
| FIS-01 | Cotización | Añadir una línea con IVA incluido | Se muestra total bruto correcto |
| FIS-02 | IVA | Comparar precio bruto con base e IVA | La base y el IVA corresponden al 21 % incluido |
| FIS-03 | Redondeo | Usar importes con dos decimales | No aparecen diferencias de céntimos |
| FIS-04 | Varias líneas | Combinar servicios y productos | El desglose fiscal se calcula por línea y total |
| FIS-05 | Precio alterado | Modificar el precio desde el navegador | El backend ignora el valor manipulado |
| FIS-06 | Cotización caducada | Registrar venta con cotización antigua | Se obliga a recalcular |
| FIS-07 | Producto no disponible | Registrar producto inexistente o no válido | La venta se rechaza |
| FIS-08 | IVA no confirmado | Intentar cobrar sin `taxVerified` | El botón de cobro permanece bloqueado |

---

### 6. Pagos y ventas

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| PAY-01 | `EFECTIVO` | Seleccionar efectivo | Se habilita importe recibido |
| PAY-02 | `TARJETA` | Seleccionar tarjeta externa | Se solicitan referencia y confirmación externa |
| PAY-03 | `BIZUM` | Seleccionar Bizum externo | Se solicitan referencia y confirmación externa |
| PAY-04 | `10/20/50 €` | Pulsar importe rápido | Se rellena el importe correcto |
| PAY-05 | `Exacto` | Pulsar con cotización válida | Se rellena el total exacto |
| PAY-06 | `Exacto` | Pulsar sin permiso o sin cotización válida | No se aplica el importe |
| PAY-07 | `addPayment` | Efectivo inferior al total | No se añade el pago |
| PAY-08 | `addPayment` | Efectivo superior al total | Se calcula correctamente el cambio |
| PAY-09 | `addPayment` | Tarjeta sin referencia | No se permite continuar |
| PAY-10 | `addPayment` | Pago externo sin confirmación | No se permite continuar |
| PAY-11 | `data-remove-payment` | Quitar pago preparado | Se recalculan aplicado, pendiente y cambio |
| PAY-12 | `saveSale` | Confirmar venta en efectivo | Se registra pago, venta, pedido y auditoría |
| PAY-13 | `saveSale` | Confirmar pago externo autorizado | Se registra referencia externa y venta |
| PAY-14 | `saveSale` | Pulsar dos veces | Solo se crea una venta |
| PAY-15 | Venta pendiente | Simular respuesta pendiente | No se muestra como pagada ni se repite el cobro |
| PAY-16 | Fallo parcial | Simular pago aceptado y fallo de persistencia | Queda estado pendiente de conciliación |
| PAY-17 | Relectura | Ejecutar `SALE_READBACK` | Devuelve la venta persistida con el mismo identificador |

---

### 7. Devoluciones

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| REF-01 | `refund` | Abrir con caja cerrada | La operación se rechaza |
| REF-02 | `refundLoadOptions` | Consultar una venta válida | Se muestran líneas reembolsables |
| REF-03 | `refundLoadOptions` | Introducir venta inexistente | Se muestra error sin crear devolución |
| REF-04 | Selección de líneas | Marcar una línea | Se habilita cantidad válida |
| REF-05 | `refundCalculate` | Calcular devolución parcial | Importe calculado por backend |
| REF-06 | `refundCalculate` | Solicitar cantidad superior | Se rechaza |
| REF-07 | Motivo | Dejar motivo vacío | No se permite confirmar |
| REF-08 | Entrega física | No marcar entrega de efectivo | No se registra devolución |
| REF-09 | Confirmar devolución | Confirmar devolución válida | Se actualizan devolución, caja y auditoría |
| REF-10 | Repetición | Confirmar dos veces | Solo se registra una devolución |
| REF-11 | Devolución completa | Devolver todas las unidades | La venta queda correctamente ajustada |
| REF-12 | Reimpresión | Pulsar `printLast` después de devolución | Se imprime el comprobante de devolución |

---

### 8. Consultas y exportaciones

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| REP-01 | `cashSummary` | Consultar sesión abierta | Muestra totales de caja |
| REP-02 | `cashSummary` | Consultar sin sesión | Respuesta controlada, sin datos incorrectos |
| REP-03 | `audit` | Consultar historial | Muestra operador, acción, entidad y fecha |
| REP-04 | `exportMovements` | Exportar movimientos existentes | Descarga CSV completo |
| REP-05 | `exportAudit` | Exportar auditoría existente | Descarga CSV completo |
| REP-06 | Exportación truncada | Backend devuelve `truncated=true` | No se descarga CSV incompleto |
| REP-07 | Inyección CSV | Datos empiezan por `=`, `+`, `-` o `@` | Se escapan antes de descargar |
| REP-08 | Sin registros | Exportar sesión vacía | Se informa de que no hay datos |

---

### 9. Impresión y persistencia local

| ID | Botón/elemento | Prueba | Resultado esperado |
|---|---|---|---|
| IMP-01 | `printLast` | Imprimir venta persistida | Se imprime el último ticket válido |
| IMP-02 | `printLast` | No existe comprobante | Se muestra error controlado |
| IMP-03 | `printLast` | Recargar página después de una venta | Recupera el comprobante de `sessionStorage` |
| IMP-04 | `printLast` | Comprobante no persistido | No permite imprimirlo como válido |
| IMP-05 | Impresión | Comprobante de venta | No muestra contenido de devolución |
| IMP-06 | Impresión | Comprobante de devolución | Se identifica como devolución |

---

### 10. Pruebas de comunicación con Wix/Velo

| ID | Elemento | Prueba | Resultado esperado |
|---|---|---|---|
| INT-01 | `postMessage` | Recibir mensaje de origen no autorizado | Se ignora |
| INT-02 | Handshake | Usar nonce incorrecto | Se rechaza la comunicación |
| INT-03 | Operación | Enviar operación fuera de la lista permitida | Se bloquea |
| INT-04 | Respuesta | Recibir respuesta con identificador incorrecto | No se resuelve la solicitud |
| INT-05 | Timeout | No recibir respuesta backend | Se informa de operación pendiente/fallida |
| INT-06 | Error | Backend devuelve error técnico | Se muestra mensaje seguro sin secretos |
| INT-07 | Origen | Cargar el widget fuera del entorno Wix | Se desactiva o informa de origen no confiable |
| INT-08 | Reintento | Reintentar una operación pendiente | Se conserva la clave de idempotencia |

## Criterio global de aprobación

Una operación solo debe considerarse correcta cuando:

1. El botón tiene el permiso requerido.
2. La sesión y la caja están en el estado adecuado.
3. El backend valida de nuevo los datos.
4. La respuesta confirma la persistencia.
5. Se puede recuperar el resultado mediante lectura posterior.
6. La auditoría registra usuario, operación, entidad, fecha y resultado.
7. En operaciones financieras, pago, venta, caja y fiscalidad quedan conciliables.


