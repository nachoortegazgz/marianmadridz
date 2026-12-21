> **Estado documental — absorbido, no SSOT (2026-12-21):** este archivo fue analizado y sus requisitos útiles se consolidaron en [docs/TPV-DEVELOPMENT-GUIDE.md](docs/TPV-DEVELOPMENT-GUIDE.md), subordinada al contrato canónico [docs/TPV-UNIFIED-FLOW.md](docs/TPV-UNIFIED-FLOW.md). Este documento queda conservado como fuente de entrada/histórico, no como especificación ejecutable ni prueba del estado actual. No copiar sus snippets ni implementar directamente sus nombres de colecciones, métodos, mensajes, roles, medios de pago o tasas fiscales sin verificar compatibilidad con el código y los contratos vigentes. En caso de contradicción prevalecen TPV-UNIFIED-FLOW, TPV-DEVELOPMENT-GUIDE, README TPV v3 y código/tests del SHA vigente; STATE-NOW gobierna el estado y evidencia. No eliminar este archivo sin autorización.
>
# Resumen funcional y técnico de la TPV personalizada

## 1. Capacidades principales

La TPV personalizada actúa como una interfaz operativa para:

- Seleccionar operador/profesional.
- Consultar catálogo de servicios y productos.
- Crear tickets.
- Añadir cantidades y precios.
- Asociar cliente.
- Cobrar con uno o varios medios.
- Abrir y cerrar caja.
- Registrar entradas y salidas.
- Ejecutar devoluciones.
- Consultar historial.
- Generar Ticket X.
- Ejecutar Cierre Z.
- Imprimir tickets e informes.
- Exportar movimientos y auditoría.
- Registrar trazabilidad de las operaciones.

El widget HTML no debe ser la autoridad de negocio. Su función es mostrar datos e iniciar procesos mediante `postMessage`.

---

## 2. Árbol principal de opciones

```text
TPV
├── Identidad
│   ├── Usuario autenticado
│   ├── Seleccionar operador
│   └── Validar permisos
│
├── Caja
│   ├── Abrir caja
│   ├── Consultar estado
│   ├── Entrada de caja
│   ├── Salida de caja
│   ├── Resumen
│   ├── Ticket X
│   └── Cierre Z
│
├── Cobros
│   ├── Crear ticket
│   ├── Seleccionar cliente
│   ├── Añadir productos/servicios
│   ├── Elegir medio de pago
│   ├── Pago dividido
│   ├── Calcular cambio
│   └── Confirmar venta
│
├── Operaciones posteriores
│   ├── Imprimir ticket
│   ├── Reimprimir ticket
│   ├── Devolver venta
│   └── Consultar historial
│
├── Informes
│   ├── Resumen por medio de pago
│   ├── Efectivo esperado
│   ├── Diferencias
│   ├── Exportar movimientos
│   └── Exportar auditoría
│
└── Fiscalidad
    ├── Generar recibo/factura
    ├── Obtener QR Veri*Factu
    └── Mostrar QR en el ticket
```

---

## 3. Procesos que inicia

| Acción de la TPV | Proceso iniciado |
|---|---|
| `Abrir caja` | Crear sesión de caja |
| `Cobrar` | Registrar venta y pagos |
| `Añadir pago` | Añadir un pago parcial al ticket |
| `Entrada de caja` | Crear movimiento positivo |
| `Salida de caja` | Crear movimiento negativo |
| `Devolución` | Registrar reembolso asociado a una venta |
| `Ticket X` | Generar consulta parcial de caja |
| `Cierre Z` | Cerrar la sesión y consolidar resultados |
| `Historial` | Consultar operaciones y movimientos |
| `Exportar` | Generar archivo autorizado |
| `Imprimir` | Imprimir documento confirmado |
| `Seleccionar cliente` | Asociar contacto de Wix |
| `Seleccionar servicio` | Vincular servicio y profesional |
| `Crear recibo/factura` | Iniciar proceso de documentación de venta |

---

## 4. Resultados que entrega

Cada operación debe devolver un resultado confirmado por backend, no únicamente un mensaje de éxito.

### Venta

```text
saleId
orderId o referencia nativa
receiptId
sessionId
total
paymentBreakdown
status
createdAt
```

### Movimiento de caja

```text
movementId
sessionId
movementType
paymentMethod
amount
operatorId
actorId
createdAt
status
```

### Ticket X

```text
reportId
totalsByMethod
expectedCash
salesCount
refunds
cashEntries
cashExits
generatedAt
```

### Cierre Z

```text
closingId
sessionId
expectedCash
countedCash
difference
totalsByMethod
closedBy
closedAt
status
```

### Auditoría

```text
auditId
actorId
operatorId
action
entityId
result
timestamp
filters
format
```

### Documento fiscal

```text
receiptId
number
series
fiscalReference
verifactuQrUrl
status
```

---

## 5. Consultas a recursos nativos de Wix

En el sitio activo se dispone de:

- Wix Bookings.
- Wix Stores Catalog V3.
- Wix Gift Cards.
- Wix Invoices V1.
- Wix Payments.
- Wix Contacts/Members.
- Wix Forms & Payments.

La TPV debería consultar estos recursos, preferentemente desde backend:

| Recurso Wix | Uso en la TPV |
|---|---|
| **Wix Members/Login** | Identificar al usuario autenticado |
| **Colaboradores y roles** | Validar permisos del operador |
| **Wix Bookings** | Servicios, reservas y profesionales |
| **Wix Stores Catalog V3** | Productos, variantes, precios e impuestos |
| **Wix Gift Cards** | Validar y aplicar tarjetas regalo |
| **Wix Contacts** | Seleccionar cliente y datos fiscales |
| **Wix Payments** | Confirmar pagos procesados por Wix |
| **Wix Invoices V1** | Crear o vincular facturas |
| **Wix Receipts** | Crear o vincular recibos |
| **CMS privado** | Libro mayor de caja, sesiones y auditoría |
| **Wix Media/impresión** | Recursos gráficos o documentos si aplica |

La consulta debe resolver identificadores nativos reales. El widget no debe fabricar productos, clientes, precios, impuestos ni referencias.

---

## 6. Conciliación con recursos nativos

La conciliación debe mantener estas relaciones:

```text
Usuario Wix
  → Operador TPV
  → Sesión de caja
  → Ticket
  → Venta nativa
  → Pagos
  → Movimiento de caja
  → Recibo/factura
  → Auditoría
```

### Identidad

- `actorId`: usuario real autenticado.
- `operatorId`: operador que trabaja en la TPV.
- `profesionalId`: profesional que presta el servicio.

No deben confundirse.

### Caja

- La sesión TPV debe estar abierta.
- Solo una sesión activa por caja o terminal.
- Cada operación debe incluir `sessionId`.
- El cierre debe bloquear nuevas operaciones.

### Ventas

- Los importes se recalculan en backend.
- Los precios se contrastan con catálogo.
- Los impuestos se recalculan.
- La venta debe vincularse a un pedido, recibo o factura nativa cuando corresponda.

### Pagos

El desglose debe conservar:

```text
Efectivo
Tarjetas
Bizum
Bonos
Tarjetas regalo
Otros
```

El efectivo esperado del cajón solo debe incluir:

```text
Cobros en efectivo
+ Entradas de efectivo
- Salidas de efectivo
- Devoluciones en efectivo
- Cambio entregado
```

---

## 7. Uso de datos

### Datos operativos

- Productos y servicios.
- Precios y cantidades.
- Cliente.
- Profesional.
- Medios de pago.
- Sesión de caja.
- Movimientos.
- Devoluciones.
- Informes.

### Datos de seguridad

- Usuario autenticado.
- Rol.
- Permisos.
- `requestId`.
- `idempotencyKey`.
- `traceId`.
- Fecha del servidor.
- Resultado de la operación.

### Datos fiscales

- Número y serie.
- Impuestos.
- Identificación del cliente.
- Referencia fiscal.
- QR Veri*Factu, cuando el proceso fiscal esté habilitado.

Los datos deben guardarse en colecciones privadas y las operaciones críticas deben ejecutarse mediante métodos backend autorizados.

---

## 8. Auditoría

Debe auditarse tanto la escritura como la lectura sensible:

- Login y selección de operador.
- Apertura y cierre de caja.
- Cobros.
- Pagos parciales.
- Entradas y salidas.
- Devoluciones.
- Consultas de historial.
- Consultas de Ticket X.
- Impresiones.
- Exportaciones.
- Intentos rechazados.
- Cambios de permisos.

Los registros deben ser inmutables. Las correcciones deben registrarse como movimientos rectificativos, no sobrescribirse ni eliminarse.

---

## 9. Estado actual frente al objetivo

### Ya presente en el widget actual

- Selección de operador.
- Catálogo.
- Ticket.
- Pagos divididos básicos.
- Efectivo, tarjeta, Bizum y otros.
- Apertura de caja.
- Entradas y salidas.
- Devoluciones.
- Resumen.
- Historial.
- Ticket X.
- Cierre Z.
- Impresión básica.

### Pendiente de integración completa

- Validación real con login Wix.
- Roles y permisos backend.
- Vinculación con pedidos/recibos/facturas nativos.
- Validación real de tarjetas regalo.
- Desglose financiero consolidado.
- Exportaciones autorizadas.
- Auditoría completa.
- Idempotencia y bloqueo de sesiones.
- QR Veri*Factu oficial.
- Reconciliación con Wix Payments.
- Libro mayor inmutable en CMS.

## Principio de funcionamiento

```text
Frontend personalizado:
muestra, solicita y presenta resultados.

Backend Wix:
autentica, autoriza, recalcula, registra, concilia y confirma.

Recursos nativos Wix:
aportan catálogo, clientes, reservas, pagos,
documentos y referencias oficiales.
```

La TPV personalizada debe ser, por tanto, un **orquestador de procesos nativos y registros propios**, no un sistema paralelo que sustituya sin control a Wix.

## Especificaciones técnicas adicionales necesarias

### 1. Arquitectura de integración

- **Wix Classic Editor + Velo** como aplicación anfitriona.
- Widget HTML `#htmlTPV` como capa visual.
- Código Velo de página como intermediario del `postMessage`.
- Módulos backend `.web.js` como única autoridad para:
  - Identidad.
  - Permisos.
  - Sesiones.
  - Ventas.
  - Movimientos.
  - Informes.
  - Auditoría.
- Colecciones CMS privadas como libro mayor operativo y de auditoría.
- Procesos nativos de Wix para catálogo, contactos, pagos, recibos, colaboradores e invoices cuando proceda.

```text
HTML TPV
  ⇄ postMessage versionado
Código Velo de página
  ⇄ webMethod con permisos
Backend Velo
  ⇄ Wix APIs / CMS / procesos nativos
```

---

### 2. Contrato del puente HTML

El transporte debe usar un sobre común:

```js
{
  version: 1,
  type: "SALE_REGISTER",
  requestId: "uuid",
  nonce: "handshake-nonce",
  payload: {}
}
```

Requisitos:

- `version` obligatorio.
- `requestId` único por solicitud.
- `nonce` obligatorio durante el handshake.
- `protocolVersion` solo dentro de `MM_CONTEXT`.
- Respuestas con el mismo `requestId`.
- Timeout y cancelación controlada.
- Lista blanca de mensajes permitidos.
- Validación de origen cuando Wix entregue el origen esperado.
- No usar `postMessage("*")` en producción si puede obtenerse el origen válido.
- No enviar autoridad de permisos desde el HTML.
- No confiar en `operatorId`, importes ni totales enviados por el navegador.

Mensajes mínimos:

```text
MM_READY
MM_CONTEXT
CATALOG_LIST
STAFF_LIST
SESSION_GET
SESSION_OPEN
SESSION_CLOSE
SALE_REGISTER
REFUND
CASH_MOVEMENT
SESSION_SUMMARY
TICKET_X
TICKET_Z
AUDIT_LIST
CASH_MOVEMENTS_EXPORT
AUDIT_EXPORT
RECEIPT_PRINT
ERROR
```

---

### 3. Identidad y autorización

Deben distinguirse claramente:

```text
actorId        Usuario real autenticado en Wix
operatorId     Operador seleccionado para la operación
profesionalId  Profesional que presta el servicio
```

Validaciones backend:

- El usuario debe estar autenticado.
- El usuario debe pertenecer al sitio.
- El usuario debe tener un rol autorizado.
- El operador seleccionado debe estar asociado a un profesional válido.
- El profesional debe poder prestar el servicio seleccionado.
- El HTML no puede suplantar al usuario autenticado.
- Cada operación debe guardar `actorId` obtenido en backend.

Roles recomendados:

| Rol | Permisos |
|---|---|
| Cajero | Cobros y operaciones permitidas |
| Encargado | Apertura, entradas, salidas, consultas e informe X |
| Supervisor | Devoluciones y cierre Z |
| Administrador TPV | Exportaciones, auditoría y configuración |

El rol personalizado `ESTILISTA ROL` debe mantener acceso operativo y técnico, excluyendo contabilidad, pagos, bancos, colaboradores y transferencia o eliminación del sitio.

---

### 4. Colecciones CMS necesarias

#### `TpvCashSessions`

```text
sessionId
siteId
terminalId
status
openedByActorId
openedByOperatorId
openedAt
openingCash
closedByActorId
closedAt
closingId
```

#### `TpvSales`

```text
saleId
nativeOrderId
receiptId
sessionId
actorId
operatorId
customerId
lines
subtotal
taxes
total
paymentBreakdown
status
createdAt
```

#### `TpvCashMovements`

```text
movementId
sessionId
actorId
operatorId
movementType
paymentMethod
amount
reason
sourceSaleId
rectifiesMovementId
createdAt
```

#### `TpvAuditEvents`

```text
auditId
sessionId
actorId
operatorId
action
entityType
entityId
filters
format
result
errorCode
createdAt
```

#### `TpvReports`

```text
reportId
reportType
sessionId
totalsByMethod
expectedCash
countedCash
difference
generatedBy
generatedAt
```

Todas las colecciones deben ser privadas y escribibles exclusivamente desde backend.

---

