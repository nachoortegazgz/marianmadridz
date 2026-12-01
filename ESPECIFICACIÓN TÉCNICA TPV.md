# Especificación técnica de la TPV personalizada

## 1. Alcance

TPV personalizada para Wix Classic/Velo, basada en la funcionalidad de **Página de pagos con POS**, ampliada con:

- Gestión de sesión de caja.
- Cajón monedero.
- Entradas y salidas de efectivo.
- Otros cobros/pagos.
- Ticket X.
- Cierre Z.
- Impresión de comprobantes.
- Devoluciones.
- Auditoría e idempotencia.
- Widget HTML como interfaz operativa.

El widget no será fuente de verdad ni concederá permisos. Toda operación económica será validada y persistida en backend.

---

# 2. Arquitectura

```text
Página Wix TPV
    │
    ├── HtmlComponent / iframe
    │       └── Widget HTML + JavaScript
    │
    └── tpvPageController.js
            │
            ├── módulos backend *.web.js
            │       ├── tpvCaja.web.js
            │       ├── tpvVentas.web.js
            │       ├── tpvMovimientos.web.js
            │       ├── tpvCierres.web.js
            │       ├── tpvAuditoria.web.js
            │       └── tpvCatalogo.web.js
            │
            ├── dominio TPV
            ├── persistencia
            ├── seguridad
            ├── eventos/auditoría
            └── adaptadores Wix
```

## 2.1 Capas

### Interfaz

- Widget HTML.
- Renderizado de estados.
- Validación preliminar de formularios.
- Comunicación mediante `postMessage`.

### Controlador

- `src/public/tpvPageController.js`.
- Traduce mensajes del widget a llamadas backend.
- Reenvía respuestas al widget.
- No debe contener reglas económicas ni permisos definitivos.

### Casos de uso

Responsabilidades:

- Abrir caja.
- Registrar venta.
- Registrar movimiento.
- Generar Ticket X.
- Ejecutar Cierre Z.
- Registrar devolución.
- Registrar otros cobros/pagos.

### Dominio

Reglas puras y verificables:

- Cálculo de totales.
- Cálculo de cambio.
- Validación de importes.
- Estados de caja.
- Diferencias de cierre.
- Idempotencia.

### Persistencia

- Sesiones de caja.
- Ventas.
- Pagos.
- Movimientos.
- Devoluciones.
- Tickets X.
- Cierres Z.
- Auditoría.

### Adaptadores Wix

- Catálogo.
- Bookings.
- Stores/eCommerce.
- Members.
- Secrets.
- Payments, cuando proceda.

---

# 3. Módulos recomendados

```text
src/backend/tpv/
├── tpvCaja.web.js
├── tpvVentas.web.js
├── tpvMovimientos.web.js
├── tpvCierres.web.js
├── tpvDevoluciones.web.js
├── tpvOtrosCobrosPagos.web.js
├── tpvAuditoria.web.js
├── tpvCatalogo.web.js
├── tpvTickets.web.js
├── tpvPermissions.js
├── tpvValidation.js
├── tpvIdempotency.js
├── tpvRepository.js
├── tpvState.js
├── tpvErrors.js
├── tpvMoney.js
└── tpvEvents.js
```

## 3.1 Regla de dependencias

```text
*.web.js
  → casos de uso
    → dominio
      → repository/adaptadores
        → Wix Data / Wix APIs
```

Los módulos de dominio no deben importar módulos de interfaz ni `*.web.js`.

---

# 4. Colecciones de datos

Los nombres siguientes son contractuales de referencia y deben ajustarse a las colecciones existentes tras auditar el repositorio.

## 4.1 `TpvCashSessions`

```js
{
  _id,
  siteId,
  sessionId,
  operatorMemberId,
  operatorName,
  professionalId,
  status,              // ABIERTA | CERRADA
  openedAt,
  closedAt,
  openingCashMinor,
  expectedCashMinor,
  countedCashMinor,
  differenceMinor,
  closingReason,
  openingOperationId,
  closingOperationId,
  revision,
  createdAt,
  updatedAt
}
```

## 4.2 `TpvSales`

```js
{
  _id,
  siteId,
  saleId,
  sessionId,
  operatorMemberId,
  customerId,
  professionalId,
  lines,
  subtotalMinor,
  taxMinor,
  totalMinor,
  payments,
  changeMinor,
  status,              // PENDIENTE | PAGADA | DEVUELTA | ANULADA
  idempotencyKey,
  registeredAt,
  createdAt,
  updatedAt
}
```

## 4.3 `TpvCashMovements`

```js
{
  _id,
  siteId,
  movementId,
  sessionId,
  type,                // SALE | CASH_IN | CASH_OUT | REFUND | OTHER_IN | OTHER_OUT
  amountMinor,
  paymentMethod,
  concept,
  saleId,
  refundId,
  operatorMemberId,
  idempotencyKey,
  occurredAt,
  createdAt
}
```

