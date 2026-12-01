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