### 5. Libro mayor inmutable

Los registros de caja no deben editarse ni borrarse.

Correcciones mediante eventos compensatorios:

```text
Movimiento original
  → Movimiento rectificativo
  → Referencia al movimiento original
  → Motivo
  → Usuario autorizado
```

Debe conservarse:

- `traceId`.
- `idempotencyKey`.
- Referencia a la operación origen.
- Fecha del servidor.
- Usuario autenticado.
- Concepto visible de simulación cuando proceda: `Simulacro TPV`.

No se deben utilizar ramas operativas separadas como `SANDBOX`, `isSynthetic` o `realPayment` para modificar el flujo de negocio.

---

### 6. Reconciliación económica

El backend debe calcular:

```text
Efectivo esperado =
  cobros en efectivo
+ entradas de efectivo
- salidas de efectivo
- devoluciones en efectivo
- cambio entregado
```

No deben aumentar el cajón físico:

- Tarjetas.
- Bizum.
- Bonos.
- Tarjetas regalo.
- Apple Pay.
- Google Pay.
- Otros medios no clasificados.

Los métodos desconocidos deben permanecer en `OTROS` o `PENDIENTE_CLASIFICACION`, nunca convertirse automáticamente en efectivo.

Agrupación preferida:

```text
EFECTIVO
TARJETAS
BIZUM
OTROS
```

---

### 7. Pagos divididos

Cada pago debe tener:

```js
{
  paymentId,
  paymentMethod,
  amount,
  status,
  providerReference
}
```

Validaciones:

- La suma de pagos debe cubrir exactamente el total.
- El cambio solo puede producirse con efectivo.
- No se puede confirmar dos veces el mismo pago.
- Los pagos externos deben conservar referencia del proveedor cuando exista.
- Tarjeta incluye contactless, Apple Pay y Google Pay.
- Bonos y tarjetas regalo deben validar saldo o validez.
- La venta no se confirma hasta que todos los pagos estén confirmados.

---

### 8. Impuestos y precios

Para este sitio:

- Moneda: EUR.
- Región: España.
- Zona horaria: `Europe/Madrid`.
- IVA general preferido: 21 %.
- Precios tratados como impuestos incluidos.

El backend debe recalcular:

```text
neto + impuestos = total
```

No debe aceptar como definitivos:

- `subtotal` del HTML.
- `taxes` del HTML.
- `total` del HTML.
- Precio recibido sin contrastar con catálogo o regla autorizada.

---

### 9. Procesos X y Z

#### Ticket X

- Solo lectura.
- No cierra la sesión.
- Calcula acumulados actuales.
- Agrupa por medio de pago.
- Muestra efectivo esperado.
- Registra consulta e impresión.
- Usa exclusivamente la nomenclatura `Ticket X`.
- Eliminar la etiqueta “Arqueo parcial”.

#### Cierre Z

- Requiere permiso específico.
- Bloquea nuevas operaciones.
- Calcula totales en backend.
- Registra efectivo contado.
- Calcula diferencia.
- Genera informe persistente.
- Cierra la sesión una sola vez.
- Impide duplicados por `idempotencyKey`.
- Mantiene la trazabilidad de cualquier rectificación posterior.

---

### 10. Integración con procesos nativos Wix

| Proceso nativo | Integración requerida |
|---|---|
| Login/miembros | Obtener identidad real del usuario |
| Colaboradores y roles | Validar autorización backend |
| Wix Bookings | Vincular servicio, reserva y profesional |
| Wix Stores Catalog V3 | Obtener productos, variantes, precios e impuestos |
| Wix Gift Cards | Validar tarjetas regalo |
| Wix Payments | Conservar referencias y estado de pagos |
| Wix Invoices V1 | Vincular factura cuando corresponda |
| Wix Contacts | Asociar cliente y datos fiscales |
| Wix Receipts | Vincular recibo confirmado |
| Wix CMS | Guardar libro mayor y auditoría privada |
| Wix Classic Editor | Alojar el componente HTML y código Velo |
| Wix Preview | Ejecutar pruebas sintéticas sin cobros reales |

No debe duplicarse en el TPV una función que ya sea autoridad de un proceso nativo. La TPV debe actuar como interfaz y coordinador, mientras el backend mantiene las referencias cruzadas.

---

### 11. Veri*Factu

Debe existir una compuerta backend:

```text
fiscalEnabled
```

Durante pruebas:

- Veri*Factu desactivado.
- Sin envíos fiscales reales.
- Advertencia no bloqueante.
- Datos sintéticos separados de la actividad real.

En operación autorizada:

- El backend genera o solicita el documento fiscal.
- El QR procede del proceso fiscal autorizado.
- El ticket guarda la referencia fiscal.
- El frontend solo muestra o imprime el resultado confirmado.
- Nunca se genera un QR ficticio en el HTML.

---

### 12. Seguridad y concurrencia

Necesario implementar:

- Idempotencia en cobros, movimientos, aperturas y cierres.
- Bloqueo de sesión durante el cierre.
- Control de revisión o versión de registros.
- Prevención de doble clic.
- Reintentos seguros.
- Registro de errores.
- Validación de permisos en cada método backend.
- Limitación de exportaciones por rol y volumen.
- Datos de auditoría inmutables.
- No guardar secretos ni credenciales en el widget.
- No realizar escrituras directas desde el frontend.

---

### 13. Exportaciones

Las exportaciones deben generarse desde backend para evitar:

- Manipulación del contenido.
- Omisión de registros.
- Filtros no autorizados.
- Diferencias entre pantalla y archivo.

Campos mínimos:

```text
Fecha y hora
Sesión
Usuario
Operador
Tipo de operación
Medio de pago
Importe
Motivo
Referencia de venta
Estado
```

Formatos:

```text
CSV obligatorio
XLSX opcional
```

Cada exportación debe crear un evento de auditoría.

---

### 14. Pruebas necesarias

Secuencia recomendada:

1. Validación local.
2. `bridge-smoke`.
3. Pruebas de solo lectura.
4. Pruebas sintéticas con escritura.
5. Validación E2E en Wix Preview.
6. Confirmación de aislamiento.
7. Revisión de registros y auditoría.
8. Prueba de cierres y reintentos.
9. Verificación fiscal sin envío real.
10. Publicación solo con autorización explícita.

Criterio de completitud:

- La interfaz funciona.
- El backend valida todas las operaciones.
- Los registros nativos y personalizados quedan vinculados.
- El libro mayor es reproducible.
- El cierre X/Z es idempotente.
- La auditoría conserva todas las acciones.
- No existen cobros, comunicaciones ni envíos fiscales durante QA.


## Matriz de conciliación TPV personalizada–backend

| Área | Campos principales | Eventos | Validaciones de backend |
|---|---|---|---|
| **Identidad** | `wixUserId`, `operatorId`, `roleId` | Login, cambio de operador, logout | Usuario autenticado; operador autorizado; rol suficiente; no confiar en datos del frontend. |
| **Sesión de caja** | `sessionId`, `openedBy`, `openedAt`, `openingAmount`, `status`, `terminalId` | Apertura, consulta de estado, bloqueo, cierre | Una sola sesión abierta por caja; importe válido; operador autorizado; sesión no cerrada ni bloqueada. |
| **Catálogo** | `itemId`, `name`, `price`, `taxCode`, `quantity` | Carga de catálogo, selección de artículo | Producto/servicio existente; precio e impuestos obtenidos o confirmados en backend; cantidades positivas. |
| **Ticket** | `ticketId`, `lines`, `customerId`, `subtotal`, `taxes`, `total` | Añadir/quitar línea, modificar cantidad, asociar cliente | Recalcular total en backend; validar productos, precios, impuestos y cliente. |
| **Pago dividido** | `paymentId`, `paymentMethod`, `amount`, `payments[]`, `remaining`, `change` | Añadir pago, eliminar pago, completar cobro | Medios permitidos; importes positivos; suma correcta; cambio solo en efectivo; evitar pagos duplicados. |
| **Venta** | `saleId`, `ticketId`, `sessionId`, `operatorId`, `orderId`, `receiptId` | Cobrar, registrar venta, confirmar recibo | Idempotencia; ticket no vacío; sesión abierta; total pagado; crear o vincular documento nativo. |
| **Medios de pago** | `cash`, `card`, `bizum`, `voucher`, `giftCard`, `other` | Confirmación de cada medio | Registrar desglose exacto; verificar saldo/validez de bonos y tarjetas regalo; separar efectivo físico del resto. |
| **Entrada de caja** | `movementId`, `movementType`, `amount`, `paymentMethod`, `reason` | Registrar entrada | Sesión abierta; permiso; importe válido; motivo obligatorio; actualizar saldo esperado. |
| **Salida de caja** | `movementId`, `movementType`, `amount`, `paymentMethod`, `reason` | Registrar salida | Permiso específico; saldo suficiente cuando aplique; motivo obligatorio; actualizar saldo esperado. |
| **Cajón monedero** | `expectedByMethod`, `expectedCash`, `countedCash`, `difference` | Consulta, arqueo | Calcular desde ventas, devoluciones y movimientos confirmados; no usar valores del navegador. |
| **Informe X** | `reportId`, `sessionId`, `totalsByMethod`, `expectedCash`, `generatedBy`, `generatedAt` | Consultar o imprimir X | Solo lectura; no cerrar sesión; totales reproducibles; registrar consulta e impresión. |
| **Cierre Z** | `closingId`, `sessionId`, `countedCash`, `difference`, `closedBy`, `closedAt` | Solicitar y confirmar cierre | Sesión abierta; permiso; cierre único; bloquear nuevas operaciones; calcular diferencia en backend. |
| **Devoluciones** | `refundId`, `saleId`, `amount`, `paymentMethod`, `reason` | Solicitar devolución, aprobar, ejecutar | Venta existente; importe no superior al permitido; permisos; registrar impacto en caja y medios. |
| **Historial** | `movementId`, `saleId`, `operationType`, `dateFrom`, `dateTo`, `status` | Consultar historial, filtrar | Permiso de consulta; filtros válidos; devolver solo datos autorizados; auditar consulta. |
| **Exportaciones** | `exportId`, `scope`, `filters`, `format`, `requestedBy` | Exportar movimientos o auditoría | Permiso específico; límites de volumen; generar datos desde backend; auditar usuario, filtros y formato. |
| **Auditoría** | `auditId`, `actorId`, `operatorId`, `action`, `entityId`, `timestamp`, `result` | Cobro, apertura, X, Z, consulta, impresión, exportación, rechazo | Registro inmutable; identidad real; fecha del servidor; conservar éxito/error y referencia afectada. |
| **Ticket/recibo** | `receiptId`, `number`, `series`, `fiscalData`, `verifactuQrUrl` | Generar, imprimir, reimprimir | Documento confirmado; numeración única; QR devuelto por proceso fiscal autorizado; impedir manipulación. |
| **Conectividad** | `requestId`, `idempotencyKey`, `clientTimestamp`, `serverTimestamp` | Envío, reintento, timeout, respuesta | Rechazar duplicados; usar hora del servidor; devolver estados claros; no confirmar sin respuesta válida. |

## Eventos mínimos que deben persistirse

```text
LOGIN_VALIDATED
OPERATOR_SELECTED
CASH_SESSION_OPENED
SALE_CREATED
PAYMENT_ADDED
SALE_COMPLETED
CASH_IN_RECORDED
CASH_OUT_RECORDED
REFUND_COMPLETED
X_REPORT_VIEWED
X_REPORT_PRINTED
Z_CLOSING_COMPLETED
HISTORY_VIEWED
MOVEMENTS_EXPORTED
AUDIT_EXPORTED
RECEIPT_PRINTED
OPERATION_REJECTED
```

## Reglas transversales

1. El backend es la fuente definitiva de identidad, permisos, importes y estados.
2. Todo evento debe incluir `sessionId`, usuario autenticado, operador, fecha del servidor y resultado.
3. Toda escritura debe ser idempotente mediante `idempotencyKey`.
4. El frontend puede calcular y mostrar, pero el backend debe recalcular y validar.
5. Una operación confirmada debe devolver identificadores nativos: venta, recibo, movimiento, informe o cierre.
6. Los permisos deben validarse en backend, no solo ocultando botones.
7. El cierre Z debe congelar la sesión y dejar trazabilidad completa.


## Elementos UI y procesos que deben conciliarse