## 4.4 `TpvOtherPayments`

Puede utilizarse una colección específica o integrarse en `TpvCashMovements`.

```js
{
  _id,
  operationId,
  sessionId,
  direction,           // COBRO | PAGO
  amountMinor,
  method,
  concept,
  notes,
  operatorMemberId,
  status,
  idempotencyKey,
  createdAt
}
```

## 4.5 `TpvRefunds`

```js
{
  _id,
  refundId,
  saleId,
  sessionId,
  amountMinor,
  paymentMethod,
  reason,
  operatorMemberId,
  status,
  idempotencyKey,
  createdAt
}
```

## 4.6 `TpvReports`

```js
{
  _id,
  reportId,
  type,                // APERTURA | TICKET_X | CIERRE_Z | DEVOLUCION
  sessionId,
  payload,
  generatedAt,
  operatorMemberId
}
```

## 4.7 `TpvAuditLog`

```js
{
  _id,
  auditId,
  operationType,
  operationId,
  sessionId,
  operatorMemberId,
  result,
  reason,
  metadata,
  createdAt
}
```

---

# 5. Estados

## 5.1 Estado de acceso

```text
UNKNOWN
ALLOWED
READ_ONLY
DENIED
```

## 5.2 Estado de sesión

```text
NO_SESSION
OPENING
ABIERTA
CLOSING
CERRADA
ERROR
```

## 5.3 Estado de operación

```text
IDLE
VALIDATING
PENDING
CONFIRMED
REJECTED
TIMEOUT
```

Una operación `CONFIRMED` solo se asigna tras recibir confirmación persistida del backend.

---

# 6. Protocolo widget–página Wix

## 6.1 Mensajes widget → página

```js
{
  type: "TPV_REQUEST",
  requestType: "CASHIER_STATE",
  requestId: "uuid",
  messageId: "uuid",
  version: 1,
  bridgeId: "uuid",
  nonce: "handshake-nonce",
  payload: {}
}
```

## 6.2 Mensajes página → widget

```js
{
  type: "TPV_RESPONSE",
  responseType: "CASHIER_STATE_RES",
  requestId: "uuid",
  messageId: "uuid",
  version: 1,
  bridgeId: "uuid",
  payload: {
    status: "SUCCESS",
    data: {}
  }
}
```

## 6.3 Contexto

```js
{
  type: "MM_CONTEXT",
  payload: {
    accessState: "ALLOWED",
    canRead: true,
    canWrite: true,
    operator: {},
    cashierState: {},
    nonce: "uuid"
  }
}
```

## 6.4 Reglas de seguridad

- Validar origen.
- Validar `bridgeId`.
- Validar `nonce`.
- Validar versión.
- Rechazar mensajes expirados.
- Rechazar respuestas desconocidas.
- Mantener `pendingRequests`.
- Aplicar timeout.
- No reintentar ante acceso denegado.
- No incluir secretos ni datos sensibles en logs.
- No permitir que el widget fabrique permisos.

---

# 7. Operaciones funcionales

## 7.1 `CASHIER_STATE`

Consulta:

- Estado de sesión.
- Operador.
- Fondo inicial.
- Efectivo esperado.
- Último movimiento.
- Totales por método.

No modifica datos.

## 7.2 `SESSION_OPEN`

Solicitud:

```js
{
  openingCashMinor,
  reason,
  professionalId,
  idempotencyKey
}
```

Validaciones:

- Permiso de escritura.
- No existe sesión abierta incompatible.
- Importe entero no negativo.
- Operador identificado.
- Idempotencia.

Resultado:

```js
{
  sessionId,
  status: "ABIERTA",
  openingCashMinor,
  openingReceipt,
  operationId
}
```

## 7.3 `CATALOG_SERVICES` / `CATALOG_PRODUCTS`

Devuelve elementos aptos para vender:

```js
{
  items: [
    {
      itemId,
      type,
      name,
      priceMinor,
      taxCode,
      variants
    }
  ]
}
```

El precio recibido debe volver a validarse al registrar la venta.

## 7.4 `SALE_QUOTE`

Calcula:

- Subtotal.
- Impuestos.
- Total.
- Restricciones fiscales.

No registra venta ni mueve caja.

## 7.5 `PAYMENT_SIMULATE`

Solo para pruebas.

- No cobra.
- No registra una venta pagada.
- No crea movimiento de caja.
- Debe estar protegido por permisos y entorno permitido.
- Su respuesta debe indicar explícitamente que es simulación.

## 7.6 `SALE_REGISTER`

Solicitud:

```js
{
  sessionId,
  customerId,
  professionalId,
  lines,
  payments,
  changeMinor,
  idempotencyKey
}
```

Validaciones:

- Sesión abierta.
- Permiso de escritura.
- Líneas válidas.
- Precios e impuestos recalculados.
- Total de pagos correcto.
- Solo efectivo admite cambio.
- No pagos negativos.
- No pago duplicado.
- Idempotencia.

Resultado:

```js
{
  saleId,
  status: "PAGADA",
  totalMinor,
  payments,
  changeMinor,
  receipt
}
```

## 7.7 `CASH_MOVEMENT`

Solicitud:

```js
{
  sessionId,
  type: "CASH_IN" | "CASH_OUT",
  amountMinor,
  concept,
  idempotencyKey
}
```

Validaciones:

- Caja abierta.
- Permiso de escritura.
- Importe positivo.
- Concepto obligatorio.
- Salida compatible con el saldo.
- Idempotencia.

## 7.8 `OTHER_PAYMENT_REGISTER`

Solicitud:

```js
{
  sessionId,
  direction: "COBRO" | "PAGO",
  amountMinor,
  method,
  concept,
  notes,
  idempotencyKey
}
```

No debe convertirse automáticamente en una venta.

## 7.9 `TICKET_X`

El Ticket X:

- Consulta.
- Consolida.
- No cierra caja.
- No cambia el saldo.
- No exige conteo físico.

Resultado:

```js
{
  reportId,
  type: "TICKET_X",
  sessionId,
  expectedCashMinor,
  totalsByMethod,
  salesSummary,
  movementsSummary,
  generatedAt,
  printablePayload
}
```

Debe eliminarse el término `PARTIAL_CASH_COUNT` como función visible y contractual.

## 7.10 `CLOSING_Z`

Solicitud:

```js
{
  sessionId,
  countedCashMinor,
  differenceReason,
  idempotencyKey
}
```

Flujo backend:

1. Bloquear nuevas operaciones.
2. Obtener saldo esperado.
3. Calcular diferencia.
4. Exigir motivo si existe diferencia.
5. Persistir cierre.
6. Generar recibo.
7. Marcar sesión como `CERRADA`.
8. Liberar el bloqueo.

## 7.11 `REFUND`

Solicitud:

```js
{
  saleId,
  sessionId,
  amountMinor,
  paymentMethod,
  reason,
  idempotencyKey
}
```

Validaciones:

- Venta existente.
- Importe no superior al saldo reembolsable.
- Método válido.
- Motivo obligatorio.
- Sesión operativa.
- Idempotencia.

## 7.12 `PRINT_RECEIPT`

La impresión debe utilizar un comprobante generado desde backend:

```js
{
  receiptType: "SALE" | "OPENING" | "TICKET_X" | "CLOSING_Z" | "REFUND" | "MOVEMENT",
  operationId
}
```

El widget no debe construir importes fiscales no confirmados.

---

# 8. Reglas monetarias

Todos los importes se almacenan en céntimos:

```js
amountMinor: 1250 // 12,50 €
```

Reglas:

- Nunca usar `float` para persistencia.
- Rechazar `NaN`, infinitos y negativos no permitidos.
- Redondear únicamente en puntos definidos.
- Comparar importes enteros.
- Formatear a euros solo en la interfaz.

---

# 9. Idempotencia

Toda operación de escritura debe recibir una clave única:

```text
siteId + sessionId + operatorId + operationType + idempotencyKey
```

Si se repite una solicitud con la misma clave:

- No crear una segunda operación.
- Devolver el resultado original.
- Registrar el reintento.
- Mantener el mismo identificador económico.

Operaciones que requieren idempotencia:

- Apertura.
- Venta.
- Movimiento.
- Otros cobros/pagos.
- Devolución.
- Cierre Z.

---

# 10. Auditoría

Cada escritura debe registrar:

- Operación.
- Operador.
- Sesión.
- Fecha y hora.
- Importe.
- Resultado.
- Motivo.
- Clave de idempotencia.
- Identificador de la entidad afectada.
- Error técnico, si lo hubiera.

No deben guardarse secretos, tokens ni datos innecesarios de tarjetas.

---

# 11. Errores funcionales

Códigos recomendados:

```text
TPV_ACCESS_DENIED
TPV_READ_ONLY
TPV_SESSION_REQUIRED
TPV_SESSION_ALREADY_OPEN
TPV_SESSION_CLOSED
TPV_INVALID_AMOUNT
TPV_INVALID_PAYMENT
TPV_PAYMENT_TOTAL_MISMATCH
TPV_OVERPAYMENT
TPV_CASH_BALANCE_INSUFFICIENT
TPV_SALE_NOT_FOUND
TPV_REFUND_LIMIT_EXCEEDED
TPV_DUPLICATE_OPERATION
TPV_IDEMPOTENCY_CONFLICT
TPV_CLOSING_DIFFERENCE_REASON_REQUIRED
TPV_OPERATION_IN_PROGRESS
TPV_TIMEOUT
TPV_ORIGIN_INVALID
TPV_NONCE_INVALID
```

