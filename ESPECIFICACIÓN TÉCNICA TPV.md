> **Nota de vigencia (2026-12-02):** este documento conserva la especificación funcional y los contratos de referencia; sus snapshots de código anteriores a PR #874–#883 no deben utilizarse como descripción autónoma del HEAD actual. La matriz vigente de alineación requisito ↔ código, los cambios integrados y los gaps pendientes se mantienen en [Auditoría de alineación TPV ↔ código](docs/audits/2026-12-02-tpv-spec-code-alignment.md).  
> **Cambios de seguridad integrados:** autorización USER/MEMBER (PR #874), sincronización central del estado (PR #875–#877), contratos CMS (PR #878), read-back de SESSION_OPEN (PR #880) y rate limiting GCRA por operador en escrituras y lecturas TPV (PR #882–#883).  
> **Estado de release:** NO-GO hasta completar Runtime autenticado, conciliación E2E y los requisitos fiscales/operativos pendientes.
>
# Especificación técnica de la TPV personalizada

**Estado del documento:** baseline histórico `4aaf317` / `4993c36`; vigencia reconciliada contra `main@17e83569e78b33df3662b99826758be056ca7369`. La normalización de roles de esta revisión está propuesta en PR #884 y no forma parte de `main` hasta su merge.
**Nivel de evidencia:** `STATIC` (lectura de código) + `CI offline PASS` + `PREVIEW` anónimo PASS. Runtime autenticado **no acreditado**. Release **NO-GO**.
**Regla de precedencia:** el código es la fuente de verdad. Este documento describe lo que el código hace y marca explícitamente lo que aún no existe.

> Este documento sustituye la nomenclatura "recomendada" anterior por los nombres reales de módulos, mensajes, colecciones, campos y estados. Las secciones marcadas **NO IMPLEMENTADO** son contrato pendiente, no funcionalidad disponible.
>
> El **Anexo A** recoge el modelo de referencia de una TPV profesional (origen: PR #870), traducido a la nomenclatura real de este proyecto. Cada fila lleva estado (`Implementado`, `Parcial`, `No implementado`, `No verificado`); los huecos se conservan explícitamente como trabajo pendiente.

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
| `tpvMovimientos.web.js` | `registrarMovimientoCaja`, `obtenerMovimientosCaja` | Entradas/salidas de efectivo y lectura de movimientos |
| `tpvExport.web.js` | `exportarMovimientosCaja`, `exportarAuditoriaTPV`, `exportarMovimientos` | Exportaciones CSV/JSON paginadas |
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
        roles: [operator.rolWebsite], // ADMIN para USER; ADMIN/GESTION/ESTILISTA para MEMBER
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
ROL ADMIN | ROL GESTION | ROL ESTILISTA
```

Resolución:

- `USER` activo → colaborador (`ADMIN`).
- `MEMBER` activo → resuelto por `MapaStaff.memberId`; el resolver normaliza los nombres funcionales `ROL ADMIN`, `ROL GESTION` y `ROL ESTILISTA`, aceptando las variantes CMS observadas `ADMIN ROL` y `ESTILISTA ROL`, además de los valores canónicos `ADMIN`, `GESTION` y `ESTILISTA`. La lectura CMS actual no encontró ningún miembro STAFF con GESTION asignado.
- `VISITOR`, inactivo, sin GUID o mapeo ambiguo → `ACCESS_DENIED`.

> **Límite real:** `obtenerPermisosTPV` devuelve el mismo conjunto completo de capacidades a cualquier operador autorizado. El rol decide el acceso (operador / no operador), no qué operaciones puede ejecutar. No existe un rol auditor ni una matriz de capacidades por rol.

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

Evidencia del 2026-12-02:

- `wix preview --source local` PASS: https://wix.to/pdQaRwo
- `wix preview --source remote` PASS: https://wix.to/vxIHCBL (revisión 2)
- El preview anónimo carga la home con el título correcto.
- Antes del fix, el build remoto fallaba en `backend/tpv/tpvRefunds.web.js` en las mismas líneas que `main`, lo que acredita que el sitio servía el código de `main`.

Esto acredita **compilación y carga anónima**, no el flujo autenticado: no hay `storageState` de Wix y `#htmlTPV` no está verificado en `/tpv`.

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
- Compilación del código de `main` en el sitio, acreditada por `wix preview --source remote` (no por la UI de Git Integration).

El 2026-12-02 se corrigió el import de `TPV_PAYMENT_METHOD` en `tpvRefunds.web.js` (PR #871, squash `4aaf317`). `main@4aaf317` pasó `Backend quality gates` (run `46933031623`).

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
10. **Rate limit**: la resolución de identidad en WebMethods públicos no tiene límite explícito por operador. Los módulos `tpv*.web.js` tampoco aplican CSRF explícito.
11. **Git Integration UI**: no verificada. El panel Velo muestra "Activar" y GitHub exige sudo/2FA para ver la app instalada. La conexión se acredita por build remoto, no por la UI.
12. **Sincronización automática**: no probada. Solo se acreditó que el sitio compila el código de `main` en el momento del preview; no que un `push` futuro se propague sin intervención.
13. **HTML Component**: `#htmlTPV.txt` existe en el repositorio, pero no está verificado que `#htmlTPV` esté montado en la página `/tpv`.
14. **Workflows**: los eventos `push` y `pull_request` de esta máquina no disparan GitHub Actions. Los checks requeridos se publican tras ejecutar el gate real por `workflow_dispatch` sobre el mismo SHA y Gitleaks local sobre el rango de la PR.

## 16.3 Veredicto

```text
Código:        VERIFIED — CI
Preview:       PARCIAL (anónimo PASS; autenticado no acreditado)
Runtime:       NO ACREDITADO
Release:       NO-GO
```

Este documento describe el contrato actual del código; no autoriza escrituras reales, cobros reales ni un GO de producción.

# Anexo A. Modelo de referencia de una TPV profesional, adaptado al TPV personal

**Origen:** anexo teórico de la PR #870 (directrices genéricas de una TPV profesional), revisado y adaptado el 2026-12-02.

**Regla de adaptación:** mandan las secciones 0 a 16 de este documento. Cada nombre teórico se traduce a su equivalente real; cuando no existe equivalente, se conserva como **trabajo pendiente** y no se elimina. Este anexo no suaviza huecos: los marca.

**Qué es:** modelo de referencia para detectar carencias de arquitectura, seguridad, fiscalidad y operación.

**Qué no es:** contrato implementado ni autorización de release. Una fila "No implementado" describe una funcionalidad ausente, no un error del documento.

**Nomenclatura aplicada:** §0.1 (módulos), §0.2 (mensajes), §0.3 (colecciones) y §13 (nombres prohibidos). Las colecciones del modelo profesional (`TicketsTPV`, `VentasTPV`, `PagosTPV`, `ArqueosTPV`, `CierresTPV`, `LibroFiscalTPV`, etc.) **no son nombres válidos en este proyecto**; se conservan solo como referencia y se traducen en la tabla A.2.

## A.1 Leyenda de estados

| Estado | Significado |
|---|---|
| **Implementado** | Existe código y contrato; verificado por lectura y CI offline cuando aplica. |
| **Parcial** | Existe una parte, pero falta cobertura, verificación o una operación del modelo. |
| **No implementado** | No existe en el código actual; es trabajo pendiente, no deuda oculta. |
| **No verificado** | Depende de configuración del sitio Wix o de runtime; el repositorio no lo acredita. |
| **No aplica** | El modelo profesional propone algo que este TPV excluye por alcance o por nomenclatura. |

## A.2 Matriz de dependencias: proceso → Wix → persistencia real

| Proceso del TPV | Proceso nativo Wix / app | Persistencia o API real | Estado |
|---|---|---|---|
| Identificar cajero | Wix Members + `MapaStaff` | `getMyCajeroContext` (sin colección propia) | Implementado |
| Validar permisos | `MapaStaff.rolWebsite` + `auth.getTokenInfo()` | `getMyCajeroContext` + `tpvPermisos.web.js` | Resolver normaliza los tres roles funcionales y variantes CMS observadas; todos reciben capacidades comunes. Runtime pendiente |
| Abrir caja | No nativo | `CajaActual` + `MovimientosCaja` (`APERTURA`) | Implementado |
| Cerrar sesión | No nativo | `CajaActual` + `MovimientosCaja` (`TPV_TICKET_Z`) | Implementado |
| Obtener servicios | Wix Bookings Services | API nativa (`obtenerServicios`) | Implementado |
| Obtener productos | Wix Stores Catalog V3 | API nativa (`obtenerProductos`) | Implementado |
| Obtener variantes | Catalog V3 | API nativa (`obtenerVariantesProducto`) | Implementado |
| Consultar stock | Inventory | Pedido nativo; `inventoryVerified` solo si no hay productos | Parcial |
| Buscar cliente | Wix CRM Contacts | API nativa (`buscarClientesTPV`) | Implementado |
| Consultar reservas | Wix Bookings | `obtenerReservasClienteTPV` (solo lectura) | Implementado en lectura; creación no |
| Crear ticket / borrador | Cart / Order | No hay `TicketsTPV`; la intención vive en `TransaccionesTPV` como `PENDING_PAYMENT` | Parcial: no hay borrador recuperable |
| Añadir líneas | Cart line items | `TransaccionesTPV.lineas` | Implementado |
| Calcular subtotal | Pricing del carrito | `tpvSalePreparationCore` en backend | Implementado |
| Calcular IVA incluido | Tax settings / Invoices | `impuestosTotal` + desglose por línea | Parcial: sin ledger fiscal por línea |
| Asociar cliente | Contact ID | `customerId` en `TransaccionesTPV` | Implementado |
| Confirmar venta | Wix eCommerce Orders | `createTpvNativeOrder` + `status: "CONFIRMADA"` | Implementado |
| Actualizar stock | Inventory adjustment | Delegado a `WIX_ECOM_ORDER` | Parcial: no se verifica el resultado para productos |
| Pago con tarjeta | Checkout / Payments | No se cobra desde el TPV: referencia externa en `MovimientosCaja` | Parcial: registro, no cobro |
| Pago manual | Offline payment | `addTpvNativeOfflinePayment` | Implementado |
| Pago mixto | No estándar | Rechazado por `tpvWriteV1Contract` | No implementado (fuera de V1) |
| Reembolso | Refund de eCommerce / Payments | `TPV_LOGICAL_REEMBOLSOS` + refundability nativa | Implementado solo en efectivo |
| Emitir factura | Wix Invoices V1 | No se emite desde el TPV | No implementado |
| Numerar operaciones | Parcialmente nativo | `CajaActual.sequenceCounters`; `reportId: "Z-<sessionId>"` | Parcial |
| Entrada/salida de caja | No nativo | `MovimientosCaja` (`ENTRADA` / `SALIDA` / `RETIRADA`) | Implementado |
| Arqueo parcial | No nativo | Eliminado por §13; el conteo pertenece al Cierre Z | No aplica / prohibido por nomenclatura |
| Arqueo final | No nativo | `TICKET_Z.countedCash` + `difference` | Implementado dentro del Cierre Z |
| Cierre Z | No nativo | `TPV_LOGICAL_TICKET_Z` → `MovimientosCaja` | Implementado |
| Libro fiscal | No confirmado como nativo | `fiscalLedgerWritten: false`; `fiscalAggregator` no se alimenta del cierre | No implementado en el flujo TPV |
| Veri*Factu | No confirmado | Integración específica pendiente | No implementado |
| Anulación | Order / invoice | No hay anulación genérica; solo devolución | Parcial |
| Recuperación de errores | Estado de pedido/pago | `SALE_READBACK` + `requiresReconciliation` | Parcial: sin cola de reintentos |
| Idempotencia | No nativa | `ControlOperativo` + claves por operación | Implementado |
| Auditoría | Logs Wix + backend | `ControlOperativo` (`TPV_LOGICAL_AUDITORIA`) | Implementado |
| Conciliación de pagos | Orders / Payments | Se calcula; no se persiste | Parcial |
| Conciliación de caja | No nativo | `reconciliationOk` en resumen, Ticket X y Cierre Z | Parcial: no persistida |
| Multi-caja / multi-terminal | No nativo | `CajaActual` es singleton `CAJA_PRINCIPAL`; `terminalId` es etiqueta | No implementado |

## A.3 Dependencias por aplicación Wix

| App o servicio | Lo que aporta | Lo que no aporta a este TPV |
|---|---|---|
| Wix Members Area | Identidad de miembro y colaborador | Caja, arqueos ni permisos operativos detallados |
| Wix Bookings | Servicios, disponibilidad, staff y reservas | Ticket TPV, cierre de caja ni reserva creada desde una venta `SERVICIO` |
| Wix Stores / Catalog V3 | Productos, variantes, precios y stock | Arqueo, cierre Z ni verificación del stock tras el pedido |
| Wix eCommerce | Carrito, checkout, pedidos y devoluciones | Libro fiscal propio ni numeración TPV completa |
| Wix Payments | Cobros y reembolsos compatibles | Integración automática con un TPV que solo registra referencias externas |
| Wix Invoices V1 | Facturas y documentos de facturación | Cumplimiento Veri*Factu ni conexión con el Cierre Z |
| Wix CRM Contacts | Clientes y contactos | Historial TPV completo sin relación propia |
| CMS / Wix Data | Persistencia de datos propios | Cálculo fiscal ni control normativo automático |
| Velo / backend | Orquestación, permisos, caja, idempotencia y auditoría | Sustituir un cobro real o una pasarela |

## A.4 Colecciones recomendadas frente a la persistencia real

| Colección del modelo profesional | Equivalente real en este TPV | Estado |
|---|---|---|
| `UsuariosTPV` | `MapaStaff` + `getMyCajeroContext` (Wix nativo) | Cubierto sin colección propia |
| `PermisosTPV` | Capacidades devueltas por `tpvPermisos.web.js` para cualquier operador autorizado | Parcial: no hay matriz persistida ni permisos distintos por rol |
| `SesionesTPV` | `CajaActual` (proyección) + `MovimientosCaja` de apertura/cierre | Parcial: no hay histórico de sesiones separado |
| `Cajas` | `CajaActual` (singleton `CAJA_PRINCIPAL`) | Parcial: una sola caja física |
| `TicketsTPV` | No existe: la venta se persiste directamente en `TransaccionesTPV` | No implementado: sin borrador recuperable |
| `VentasTPV` | `TransaccionesTPV` (`TPV_LOGICAL_VENTAS`) | Implementado |
| `LineasTicketTPV` | `TransaccionesTPV.lineas` (embebidas) | Implementado embebido; `TPV_LOGICAL_VENTA_LINEAS` reservado y sin escribir |
| `PagosTPV` | `MovimientosCaja` con `movementType: TPV_PAYMENT` (`TPV_LOGICAL_PAGOS`) | Implementado |
| `MovimientosCaja` | `MovimientosCaja` (`TPV_LOGICAL_MOVIMIENTOS_CAJA`) | Implementado |
| `ArqueosTPV` | No existe: el conteo final vive en `TICKET_Z.countedCash` | No implementado (el arqueo parcial está prohibido por §13) |
| `CierresTPV` | `MovimientosCaja` con `TPV_TICKET_Z` | Implementado; `HistoricoCierresZ` es legado y no se escribe |
| `FacturasTPV` | No existe | No implementado |
| `DesgloseFiscalTPV` | Campos de impuestos en cabecera y líneas de `TransaccionesTPV` | Parcial: sin ledger fiscal por línea |
| `AnulacionesTPV` | `TPV_LOGICAL_REEMBOLSOS` en `MovimientosCaja` | Parcial: solo devolución, no anulación genérica |
| `OperacionesTPV` | `ControlOperativo` (locks y estados) | Implementado |
| `IdempotenciaTPV` | Claves de idempotencia + `ControlOperativo` | Implementado |
| `AuditoriaTPV` | `ControlOperativo` (`TPV_LOGICAL_AUDITORIA`) | Implementado |
| `ConciliacionTPV` / `ConciliacionCaja` | Cálculo en memoria (`reconciliationOk`, `requiresReconciliation`) | No persistido |
| `SecuenciasTPV` | `CajaActual.sequenceCounters` y `reportId` | Parcial |
| `CatalogoTPV` / `VariantesTPV` / `StockTPV` / `ClientesTPV` / `ReservasTPV` | APIs nativas de Stores, CRM y Bookings | No se copian a CMS; decisión deliberada |
| `LibroFiscalTPV` / `EventosFiscalTPV` | No existe | No implementado; gap crítico |

## A.5 Dependencias críticas

1. **Venta:** Bookings/Stores → preparación backend → pedido eCommerce → pago offline → `TransaccionesTPV` (`CONFIRMADA`) → `MovimientosCaja`.
2. **Fiscalidad:** preparación → desglose de IVA en la venta → documento/ledger fiscal. **Hoy el segundo paso existe y el tercero no** (`fiscalLedgerWritten: false`).
3. **Caja:** pagos confirmados → `MovimientosCaja` → resumen → Cierre Z con `countedCash`.
4. **Seguridad:** Members/`MapaStaff` → `resolveTpvContext` / `requireTpvOperator` → auditoría.
5. **Recuperación:** intención persistida → estado del pedido/pago → `SALE_READBACK`; no hay reintento automático.
6. **Veri*Factu:** venta/factura → registro fiscal inalterable → integración normativa. **No implementado.**

**Conclusión adaptada:** Wix cubre identidad, catálogo, pedidos y pagos. El TPV personal cubre caja, cierre, devolución en efectivo, idempotencia y auditoría. Quedan fuera —y deben tratarse como trabajo pendiente— el borrador de ticket, el libro fiscal, la facturación, el arqueo persistido, la conciliación persistida y el multi-terminal.

## A.6 Arquitectura de referencia adaptada

Los nombres del diagrama son los reales. Los nodos con `NO IMPLEMENTADO` son huecos del modelo profesional, no módulos existentes.

```mermaid
flowchart TB
    subgraph UI["Interfaz"]
        W["#htmlTPV.txt<br/>widget HTML"]
        BR["widgetBridge.js<br/>nonce · bridgeId · timeouts"]
        PC["tpvPageController.js<br/>dispatch de mensajes"]
    end

    subgraph SEC["Seguridad y contexto"]
        CTX["resolveTpvContext<br/>getMyCajeroContext"]
        REQ["requireTpvOperator"]
        CAP["tpvPermisos.web.js<br/>capabilities"]
    end

    subgraph VELO["Backend Velo (real)"]
        CAJA["tpvCaja"]
        VENTAS["tpvVentas"]
        MOV["tpvMovimientos"]
        CIE["tpvCierres"]
        CAT["tpvCatalogo"]
        REF["tpvRefunds"]
        AUD["tpvAuditoria / tpvExport"]
        REPO["tpvRepository<br/>locks · idempotencia"]
    end

    subgraph DATA["Persistencia (real)"]
        CAA["CajaActual<br/>proyección sesión"]
        TX["TransaccionesTPV<br/>cabecera + líneas"]
        MC["MovimientosCaja<br/>ledger físico"]
        CO["ControlOperativo<br/>locks · auditoría"]
    end

    subgraph GAP["Trabajo pendiente del modelo profesional"]
        BOR["TicketsTPV<br/>borrador recuperable"]
        FARQ["ArqueosTPV<br/>arqueo persistido"]
        FCON["ConciliacionTPV<br/>persistida"]
        FFIS["FacturasTPV · LibroFiscalTPV<br/>Veri*Factu"]
        FMUL["Cajas / multi-terminal"]
    end

    subgraph WIX["Wix nativo"]
        MEM["Members / MapaStaff"]
        BK["Bookings"]
        ST["Stores Catalog V3 / Inventory"]
        CRM["CRM Contacts"]
        EC["eCommerce Orders / Payments"]
        INV["Invoices V1 / fiscalAggregator<br/>no conectado al cierre Z"]
    end

    W --> BR --> PC
    PC --> SEC
    SEC --> VELO
    CAJA --> REPO
    VENTAS --> REPO
    MOV --> REPO
    CIE --> REPO
    REF --> REPO
    REPO --> CAA
    REPO --> TX
    REPO --> MC
    REPO --> CO

    VENTAS --> EC
    VENTAS --> ST
    CAT --> BK
    CAT --> ST
    CAT --> CRM
    REF --> EC
    CIE --> MC
    MOV --> MC

    VENTAS -.-> BOR
    CIE -.-> FARQ
    CIE -.-> FCON
    CIE -.-> FFIS
    CAJA -.-> FMUL
    INV -.-> FFIS

    classDef gap fill:#fff3cd,stroke:#b8860b,stroke-dasharray: 4 3,color:#5c4400;
    class BOR,FARQ,FCON,FFIS,FMUL gap;
```

## A.7 Flujo de datos paso a paso: modelo profesional frente a realidad

1. **Acceso del cajero.** El modelo usa Members y roles. **Real:** `resolveTpvContext` / `getMyCajeroContext` resuelven `USER` o `MEMBER` contra `MapaStaff`; no hay colección `UsuariosTPV`.
2. **Carga de información.** El modelo usa Bookings, Stores y CRM. **Real:** se consultan por API nativa en `tpvCatalogo.web.js`; no se copian a CMS.
3. **Creación del ticket.** El modelo guarda un borrador en `TicketsTPV`. **Real:** no hay borrador; `validarVentaBorrador` calcula sin persistir y `registrarVenta` crea la intención ya en `TransaccionesTPV` como `PENDING_PAYMENT`.
4. **Validación e idempotencia.** El modelo usa `OperacionesTPV`. **Real:** claves de idempotencia + locks en `ControlOperativo`; `TransaccionesTPV._id = idempotencyKey`.
5. **Pago.** El modelo asume Checkout/Payments y pagos mixtos. **Real:** un único medio; tarjeta/Bizum son externos con referencia y confirmación; efectivo usa pago offline nativo. El pago mixto se rechaza.
6. **Confirmación de venta.** El modelo crea pedido y actualiza stock. **Real:** `createTpvNativeOrder` + `addTpvNativeOfflinePayment`; el stock lo gestiona `WIX_ECOM_ORDER` y **no se verifica** para productos.
7. **Documento.** El modelo emite factura con Invoices y guarda `DesgloseFiscalTPV`. **Real:** no se emite factura; el desglose vive en la venta. **No implementado.**
8. **Caja.** El modelo usa `MovimientosCaja` y `ArqueosTPV`. **Real:** los pagos y movimientos van a `MovimientosCaja`; no hay arqueo parcial; el conteo final solo existe en el Cierre Z.
9. **Cierre.** El modelo usa `CierresTPV`. **Real:** `TPV_LOGICAL_TICKET_Z` en `MovimientosCaja`, con `countedCash`, `difference` y `differenceReason`.
10. **Conciliación.** El modelo compara ventas, pagos y caja. **Real:** se calcula (`reconciliationOk`) y se exige para cerrar; no se persiste una colección de conciliación.
11. **Fiscalidad.** El modelo alimenta `LibroFiscalTPV` y Veri*Factu. **Real:** `fiscalLedgerWritten: false`. **No implementado.**

## A.8 Separación de responsabilidades

- **Wix nativo:** identidad, clientes, catálogo, stock, pedidos, pagos y facturas.
- **Backend TPV:** permisos operativos, sesión de caja, venta, movimientos, Ticket X, Cierre Z, devolución, idempotencia y auditoría.
- **CMS propio:** `TransaccionesTPV` (comercial), `MovimientosCaja` (ledger físico), `CajaActual` (proyección), `ControlOperativo` (locks y auditoría).
- **Fiscalidad:** cálculo de IVA en la venta; emisión de factura y libro fiscal **pendientes**.

Regla de oro: `CajaActual` no se corrige editando el saldo; se corrige con un movimiento compensatorio auditado.

## A.9 Controles de seguridad, datos y CMS: estado real

| Control del modelo profesional | Estado | Evidencia o hueco |
|---|---|---|
| Autenticación con Wix Members | Implementado | `resolveTpvContext`, `getMyCajeroContext` |
| Autorización en backend por WebMethod | Implementado | `requireTpvOperator` en los módulos TPV |
| Roles TPV | Implementado | Los tres roles funcionales `ROL ADMIN`, `ROL GESTION` y `ROL ESTILISTA` tienen acceso completo e idéntico. No existe rol auditor independiente. |
| Permisos diferenciados por operación sensible | No aplica al alcance aprobado | Los tres roles autorizados reciben las mismas capacidades; la autorización distingue operador válido / no autorizado. |
| Revalidación del rol en cada operación | Implementado | Cada WebMethod vuelve a resolver contexto |
| Prohibición de autoelevación de permisos | No verificado | Los roles vienen de `MapaStaff`; la configuración del sitio no está versionada |
| MFA en el acceso | No verificado | No hay control propio; depende de la configuración de Wix Members |
| Sesión segura y expiración | No verificado | Delegada en la sesión de Wix; el TPV no gestiona expiración propia |
| Validación de importes, ids y líneas | Implementado | `tpvValidation`, `tpvSalePreparationCore`, `toMinorUnits` |
| Idempotencia en operaciones económicas | Implementado | `ControlOperativo` + claves §9 |
| Protección CSRF | No implementado en TPV | No hay token CSRF en `tpv*.web.js`; se depende de sesión Wix y `postMessage` con `nonce`/`bridgeId` |
| Límite de frecuencia | No implementado en TPV | `rateLimiter` existe en `cajas.web.js`, `citasManager`, `reservas`, `fiscalAggregator`; no en `tpv*.web.js` |
| Secretos fuera del frontend | No verificado | El widget no contiene claves; no hay escaneo automático por PR |
| No almacenar datos completos de tarjeta | Cumplido por diseño | Solo referencia externa; el cobro ocurre fuera del TPV |
| Mensajes de error sin información interna | Implementado | `normalizeTpvError` / `actionableError` |
| Auditoría con usuario, fecha, operación y resultado | Implementado | `appendTpvAudit` en `ControlOperativo` |
| Registro de accesos de lectura | Parcial | Se auditan escrituras y cierres; las consultas de lectura no generan evento |
| Permisos CMS por colección | No verificado | Configuración del sitio, no versionada |
| El frontend no escribe colecciones sensibles | Implementado | Allowlist + WebMethods; el widget solo hace `postMessage` |
| Prohibición de borrar ventas/pagos/cierres | Parcial | No hay API de borrado; la política de no-borrado en CMS no está versionada |
| Minimización y retención de datos | Parcial | Se guardan ids e importes; no hay política de retención codificada |
| Wix Payments conserva el estado real del pago | Implementado | Pedido/pago nativo + `SALE_READBACK` |
| Venta solo con pago válido | Implementado | Verificación de pago offline (`TPV_WIX_CASH_PAYMENT_NOT_VERIFIED`) |
| Permisos antes de cobros, devoluciones y cierres | Implementado | Contexto + `requireTpvOperator` |
| Libro fiscal / Veri*Factu | No implementado | `fiscalLedgerWritten: false` |
| Multi-caja y multi-terminal | No implementado | `CajaActual` singleton; `terminalId` es etiqueta |
| Arqueo parcial | No aplica | Prohibido por §13; el conteo pertenece al Cierre Z |
| Reserva Bookings desde venta `SERVICIO` | No implementado | §7.5 y §16.2 |
| Impresión física | No implementado | `window.print()` local; no existe `PRINT_RECEIPT` |
| Conciliación persistida | No implementado | Se calcula en memoria |
| Recuperación de operaciones inciertas | Parcial | `SALE_READBACK` + `requiresReconciliation`; sin cola de reintentos |

## A.10 Mapa de botones del widget real (`#htmlTPV.txt`)

> El widget no está verificado como montado en `/tpv`; esta tabla describe el HTML del repositorio, no el runtime.

### A.10.1 Acceso, sesión y caja

| Botón | Identificador | Función | Operación / control |
|---|---|---|---|
| Actualizar permisos | `refreshPermissions` | `requestContextRefresh()` | Solicita contexto y permisos |
| Actualizar permisos | `refreshAccess` | `requestContextRefresh()` | **Duplicidad funcional** con el anterior |
| Abrir caja | `openCash` | Consulta estado y abre sesión | `CASHIER_STATE` → `SESSION_OPEN` |
| Control X | `ticketX` | Informe de control sin cerrar caja | `TICKET_X` |
| Cierre Z | `ticketZ` | Cuenta efectivo, cierra y genera comprobante | `TICKET_Z` |
| Imprimir ticket de apertura | `printOpeningTicket` | `window.print()` local | Sin contrato backend |
| Imprimir Control X | `printTicketX` | `window.print()` local | Sin contrato backend |
| Imprimir Cierre Z | `printTicketZ` | `window.print()` local | Sin contrato backend |
| Reimprimir último comprobante | `printLast` | Recupera `sessionStorage` (`tpv_last_receipt`) | Local; no es histórico |

### A.10.2 Catálogo

| Botón | Identificador | Función | Operación |
|---|---|---|---|
| Servicios | `tabServicios` | `loadCatalog("SERVICES")` | `CATALOG_SERVICES` |
| Productos | `tabProductos` | `loadCatalog("PRODUCTS")` | `CATALOG_PRODUCTS` |
| Tarifa personalizada | `tabPersonalizada` | Muestra aviso de indisponibilidad | No ejecuta operación |
| Actualizar catálogo | `refreshCatalog` | Recarga el catálogo activo | `CATALOG_SERVICES` o `CATALOG_PRODUCTS` |
| Elemento de catálogo | `.catalog-item` | Selecciona servicio o producto | Puede llamar a `CATALOG_VARIANTS` |
| Seleccionar variante | `variantChoice` | Elige variante de producto | Parte de la selección |
| Aumentar cantidad | `data-action="plus"` | Incrementa unidades | Recalcula presupuesto |
| Reducir cantidad | `data-action="minus"` | Reduce unidades | Recalcula presupuesto |

### A.10.3 Cliente

| Botón | Identificador | Función | Operación |
|---|---|---|---|
| Cliente | `selectClient` | Abre selector y buscador | `CUSTOMERS_SEARCH` |
| Buscar | `searchCustomers` | Busca por nombre o correo | `CUSTOMERS_SEARCH` |
| Seleccionar cliente | `data-customer-index` | Asigna cliente al ticket | Estado local |
| Quitar cliente | `clearCustomer` | Elimina el cliente | Limpia `customerId` y etiqueta |
| Vaciar ticket | `clearTicket` | Borra líneas, pagos y cliente | Estado local; no borra ventas persistidas |

### A.10.4 Pagos

| Botón | Identificador | Función | Operación |
|---|---|---|---|
| Efectivo | `data-method="EFECTIVO"` | Selecciona pago en efectivo | Preparación local |
| Tarjeta externa | `data-method="TARJETA"` | Datáfono externo | Preparación local |
| Bizum externo | `data-method="BIZUM"` | Pago externo | Preparación local |
| Bono | `data-method="BONO"` | Deshabilitado | No disponible |
| Tarjeta regalo | `data-method="TARJETA_REGALO"` | Deshabilitado | No disponible |
| Otros | `data-method="OTROS"` | Deshabilitado | No incluido en V1 |
| 10 €, 20 €, 50 € | `data-cash` | Importe rápido de efectivo | Actualiza importe recibido |
| Exacto | `data-cash="exact"` | Rellena el total | Requiere cotización válida |
| Añadir pago | `addPayment` | Valida y prepara el pago | No persiste |
| Quitar pago | `data-remove-payment` | Elimina el pago preparado | Estado local |
| Registrar venta | `saveSale` | Confirma y persiste la venta | `SALE_REGISTER` |

Reglas reales: un solo medio de pago; efectivo valida importe, calcula cambio y exige confirmación; tarjeta/Bizum no se cobran desde el widget y exigen referencia; `saveSale` usa `keyedAction()` para idempotencia.

### A.10.5 Movimientos de caja

| Botón | Identificador | Función | Operación |
|---|---|---|---|
| Entrada de efectivo | `cashIn` | `openCashMovement("ENTRADA")` | `CASH_MOVEMENT` |
| Salida de efectivo | `cashOut` | `openCashMovement("SALIDA")` | `CASH_MOVEMENT` |
| Confirmar movimiento | `modalConfirm` | Valida importe y concepto | `CASH_MOVEMENT` |
| Cancelar movimiento | `modalCancel` | Cierra el diálogo | No escribe |

Validaciones: caja abierta, importe positivo, concepto de al menos tres caracteres, `sessionId` vigente y respuesta con `persisted === true`.

### A.10.6 Devoluciones

| Botón | Identificador | Función | Operación |
|---|---|---|---|
| Devolución en efectivo | `refund` | Abre flujo de devolución | Requiere sesión abierta |
| Consultar venta | `refundLoadOptions` | Carga líneas reembolsables | `REFUND_OPTIONS` |
| Seleccionar línea | `data-refund-line` | Marca línea a devolver | Estado del formulario |
| Calcular devolución | `refundCalculate` | Calcula importe elegible | `REFUND_CALCULATE` |
| Entrega física | `refundCashDelivered` | Confirma entrega del efectivo | Requisito de confirmación |
| Confirmar devolución | `modalConfirm` | Ejecuta la devolución | `REFUND` |
| Cancelar | `modalCancel` | Cierra el flujo | No escribe |

Límite real: solo efectivo. Tarjeta y Bizum se rechazan con `TPV_REFUND_PAYMENT_METHOD_UNSUPPORTED`.

### A.10.7 Consultas y exportaciones

| Botón | Identificador | Función | Operación |
|---|---|---|---|
| Resumen de caja | `cashSummary` | Resumen de la sesión | `SESSION_SUMMARY` |
| Historial | `audit` | Eventos de auditoría | `AUDIT_LIST` |
| Exportar movimientos | `exportMovements` | CSV de movimientos | `CASH_MOVEMENTS_EXPORT` |
| Exportar auditoría | `exportAudit` | CSV de auditoría | `AUDIT_EXPORT` |

Las exportaciones se generan con `Blob`; `exportData()` bloquea la descarga si el backend devuelve `truncated === true`.

### A.10.8 Modales genéricos

| Botón | Identificador | Función |
|---|---|---|
| Cerrar | `modalClose` | Cierra el modal |
| Cancelar | `modalCancel` | Cancela el flujo |
| Confirmar | `modalConfirm` | Ejecuta el callback del modal (apertura, cobro, devolución, impresión o cierre Z) |
| Quitar pago | `data-remove-payment` | Elimina un pago local |
| Seleccionar cliente | `data-customer-index` | Selecciona un resultado |

## A.11 Correspondencia entre capacidades reales y controles

Capacidades de `obtenerPermisosTPV`:

```text
read, readCatalog, searchCustomers, readCashSummary, readAudit,
createSale, acceptPayment, printReceipt, openSession,
registerCashMovement, requestRefund, issueTicketX, issueTicketZ,
exportMovements, exportAudit, customerNotifications, physicalHardware
```

| Capacidad | Control del widget |
|---|---|
| `createSale` | `saveSale` |
| `registerCashMovement` | `cashIn`, `cashOut` |
| `requestRefund` | `refund` |
| `issueTicketX` | `ticketX` |
| `issueTicketZ` | `ticketZ` |
| `readCashSummary` | `cashSummary` |
| `readAudit` | `audit` |
| `exportMovements` | `exportMovements` |
| `exportAudit` | `exportAudit` |
| `printReceipt` | `printLast` |
| `readCatalog` | `tabServicios`, `tabProductos`, `refreshCatalog` |
| `searchCustomers` | `selectClient`, `searchCustomers` |

Escrituras permitidas por la allowlist: `SESSION_OPEN`, `SALE_REGISTER`, `CASH_MOVEMENT`, `REFUND`, `TICKET_Z`.

Lecturas permitidas: `CASHIER_STATE`, `CATALOG_SERVICES`, `CATALOG_PRODUCTS`, `CATALOG_VARIANTS`, `CATALOG_STAFF`, `CUSTOMERS_SEARCH`, `SALE_VALIDATE`, `SALE_READBACK`, `REFUND_OPTIONS`, `REFUND_CALCULATE`, `SESSION_SUMMARY`, `AUDIT_LIST`, `TICKET_X`, `CASH_MOVEMENTS_EXPORT`, `AUDIT_EXPORT`.

**La allowlist no autoriza:** el backend reautoriza cada WebMethod. `customerNotifications` y `physicalHardware` son `false` por política.

## A.12 Inconsistencias y puntos a verificar

1. `refreshPermissions` y `refreshAccess` ejecutan la misma función (`requestContextRefresh`).
2. `printOpeningTicket`, `printTicketX` y `printTicketZ` usan `window.print()`; no hay impresión backend ni persistencia de "impreso". `PRINT_RECEIPT` no existe.
3. `printLast` depende de `sessionStorage`; no sustituye una consulta histórica.
4. `cashSummary`, `audit`, `exportMovements` y `exportAudit` no llevan `data-requires-tpv-write`; dependen de `updateControlAvailability()` y de la reautorización backend.
5. Bono, tarjeta regalo y "otros" están visibles pero deshabilitados; "Tarifa personalizada" avisa y no opera.
6. El modelo profesional admite pago mixto; este TPV exige un único medio (`tpvWriteV1Contract`). Es un gap de producto, no un bug.
7. El modelo profesional asume reembolso por el método original; aquí solo se habilita efectivo. Tarjeta/Bizum se rechazan.
8. La etiqueta "Wix" en impuestos no demuestra que el cálculo fiscal nativo esté activo: la autoridad es `SALE_VALIDATE`.
9. `saveSale` debe impedir una venta con pago pendiente, duplicado o no confirmado; falta prueba de runtime.
10. No hay máquina de estados explícita `preparado → validado → confirmado → persistido → conciliado`; se aproxima con `PENDING_PAYMENT` / `CONFIRMADA` / `requiresReconciliation`.
11. `fiscalLedgerWritten: false` en Ticket X y Cierre Z: el cierre no alimenta libro fiscal ni Veri*Factu.
12. `CajaActual` es singleton; no hay `Cajas` por terminal ni histórico de sesiones.
13. Una venta `SERVICIO` no crea reserva en Bookings (falta slot y consentimiento).
14. `inventoryVerified` solo es `true` cuando no hay productos; para productos se delega en `WIX_ECOM_ORDER` sin verificar el resultado.
15. No hay colección de borradores: una venta interrumpida antes de `SALE_REGISTER` no es recuperable.
16. `TPV_LOGICAL_VENTA_LINEAS` y `TPV_LOGICAL_TICKET_X` son discriminadores reservados y no se escriben.
17. `HistoricoCierresZ` es legado de `cajas.web.js`; el flujo v3 no lo escribe.
18. Los WebMethods del TPV no aplican rate limit ni CSRF explícitos; el control es sesión Wix + protocolo del bridge.
19. `#htmlTPV.txt` existe en el repositorio, pero no está verificado que el HTML Component esté montado en `/tpv`.
20. La sincronización automática repo→sitio no está probada; solo se acreditó el build remoto del preview.
21. `obtenerPermisosTPV` concede todas las capacidades a cualquier operador autorizado: no hay separación efectiva cajero / encargado / auditor ni permisos por operación.

## A.13 Matriz de pruebas funcionales

Estas pruebas describen el comportamiento esperado. Su estado de evidencia es:

- **Cubiertas por pruebas offline/CI:** contrato, importes, idempotencia, locks, estados y errores.
- **Pendientes de runtime:** todo lo que exige sesión autenticada de Wix, CMS real, Bookings, pedidos y HTML Component montado.

> Ninguna fila de esta matriz acredita por sí sola `RUNTIME`. Ver §14 y §16.

### A.13.1 Acceso y permisos

| ID | Elemento | Prueba | Resultado esperado |
|---|---|---|---|
| SEC-01 | `refreshAccess` | Cargar sin contexto válido | Interfaz bloqueada |
| SEC-02 | `refreshPermissions` | Actualizar con usuario autorizado | Capacidades actualizadas |
| SEC-03 | `refreshPermissions` | Actualizar con usuario no autorizado | Escrituras deshabilitadas |
| SEC-04 | Botones sensibles | Habilitar un botón por manipulación del HTML | El backend rechaza la operación |
| SEC-05 | Sesión | Expirar o cerrar sesión | Se exige nueva autenticación |
| SEC-06 | Repetición | Doble clic en escritura | Solo una operación |

### A.13.2 Caja

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| CAJ-01 | `openCash` | Abrir con importe válido | Sesión abierta y ticket de apertura |
| CAJ-02 | `openCash` | Importe vacío, negativo o inválido | No se crea sesión |
| CAJ-03 | `openCash` | Abrir una caja ya abierta | Segunda apertura rechazada |
| CAJ-04 | `cashIn` | Entrada válida | Movimiento de entrada |
| CAJ-05 | `cashOut` | Salida válida | Movimiento de salida |
| CAJ-06 | `cashOut` | Retirar más efectivo del disponible | Rechazado |
| CAJ-07 | `cashIn` / `cashOut` | Concepto vacío o corto | No se permite confirmar |
| CAJ-08 | `ticketX` | Control X con caja abierta | Informe sin cerrar caja |
| CAJ-09 | `ticketX` | Control X sin sesión | Rechazado |
| CAJ-10 | `ticketZ` | Cierre con efectivo contado correcto | Caja cerrada y comprobante |
| CAJ-11 | `ticketZ` | Cierre con diferencia | Motivo obligatorio y diferencia registrada |
| CAJ-12 | `ticketZ` | Cerrar dos veces | Segundo cierre rechazado |
| CAJ-13 | `printOpeningTicket` | Imprimir apertura | Solo el comprobante válido |
| CAJ-14 | `printTicketX` / `printTicketZ` | Imprimir informe | Informe correspondiente |

### A.13.3 Catálogo y ticket

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| CAT-01 | `tabServicios` | Abrir servicios | Servicios disponibles |
| CAT-02 | `tabProductos` | Abrir productos | Productos disponibles |
| CAT-03 | `refreshCatalog` | Actualizar catálogo | Datos reemplazados por la respuesta |
| CAT-04 | `.catalog-item` | Añadir servicio | Línea con precio correcto |
| CAT-05 | `.catalog-item` | Añadir producto | Línea con producto e inventario asociado |
| CAT-06 | Variante | Seleccionar variante | Precio y variante correctos |
| CAT-07 | `plus` | Incrementar cantidad | Cantidad y total actualizados |
| CAT-08 | `minus` | Reducir cantidad | Sin valores inválidos |
| CAT-09 | `clearTicket` | Vaciar ticket no persistido | Líneas y pagos locales eliminados |
| CAT-10 | `clearTicket` | Vaciar tras guardar | La venta persistida no se borra |
| CAT-11 | `tabPersonalizada` | Pulsar tarifa personalizada | Aviso, sin línea |

### A.13.4 Cliente

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| CLI-01 | `selectClient` | Abrir selector | Buscador visible |
| CLI-02 | `searchCustomers` | Buscar por nombre | Coincidencias |
| CLI-03 | `searchCustomers` | Buscar por correo | Coincidencias correctas |
| CLI-04 | Resultado | Seleccionar cliente | Cliente asociado al ticket |
| CLI-05 | `clearCustomer` | Quitar cliente | Ticket sin cliente |
| CLI-06 | Búsqueda | Texto excesivo o inválido | Validación y consulta segura |
| CLI-07 | Permisos | Buscar sin permiso | Backend rechaza |

### A.13.5 Fiscalidad y totales

| ID | Elemento | Prueba | Resultado esperado |
|---|---|---|---|
| FIS-01 | Cotización | Línea con IVA incluido | Total bruto correcto |
| FIS-02 | IVA | Comparar bruto con base y cuota | Base y cuota correspondientes |
| FIS-03 | Redondeo | Importes con dos decimales | Sin diferencias de céntimos |
| FIS-04 | Varias líneas | Servicios y productos | Desglose por línea y total |
| FIS-05 | Precio alterado | Modificar precio en el navegador | Backend ignora el valor |
| FIS-06 | Cotización caducada | Registrar con cotización antigua | Se obliga a recalcular |
| FIS-07 | Producto no disponible | Producto inexistente o inválido | Venta rechazada |
| FIS-08 | IVA no confirmado | Cobrar sin `taxVerified` | Cobro bloqueado |

### A.13.6 Pagos y ventas

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| PAY-01 | `EFECTIVO` | Seleccionar efectivo | Se habilita importe recibido |
| PAY-02 | `TARJETA` | Seleccionar tarjeta externa | Referencia y confirmación externa |
| PAY-03 | `BIZUM` | Seleccionar Bizum externo | Referencia y confirmación externa |
| PAY-04 | `10/20/50 €` | Importe rápido | Importe correcto |
| PAY-05 | `Exacto` | Cotización válida | Total exacto |
| PAY-06 | `Exacto` | Sin permiso o sin cotización | No se aplica |
| PAY-07 | `addPayment` | Efectivo inferior al total | No se añade |
| PAY-08 | `addPayment` | Efectivo superior al total | Cambio correcto |
| PAY-09 | `addPayment` | Tarjeta sin referencia | No continúa |
| PAY-10 | `addPayment` | Pago externo sin confirmación | No continúa |
| PAY-11 | `data-remove-payment` | Quitar pago | Recalcula aplicado, pendiente y cambio |
| PAY-12 | `saveSale` | Confirmar efectivo | Pago, venta, pedido y auditoría |
| PAY-13 | `saveSale` | Confirmar pago externo autorizado | Referencia y venta registradas |
| PAY-14 | `saveSale` | Doble pulsación | Una sola venta |
| PAY-15 | Venta pendiente | Simular respuesta pendiente | No se muestra como pagada ni se repite el cobro |
| PAY-16 | Fallo parcial | Pago aceptado y fallo de persistencia | Estado pendiente de conciliación |
| PAY-17 | Relectura | Ejecutar `SALE_READBACK` | Misma venta y mismo identificador |

### A.13.7 Devoluciones

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| REF-01 | `refund` | Abrir con caja cerrada | Rechazado |
| REF-02 | `refundLoadOptions` | Venta válida | Líneas reembolsables |
| REF-03 | `refundLoadOptions` | Venta inexistente | Error sin crear devolución |
| REF-04 | Selección de líneas | Marcar línea | Cantidad válida habilitada |
| REF-05 | `refundCalculate` | Devolución parcial | Importe calculado por backend |
| REF-06 | `refundCalculate` | Cantidad superior | Rechazado |
| REF-07 | Motivo | Motivo vacío | No se permite confirmar |
| REF-08 | Entrega física | No marcar entrega | No se registra |
| REF-09 | Confirmar devolución | Devolución válida | Devolución, caja y auditoría actualizadas |
| REF-10 | Repetición | Confirmar dos veces | Una sola devolución |
| REF-11 | Devolución completa | Devolver todas las unidades | Venta ajustada |
| REF-12 | Reimpresión | `printLast` tras devolución | Comprobante de devolución |
| REF-13 | Tarjeta/Bizum | Devolver un pago externo | Rechazado en V1 (`TPV_REFUND_PAYMENT_METHOD_UNSUPPORTED`) |

### A.13.8 Consultas y exportaciones

| ID | Botón/operación | Prueba | Resultado esperado |
|---|---|---|---|
| REP-01 | `cashSummary` | Sesión abierta | Totales de caja |
| REP-02 | `cashSummary` | Sin sesión | Respuesta controlada |
| REP-03 | `audit` | Consultar historial | Operador, acción, entidad y fecha |
| REP-04 | `exportMovements` | Exportar movimientos | CSV completo |
| REP-05 | `exportAudit` | Exportar auditoría | CSV completo |
| REP-06 | Exportación truncada | `truncated=true` | No se descarga CSV incompleto |
| REP-07 | Inyección CSV | Datos con `=`, `+`, `-`, `@` | Se escapan |
| REP-08 | Sin registros | Exportar sesión vacía | Se informa de que no hay datos |

### A.13.9 Impresión y persistencia local

| ID | Botón/elemento | Prueba | Resultado esperado |
|---|---|---|---|
| IMP-01 | `printLast` | Imprimir venta persistida | Último ticket válido |
| IMP-02 | `printLast` | Sin comprobante | Error controlado |
| IMP-03 | `printLast` | Recargar tras una venta | Recupera de `sessionStorage` |
| IMP-04 | `printLast` | Comprobante no persistido | No se imprime como válido |
| IMP-05 | Impresión | Comprobante de venta | No muestra contenido de devolución |
| IMP-06 | Impresión | Comprobante de devolución | Se identifica como devolución |

### A.13.10 Comunicación con Wix/Velo

| ID | Elemento | Prueba | Resultado esperado |
|---|---|---|---|
| INT-01 | `postMessage` | Origen no autorizado | Se ignora |
| INT-02 | Handshake | `nonce` incorrecto | Se rechaza |
| INT-03 | Operación | Tipo fuera de allowlist | Se bloquea |
| INT-04 | Respuesta | `messageId` incorrecto | No se resuelve la solicitud |
| INT-05 | Timeout | Sin respuesta backend | Operación pendiente/fallida |
| INT-06 | Error | Error técnico | Mensaje seguro sin secretos |
| INT-07 | Origen | Widget fuera de Wix | Se desactiva o avisa |
| INT-08 | Reintento | Reintentar operación pendiente | Se conserva la clave de idempotencia |

## A.14 Criterio global de aprobación

Una operación solo se considera correcta cuando:

1. El usuario tiene la capacidad requerida.
2. La sesión y la caja están en el estado adecuado.
3. El backend revalida los datos.
4. La respuesta confirma la persistencia.
5. El resultado se puede recuperar con una lectura posterior.
6. La auditoría registra usuario, operación, entidad, fecha y resultado.
7. En operaciones financieras, pago, venta, caja y fiscalidad son conciliables.

**Estado del anexo:** los puntos 1 a 7 están implementados en el contrato offline salvo el 7 completo: **la parte fiscal no está conciliada** (`fiscalLedgerWritten: false`). Por eso el anexo no cambia el veredicto: `STATIC` + `CI offline PASS` + `PREVIEW` anónimo; `RUNTIME` no acreditado; release **NO-GO**.