| Elemento de UI | Dato o proceso interno | Conciliación necesaria |
|---|---|---|
| Selector de operador | Usuario/empleado de TPV | Vincularlo al usuario autenticado de Wix; no confiar solo en `operatorId` enviado por el navegador. |
| Estado “Caja abierta/cerrada” | Sesión de caja | Mostrar el estado real devuelto por backend, junto con `sessionId`, operador y hora de apertura. |
| Importe de apertura | Apertura de sesión | Registrar importe inicial, usuario, fecha, caja y terminal. |
| Botón “Abrir caja” | Creación de sesión de caja | Impedir aperturas duplicadas y validar permisos en backend. |
| Catálogo | Servicios/productos nativos | Usar identificadores reales de Wix, precios, impuestos y variantes; no solo datos visuales. |
| Ticket actual | Borrador de venta | Mantener líneas, cantidades, precios, impuestos, cliente y sesión. |
| Selector de cliente | Contacto de Wix | Vincular el ticket al `contactId` real y conservar sus datos fiscales cuando proceda. |
| Métodos de pago | Desglose de cobro | Registrar cada medio y su importe: efectivo, tarjeta, Bizum, bono, tarjeta regalo, etc. |
| “Añadir pago” | Pago parcial | Validar que la suma no supera el total, salvo cambio en efectivo. |
| Lista de pagos | Pagos asociados a la venta | Conciliar cada pago con la venta, sesión, operador y documento nativo. |
| Importe pendiente | Total menos pagos aplicados | Calcularlo en frontend para informar, pero validarlo de nuevo en backend. |
| Cambio | Exceso pagado en efectivo | Afectar únicamente al efectivo esperado del cajón. |
| Botón “Cobrar” | Registro de venta/pedido/recibo | Crear o vincular el registro nativo y devolver su identificador al TPV. |
| Ticket/recibo | Documento de venta | Conciliar número, serie, fecha, impuestos, cliente, total y referencia nativa. |
| QR Veri*Factu | Proceso fiscal autorizado | Mostrar únicamente el QR devuelto por backend/proveedor fiscal; no generarlo artificialmente en HTML. |
| Entrada de caja | Movimiento positivo | Registrar importe, medio, motivo, usuario, operador y sesión. |
| Salida de caja | Movimiento negativo | Registrar los mismos datos y exigir motivo y permisos. |
| Medio del movimiento | Clasificación financiera | Separar efectivo físico de tarjeta, Bizum, bonos y tarjetas regalo. |
| Resumen de caja | Totales de sesión | Calcular ventas, devoluciones, entradas, salidas y saldo esperado por medio. |
| Control X | Informe parcial | Consultar sin cerrar ni modificar la sesión; registrar quién lo consultó. |
| Cierre Z | Cierre definitivo | Bloquear la sesión, calcular diferencias, registrar efectivo contado y cerrar de forma idempotente. |
| Efectivo contado | Arqueo físico | Comparar con el efectivo esperado y guardar diferencia y motivo. |
| Historial | Movimientos y operaciones | Leer datos del backend, no solo el estado local del widget. |
| Filtros de historial | Consulta autorizada | Validar permisos, filtros y alcance de fechas en backend. |
| Exportar movimientos | Generación de CSV/Excel | Verificar permisos, registrar la exportación y generar datos desde backend. |
| Exportar auditoría | Descarga del registro de actividad | Limitar por rol, registrar usuario, fecha, filtros y formato exportado. |
| Registro de auditoría | Trazabilidad | Guardar consultas, cobros, devoluciones, aperturas, cierres, impresiones y exportaciones. |
| Imprimir ticket | Documento registrado | Imprimir el recibo confirmado, no una venta pendiente o local. |
| Imprimir X/Z | Informe cerrado o parcial | Generar la versión oficial desde backend y asociarla a la sesión. |
| Mensajes de estado | Respuesta de operaciones | Mostrar éxito solo cuando backend confirme la operación y su identificador. |
| Desconexión/conexión | Disponibilidad del backend | Impedir cobros o cierres sin confirmación, evitando duplicados mediante idempotencia. |

## Cadena de conciliación

```text
Login Wix
  → Operador autorizado
  → Sesión de caja
  → Ticket
  → Pagos y medios
  → Venta/recibo nativo
  → Movimientos de caja
  → Informe X/Z
  → Auditoría y exportaciones
```

## Regla principal

El frontend personalizado muestra e inicia procesos, pero el backend debe ser la fuente válida para:

- Identidad y permisos.
- Sesión de caja.
- Totales e impuestos.
- Estado de pagos.
- Movimientos.
- Informes X/Z.
- Auditoría.
- QR fiscal.
- Confirmación final de cada operación.


## Conciliación entre la TPV personalizada y procesos nativos de Wix

### 1. Usuario de TPV y login de Wix

La TPV personalizada identifica al operador mediante:

- `operatorId`.
- Selector de personal (`STAFF_LOADED`).
- Asociación de cada operación al operador seleccionado.

Sin embargo, seleccionar un operador en la TPV **no equivale a autenticarlo en Wix**. Para una conciliación correcta:

1. El usuario inicia sesión mediante Wix Members o el sistema de colaboradores.
2. El backend obtiene la identidad real del usuario autenticado.
3. El backend valida que tiene permiso para usar la TPV.
4. El `operatorId` seleccionado debe coincidir con un empleado autorizado.
5. Todas las operaciones se guardan con:
   - Usuario autenticado de Wix.
   - Operador de TPV.
   - Sesión de caja.
   - Fecha y hora.
   - Acción realizada.

El `operatorId` enviado desde el navegador no debe considerarse suficiente por sí solo.

---

### 2. Sesión de caja y sesión de usuario

La TPV utiliza:

```js
SESSION_GET
SESSION_STATE
```

y mantiene una sesión de caja mediante `sessionId`.

La conciliación recomendada es:

```text
Usuario Wix autenticado
        ↓
Operador autorizado
        ↓
Sesión de caja abierta
        ↓
Ventas y movimientos asociados
```

Una sesión debe incluir:

- Usuario que abrió la caja.
- Operador responsable.
- Fecha y hora de apertura.
- Importe inicial.
- Terminal o puesto, si existe.
- Estado: abierta, cerrada o bloqueada.
- Usuario que realizó el cierre.

No debería permitirse cobrar, registrar entradas, salidas o hacer cierres si no existe una sesión abierta y autorizada.

---

### 3. Ventas y pedidos nativos

La TPV registra actualmente la venta mediante:

```js
SALE_REGISTER
```

Para conciliarla con Wix, esa operación debería crear o vincular un registro nativo de venta, pedido, factura o recibo, según el proceso que se utilice.

Cada venta debería conservar:

- Identificador de la venta en la TPV.
- Identificador del pedido o recibo nativo.
- Cliente Wix, si se selecciona.
- Líneas vendidas.
- Impuestos.
- Importe total.
- Medios de pago.
- Usuario y operador.
- Sesión de caja.
- Fecha y hora.
- Estado del pago.

La TPV no debería guardar únicamente una venta local sin una referencia al documento nativo correspondiente.

---

### 4. Pagos divididos

Los pagos parciales ya se almacenan en:

```js
state.payments
```

y se envían como:

```js
payments: [
  {
    paymentMethod: "EFECTIVO",
    amount: 20
  },
  {
    paymentMethod: "TARJETA",
    amount: 15
  }
]
```

Para conciliarlos correctamente:

- La suma de los pagos debe coincidir con el total.
- Cada pago debe tener su propio medio.
- El efectivo debe afectar al saldo esperado del cajón.
- Tarjeta, Bizum, bono y tarjeta regalo deben afectar a sus respectivos totales.
- La venta nativa debe conservar el desglose completo.
- No debe considerarse pagada hasta que todos los importes estén confirmados.

---

### 5. Movimientos de caja

Las operaciones:

```js
CASH_MOVEMENT
```

deben conciliarse con la sesión activa y el operador autenticado.

Cada entrada o salida debe registrar:

- Tipo: entrada o salida.
- Importe.
- Medio utilizado.
- Motivo.
- Usuario de Wix.
- Operador de TPV.
- Sesión de caja.
- Fecha y hora.
- Identificador único e idempotente.

Importante: el cajón físico debería calcularse principalmente con operaciones en efectivo. Una entrada con tarjeta o Bizum no debería aumentar el efectivo físico del cajón, aunque sí debe aparecer en el resumen financiero.

---

### 6. Informe X

El informe X debe ser una lectura parcial, sin cerrar la sesión.

Debería conciliar:

- Ventas del periodo.
- Ventas por medio de pago.
- Entradas y salidas.
- Devoluciones.
- Efectivo esperado.
- Efectivo contado, si se introduce.
- Diferencias.
- Usuario que consulta el informe.
- Fecha y hora.

El informe X no debe modificar ni bloquear la caja.

---

### 7. Cierre Z

El cierre Z debe ser una operación final e idempotente:

```js
TICKET_Z
```

Debe:

1. Bloquear nuevas operaciones en la sesión.
2. Calcular los importes esperados.
3. Registrar el efectivo contado.
4. Calcular diferencias.
5. Guardar el desglose por medios.
6. Asociar el cierre al usuario autenticado.
7. Marcar la sesión como cerrada.
8. Generar el informe imprimible.
9. Evitar que se ejecute dos veces sobre la misma sesión.

El cierre Z debe enlazar con el informe X y con todas las ventas y movimientos incluidos en el periodo.

---

### 8. Historial y auditoría

Actualmente `AUDIT_LIST` muestra un historial de operaciones. Para conciliación completa debe distinguir entre:

- Venta.
- Pago.
- Entrada de caja.
- Salida de caja.
- Devolución.
- Consulta de historial.
- Consulta de informe X.
- Cierre Z.
- Exportación.
- Impresión.
- Intento rechazado por falta de permisos.

Cada evento debe incluir:

```text
usuario Wix
operador TPV
acción
fecha y hora
sesión de caja
resultado
referencia afectada
motivo o filtros
```

Las consultas y exportaciones también deben auditarse, aunque sean operaciones de solo lectura.

---

### 9. Permisos

La TPV debería utilizar la identidad y los roles de Wix como base, no solo controles visuales del HTML.

Ejemplo de permisos:

- **Cajero:** cobrar y registrar operaciones autorizadas.
- **Encargado:** abrir caja, hacer entradas/salidas y consultar informes.
- **Supervisor:** realizar cierre Z, devoluciones y correcciones.
- **Administrador:** consultar y exportar movimientos y auditoría.

La validación debe realizarse en el backend. Ocultar un botón en el widget no protege la operación.

---

### 10. Tickets y Veri*Factu

El ticket personalizado puede mostrar un QR, pero no debe inventar el código ni generarlo únicamente en el navegador.

El proceso correcto sería:

```text
Venta TPV
  ↓
Registro fiscal o factura
  ↓
Respuesta del sistema autorizado
  ↓
QR oficial Veri*Factu
  ↓
Ticket impreso o digital
```

El ticket debe enlazar con el registro fiscal y conservar:

- Número o serie.
- Fecha.
- Importe.
- Identificación fiscal necesaria.
- Referencia de la factura.
- QR devuelto por el proceso fiscal.

La disponibilidad real de la integración Veri*Factu debe confirmarse para el entorno y configuración fiscal de España.

---

## Resumen

La TPV personalizada actúa como interfaz operativa, mientras que Wix y el backend deben ser la fuente de identidad, permisos, ventas, recibos, auditoría y sesiones.

La conciliación correcta exige mantener estas relaciones:

```text
Login Wix
  → Operador autorizado
  → Sesión de caja
  → Venta o movimiento
  → Pago o medio utilizado
  → Informe X/Z
  → Auditoría
  → Documento o recibo nativo
```

El punto más importante es que `operatorId`, `sessionId` y los importes enviados desde el HTML deben validarse siempre en el backend, nunca confiarse únicamente al widget.

He analizado `#htmlTPV.txt`. Ya existen pagos divididos, apertura, entradas/salidas, X, Z e historial. Este parche cubre las ausencias principales del widget:

```diff
--- a/#htmlTPV.txt
+++ b/#htmlTPV.txt
@@
         <div class="operations-grid">
           <button id="cashIn" class="btn">Entrada de efectivo</button>
           <button id="cashOut" class="btn">Salida de efectivo</button>
           <button id="refund" class="btn danger">Devolución</button>
           <button id="cashSummary" class="btn">Resumen de caja</button>
           <button id="audit" class="btn">Historial</button>
+          <button id="exportMovements" class="btn">Exportar movimientos</button>
+          <button id="exportAudit" class="btn">Exportar auditoría</button>
           <button id="printLast" class="btn">Imprimir último ticket</button>
         </div>
@@
           <button class="btn" data-method="TARJETA">Tarjeta</button>
           <button class="btn" data-method="BIZUM">Bizum</button>
+          <button class="btn" data-method="BONO">Bono</button>
+          <button class="btn" data-method="TARJETA_REGALO">Tarjeta regalo</button>
           <button class="btn" data-method="OTROS">Otros</button>
         </div>
@@
       <div class="actions">
```

Añade antes de `</script>`:

```js
/* ---------- Medios de pago ---------- */
const PAYMENT_METHODS = [
  "EFECTIVO",
  "TARJETA",
  "BIZUM",
  "BONO",
  "TARJETA_REGALO",
  "OTROS",
];

function paymentTotals() {
  return state.payments.reduce((result, payment) => {
    result[payment.method] = (result[payment.method] || 0) + payment.amount;
    return result;
  }, {});
}

function renderPaymentSummary() {
  const total = state.items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const applied = state.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const pending = Math.max(0, total - applied);
  const change = Math.max(0, applied - total);

  $("applied").textContent = money(applied);
  $("pending").textContent = money(pending);
  $("change").textContent = money(change);

  const totals = paymentTotals();

  $("paymentList").innerHTML = state.payments.length
    ? state.payments.map((payment, index) => `
        <div class="payment-row">
          <span>${esc(payment.method)}</span>
          <strong>${money(payment.amount)}</strong>
          <button class="btn danger" data-remove-payment="${index}">Quitar</button>
        </div>
      `).join("") +
      `<hr><strong>Desglose:</strong>
       ${Object.entries(totals)
         .map(([method, amount]) => `<div>${esc(method)}: ${money(amount)}</div>`)
         .join("")}`
    : "Sin pagos añadidos.";

  $("paymentList").querySelectorAll("[data-remove-payment]").forEach((button) => {
    button.onclick = () => {
      state.payments.splice(Number(button.dataset.removePayment), 1);
      renderPaymentSummary();
    };
  });
}
```

Sustituye el controlador de `addPayment` por:

```js
$("addPayment").onclick = () => {
  const total = state.items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const applied = state.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const remaining = Math.max(0, total - applied);
  const amount = num($("paymentAmount").value);

  if (!PAYMENT_METHODS.includes(state.paymentMethod)) {
    toast("Selecciona un medio de pago válido.");
    return;
  }

  if (amount <= 0) {
    toast("Introduce un importe válido.");
    return;
  }

  if (state.paymentMethod !== "EFECTIVO" && amount > remaining) {
    toast("Este medio no puede superar el importe pendiente.");
    return;
  }

  if (state.paymentMethod === "EFECTIVO" && amount > remaining) {
    const change = amount - remaining;
    toast(`Pago añadido. Cambio: ${money(change)}`);
  }

  state.payments.push({
    method: state.paymentMethod,
    amount: Math.round(amount * 100) / 100,
    createdAt: new Date().toISOString(),
  });

  $("paymentAmount").value = "";
  renderPaymentSummary();
};
```

Sustituye el envío de la venta para incluir el desglose:

```js
payments: state.payments.map((payment) => ({
  paymentMethod: payment.method,
  amount: payment.amount,
})),
paymentBreakdown: paymentTotals(),
```

Modifica `openCashMovement`:

```js
openModal(
  type === "ENTRADA"
    ? "Entrada de caja"
    : "Salida de caja",
  `
    <input id="movementAmount" class="field"
      type="number" min="0.01" step="0.01" placeholder="Importe">

    <select id="movementMethod" class="field">
      <option value="EFECTIVO">Efectivo</option>
      <option value="TARJETA">Tarjeta</option>
      <option value="BIZUM">Bizum</option>
      <option value="BONO">Bono</option>
      <option value="TARJETA_REGALO">Tarjeta regalo</option>
      <option value="OTROS">Otros</option>
    </select>

    <input id="movementConcept" class="field"
      maxlength="500" placeholder="Concepto obligatorio">
  `,
  async () => {
    const amount = num($("movementAmount").value);
    const method = $("movementMethod").value;
    const reason = $("movementConcept").value.trim();

    if (amount <= 0 || reason.length < 3) {
      throw new Error("Indica importe y concepto válidos.");
    }

    await keyedAction("CASH_" + type, "CASH_MOVEMENT", {
      movementType: type,
      amount,
      paymentMethod: method,
      reason,
      operatorId: state.operatorId,
      sessionId: state.session?.sessionId,
    }, "CASH_MOVEMENT_RES");

    toast(type === "ENTRADA"
      ? "Entrada registrada."
      : "Salida registrada.");
  }
);
```

Añade la exportación de movimientos y auditoría:

```js
async function exportData(operationType, filename) {
  requireOperator();

  const result = await call(operationType, {
    sessionId: state.session?.sessionId,
    operatorId: state.operatorId,
  }, operationType + "_RES");

  const rows = result.items || [];
  if (!rows.length) {
    toast("No hay datos para exportar.");
    return;
  }

  const columns = Object.keys(rows[0]);
  const csv = [
    columns.join(";"),
    ...rows.map((row) =>
      columns.map((column) =>
        `"${String(row[column] ?? "")
          .replaceAll('"', '""')}"`
      ).join(";")
    ),
  ].join("\n");

  const blob = new Blob(["\ufeff" + csv], {
    type: "text/csv;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

$("exportMovements").onclick = () =>
  runOperation(() =>
    exportData("CASH_MOVEMENTS_EXPORT", "movimientos-caja.csv")
  );

$("exportAudit").onclick = () =>
  runOperation(() =>
    exportData("AUDIT_EXPORT", "auditoria-tpv.csv")
  );
```

Incluye también estos campos en el registro de auditoría del controlador:

```js
{
  action: "CASH_MOVEMENTS_EXPORT",
  operatorId,
  sessionId,
  createdAt,
  filters,
  format: "CSV"
}
```

Y para tickets Veri*Factu, el controlador debe devolver el QR oficial generado tras registrar la factura. El widget solo debe mostrarlo, no generarlo artificialmente:

```js
// Fragmento histórico no ejecutable: qrUrlEscaped debe proceder de una respuesta fiscal backend confirmada.\nfunction renderReceiptQr(receipt) {
  if (!receipt?.verifactuQrUrl) return "";

  return `
    <div class="receipt-qr">
      <img
        data-qr-url="URL_DEL_QR_CONFIRMADA_POR_BACKEND"
        alt="Código QR Veri*Factu">
      <small>Verificación Veri*Factu</small>
    </div>
  `;
}
```

En `saveSale`, después de registrar la venta:

```js
state.lastSale = result;

if (result?.receiptHtml) {
  $("paymentList").insertAdjacentHTML(
    "afterend",
    result.receiptHtml
  );
}
```

### Importante

El parche del widget necesita que el controlador Wix/Velo implemente también estos mensajes:

- `CASH_MOVEMENTS_EXPORT`
- `AUDIT_EXPORT`
- `paymentMethod` en `CASH_MOVEMENT`
- `paymentBreakdown` en `SALE_REGISTER`
- `verifactuQrUrl` en la respuesta de venta

Confirma existencia de esos cambios de backend o la interfaz mostrará los controles, pero no podrá guardar ni exportar los datos correctamente.

# Flujos detallados de la TPV personalizada

## 1. Flujo de cobro

### Árbol de proceso

```text
Usuario autenticado
  ↓
Validar rol TPV
  ↓
Seleccionar operador/profesional
  ↓
Comprobar caja abierta
  ↓
Crear ticket
  ↓
Añadir servicios/productos
  ↓
Calcular neto, IVA y total
  ↓
Seleccionar cliente opcional
  ↓
Añadir uno o varios pagos
  ↓
Validar total pagado
  ↓
Registrar venta nativa y libro TPV
  ↓
Generar recibo/ticket
  ↓
Mostrar QR Veri*Factu si está habilitado
  ↓
Imprimir o finalizar
```

### Datos de entrada

```text
actorId
operatorId
profesionalId
sessionId
customerId
lineas[]
  itemId
  concepto
  cantidad
  precioUnitario
  subtotal
  impuesto
pagos[]
  paymentMethod
  amount
```

### Validaciones backend

- Usuario autenticado mediante Wix.
- Usuario autorizado para utilizar la TPV.
- Operador asociado a un profesional válido.
- Sesión de caja abierta.
- Productos o servicios existentes.
- Cantidades y precios válidos.
- IVA recalculado en backend.
- Total recalculado desde las líneas.
- Medios de pago permitidos.
- Suma de pagos igual al total.
- Cambio únicamente cuando exista efectivo.
- Bono o tarjeta regalo válidos, si se utilizan.
- `idempotencyKey` no procesada anteriormente.
- No registrar dos veces la misma venta.

### Pago dividido

Ejemplo:

```text
Total: 80 €

Efectivo:       20 €
Tarjeta:        40 €
Tarjeta regalo: 20 €
Total aplicado: 80 €
```

El backend debe conservar el desglose completo y calcular:

```text
Efectivo del cajón: 20 €
Tarjetas: 40 €
Tarjetas regalo: 20 €
```

### Resultado confirmado

```text
saleId
orderId o referencia nativa
receiptId
sessionId
total
paymentBreakdown
cashImpact
verifactuQrUrl
status
createdAt
```

---

## 2. Flujo de apertura de caja

### Árbol de proceso

```text
Usuario autenticado
  ↓
Solicitar apertura
  ↓
Validar permiso de apertura
  ↓
Comprobar que no existe otra sesión abierta
  ↓
Introducir efectivo inicial
  ↓
Confirmar terminal/caja
  ↓
Crear sesión
  ↓
Registrar auditoría
  ↓
Actualizar estado de la TPV
```

### Datos de entrada

```text
actorId
operatorId
terminalId
openingCash
openingBreakdown
concept
```

`openingBreakdown` puede contener:

```text
billetes de 5, 10, 20, 50 €
monedas de 0,01 a 2 €
```

### Validaciones backend

- Usuario autenticado.
- Permiso de apertura.
- Operador autorizado.
- Importe no negativo.
- Desglose coherente con el importe total.
- No existe otra sesión abierta para la caja o terminal.
- Crear identificador único de sesión.
- Guardar fecha y hora del servidor.
- Registrar quién abrió la caja.
- Aplicar idempotencia para evitar doble apertura.

### Registro creado

```text
sessionId
terminalId
status: OPEN
openedByActorId
openedByOperatorId
openingCash
openingBreakdown
openedAt
```

### Resultado en frontend

```text
Caja abierta
Sesión: ...
Efectivo inicial: ... €
Operador: ...
Hora: ...
```

El frontend debe leer el estado confirmado por backend y no marcar la caja como abierta únicamente porque el usuario pulsó el botón.

---

## 3. Flujo de operaciones durante la sesión

```text
Sesión abierta
  ├── Cobro
  ├── Entrada de efectivo
  ├── Salida de efectivo
  ├── Devolución
  ├── Consulta Ticket X
  ├── Impresión
  └── Consulta de movimientos
```

### Entrada o salida

Cada movimiento debe incluir:

```text
movementId
sessionId
actorId
operatorId
movementType
paymentMethod
amount
reason
createdAt
```

Para calcular el efectivo físico solo se consideran:

```text
Cobros en efectivo
+ Entradas en efectivo
- Salidas en efectivo
- Devoluciones en efectivo
- Cambio entregado
```

Los pagos con tarjeta, Bizum, bonos o tarjetas regalo no aumentan el cajón físico.

---

## 4. Flujo de Ticket X

El Ticket X es una consulta parcial, no un cierre.

### Proceso

```text
Solicitar Ticket X
  ↓
Validar permiso
  ↓
Leer ventas y movimientos de la sesión
  ↓
Agrupar por medio de pago
  ↓
Calcular efectivo esperado
  ↓
Generar informe
  ↓
Registrar consulta en auditoría
  ↓
Mostrar o imprimir
```

### Resultado

```text
reportId
sessionId
salesCount
refundsTotal
cashEntries
cashExits
totalsByMethod
expectedCash
generatedAt
generatedBy
```

No debe:

- Cerrar la caja.
- Bloquear cobros.
- Modificar movimientos.
- Crear una nueva sesión.

---

## 5. Flujo de cierre de caja

### Árbol de proceso

```text
Usuario autenticado
  ↓
Solicitar Cierre Z
  ↓
Validar permiso de cierre
  ↓
Comprobar sesión abierta
  ↓
Bloquear nuevas operaciones
  ↓
Calcular totales esperados
  ↓
Introducir efectivo contado
  ↓
Comparar esperado y contado
  ↓
Solicitar motivo si hay diferencia
  ↓
Crear informe Z
  ↓
Cerrar sesión
  ↓
Registrar auditoría
  ↓
Mostrar o imprimir cierre
```

### Datos de entrada

```text
sessionId
actorId
operatorId
countedCash
countedBreakdown
differenceReason
```

### Cálculos backend

```text
Efectivo esperado =
  efectivo inicial
+ cobros en efectivo
+ entradas en efectivo
- salidas en efectivo
- devoluciones en efectivo
- cambio entregado
```

```text
Diferencia =
  efectivo contado - efectivo esperado
```

### Validaciones

- Usuario autenticado.
- Permiso específico para cerrar.
- Sesión abierta.
- No existe cierre previo.
- Efectivo contado válido.
- Desglose coherente con el total contado.
- Motivo obligatorio cuando la diferencia no es cero.
- Bloqueo de nuevas operaciones durante el cierre.
- Cierre idempotente.
- Fecha y hora del servidor.
- Conservación de todos los registros históricos.

### Resultado confirmado

```text
closingId
sessionId
status: CLOSED
expectedCash
countedCash
difference
totalsByMethod
closedByActorId
closedAt
reportUrl o contenido imprimible
```

---

## 6. Conciliación con Wix

| Elemento TPV | Recurso nativo o backend |
|---|---|
| Usuario | Login/Members y permisos backend |
| Operador | Personal/profesional autorizado |
| Servicio | Wix Bookings |
| Producto | Wix Stores Catalog V3 |
| Cliente | Wix Contacts |
| Pago | Wix Payments o registro autorizado |
| Tarjeta regalo | Wix Gift Cards |
| Recibo/factura | Wix Receipts o Wix Invoices V1 |
| Sesión de caja | Colección privada TPV |
| Movimientos | Libro mayor TPV append-only |
| Ticket X/Z | Informes TPV persistidos |
| Auditoría | Colección privada de auditoría |
| QR fiscal | Servicio fiscal autorizado, cuando esté habilitado |

---

## 7. Estados operativos

```text
CAJA_CERRADA
  ↓
APERTURA_PENDIENTE
  ↓
CAJA_ABIERTA
  ↓
CIERRE_EN_CURSO
  ↓
CAJA_CERRADA
```

Estados de una venta:

```text
BORRADOR
  ↓
PAGO_PARCIAL
  ↓
PAGO_COMPLETO
  ↓
REGISTRADA
  ↓
RECIBO_GENERADO
  ↓
IMPRIMIDA
```

Si falla una operación:

```text
ERROR_REINTENTABLE
ERROR_RECHAZADA
PENDIENTE_CONCILIACION
```

Nunca debe mostrarse “cobro completado” si el backend no ha confirmado la venta, el pago y su referencia correspondiente.

# Especificación API Velo para TPV

## 1. Arquitectura

```text
HTML #htmlTPV
   ⇄ postMessage
Código de página Velo
   ⇄ webMethod
Backend .web.js
   ⇄ Wix CMS + Bookings + Stores V3 + Contacts + Gift Cards + Payments/Invoices
```

El frontend inicia operaciones, pero el backend autentica, autoriza, recalcula y persiste.

---

## 2. Sobre de transporte

### Solicitud HTML → Velo

```js
{
  version: 1,
  type: "SALE_REGISTER",
  requestId: "uuid",
  nonce: "handshake-nonce",
  payload: {}
}
```

### Respuesta Velo → HTML

```js
{
  version: 1,
  type: "SALE_REGISTER_RES",
  requestId: "uuid",
  ok: true,
  payload: {},
  error: null
}
```

### Error

```js
{
  version: 1,
  type: "ERROR",
  requestId: "uuid",
  ok: false,
  error: {
    code: "SESSION_NOT_OPEN",
    message: "La caja no está abierta.",
    retryable: false
  }
}
```

---

## 3. Identidad y contexto

### `MM_READY`

El widget solicita iniciar el puente.

```js
{
  version: 1,
  type: "MM_READY",
  requestId: "uuid",
  nonce: "uuid",
  payload: {
    widget: "htmlTPV"
  }
}
```

### `MM_CONTEXT`

Respuesta del backend o página Velo.

```js
{
  siteId: "string",
  actorId: "string",
  roles: ["TPV_OPERATOR"],
  permissions: [
    "SALE_CREATE",
    "CASH_OPEN",
    "CASH_MOVEMENT",
    "REPORT_X",
    "CASH_CLOSE"
  ],
  timezone: "Europe/Madrid",
  currency: "EUR",
  taxIncluded: true,
  taxRate: 0.21,
  protocolVersion: 1
}
```

`actorId` debe proceder de la identidad autenticada, nunca del HTML.

---

# 4. Esquemas comunes

## Identidad operativa

```js
{
  actorId: "string",
  operatorId: "string",
  profesionalId: "string|null"
}
```

## Referencia de operación

```js
{
  requestId: "string",
  idempotencyKey: "string",
  traceId: "string"
}
```

## Medio de pago

```js
{
  paymentId: "string",
  paymentMethod: "EFECTIVO",
  amount: 25.50,
  status: "CONFIRMED",
  providerReference: "string|null"
}
```

Valores permitidos:

```text
EFECTIVO
TARJETA
BIZUM
BONO
TARJETA_REGALO
OTROS
```

Las tarjetas incluyen contactless, Apple Pay y Google Pay cuando el proveedor las procesa como tarjeta.

## Línea de ticket

```js
{
  itemId: "string",
  itemType: "SERVICE|PRODUCT",
  name: "Corte",
  quantity: 1,
  unitPrice: 25.00,
  taxRate: 0.21,
  netAmount: 20.66,
  taxAmount: 4.34,
  totalAmount: 25.00,
  profesionalId: "string|null"
}
```

## Desglose de pagos

```js
{
  EFECTIVO: 20.00,
  TARJETA: 30.00,
  BIZUM: 0,
  BONO: 0,
  TARJETA_REGALO: 10.00,
  OTROS: 0
}
```

---

# 5. Métodos backend `.web.js`

Ejemplo de estructura:

```js
import { Permissions, webMethod } from "wix-web-module";

export const getTpvContext = webMethod(
  Permissions.SiteMember,
  async () => {}
);
```

Las operaciones deben verificar permisos internamente aunque el método tenga una protección inicial.

---

## `getTpvContext`

### Entrada

```js
{}
```

### Salida

```js
{
  actorId,
  roles,
  permissions,
  timezone: "Europe/Madrid",
  currency: "EUR",
  taxIncluded: true,
  taxRate: 0.21,
  session: {
    sessionId,
    status: "OPEN|CLOSED",
    openedAt,
    operatorId
  }
}
```

---

## `listTpvCatalog`

Consulta servicios y productos nativos.

### Entrada

```js
{
  type: "ALL|SERVICES|PRODUCTS",
  search: "",
  limit: 100,
  cursor: null
}
```

### Salida

```js
{
  items: [
    {
      itemId,
      itemType,
      name,
      price,
      taxRate,
      currency: "EUR",
      available: true,
      source: "BOOKINGS|STORES"
    }
  ],
  nextCursor: null
}
```

---

## `listTpvOperators`

### Entrada

```js
{
  activeOnly: true
}
```

### Salida

```js
{
  items: [
    {
      operatorId,
      profesionalId,
      displayName,
      active: true,
      allowed: true
    }
  ]
}
```

---

# 6. Apertura de caja

## `openCashSession`

### Entrada

```js
{
  terminalId: "TPV-01",
  operatorId: "string",
  openingCash: 150.00,
  openingBreakdown: {
    "0.01": 0,
    "0.02": 0,
    "0.05": 0,
    "0.10": 0,
    "0.20": 0,
    "0.50": 0,
    "1": 10,
    "2": 10,
    "5": 10,
    "10": 5,
    "20": 2,
    "50": 0
  },
  concept: "Apertura de caja"
}
```

### Validaciones

- Usuario autenticado.
- Permiso `CASH_OPEN`.
- No existe otra sesión abierta para el terminal.
- Importe no negativo.
- El desglose coincide con `openingCash`.
- El operador está autorizado.
- Idempotencia.

### Salida

```js
{
  sessionId,
  terminalId,
  status: "OPEN",
  openingCash,
  openingBreakdown,
  openedByActorId,
  openedByOperatorId,
  openedAt
}
```

---

# 7. Cobro

## `registerSale`

### Entrada

```js
{
  sessionId: "string",
  operatorId: "string",
  profesionalId: "string|null",
  customerId: "string|null",
  lines: [
    {
      itemId: "string",
      itemType: "SERVICE",
      quantity: 1
    }
  ],
  payments: [
    {
      paymentMethod: "EFECTIVO",
      amount: 20
    },
    {
      paymentMethod: "TARJETA",
      amount: 15
    }
  ],
  idempotencyKey: "SALE:uuid"
}
```

El backend obtiene precios, impuestos y nombres desde los recursos autorizados. No debe aceptar como definitivos los importes calculados por el navegador.

### Validaciones

- Sesión abierta.
- Permiso `SALE_CREATE`.
- Líneas existentes.
- Cantidades positivas.
- Precios e impuestos recalculados.
- Pagos válidos.
- Total pagado igual al total.
- Cambio solo en efectivo.
- Bono o tarjeta regalo disponibles.
- No existe otra venta con la misma idempotencia.

### Salida

```js
{
  saleId,
  sessionId,
  total,
  taxes,
  netTotal,
  payments,
  paymentBreakdown,
  cashImpact,
  nativeReferences: {
    orderId: null,
    receiptId: "string|null",
    invoiceId: "string|null"
  },
  verifactuQrUrl: null,
  status: "CONFIRMED",
  createdAt
}
```

---

# 8. Movimientos de caja

## `recordCashMovement`

### Entrada

```js
{
  sessionId: "string",
  operatorId: "string",
  movementType: "ENTRADA|SALIDA",
  paymentMethod: "EFECTIVO|TARJETA|BIZUM|BONO|TARJETA_REGALO|OTROS",
  amount: 25.00,
  reason: "Cambio inicial",
  idempotencyKey: "CASH_MOVEMENT:uuid"
}
```

### Validaciones

- Sesión abierta.
- Permiso `CASH_MOVEMENT`.
- Importe positivo.
- Motivo obligatorio.
- Salida no superior al saldo permitido.
- Solo los movimientos en efectivo afectan al cajón físico.

### Salida

```js
{
  movementId,
  sessionId,
  movementType,
  paymentMethod,
  amount,
  reason,
  expectedCashAfter,
  createdByActorId,
  createdAt,
  status: "CONFIRMED"
}
```

---

# 9. Ticket X

## `getTicketX`

### Entrada

```js
{
  sessionId: "string"
}
```

### Proceso

- Consulta de solo lectura.
- Agrupa ventas, devoluciones y movimientos.
- No cierra ni bloquea la caja.
- Registra la consulta en auditoría.

### Salida

```js
{
  reportId,
  reportType: "TICKET_X",
  sessionId,
  salesCount,
  refundsTotal,
  movementsTotal,
  totalsByMethod,
  expectedCash,
  generatedByActorId,
  generatedAt
}
```

---

# 10. Cierre Z

## `closeCashSession`

### Entrada

```js
{
  sessionId: "string",
  operatorId: "string",
  countedCash: 425.00,
  countedBreakdown: {
    "0.50": 4,
    "1": 10,
    "2": 20,
    "5": 20,
    "10": 20,
    "20": 10
  },
  differenceReason: "",
  idempotencyKey: "CASH_CLOSE:uuid"
}
```

### Validaciones

- Permiso `CASH_CLOSE`.
- Sesión abierta.
- No existe cierre previo.
- Bloqueo de nuevas operaciones.
- Desglose coherente.
- Motivo obligatorio si existe diferencia.
- Cálculo realizado en backend.
- Idempotencia.

### Cálculo

```text
expectedCash =
  openingCash
+ cashSales
+ cashEntries
- cashExits
- cashRefunds
- cashChange
```

```text
difference = countedCash - expectedCash
```

### Salida

```js
{
  closingId,
  reportType: "CIERRE_Z",
  sessionId,
  status: "CLOSED",
  totalsByMethod,
  expectedCash,
  countedCash,
  difference,
  closedByActorId,
  closedAt,
  printableReport: {
    reportId,
    contentUrl: null
  }
}
```

---

# 11. Historial y auditoría

## `listCashMovements`

### Entrada

```js
{
  sessionId: "string|null",
  dateFrom: "ISO date",
  dateTo: "ISO date",
  movementType: "ALL|ENTRADA|SALIDA",
  paymentMethod: "ALL|EFECTIVO|TARJETA|BIZUM|OTROS",
  cursor: null,
  limit: 100
}
```

### Salida

```js
{
  items: [
    {
      movementId,
      sessionId,
      movementType,
      paymentMethod,
      amount,
      reason,
      operatorId,
      createdAt
    }
  ],
  totalCount,
  nextCursor
}
```

## `listAuditEvents`

### Salida

```js
{
  items: [
    {
      auditId,
      actorId,
      operatorId,
      action,
      entityType,
      entityId,
      result: "SUCCESS|REJECTED|ERROR",
      filters,
      format,
      createdAt
    }
  ],
  nextCursor
}
```

Las consultas de historial y auditoría deben generar su propio evento auditable.

---

# 12. Exportaciones

## `exportCashMovements`

### Entrada

```js
{
  filters: {
    sessionId: null,
    dateFrom: "ISO date",
    dateTo: "ISO date",
    paymentMethod: "ALL"
  },
  format: "CSV|XLSX"
}
```

### Salida

```js
{
  exportId,
  format,
  fileUrl,
  rowCount,
  generatedAt
}
```

## `exportAuditEvents`

Misma estructura, con permiso independiente:

```text
AUDIT_EXPORT
```

Cada exportación debe:

1. Validar permiso.
2. Generar los datos desde backend.
3. Registrar filtros y formato.
4. Guardar evento de auditoría.
5. Devolver una referencia al archivo.

---

# 13. Recibos e impresión

## `getReceipt`

### Entrada

```js
{
  saleId: "string"
}
```

### Salida

```js
{
  receiptId,
  number,
  series,
  saleId,
  total,
  lines,
  paymentBreakdown,
  verifactuQrUrl: null,
  printableHtml: "string",
  status: "CONFIRMED"
}
```

El QR Veri*Factu solo debe mostrarse si procede de un proceso fiscal autorizado. Durante pruebas puede devolverse `null` y mostrarse una advertencia no bloqueante.

---

# 14. Permisos mínimos

```text
TPV_ACCESS
CATALOG_READ
SALE_CREATE
SALE_REFUND
CASH_OPEN
CASH_MOVEMENT
REPORT_X
REPORT_X_PRINT
CASH_CLOSE
HISTORY_READ
MOVEMENTS_EXPORT
AUDIT_READ
AUDIT_EXPORT
RECEIPT_PRINT
```

El backend debe validar los permisos en cada método. Ocultar botones en el HTML no constituye autorización.

---

# 15. Persistencia mínima

Colecciones privadas recomendadas:

```text
TpvCashSessions
TpvSales
TpvPayments
TpvCashMovements
TpvReports
TpvAuditEvents
TpvExports
```

Los libros de ventas, caja y auditoría deben ser append-only. Las correcciones deben registrarse como eventos rectificativos y no mediante modificación o borrado del registro original.

---

# 16. Mapa de conciliación

```text
actorId
  → usuario autenticado Wix

operatorId
  → operador seleccionado y autorizado

profesionalId
  → profesional de Bookings

itemId
  → servicio/producto nativo

customerId
  → contacto Wix

saleId
  → venta TPV

orderId / receiptId / invoiceId
  → documento nativo Wix

sessionId
  → sesión de caja personalizada

paymentId
  → medio e importe confirmado

reportId
  → Ticket X o Cierre Z

auditId
  → trazabilidad de la operación
```

La regla central es: **el frontend solicita; Velo autoriza; el backend recalcula y persiste; Wix aporta los recursos nativos; la respuesta confirmada actualiza la interfaz.**


# Esquema de cableado de funciones y procesos TPV

## 1. Arquitectura general

```text
┌──────────────────────────────┐
│ Wix Classic Editor            │
│ Página TPV + HTML #htmlTPV   │
└──────────────┬───────────────┘
               │ postMessage
               ▼
┌──────────────────────────────┐
│ Código Velo de página        │
│ Router, sesión y respuestas  │
└──────────────┬───────────────┘
               │ webMethod
               ▼
┌──────────────────────────────┐
│ Backend Velo .web.js         │
│ Auth · permisos · validación │
│ transacciones · auditoría   │
└──────┬────────┬────────┬─────┘
       │        │        │
       ▼        ▼        ▼
┌──────────┐ ┌──────────┐ ┌──────────────┐
│ Wix CMS  │ │ Wix APIs │ │ Apps nativas │
│ TPV      │ │ negocio  │ │ Bookings etc.│
└──────────┘ └──────────┘ └──────────────┘
```

En el sitio activo están disponibles **Bookings, Stores Catalog V3, Gift Cards, Invoices V1, Wix Payments, Contacts/Members y Forms & Payments**.

---

# 2. Cableado de inicialización

```text
HTML
  └─ MM_READY
       └─ Velo valida origen y nonce
            └─ backend obtiene usuario Wix
                 └─ obtiene roles/permisos
                      └─ consulta sesión TPV
                           └─ MM_CONTEXT
```

### Mensajes

```text
MM_READY
MM_CONTEXT
SESSION_GET
SESSION_STATE
CATALOG_LIST
STAFF_LIST
CONNECTION_STATE
```

### Datos entregados

```js
{
  actorId,
  permissions,
  timezone: "Europe/Madrid",
  currency: "EUR",
  taxIncluded: true,
  taxRate: 0.21,
  session: {
    sessionId,
    status,
    operatorId
  }
}
```

---

# 3. Cableado de identidad y permisos

```text
Login Wix
  ↓
actorId real
  ↓
roles de colaborador/miembro
  ↓
permisos TPV
  ↓
operador seleccionado
  ↓
sesión de caja
```

## Separación de identificadores

```text
actorId       Usuario real autenticado en Wix
operatorId    Persona que opera la TPV
profesionalId Profesional que realiza el servicio
sessionId     Sesión de caja
```

El frontend puede enviar `operatorId`, pero el backend debe comprobar que ese operador está autorizado para el `actorId`.

---

# 4. Cableado de catálogo

```text
CATALOG_LIST
  ├─ Wix Bookings → servicios
  ├─ Wix Stores V3 → productos
  └─ Wix Gift Cards → tarjetas regalo
        ↓
     catálogo unificado TPV
        ↓
     ticket personalizado
```

### El catálogo debe conservar

```text
itemId nativo
itemType
nombre
precio
impuesto
disponibilidad
staff/profesional asociado
origen: BOOKINGS | STORES | GIFTCARDS
```

El HTML no debe ser la fuente definitiva de precios o impuestos.

---

# 5. Cableado de apertura de caja

```text
OPEN_CASH
  ↓
validar login
  ↓
validar CASH_OPEN
  ↓
comprobar que no hay sesión abierta
  ↓
validar importe y desglose
  ↓
crear TpvCashSessions
  ↓
crear TpvAuditEvents
  ↓
SESSION_STATE
```

### Persistencia

```text
TpvCashSessions
├─ sessionId
├─ terminalId
├─ actorId
├─ operatorId
├─ openingCash
├─ openingBreakdown
├─ status: OPEN
└─ openedAt
```

---

# 6. Cableado de cobro

```text
Selección de servicio/producto
  ↓
ticket local
  ↓
cliente opcional
  ↓
recalcular líneas en backend
  ↓
añadir uno o varios pagos
  ↓
validar total
  ↓
registrar venta
  ├─ Wix Bookings, si es servicio/reserva
  ├─ Wix Stores, si es producto
  ├─ Wix Contacts, si hay cliente
  ├─ Wix Payments, si el pago pasa por Wix
  ├─ Wix Gift Cards, si se usa tarjeta regalo
  └─ CMS TPV, para trazabilidad de caja
        ↓
      recibo/factura
        ↓
      ticket y QR fiscal si procede
```

## Mensajes

```text
SALE_DRAFT
PAYMENT_ADD
SALE_REGISTER
SALE_REGISTER_RES
RECEIPT_GET
RECEIPT_PRINT
```

## Pago dividido

```text
Total: 80 €

EFECTIVO:       20 €
TARJETA:        40 €
TARJETA_REGALO: 20 €
```

### Regla de conciliación

```text
totalPagos = totalVenta
```

El efectivo esperado solo recibe los 20 € en efectivo. Tarjeta, Bizum, bonos y tarjeta regalo se acumulan en sus grupos propios.

---

# 7. Cableado de entradas y salidas

```text
CASH_MOVEMENT
  ↓
validar sesión abierta
  ↓
validar permiso
  ↓
validar importe, medio y motivo
  ↓
crear TpvCashMovements
  ↓
actualizar cálculo derivado de caja
  ↓
crear auditoría
  ↓
CASH_MOVEMENT_RES
```

### Campos

```text
movementType: ENTRADA | SALIDA
paymentMethod
amount
reason
sessionId
actorId
operatorId
createdAt
```

### Impacto físico

```text
paymentMethod = EFECTIVO
  → afecta al cajón

paymentMethod ≠ EFECTIVO
  → no aumenta ni reduce efectivo físico
```

---

# 8. Cableado de devoluciones

```text
REFUND_REQUEST
  ↓
buscar venta original
  ↓
comprobar importe pendiente de devolución
  ↓
validar permiso
  ↓
registrar devolución nativa si aplica
  ↓
crear movimiento rectificativo
  ↓
actualizar totales por medio
  ↓
auditoría
```

No se deben editar ni borrar los registros originales. La devolución se registra como evento relacionado con `saleId`.

---

# 9. Cableado de Ticket X

```text
TICKET_X
  ↓
validar permiso REPORT_X
  ↓
leer ventas confirmadas
  ↓
leer entradas y salidas
  ↓
leer devoluciones
  ↓
agrupar por medio
  ↓
calcular efectivo esperado
  ↓
crear TpvReports
  ↓
auditar consulta
  ↓
mostrar/imprimir
```

Ticket X:

- No cierra caja.
- No bloquea cobros.
- No modifica el libro mayor.
- Puede consultarse varias veces.

---

# 10. Cableado de cierre Z

```text
TICKET_Z
  ↓
validar permiso CASH_CLOSE
  ↓
bloquear nuevas operaciones
  ↓
leer toda la sesión
  ↓
calcular totales por medio
  ↓
calcular efectivo esperado
  ↓
recibir efectivo contado
  ↓
calcular diferencia
  ↓
exigir motivo si hay diferencia
  ↓
crear TpvReports
  ↓
marcar TpvCashSessions como CLOSED
  ↓
auditar cierre
  ↓
generar informe imprimible
```

### Fórmula

```text
efectivoEsperado =
  apertura
+ cobrosEfectivo
+ entradasEfectivo
- salidasEfectivo
- devolucionesEfectivo
- cambioEntregado
```

```text
diferencia =
  efectivoContado - efectivoEsperado
```

---

# 11. Cableado de consultas

```text
HISTORY_LIST
  ↓
validar HISTORY_READ
  ↓
aplicar filtros autorizados
  ↓
leer CMS privado
  ↓
devolver movimientos
  ↓
auditar consulta
```

```text
AUDIT_LIST
  ↓
validar AUDIT_READ
  ↓
leer TpvAuditEvents
  ↓
devolver actividad
  ↓
auditar la consulta
```

---

# 12. Cableado de exportaciones

```text
MOVEMENTS_EXPORT
  ↓
validar MOVEMENTS_EXPORT
  ↓
consultar datos backend
  ↓
generar CSV/XLSX
  ↓
guardar archivo en Media Manager
  ↓
crear TpvExports
  ↓
auditar exportación
  ↓
devolver fileUrl
```

```text
AUDIT_EXPORT
  ↓
validar AUDIT_EXPORT
  ↓
consultar auditoría autorizada
  ↓
generar CSV/XLSX
  ↓
auditar exportación
  ↓
devolver fileUrl
```

El archivo no debe construirse a partir de datos visibles únicamente en el navegador.

---

# 13. Cableado de tickets y fiscalidad

```text
SALE_REGISTER
  ↓
venta confirmada
  ↓
recibo/factura nativo
  ↓
proceso fiscal autorizado
  ↓
verifactuQrUrl
  ↓
ticket personalizado
  ↓
impresión
```

Durante QA:

```text
fiscalEnabled = false
verifactuQrUrl = null
advertencia no bloqueante
```

El HTML nunca debe fabricar un QR Veri*Factu.

---

# 14. Cableado de auditoría

Todas estas acciones deben crear `TpvAuditEvents`:

```text
LOGIN_VALIDATED
OPERATOR_SELECTED
CASH_SESSION_OPENED
SALE_CREATED
PAYMENT_ADDED
SALE_COMPLETED
CASH_IN_RECORDED
CASH_OUT_RECORDED
REFUND_COMPLETED
X_REPORT_VIEWED
X_REPORT_PRINTED
Z_CLOSING_COMPLETED
HISTORY_VIEWED
MOVEMENTS_EXPORTED
AUDIT_EXPORTED
RECEIPT_PRINTED
OPERATION_REJECTED
```

### Registro mínimo

```js
{
  auditId,
  actorId,
  operatorId,
  sessionId,
  action,
  entityType,
  entityId,
  result,
  requestId,
  traceId,
  createdAt
}
```

---

# 15. Cableado de errores y reintentos

```text
Frontend envía requestId + idempotencyKey
  ↓
Backend procesa
  ├─ éxito → respuesta confirmada
  ├─ error reintentable → retry permitido
  ├─ duplicado → devolver resultado original
  └─ rechazo → registrar auditoría
```

Errores normalizados:

```text
AUTH_REQUIRED
PERMISSION_DENIED
SESSION_NOT_OPEN
SESSION_ALREADY_OPEN
SESSION_ALREADY_CLOSED
INVALID_TOTAL
INVALID_PAYMENT
DUPLICATE_REQUEST
INVALID_OPERATOR
FISCAL_NOT_AVAILABLE
NATIVE_RESOURCE_NOT_FOUND
```

---

# 16. Cableado de datos

```text
Wix nativo
  ├─ Bookings
  ├─ Stores Catalog V3
  ├─ Contacts
  ├─ Gift Cards
  ├─ Payments
  └─ Invoices V1
          ↓
Backend Velo
  ├─ valida
  ├─ concilia
  ├─ persiste
  └─ audita
          ↓
CMS privado TPV
  ├─ TpvCashSessions
  ├─ TpvSales
  ├─ TpvPayments
  ├─ TpvCashMovements
  ├─ TpvReports
  ├─ TpvAuditEvents
  └─ TpvExports
          ↓
HTML #htmlTPV
```

## Principio final

```text
HTML:
interfaz y captura.

Velo de página:
transporte y actualización visual.

Backend:
identidad, permisos, cálculos, persistencia y conciliación.

Apps nativas:
fuente oficial de productos, servicios, clientes, pagos y documentos.

CMS TPV:
libro mayor operativo, sesiones, caja, informes y auditoría.
```


A continuación tienes un **puente mínimo y conciliable** para `#htmlTPV`, preparado para Wix Classic + Velo. Debes adaptar únicamente los nombres de las colecciones CMS actuales y las consultas nativas que ya utilice el repositorio.

## 1. Contrato de mensajes

### HTML → página Velo

```js
{
  version: 1,
  type: "SALE_REGISTER",
  requestId: "uuid",
  nonce: "handshake-nonce",
  payload: {}
}
```

### Página Velo → HTML

```js
{
  version: 1,
  type: "SALE_REGISTER_RES",
  requestId: "uuid",
  ok: true,
  payload: {}
}
```

---

## 2. Código del puente de página Velo

En la página que contiene el componente HTML:

```js
// Public page code
import { getTpvContext } from "backend/tpv.web";
import {
  listCatalog,
  listOperators,
  getCashSession,
  openCashSession,
  registerSale,
  recordCashMovement,
  getTicketX,
  closeCashSession,
  listCashMovements,
  listAuditEvents,
  exportCashMovements,
  exportAuditEvents
} from "backend/tpv.web";

const HTML_ID = "#htmlTPV";
const PROTOCOL_VERSION = 1;

let handshakeNonce = null;

$w.onReady(async () => {
  $w(HTML_ID).onMessage(async (event) => {
    const message = event.data || {};

    try {
      validateMessage(message);

      const result = await routeMessage(message);

      sendResponse(
        message,
        `${message.type}_RES`,
        result
      );
    } catch (error) {
      sendError(message, error);
    }
  });
});

function validateMessage(message) {
  if (!message || typeof message !== "object") {
    throw codedError("INVALID_MESSAGE", "Mensaje inválido.");
  }

  if (message.version !== PROTOCOL_VERSION) {
    throw codedError("UNSUPPORTED_VERSION", "Versión no compatible.");
  }

  if (!message.type || !message.requestId) {
    throw codedError("INVALID_ENVELOPE", "Faltan datos del mensaje.");
  }

  if (message.type !== "MM_READY" && !handshakeNonce) {
    throw codedError("HANDSHAKE_REQUIRED", "El puente no está inicializado.");
  }

  if (
    message.type !== "MM_READY" &&
    message.nonce !== handshakeNonce
  ) {
    throw codedError("INVALID_NONCE", "Nonce no válido.");
  }
}

async function routeMessage(message) {
  const payload = message.payload || {};

  switch (message.type) {
    case "MM_READY":
      handshakeNonce = message.nonce;

      return {
        protocolVersion: PROTOCOL_VERSION,
        nonce: handshakeNonce,
        context: await getTpvContext()
      };

    case "CATALOG_LIST":
      return listCatalog(payload);

    case "STAFF_LIST":
      return listOperators(payload);

    case "SESSION_GET":
      return getCashSession();

    case "SESSION_OPEN":
      return openCashSession(payload);

    case "SALE_REGISTER":
      return registerSale(payload);

    case "CASH_MOVEMENT":
      return recordCashMovement(payload);

    case "TICKET_X":
      return getTicketX(payload);

    case "TICKET_Z":
      return closeCashSession(payload);

    case "CASH_MOVEMENTS_LIST":
      return listCashMovements(payload);

    case "AUDIT_LIST":
      return listAuditEvents(payload);

    case "CASH_MOVEMENTS_EXPORT":
      return exportCashMovements(payload);

    case "AUDIT_EXPORT":
      return exportAuditEvents(payload);

    default:
      throw codedError(
        "UNKNOWN_MESSAGE",
        `Mensaje no soportado: ${message.type}`
      );
  }
}

function sendResponse(message, type, payload) {
  $w(HTML_ID).postMessage({
    version: PROTOCOL_VERSION,
    type,
    requestId: message.requestId,
    nonce: handshakeNonce,
    ok: true,
    payload
  });
}

function sendError(message, error) {
  $w(HTML_ID).postMessage({
    version: PROTOCOL_VERSION,
    type: "ERROR",
    requestId: message.requestId,
    nonce: handshakeNonce,
    ok: false,
    error: {
      code: error.code || "TPV_ERROR",
      message: error.message || "Error de TPV.",
      retryable: Boolean(error.retryable)
    }
  });
}

function codedError(code, message, retryable = false) {
  const error = new Error(message);
  error.code = code;
  error.retryable = retryable;
  return error;
}
```

---

## 3. Cliente de puente dentro de `#htmlTPV`

Sustituye la función `call()` actual por esta versión:

```js
const PROTOCOL_VERSION = 1;
let bridgeNonce = null;

function call(type, payload = {}, responseType = `${type}_RES`) {
  return new Promise((resolve, reject) => {
    const requestId = crypto.randomUUID();

    const timeout = setTimeout(() => {
      window.removeEventListener("message", handler);
      reject(new Error("TPV_TIMEOUT"));
    }, 15000);

    function handler(event) {
      const data = event.data || {};

      if (
        data.requestId !== requestId ||
        data.type !== responseType
      ) {
        return;
      }

      clearTimeout(timeout);
      window.removeEventListener("message", handler);

      if (!data.ok) {
        const error = new Error(
          data.error?.message || "Error de TPV."
        );

        error.code = data.error?.code || "TPV_ERROR";
        error.retryable = Boolean(data.error?.retryable);

        reject(error);
        return;
      }

      resolve(data.payload);
    }

    window.addEventListener("message", handler);

    window.parent.postMessage({
      version: PROTOCOL_VERSION,
      type,
      requestId,
      nonce: bridgeNonce,
      payload
    }, "*");
  });
}

async function initBridge() {
  const nonce = crypto.randomUUID();

  const context = await new Promise((resolve, reject) => {
    const requestId = crypto.randomUUID();

    const timeout = setTimeout(() => {
      window.removeEventListener("message", handler);
      reject(new Error("TPV_HANDSHAKE_TIMEOUT"));
    }, 15000);

    function handler(event) {
      const data = event.data || {};

      if (
        data.type !== "MM_READY_RES" ||
        data.requestId !== requestId
      ) {
        return;
      }

      clearTimeout(timeout);
      window.removeEventListener("message", handler);

      if (!data.ok) {
        reject(new Error(data.error?.message || "Handshake rechazado."));
        return;
      }

      resolve(data.payload);
    }

    window.addEventListener("message", handler);

    window.parent.postMessage({
      version: PROTOCOL_VERSION,
      type: "MM_READY",
      requestId,
      nonce,
      payload: {
        widget: "htmlTPV"
      }
    }, "*");
  });

  bridgeNonce = context.nonce;
  window.dispatchEvent(new CustomEvent("tpv-context", {
    detail: context.context
  }));

  return context.context;
}
```

Al final de la inicialización:

```js
initBridge()
  .then(() => {
    console.info("TPV_BRIDGE_READY");
  })
  .catch((error) => {
    console.error("TPV_BRIDGE_ERROR", error);
  });
```

---

## 4. Backend Velo y conciliación CMS

Crea `backend/tpv.web.js`.

> Sustituye los nombres de colección por los usados actualmente en el repositorio.

```js
import { webMethod, Permissions } from "wix-web-module";
import wixData from "wix-data";
import { currentUser } from "wix-users-backend";

const COLLECTIONS = {
  sessions: "TpvCashSessions",
  sales: "TpvSales",
  payments: "TpvPayments",
  movements: "TpvCashMovements",
  reports: "TpvReports",
  audit: "TpvAuditEvents"
};

const METHODS = [
  "EFECTIVO",
  "TARJETA",
  "BIZUM",
  "BONO",
  "TARJETA_REGALO",
  "OTROS"
];

const ROLES = {
  SALE_CREATE: "TPV_SALE_CREATE",
  CASH_OPEN: "TPV_CASH_OPEN",
  CASH_MOVEMENT: "TPV_CASH_MOVEMENT",
  REPORT_X: "TPV_REPORT_X",
  CASH_CLOSE: "TPV_CASH_CLOSE",
  HISTORY_READ: "TPV_HISTORY_READ",
  EXPORT: "TPV_EXPORT"
};

export const getTpvContext = webMethod(
  Permissions.SiteMember,
  async () => {
    const actorId = currentUser.id;

    return {
      actorId,
      currency: "EUR",
      timezone: "Europe/Madrid",
      taxIncluded: true,
      taxRate: 0.21,
      permissions: await resolvePermissions(actorId),
      session: await getOpenSession()
    };
  }
);

export const getCashSession = webMethod(
  Permissions.SiteMember,
  async () => {
    await requirePermission(ROLES.HISTORY_READ);
    return getOpenSession();
  }
);

export const openCashSession = webMethod(
  Permissions.SiteMember,
  async (input) => {
    const actorId = currentUser.id;

    await requirePermission(ROLES.CASH_OPEN);

    const existing = await getOpenSession();

    if (existing) {
      throw tpvError(
        "SESSION_ALREADY_OPEN",
        "Ya existe una caja abierta."
      );
    }

    validateAmount(input.openingCash);

    const openingBreakdown = input.openingBreakdown || {};

    if (
      calculateBreakdown(openingBreakdown) !==
      round(input.openingCash)
    ) {
      throw tpvError(
        "INVALID_OPENING_BREAKDOWN",
        "El desglose no coincide con el importe inicial."
      );
    }

    const session = {
      sessionId: crypto.randomUUID(),
      terminalId: input.terminalId || "TPV-01",
      actorId,
      operatorId: input.operatorId,
      status: "OPEN",
      openingCash: round(input.openingCash),
      openingBreakdown,
      openedAt: new Date(),
      createdAt: new Date()
    };

    await wixData.insert(COLLECTIONS.sessions, session);

    await writeAudit({
      action: "CASH_SESSION_OPENED",
      entityType: "CASH_SESSION",
      entityId: session.sessionId,
      sessionId: session.sessionId,
      operatorId: input.operatorId
    });

    return session;
  }
);

export const registerSale = webMethod(
  Permissions.SiteMember,
  async (input) => {
    const actorId = currentUser.id;

    await requirePermission(ROLES.SALE_CREATE);

    const session = await requireOpenSession(input.sessionId);

    if (!input.lines?.length) {
      throw tpvError("EMPTY_TICKET", "El ticket está vacío.");
    }

    const lines = await resolveAndPriceLines(input.lines);
    const totals = calculateTotals(lines);
    const payments = validatePayments(
      input.payments,
      totals.total
    );

    const existing = await findIdempotentSale(
      input.idempotencyKey
    );

    if (existing) {
      return existing;
    }

    const saleId = crypto.randomUUID();

    const sale = {
      saleId,
      sessionId: session.sessionId,
      actorId,
      operatorId: input.operatorId,
      profesionalId: input.profesionalId || null,
      customerId: input.customerId || null,
      lines,
      subtotal: totals.subtotal,
      taxes: totals.taxes,
      total: totals.total,
      paymentBreakdown: groupPayments(payments),
      status: "CONFIRMED",
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date()
    };

    await wixData.insert(COLLECTIONS.sales, sale);

    for (const payment of payments) {
      await wixData.insert(COLLECTIONS.payments, {
        paymentId: crypto.randomUUID(),
        saleId,
        sessionId: session.sessionId,
        actorId,
        operatorId: input.operatorId,
        paymentMethod: payment.paymentMethod,
        amount: payment.amount,
        status: "CONFIRMED",
        createdAt: new Date()
      });
    }

    await writeAudit({
      action: "SALE_COMPLETED",
      entityType: "SALE",
      entityId: saleId,
      sessionId: session.sessionId,
      operatorId: input.operatorId
    });

    return sale;
  }
);

export const recordCashMovement = webMethod(
  Permissions.SiteMember,
  async (input) => {
    const actorId = currentUser.id;

    await requirePermission(ROLES.CASH_MOVEMENT);

    const session = await requireOpenSession(input.sessionId);

    validateAmount(input.amount);

    if (!METHODS.includes(input.paymentMethod)) {
      throw tpvError(
        "INVALID_PAYMENT_METHOD",
        "Medio de pago no válido."
      );
    }

    if (!input.reason || input.reason.trim().length < 3) {
      throw tpvError(
        "REASON_REQUIRED",
        "El motivo es obligatorio."
      );
    }

    const movement = {
      movementId: crypto.randomUUID(),
      sessionId: session.sessionId,
      actorId,
      operatorId: input.operatorId,
      movementType: input.movementType,
      paymentMethod: input.paymentMethod,
      amount: round(input.amount),
      reason: input.reason.trim(),
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date()
    };

    await wixData.insert(COLLECTIONS.movements, movement);

    await writeAudit({
      action: input.movementType === "ENTRADA"
        ? "CASH_IN_RECORDED"
        : "CASH_OUT_RECORDED",
      entityType: "CASH_MOVEMENT",
      entityId: movement.movementId,
      sessionId: session.sessionId,
      operatorId: input.operatorId
    });

    return movement;
  }
);
```

---

## 5. Funciones internas del backend

```js
async function getOpenSession() {
  const result = await wixData.query(COLLECTIONS.sessions)
    .eq("status", "OPEN")
    .limit(1)
    .find();

  return result.items[0] || null;
}

async function requireOpenSession(sessionId) {
  const session = await wixData.get(
    COLLECTIONS.sessions,
    sessionId
  ).catch(() => null);

  if (!session || session.status !== "OPEN") {
    throw tpvError(
      "SESSION_NOT_OPEN",
      "La sesión de caja no está abierta."
    );
  }

  return session;
}

function validateAmount(value) {
  if (!Number.isFinite(Number(value)) || Number(value) <= 0) {
    throw tpvError("INVALID_AMOUNT", "Importe no válido.");
  }
}

function round(value) {
  return Math.round(Number(value) * 100) / 100;
}

function calculateBreakdown(breakdown) {
  return round(
    Object.entries(breakdown).reduce(
      (sum, [unit, count]) =>
        sum + Number(unit) * Number(count),
      0
    )
  );
}

function calculateTotals(lines) {
  const subtotal = round(
    lines.reduce(
      (sum, line) => sum + line.totalAmount,
      0
    )
  );

  const taxes = round(
    lines.reduce(
      (sum, line) => sum + line.taxAmount,
      0
    )
  );

  return {
    subtotal,
    taxes,
    total: subtotal
  };
}

function validatePayments(payments, total) {
  if (!Array.isArray(payments) || !payments.length) {
    throw tpvError(
      "PAYMENTS_REQUIRED",
      "Debe existir al menos un pago."
    );
  }

  const normalized = payments.map((payment) => {
    if (!METHODS.includes(payment.paymentMethod)) {
      throw tpvError(
        "INVALID_PAYMENT_METHOD",
        "Medio de pago no válido."
      );
    }

    validateAmount(payment.amount);

    return {
      paymentMethod: payment.paymentMethod,
      amount: round(payment.amount)
    };
  });

  const applied = round(
    normalized.reduce(
      (sum, payment) => sum + payment.amount,
      0
    )
  );

  if (applied < total) {
    throw tpvError(
      "UNDERPAID",
      "El pago no cubre el total."
    );
  }

  const change = round(applied - total);

  if (
    change > 0 &&
    normalized.some(
      (payment) => payment.paymentMethod !== "EFECTIVO"
    )
  ) {
    throw tpvError(
      "CHANGE_ONLY_CASH",
      "El cambio solo puede proceder de efectivo."
    );
  }

  return normalized;
}

function groupPayments(payments) {
  return payments.reduce((result, payment) => {
    result[payment.paymentMethod] =
      round(
        (result[payment.paymentMethod] || 0) +
        payment.amount
      );

    return result;
  }, {});
}

async function resolveAndPriceLines(lines) {
  // Sustituir por consulta real a Bookings/Stores V3.
  // Nunca aceptar precios definitivos del HTML.
  return lines.map((line) => {
    const quantity = Number(line.quantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw tpvError(
        "INVALID_QUANTITY",
        "Cantidad no válida."
      );
    }

    const unitPrice = round(line.unitPrice);
    const taxRate = 0.21;
    const totalAmount = round(unitPrice * quantity);
    const taxAmount = round(
      totalAmount - totalAmount / (1 + taxRate)
    );

    return {
      itemId: line.itemId,
      itemType: line.itemType,
      name: line.name,
      quantity,
      unitPrice,
      taxRate,
      taxAmount,
      totalAmount
    };
  });
}

async function findIdempotentSale(key) {
  if (!key) return null;

  const result = await wixData.query(COLLECTIONS.sales)
    .eq("idempotencyKey", key)
    .limit(1)
    .find();

  return result.items[0] || null;
}

async function writeAudit(data) {
  await wixData.insert(COLLECTIONS.audit, {
    auditId: crypto.randomUUID(),
    actorId: currentUser.id,
    ...data,
    result: "SUCCESS",
    createdAt: new Date()
  });
}

async function resolvePermissions(actorId) {
  // Sustituir por el mecanismo de roles del sitio.
  // Nunca devolver permisos basados solo en datos del HTML.
  return [
    "TPV_ACCESS",
    "CATALOG_READ",
    "SALE_CREATE",
    "CASH_OPEN",
    "CASH_MOVEMENT",
    "REPORT_X",
    "CASH_CLOSE",
    "HISTORY_READ"
  ];
}

async function requirePermission(permission) {
  const permissions = await resolvePermissions(currentUser.id);

  if (!permissions.includes(permission)) {
    throw tpvError(
      "PERMISSION_DENIED",
      "No tienes permiso para esta operación."
    );
  }
}

function tpvError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}
```

### Importante sobre precios

La función `resolveAndPriceLines()` es deliberadamente un punto de integración. Para producción debe consultar:

- Servicios en Wix Bookings.
- Productos en Catalog V3.
- Impuestos y precios vigentes.
- Tarjetas regalo o bonos cuando proceda.

No debe dejarse aceptando `unitPrice` desde el navegador.

---

## 6. Pruebas de TPV

### Pruebas unitarias

```js
describe("TPV", () => {
  test("rechaza ticket vacío", async () => {
    await expect(
      registerSale({
        sessionId: "session",
        lines: [],
        payments: []
      })
    ).rejects.toMatchObject({
      code: "EMPTY_TICKET"
    });
  });

  test("acepta pago dividido exacto", () => {
    const payments = validatePayments(
      [
        { paymentMethod: "EFECTIVO", amount: 20 },
        { paymentMethod: "TARJETA", amount: 30 },
        { paymentMethod: "BIZUM", amount: 10 }
      ],
      60
    );

    expect(
      payments.reduce((sum, item) => sum + item.amount, 0)
    ).toBe(60);
  });

  test("rechaza pago incompleto", () => {
    expect(() =>
      validatePayments(
        [{ paymentMethod: "EFECTIVO", amount: 20 }],
        60
      )
    ).toThrow("El pago no cubre el total.");
  });

  test("rechaza cambio no efectivo", () => {
    expect(() =>
      validatePayments(
        [{ paymentMethod: "TARJETA", amount: 70 }],
        60
      )
    ).toThrow("El cambio solo puede proceder de efectivo.");
  });

  test("valida desglose de apertura", () => {
    expect(
      calculateBreakdown({
        "10": 2,
        "5": 1
      })
    ).toBe(25);
  });
});
```

---

## 7. Prueba de puente

```js
test("handshake devuelve contexto", async ({ page }) => {
  await page.goto(process.env.TPV_PREVIEW_URL);

  await page.waitForFunction(() =>
    window.__TPV_BRIDGE_READY__ === true
  );

  const context = await page.evaluate(() =>
    window.__TPV_CONTEXT__
  );

  expect(context.currency).toBe("EUR");
  expect(context.timezone).toBe("Europe/Madrid");
});
```

En el HTML añade para facilitar la prueba:

```js
window.addEventListener("tpv-context", (event) => {
  window.__TPV_CONTEXT__ = event.detail;
  window.__TPV_BRIDGE_READY__ = true;
});
```

---

## 8. Campañas de prueba recomendadas

### `bridge-smoke`

```text
1. Abrir Preview.
2. Confirmar MM_READY.
3. Confirmar MM_CONTEXT.
4. Confirmar nonce.
5. Consultar SESSION_GET.
6. Consultar CATALOG_LIST.
7. No escribir datos.
```

### `read-only`

```text
1. Consultar sesión.
2. Consultar catálogo.
3. Consultar operadores.
4. Consultar historial.
5. Consultar auditoría.
6. Confirmar que no hay ventas ni movimientos creados.
```

### `e2e-synthetic`

```text
1. Abrir caja sintética.
2. Crear ticket de prueba.
3. Aplicar efectivo + tarjeta.
4. Confirmar venta.
5. Registrar entrada.
6. Registrar salida.
7. Consultar Ticket X.
8. Cerrar caja.
9. Confirmar auditoría.
10. Confirmar que no hubo cargos reales.
```

---

## 9. Criterios de aceptación

- El widget no decide permisos.
- El backend obtiene el usuario autenticado.
- El backend recalcula precios, impuestos y totales.
- Los pagos divididos quedan registrados por separado.
- Las entradas y salidas se asocian a sesión y operador.
- Ticket X no cierra la caja.
- Cierre Z es único e idempotente.
- Los registros CMS son append-only.
- Las consultas y exportaciones quedan auditadas.
- Las pruebas no generan cobros, comunicaciones ni envíos fiscales.
- Los servicios y productos reales de Wix se consultan desde backend.
- Los nombres de colecciones se sustituyen por los existentes en el CMS actual antes de publicar.

Se ha eliminado permanentemente **“htmlTPV completo corregido”**.

A continuación tienes el código de pruebas preparado:

### `package.json`

```json
{
  "name": "tpv-playwright-tests",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "playwright test",
    "test:smoke": "playwright test -g \"bridge smoke\"",
    "test:readonly": "playwright test -g \"read only\"",
    "test:e2e": "TPV_ENABLE_WRITES=true playwright test -g \"flujo sintético controlado\"",
    "report": "playwright show-report"
  },
  "devDependencies": {
    "@playwright/test": "^1.52.0"
  }
}
```

### `playwright.config.js`

```js
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  timeout: 60000,
  fullyParallel: false,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.TPV_PREVIEW_URL,
    trace: "retain-on-failure",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"]
  }
});
```

### `tpv.e2e.spec.js`

```js
import { test, expect } from "@playwright/test";

const TPV_URL = process.env.TPV_PREVIEW_URL;
const SYNTHETIC_CONCEPT = "Simulacro TPV";

function requireUrl() {
  test.skip(
    !TPV_URL,
    "Define TPV_PREVIEW_URL con la URL de Preview de Wix."
  );
}

async function waitForBridge(page) {
  await expect(page.locator("body")).toBeVisible();

  await page.waitForFunction(
    () => window.__TPV_BRIDGE_READY__ === true,
    null,
    { timeout: 20000 }
  );
}

async function getContext(page) {
  return page.evaluate(
    () => window.__TPV_CONTEXT__ || null
  );
}

test.describe("TPV - bridge smoke", () => {
  test("inicializa puente y recibe contexto", async ({ page }) => {
    requireUrl();

    await page.goto(TPV_URL, {
      waitUntil: "domcontentloaded"
    });

    await waitForBridge(page);

    const context = await getContext(page);

    expect(context).not.toBeNull();
    expect(context.currency).toBe("EUR");
    expect(context.timezone).toBe("Europe/Madrid");
    expect(context.protocolVersion).toBe(1);
  });
});

test.describe("TPV - read only", () => {
  test.beforeEach(async ({ page }) => {
    requireUrl();

    await page.goto(TPV_URL, {
      waitUntil: "domcontentloaded"
    });

    await waitForBridge(page);
  });

  test("muestra catálogo, operador y caja", async ({ page }) => {
    await expect(page.locator("#catalogList")).toBeVisible();
    await expect(page.locator("#operatorSelect")).toBeVisible();
    await expect(page.locator("#cashLabel")).toBeVisible();
    await expect(page.locator("#saveSale")).toBeVisible();
  });

  test("no realiza ventas en modo solo lectura", async ({ page }) => {
    await expect(page.locator("#ticketLines"))
      .toContainText(/Añade conceptos|No hay elementos/);
  });
});

test.describe("TPV - flujo sintético controlado", () => {
  test.beforeEach(async ({ page }) => {
    requireUrl();

    await page.goto(TPV_URL, {
      waitUntil: "domcontentloaded"
    });

    await waitForBridge(page);
  });

  test("cobra con pago dividido", async ({ page }) => {
    test.skip(
      process.env.TPV_ENABLE_WRITES !== "true",
      "Escrituras sintéticas desactivadas."
    );

    const context = await getContext(page);

    expect(context.qaWriteGate).toBe(true);
    expect(context.fiscalEnabled).not.toBe(true);
    expect(context.realPaymentsEnabled).not.toBe(true);

    const operator = page.locator(
      '#operatorSelect option:not([value=""])'
    ).first();

    await expect(operator).toHaveCount(1);
    await page.locator("#operatorSelect")
      .selectOption({ index: 1 });

    const item = page.locator(".catalog-item").first();

    await expect(item).toBeVisible();
    await item.click();

    await page.locator('[data-method="EFECTIVO"]').click();
    await page.locator("#paymentAmount").fill("1");
    await page.locator("#addPayment").click();

    await page.locator('[data-method="TARJETA"]').click();

    const pending = await page.locator("#pending").innerText();
    const pendingAmount = Number(
      pending
        .replace(".", "")
        .replace(",", ".")
        .replace(" €", "")
    );

    await page.locator("#paymentAmount")
      .fill(pendingAmount.toFixed(2));

    await page.locator("#addPayment").click();

    await expect(page.locator("#pending"))
      .toHaveText(/0,00/);

    await page.locator("#saveSale").click();

    await expect(page.locator("#toast"))
      .toContainText(/Venta registrada|confirmada/i);

    const payments = await page.locator("#paymentList")
      .innerText();

    expect(payments).toMatch(/EFECTIVO/);
    expect(payments).toMatch(/TARJETA/);
  });

  test("apertura, movimiento, Ticket X y Cierre Z", async ({ page }) => {
    test.skip(
      process.env.TPV_ENABLE_WRITES !== "true",
      "Escrituras sintéticas desactivadas."
    );

    const context = await getContext(page);

    expect(context.qaWriteGate).toBe(true);
    expect(context.fiscalEnabled).not.toBe(true);
    expect(context.realPaymentsEnabled).not.toBe(true);

    await page.locator("#openCash").click();

    await expect(page.locator("#modalBackdrop"))
      .toBeVisible();

    await page.locator("#openingCash").fill("100");
    await page.locator("#openingConcept")
      .fill(SYNTHETIC_CONCEPT);

    await page.locator("#modalConfirm").click();

    await page.locator("#cashIn").click();

    await page.locator("#movementAmount").fill("10");
    await page.locator("#movementConcept")
      .fill(SYNTHETIC_CONCEPT);

    await page.locator("#modalConfirm").click();

    await page.locator("#ticketX").click();

    await expect(page.locator("#modalTitle"))
      .toHaveText(/Control X|Ticket X/);

    await page.locator("#modalClose").click();

    await page.locator("#ticketZ").click();

    await page.locator("#countedCash").fill("110");
    await page.locator("#differenceReason")
      .fill(SYNTHETIC_CONCEPT);

    await page.locator("#modalConfirm").click();

    await expect(page.locator("#toast"))
      .toContainText(/Cierre Z|cerr/i);
  });
});

test.afterEach(async ({ page }, testInfo) => {
  const context = await getContext(page).catch(() => null);

  await testInfo.attach("tpv-context.json", {
    body: JSON.stringify(context, null, 2),
    contentType: "application/json"
  });
});
```

## Ejecución

```bash
npm install
npx playwright install chromium
```

### Smoke

```bash
TPV_PREVIEW_URL="URL_DE_PREVIEW" npm run test:smoke
```

### Solo lectura

```bash
TPV_PREVIEW_URL="URL_DE_PREVIEW" npm run test:readonly
```

### Escrituras sintéticas

```bash
TPV_PREVIEW_URL="URL_DE_PREVIEW" \
TPV_ENABLE_WRITES=true \
npm run test:e2e
```

El contexto de la TPV debe exponer:

```js
window.__TPV_BRIDGE_READY__ = true;
window.__TPV_CONTEXT__ = {
  protocolVersion: 1,
  currency: "EUR",
  timezone: "Europe/Madrid",
  qaWriteGate: true,
  fiscalEnabled: false,
  realPaymentsEnabled: false
};
```

Las pruebas de escritura deben ejecutarse únicamente en Wix Preview y con pagos reales, fiscalidad y comunicaciones desactivados.

Para este sitio (**Wix Editor**), configura la URL de Preview así:

1. Abre el sitio en el **Editor de Wix**.
2. Guarda los cambios.
3. Pulsa **Vista previa**.
4. Wix abrirá la vista previa en una nueva pestaña.
5. Copia la URL completa de esa pestaña.
6. No construyas la URL manualmente ni la sustituyas por la URL publicada.

En tu terminal:

```bash
cd tpv-playwright-tests
npm install
npx playwright install chromium
```

### macOS/Linux

```bash
export TPV_PREVIEW_URL="PEGA_AQUI_LA_URL_DE_PREVIEW"
npm run test:smoke
```

### Windows PowerShell

```powershell
$env:TPV_PREVIEW_URL="PEGA_AQUI_LA_URL_DE_PREVIEW"
npm run test:smoke
```

Después ejecuta las pruebas de solo lectura:

```bash
npm run test:readonly
```

Solo si el contexto confirma que no hay cobros reales ni fiscalidad activa:

```bash
TPV_ENABLE_WRITES=true npm run test:e2e
```

La URL de Preview puede cambiar al iniciar una nueva sesión; vuelve a copiarla desde **Vista previa** antes de cada campaña.

Para pruebas con un sitio de prueba publicado, Wix permite crearlo desde el Editor mediante **Sitio → Implementar sitio de prueba**. Solo está disponible después de publicar el sitio al menos una vez.

[Leer la guía oficial sobre sitios de prueba](https://support.wix.com/es/article/sitios-de-prueba-crear-un-sitio-de-prueba)


## Enlaces oficiales recomendados para tu TPV Wix Classic

# Prioridad 1 — Base de desarrollo y seguridad

1. https://dev.wix.com/docs/develop-websites  
2. https://dev.wix.com/docs/velo  
3. https://dev.wix.com/docs/api-reference/articles/sdk-setup-and-usage/develop-with-the-sdk  
4. https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules  
5. https://dev.wix.com/docs/overview/auth-permissions/identities  
6. https://dev.wix.com/docs/overview/auth-permissions/elevation  
7. https://dev.wix.com/docs/api-reference/articles/platform-overview/about-wix-site-development  

# Prioridad 2 — CMS, permisos y auditoría

8. https://dev.wix.com/docs/api-reference/business-solutions/cms  
9. https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/update-permissions  
10. https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/add-special-permissions  
11. https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/remove-special-permissions  

Usarlos para movimientos de caja, sesiones, cierres, auditoría, permisos y trazabilidad.

# Prioridad 3 — Catálogo y servicios nativos

12. https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3  
13. https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/query-products  
14. https://dev.wix.com/docs/api-reference/business-solutions/bookings  
15. https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/introduction  
16. https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/architecture-data-flow  

En el sitio activo debes usar:

- Wix Stores: catálogo V3.
- Wix Bookings: servicios y reservas.
- Moneda: EUR.
- Zona horaria: Europe/Madrid.

# Prioridad 4 — Pedidos y cobros

17. https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/create-order  
18. https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/add-payments  
19. https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/cart-v2/place-order  
20. https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/payments/payment-settings/payment-settings-integration-service-plugin/get-payment-settings  
21. https://support.wix.com/es/article/acerca-de-wix-payments  

La TPV debería resolver primero:

- pedido;
- total;
- impuestos;
- pagos parciales;
- medios de pago;
- estado de pago;
- devolución;
- conciliación con el pedido nativo.

# Prioridad 5 — Facturas y documentos

22. https://dev.wix.com/docs/api-reference/business-management/get-paid/invoices  
23. https://dev.wix.com/docs/api-reference/business-management/get-paid/invoices/invoices/invoice-created  

La factura debe quedar vinculada al pedido y al movimiento de caja, sin sustituir el registro fiscal autorizado.

# Prioridad 6 — Pruebas seguras

24. https://support.wix.com/es/article/realizar-un-pedido-de-prueba  
25. https://support.wix.com/es/article/previsualizar-el-proceso-de-finalización-de-compra  
26. https://support.wix.com/es/article/sitios-de-prueba-crear-un-sitio-de-prueba  
27. https://dev.wix.com/docs/develop-websites-sdk/code-your-site/developer-environments/ides/code-editor/about-the-code-editor  

Orden recomendado de pruebas:

1. Validación local.
2. Prueba del puente HTML–Velo.
3. Lecturas de catálogo, usuario y CMS.
4. Cobros sintéticos.
5. Apertura, Ticket X y Cierre Z.
6. Devoluciones sintéticas.
7. E2E completo.
8. Pruebas reales solo después de verificar todas las compuertas.

# Prioridad 7 — Referencia general

28. https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/who-can-use-the-e-com-platform

## Secuencia mínima para comenzar

1. Velo y Web Methods.
2. Identidad y permisos.
3. CMS y auditoría.
4. Catálogo V3 y Bookings.
5. Pedidos y pagos.
6. Apertura y movimientos de caja.
7. Ticket X y Cierre Z.
8. Modo de prueba.
9. Pruebas Playwright sobre Preview.
10. Fiscalidad y Veri*Factu con proceso autorizado.