El widget debe traducir estos códigos a mensajes comprensibles sin mostrar información interna.

---

# 12. Matriz de permisos

| Operación | Lectura | Escritura |
|---|---:|---:|
| Estado de caja | Sí | No |
| Catálogo | Sí | No |
| Historial | Sí | No |
| Ticket X | Sí | No |
| Exportaciones | Sí | No |
| Abrir caja | No | Sí |
| Registrar venta | No | Sí |
| Entrada/salida de efectivo | No | Sí |
| Otros cobros/pagos | No | Sí |
| Devolución | No | Sí |
| Cierre Z | No | Sí |
| Simulación de pago | Según configuración | Protegida |
| Impresión | Tras operación confirmada | No |

---

# 13. Cambios obligatorios de nomenclatura

Eliminar:

```text
Arqueo parcial
PARTIAL_CASH_COUNT
partialCount
partialCountCash
partialCountReason
```

Usar:

```text
Ticket X
TICKET_X
ticketX
ticketXReport
```

El conteo de efectivo pertenece exclusivamente al **Cierre Z**, no al Ticket X.

---

# 14. Pruebas mínimas

## Widget

- Handshake válido e inválido.
- Nonce incorrecto.
- Origen no autorizado.
- Timeout.
- Respuesta duplicada.
- Doble clic en operaciones.
- Estado de solo lectura.
- Desconexión durante una venta.
- Limpieza del ticket durante una operación.
- Cálculo de cambio.

## Backend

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

## E2E

Debe probarse en Wix Preview con:

- Sesión real.
- Permisos reales.
- Catálogo real.
- Persistencia real.
- Ventas de prueba.
- Movimientos de cajón.
- Ticket X.
- Cierre Z.
- Devolución.
- Impresión.

Las pruebas offline no demostrarán por sí solas el funcionamiento del runtime Wix.

---

# 15. Criterio de aceptación

La TPV se considerará operativa cuando:

1. El widget se conecta y recibe contexto válido.
2. Los permisos se aplican correctamente.
3. Una sesión puede abrirse una sola vez.
4. Las ventas se registran sin duplicados.
5. El cajón refleja ventas, cobros y pagos.
6. Ticket X informa sin cerrar la caja.
7. Cierre Z bloquea y finaliza la sesión correctamente.
8. Las diferencias quedan justificadas y auditadas.
9. Las devoluciones actualizan la caja.
10. Los comprobantes utilizan datos confirmados.
11. Los reintentos no duplican movimientos.
12. Las operaciones denegadas no modifican datos.
13. El término “Arqueo parcial” ha desaparecido del widget, código y contratos.

# Informe de integración TPV–colecciones Wix

## 1. Colecciones principales

| Colección | Función |
|---|---|
| `CajaActual` | Proyección de la sesión activa, saldo esperado, contadores y estado operativo. |
| `MovimientosCaja` | Ledger principal de ventas, devoluciones, entradas, salidas, ajustes y pagos. |
| `HistoricoCierresZ` | Histórico de cierres Z. |
| `ControlOperativo` | Idempotencia, locks, eventos procesados y reconciliaciones. |
| `LibroAsientosContablesDetalle` | Proyección contable derivada del ledger TPV. |
| `MapaStaff` | Personal autorizado y configuración fiscal. |
| `TransaccionesTPV` | Declarada en configuración, pero su uso directo no queda confirmado. |
| `ServiciosCatalogo` | Catálogo de servicios utilizado por la TPV. |
| `ComplementosCatalogo` | Complementos de catálogo; uso directo no confirmado. |

Fuente principal: `src/backend/internalConfig.js`.

---

## 2. Arquitectura de datos

```text
Widget HTML
   ↓ postMessage
tpvPageController.js
   ↓
Módulos TPV *.web.js
   ↓
dataAccess.js / data.js
   ↓
Colecciones Wix
```

La colección central es:

```text
MovimientosCaja
```

`CajaActual` funciona como proyección operativa, no como ledger contable definitivo.

---

## 3. `CajaActual`

### Uso confirmado

- Estado de caja.
- Sesión activa.
- Operador.
- Fondo inicial.
- Saldo esperado.
- Contadores.
- Métodos de pago.
- Referencia de última operación.

### Riesgo

Puede quedar temporalmente desactualizada después de un error, timeout o conflicto concurrente.

### Regla recomendada

Para Ticket X y Cierre Z:

```text
Fuente contable: MovimientosCaja
Proyección rápida: CajaActual
```

Nunca se debe corregir el saldo editando `CajaActual` directamente. Debe generarse un movimiento compensatorio auditado.

---

## 4. `MovimientosCaja`

Es el ledger principal de operaciones TPV.

### Tipos de movimientos

```text
SALE
REFUND
CASH_IN
CASH_OUT
OTHER_IN
OTHER_OUT
TIP
ADJUSTMENT
```

### Campos relevantes observados

- `transactionId`
- `sequenceNumber`
- `hash`
- `previousRecordHash`
- `operationNature`
- `movementType`
- `paymentMethod`
- `refundId`
- `fiscalPeriod`
- identificadores de pedido o reserva
- operador
- fechas de operación
- datos de cierre

### Protecciones

- Append-only.
- `transactionId` obligatorio.
- Detección de duplicados.
- Secuencia fiscal.
- Cadena hash.
- Locks durante escrituras.
- Relectura tras respuestas inciertas.
- Bloqueo de periodos cerrados.

---

## 5. Apertura de caja

### Flujo

```text
Comprobar CajaActual
→ Verificar que no existe sesión incompatible
→ Registrar fondo inicial
→ Crear sesión
→ Crear movimiento inicial
→ Actualizar proyección
```

### Colecciones implicadas

```text
CajaActual
MovimientosCaja
ControlOperativo
```

El widget recibe posteriormente el estado mediante `MM_CONTEXT`.

---

## 6. Ventas

### Flujo

```text
Catálogo
→ Ticket
→ Cotización fiscal
→ Pago
→ Validación backend
→ Movimiento SALE
→ Actualización CajaActual
→ Comprobante
```

### Colecciones implicadas

```text
ServiciosCatalogo
ComplementosCatalogo
MovimientosCaja
CajaActual
ControlOperativo
```

`TransaccionesTPV` está declarada, pero no se confirma que sea la colección efectiva donde se persisten todas las ventas. El código revisado demuestra principalmente el uso de `MovimientosCaja`.

---

## 7. Pagos

Actualmente el contrato operativo está limitado principalmente a efectivo.

### Validaciones

- Total de pagos igual al total de venta.
- Solo efectivo admite cambio.
- No se permiten importes negativos.
- No se permiten duplicados.
- La sesión debe estar abierta.
- El operador debe tener permisos.
- La operación debe ser idempotente.

### Colecciones implicadas

```text
MovimientosCaja
CajaActual
ControlOperativo
```

Los pagos con tarjeta, Bizum, bonos o tarjetas regalo requieren integración y confirmación adicional antes de habilitarse.

---

## 8. Entradas y salidas del cajón

### Entrada de efectivo

```text
CASH_IN
```

### Salida de efectivo

```text
CASH_OUT
```

### Validaciones

- Sesión abierta.
- Importe positivo.
- Concepto obligatorio.
- Permiso de escritura.
- Saldo suficiente para salidas.
- `transactionId` único.
- Periodo no cerrado.

### Colecciones

```text
MovimientosCaja
CajaActual
ControlOperativo
```

---

## 9. Otros cobros/pagos

Se recomienda separar estos movimientos de las ventas.

```text
OTHER_IN
OTHER_OUT
```

Cada registro debe incluir:

- Dirección: `COBRO` o `PAGO`.
- Importe.
- Método.
- Concepto.
- Operador.
- Sesión.
- Fecha.
- Clave de idempotencia.
- Comprobante.
- Auditoría.

No debe convertirse automáticamente en una venta ni alterar el total de una venta existente.

---

## 10. Ticket X

El Ticket X es una consulta de control y no modifica la caja.

### Datos calculados

- Ventas.
- Devoluciones.
- Entradas y salidas.
- Totales por método de pago.
- Efectivo esperado.
- Secuencia inicial y final.
- Operador.
- Sesión.
- Incidencias.
- Estado de conciliación.

### Colecciones

```text
MovimientosCaja
CajaActual
ControlOperativo
```

No se ha confirmado una colección independiente para guardar cada Ticket X. Parece generarse bajo demanda desde el ledger y la proyección.

---

## 11. Cierre Z

### Flujo

```text
Bloquear nuevas operaciones
→ Leer MovimientosCaja
→ Calcular saldo esperado
→ Recibir efectivo contado
→ Calcular diferencia
→ Exigir motivo si hay descuadre
→ Crear cierre
→ Marcar CajaActual como cerrada
→ Generar comprobante
```

### Colecciones

```text
MovimientosCaja
HistoricoCierresZ
CajaActual
ControlOperativo
```

### Datos del cierre

- Sesión.
- Operador.
- Primera y última secuencia.
- Ventas.
- Devoluciones.
- Entradas y salidas.
- Saldo esperado.
- Efectivo contado.
- Diferencia.
- Motivo.
- Integridad/hash.
- Fecha y hora.

`HistoricoCierresZ` conserva el resultado consolidado, mientras que `MovimientosCaja` conserva el detalle.

---

## 12. Devoluciones

### Flujo

```text
Buscar venta original
→ Validar importe máximo
→ Comprobar devoluciones previas
→ Registrar devolución
→ Crear movimiento REFUND
→ Actualizar caja
→ Generar comprobante
```

### Protecciones

- No superar el importe original.
- No duplicar `refundId`.
- No repetir devolución con la misma clave.
- Rechazar operaciones pendientes o desconocidas.
- Vincular la devolución a la venta original.

### Colecciones

```text
MovimientosCaja
ControlOperativo
CajaActual
```

`HistoricoCierresZ` solo interviene cuando la devolución afecta a un periodo o cierre ya consolidado.

---

## 13. `ControlOperativo`

Se utiliza como colección técnica para:

- Locks.
- Claves idempotentes.
- Eventos procesados.
- Reclamaciones de operaciones.
- Reconciliaciones.
- Estados pendientes.
- Detección de webhooks repetidos.

No debe utilizarse como ledger económico principal.

---

## 14. `LibroAsientosContablesDetalle`

Es una proyección contable derivada de `MovimientosCaja`.

### Relación

```text
MovimientosCaja
   ↓
accountingLedger.js
   ↓
LibroAsientosContablesDetalle
```

Incluye:

- `cashMovementId`
- tipo de movimiento;
- periodo fiscal;
- asiento contable;
- fecha;
- descripción;
- hashes;
- `journalEntryId`.

No debe sustituir a `MovimientosCaja` como fuente operativa principal.

---

## 15. `MapaStaff`

Tiene dos responsabilidades confirmadas:

### Personal

- Operadores autorizados.
- Profesionales.
- Roles y permisos.

### Configuración fiscal

Se busca un registro singleton:

```text
recordType = CONFIG_SISTEMA
_id = CONFIG_SISTEMA_FISCAL
```

La operación se bloquea si:

- No existe.
- Hay duplicados.
- Falta el identificador fiscal.
- El identificador no es válido.
- Faltan campos fiscales obligatorios.

---

## 16. Eventos y reconciliación

```text
Pedido o reserva Wix
   ↓
events.js
   ↓
ControlOperativo
   ↓
MovimientosCaja
   ↓
CajaActual
```

Los eventos utilizan identificadores deterministas para evitar reprocesar:

- pedidos;
- reservas;
- webhooks;
- eventos de pago.

Cuando una escritura termina en estado incierto, el sistema debe consultar el ledger antes de repetirla.

---

## 17. Acceso a datos

Los módulos TPV utilizan:

```text
dataAccess.js
data.js
```

La capa centralizada controla:

- consultas;
- inserciones;
- actualizaciones;
- borrados;
- paginación;
- límites;
- colecciones permitidas;
- campos permitidos;
- políticas de escritura.

Debe evitarse el uso directo de `wixData` desde módulos operativos.

---

## 18. Riesgos y puntos no confirmados

### Confirmados

1. `CajaActual` puede quedar desincronizada temporalmente.
2. La integridad depende de `transactionId`, secuencias y hashes.
3. La configuración fiscal ausente bloquea operaciones.
4. Los periodos cerrados bloquean nuevas escrituras.
5. Algunos medios de pago no están integrados.
6. Los resultados inciertos requieren reconciliación.

### No confirmados

1. Uso efectivo de `TransaccionesTPV`.
2. Existencia de una colección exclusiva para tickets impresos.
3. Persistencia independiente de cada Ticket X.
4. Estado real de las colecciones en producción.
5. Correspondencia completa entre documentación y CMS desplegado.

## Conclusión

La integración TPV está construida principalmente alrededor de:

```text
MovimientosCaja       → ledger principal
CajaActual            → proyección operativa
HistoricoCierresZ     → histórico de cierres
ControlOperativo      → locks e idempotencia
LibroAsientos...      → proyección contable
MapaStaff             → operadores y configuración fiscal
```

El punto prioritario de verificación es `TransaccionesTPV`: está declarada en la configuración, pero la persistencia demostrada por el código se concentra en `MovimientosCaja`.


# Colecciones TPV organizadas por función

> Propuesta basada en la arquitectura revisada. Los campos deben ajustarse a las colecciones existentes antes de crear o modificar estructuras.

## 1. Configuración y acceso

### `MapaStaff`

**Función:** operadores, profesionales y configuración fiscal.

**Datos:**

- `staffId`
- `memberId`
- `name`
- `role`
- `permissions`
- `active`
- `professionalType`
- `recordType`
- `taxId`
- `businessName`
- `fiscalAddress`
- `currency`
- `createdAt`
- `updatedAt`

Debe contener un único registro de configuración fiscal:

```text
recordType = CONFIG_SISTEMA
_id = CONFIG_SISTEMA_FISCAL
```

---

## 2. Sesiones y estado de caja

### `CajaActual`

**Función:** estado operativo de la caja abierta.

**Datos:**

- `sessionId`
- `status`: `ABIERTA` / `CERRADA`
- `operatorMemberId`
- `operatorName`
- `openedAt`
- `openingCashMinor`
- `expectedCashMinor`
- `cashInMinor`
- `cashOutMinor`
- `salesCashMinor`
- `refundCashMinor`
- `currentSequence`
- `lastMovementId`
- `lastMovementAt`
- `projectionVersion`
- `updatedAt`

Es una **proyección**, no el ledger principal.

---

### `ControlOperativo`

**Función:** control técnico de operaciones y concurrencia.

**Datos:**

- `controlId`
- `controlType`
- `operationId`
- `idempotencyKey`
- `sessionId`
- `lockOwner`
- `lockExpiresAt`
- `status`
- `attempts`
- `reconciliationState`
- `lastErrorCode`
- `createdAt`
- `updatedAt`

Debe usarse para:

- idempotencia;
- locks;
- operaciones pendientes;
- eventos procesados;
- reconciliaciones;
- respuestas inciertas.

No debe almacenar el saldo económico principal.

---

## 3. Ledger económico y fiscal

### `MovimientosCaja`

**Función:** fuente de verdad de todas las operaciones económicas.

**Datos comunes:**

- `movementId`
- `transactionId`
- `sessionId`
- `sequenceNumber`
- `movementType`
- `operationNature`
- `amountMinor`
- `taxMinor`
- `paymentMethod`
- `currency`
- `operatorMemberId`
- `professionalId`
- `customerId`
- `orderId`
- `bookingId`
- `saleId`
- `refundId`
- `concept`
- `occurredAt`
- `fiscalPeriod`
- `previousRecordHash`
- `hash`
- `source`
- `status`
- `createdAt`

### Tipos recomendados

```text
SALE
REFUND
CASH_IN
CASH_OUT
OTHER_IN
OTHER_OUT
TIP
ADJUSTMENT
```

Todos los importes deben guardarse en céntimos:

```js
amountMinor: 1250
```

---

## 4. Ventas y tickets

### `TransaccionesTPV`

**Función recomendada:** cabecera comercial de la venta.

Su uso directo no quedó completamente confirmado en el código, por lo que conviene decidir si será la colección oficial de ventas o si la venta se mantendrá únicamente en `MovimientosCaja`.

**Datos:**

- `saleId`
- `sessionId`
- `operatorMemberId`
- `customerId`
- `professionalId`
- `lines`
- `subtotalMinor`
- `taxMinor`
- `totalMinor`
- `payments`
- `changeMinor`
- `status`
- `idempotencyKey`
- `receiptId`
- `createdAt`
- `updatedAt`

### Estados recomendados

```text
DRAFT
PENDING
PAID
PARTIALLY_REFUNDED
REFUNDED
CANCELLED
OUTCOME_UNKNOWN
```

### Regla

No duplicar innecesariamente la venta completa en `TransaccionesTPV` y `MovimientosCaja`.

Recomendación:

```text
TransaccionesTPV → cabecera y detalle comercial
MovimientosCaja  → impacto económico y fiscal
```

Ambas deben relacionarse mediante:

```text
saleId
transactionId
```

---

## 5. Catálogo

### `ServiciosCatalogo`

**Función:** servicios vendibles en la TPV.

**Datos:**

- `serviceId`
- `name`
- `description`
- `category`
- `priceMinor`
- `taxCode`
- `taxRate`
- `duration`
- `bookingServiceId`
- `active`
- `visibleInTpv`
- `updatedAt`

El precio debe validarse nuevamente en backend al registrar la venta.

---

### `ComplementosCatalogo`

**Función:** complementos, extras o conceptos asociados a servicios.

**Datos:**

- `addonId`
- `name`
- `description`
- `priceMinor`
- `taxCode`
- `taxRate`
- `parentServiceId`
- `active`
- `visibleInTpv`
- `updatedAt`

---

### Catálogo Wix Stores

Para productos de Wix Stores, la fuente preferente debe ser el catálogo nativo V3, no una copia CMS salvo necesidad justificada.

Debe conservarse como referencia:

- `productId`
- `variantId`
- `name`
- `sku`
- `priceMinor`
- `taxCode`
- `visible`
- `stockStatus`

---

## 6. Devoluciones

### `TpvDevoluciones` — recomendada

**Función:** cabecera y estado de devoluciones.

**Datos:**

- `refundId`
- `saleId`
- `orderId`
- `sessionId`
- `operatorMemberId`
- `amountMinor`
- `paymentMethod`
- `reason`
- `status`
- `providerRefundId`
- `idempotencyKey`
- `reconciliationState`
- `createdAt`
- `updatedAt`

### Estados

```text
REQUESTED
PERSISTED
PENDING_PROVIDER
COMPLETED
REJECTED
OUTCOME_UNKNOWN
```

El impacto económico debe reflejarse también en `MovimientosCaja` como `REFUND`.

---

## 7. Otros cobros y pagos

### `TpvOtrosCobrosPagos` — recomendada

**Función:** operaciones que no son ventas ni devoluciones.

**Datos:**

- `operationId`
- `sessionId`
- `direction`
- `amountMinor`
- `paymentMethod`
- `concept`
- `notes`
- `operatorMemberId`
- `status`
- `idempotencyKey`
- `movementId`
- `receiptId`
- `createdAt`

### Valores de `direction`

```text
COBRO
PAGO
```

El impacto en caja debe registrarse también en `MovimientosCaja`:

```text
OTHER_IN
OTHER_OUT
```

---

## 8. Cierres

### `HistoricoCierresZ`

**Función:** resultado consolidado de cada Cierre Z.

**Datos:**

- `closingId`
- `sessionId`
- `operatorMemberId`
- `openedAt`
- `closedAt`
- `firstSequence`
- `lastSequence`
- `salesTotalMinor`
- `refundsTotalMinor`
- `cashInTotalMinor`
- `cashOutTotalMinor`
- `otherPaymentsTotalMinor`
- `expectedCashMinor`
- `countedCashMinor`
- `differenceMinor`
- `differenceReason`
- `totalsByPaymentMethod`
- `integrityStatus`
- `receiptId`
- `createdAt`

### Estados

```text
CLOSING
CLOSED
RECONCILIATION_REQUIRED
ERROR
```

---

## 9. Tickets e impresión

### `TpvComprobantes` — recomendada

**Función:** conservar referencias y contenido de comprobantes generados.

**Datos:**

- `receiptId`
- `receiptType`
- `operationId`
- `saleId`
- `refundId`
- `sessionId`
- `content`
- `format`
- `printStatus`
- `printedAt`
- `copyNumber`
- `createdAt`

### Tipos

```text
OPENING
SALE
MOVEMENT
OTHER_PAYMENT
REFUND
TICKET_X
CLOSING_Z
```

No debe marcarse un comprobante como impreso si solo se abrió el diálogo del navegador.

---

## 10. Ticket X

No es necesario crear una colección exclusiva si se genera bajo demanda.

### Datos calculados desde:

```text
MovimientosCaja
CajaActual
ControlOperativo
```

Si se necesita histórico, puede usarse `TpvComprobantes` con:

```text
receiptType = TICKET_X
```

Debe incluir:

- sesión;
- periodo;
- ventas;
- devoluciones;
- entradas y salidas;
- efectivo esperado;
- métodos de pago;
- secuencia inicial y final;
- estado de integridad;
- si los datos están truncados.

---

## 11. Contabilidad

### `LibroAsientosContablesDetalle`

**Función:** proyección contable derivada del ledger TPV.

**Datos:**

- `journalEntryId`
- `cashMovementId`
- `sessionId`
- `fiscalPeriod`
- `accountCode`
- `debitMinor`
- `creditMinor`
- `description`
- `previousEntryHash`
- `entryHash`
- `status`
- `createdAt`

No debe utilizarse como sustituto de `MovimientosCaja`.

---

## 12. Auditoría

### `TpvAuditLog` — recomendada

**Función:** historial legible de operaciones y decisiones.

**Datos:**

- `auditId`
- `operationType`
- `operationId`
- `sessionId`
- `operatorMemberId`
- `action`
- `result`
- `errorCode`
- `reason`
- `idempotencyKey`
- `source`
- `createdAt`

Debe registrar:

- aperturas;
- ventas;
- movimientos;
- devoluciones;
- Ticket X;
- Cierre Z;
- intentos denegados;
- reconciliaciones;
- errores de integridad.

---

# Relación general

```text
MapaStaff
   ├── operadores
   └── configuración fiscal

ServiciosCatalogo / Wix Stores
   ↓
TransaccionesTPV
   ↓
MovimientosCaja
   ├── CajaActual
   ├── HistoricoCierresZ
   ├── LibroAsientosContablesDetalle
   └── TpvComprobantes

ControlOperativo
   ├── idempotencia
   ├── locks
   └── reconciliaciones

TpvDevoluciones
   ↓
MovimientosCaja: REFUND

TpvOtrosCobrosPagos
   ↓
MovimientosCaja: OTHER_IN / OTHER_OUT
```

## Reglas esenciales

1. `MovimientosCaja` es el ledger económico principal.
2. `CajaActual` es una proyección reconstruible.
3. Todos los importes se guardan en céntimos.
4. Cada escritura tiene `transactionId` o `idempotencyKey`.
5. Ticket X consulta, pero no modifica.
6. Cierre Z consolida y cierra la sesión.
7. Las devoluciones generan su propio registro y movimiento compensatorio.
8. No deben duplicarse ventas completas en varias colecciones sin una relación explícita.
9. Las colecciones técnicas no deben sustituir al ledger económico.
10. Debe auditarse cualquier operación incierta o rechazada.
