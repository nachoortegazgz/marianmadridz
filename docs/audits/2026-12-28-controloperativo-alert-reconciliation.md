# Conciliación de alertas ControlOperativo — 2026-12-28

**Tenant:** Marian Madrid · Wix Editor clásico / Velo  
**Ejecución:** consultas CMS, Bookings Reader V2 y eCommerce Payments exclusivamente de lectura.  
**Repositorio:** `main` observado en `a3163f0fb5c4fa9a6086aac666c1f103c6980194`; PR #1939 y PR #1963 integradas.

## Resultado ejecutivo

- 19 alertas abiertas `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED`.
- 1 alerta abierta `ORDER_CREATED_RECONCILIATION_REQUIRED`, pedido 10018.
- 1 alerta abierta `NIGHTLY_Z_CLOSING_MANUAL_REQUIRED`, operación 27/12/2026.
- 7 registros `DAYS_*` en `INVALIDATED`, con caducidad 1970.
- Ninguna escritura ni cambio de estado en el tenant.

## 1. Reservas canceladas con estado pagado

Bookings Reader V2 devolvió las 19 reservas alertadas con:
- `booking.status = CANCELED`
- `booking.paymentStatus = PAID`
- Ninguna proyección CitasF2 correlacionada por `bookingId`.

La colección CitasF2 contiene 16 registros en total, pero ninguno corresponde a esos 19 identificadores. No se debe crear F2 para una reserva cancelada ni inferir su relación financiera: el flujo vigente exige revisión controlada.

### Seis pedidos eCommerce asociados

| Pedido | Pago nativo | Importe | Reembolso | Lectura |
|---:|---|---:|---:|---|
| 10030 | Cash · APPROVED | 18,15 € | — | Pago aprobado |
| 10017 | Other Payment Method · APPROVED | 14,00 € | — | Pago aprobado |
| 10033 | Other Payment Method · REFUNDED | 18,15 € | 18,15 € · SUCCEEDED | Reembolso íntegro confirmado |
| 10034 | Cash · APPROVED | 18,15 € | — | Pago aprobado |
| 10018 | Cash · APPROVED | 204,50 € | — | Pago aprobado; línea custom válida |
| 10032 | Cash · APPROVED | 92,45 € | — | Pago aprobado |

**Totales de estos seis pedidos:** cinco pagos aprobados por 347,25 €; un pago de 18,15 € totalmente reembolsado; volumen bruto 365,40 €. El importe neto de los seis pedidos es 347,25 €. Estos importes proceden de Wix eCommerce, no de la caja ni del libro contable propio.

Existe una discrepancia relevante: la reserva vinculada al pedido 10033 continúa con `paymentStatus=PAID`, aunque el pedido figura `FULLY_REFUNDED` y la transacción de reembolso figura `SUCCEEDED`. No modificar el estado de Bookings ni generar un segundo reembolso sin conciliación explícita.

### Trece reservas sin pedido

Las otras 13 reservas no tienen pedido eCommerce ni transacción eCommerce asociada. En Bookings continúan como `PAID`; su `selectedPaymentOption` aparece como `UNDEFINED`. No existe evidencia suficiente para identificar el medio, el importe efectivamente recibido o una devolución. Requieren comprobación del justificante externo y confirmación del responsable.

### Colecciones propias

| Colección | Registros leídos | Correlación con las 19 reservas / 6 pedidos |
|---|---:|---|
| CitasF2 | 16 | 0 |
| TransaccionesTPV | 8 | 0; los ocho registros son `simulated` y de QA del 22/12 |
| LibroAsientosContablesDetalle | 0 | 0 |
| MovimientosCaja | 1 | 0; único registro identificado como evidencia sintética QA |
| CajaActual | 0 | 0 |
| HistoricoCierresZ | 0 | 0 |

**Decisión:** mantener las 19 alertas abiertas. No crear movimientos, asientos, devoluciones ni proyecciones retroactivas sin evidencia documental y autorización.

## 2. Pedido 10018 — identidad de línea custom

El pedido 10018 contiene dos líneas con referencias de catálogo completas y una línea Wix `customLineItem=true` sin `catalogReference`, tipo `CUSTOM_AMOUNT_ITEM`. Esa combinación es válida según la documentación oficial de Wix.

- PR #1939 integrada en main: acepta únicamente custom items marcados explícitamente por Wix y sin referencia de catálogo.
- Mantiene revisión manual para referencias de catálogo incompletas y custom items con referencias parciales.
- CI post-merge sobre commit `48cf715a411c9bc7c598c5d6ed3d3272951085c3`: Backend offline quality gates SUCCESS (run 52271197868) y Wix platform guards SUCCESS (run 52271197944).
- La alerta CMS de pedido 10018 continúa abierta porque el marcador nativo `ORDER_CREATED_RECONCILED` todavía no se ha generado en Runtime. GitHub integrado no equivale a código desplegado en Wix.

La auditoría de código detectó que el reconciliador creaba el marcador pero no cerraba la alerta previa. PR #1963 integra en main la resolución mediante CAS `ALERT + OPEN`, condicionada a la identidad del pedido y a un marcador `ORDER_CREATED_RECONCILED` confirmado, con lectura fuerte posterior. PR head `2047ae7b343a00a090dca8044e17e5a655b300be`: 198 suites, 1.670 tests, 0 fallos; Wix platform guards, Documentation quality y ESLint SUCCESS. CI post-merge sobre `11be7db847a99cd77a61887b93b7ae3a016a857d`: SUCCESS (run `52282325583`, Layer 1 62/826, Layer 2 43/419, total 198/1.670, 0 fallos). No se ha sincronizado ni ejecutado en Runtime Wix; la alerta CMS continúa OPEN.

## 3. Cierre Z del 27/12/2026

Lectura actual:
- `HistoricoCierresZ`: 0 registros.
- `CajaActual`: 0 registros.
- `MovimientosCaja`: 1 registro, sintético QA, sin movimientos del 27/12.
- Alerta `ALERT_NIGHTLY_Z_CLOSING_2026-12-27`: sigue `OPEN`.

**Decisión:** no fabricar ni cerrar un Z. La ausencia de caja y movimientos en las colecciones propias no prueba por sí sola que el establecimiento no tuviera actividad en otros medios. El responsable debe confirmar si hubo actividad comercial y aportar el recuento/soporte de caja. Si confirma que no hubo actividad, el cierre debe seguir el procedimiento aprobado para día sin operaciones; no crear un cierre ficticio.

## 4. DAYS invalidados

Los siete identificadores revisados tienen `status=INVALIDATED` y `expiresAt=1970-01-01T00:00:00Z`. Son registros de caché caducados/invalidados, no alertas financieras. Se conservan; no se reactivan ni se borran.

## 5. Próximas acciones seguras

1. Ejecutar el reconciliador de pedidos en Wix únicamente después de sincronizar el código aprobado y con una ejecución controlada autorizada; comprobar marcador y resolución de la alerta 10018 por read-back.
2. Obtener soporte documental de las 19 reservas: justificante de pago, importe, medio, devolución/compensación y correspondencia con caja/ledger. Especial atención al pedido 10033 (refund succeeded, Bookings aún PAID).
3. Confirmar con el responsable la actividad del 27/12 y proceder al cierre Z real, si corresponde.
4. Mantener el release **NO-GO** hasta Runtime autenticado, conciliación y aceptación.

## Límites de esta evidencia

- La evidencia de reservas/pedidos procede de lecturas nativas del tenant y CMS; no acredita liquidación bancaria ni efectivo físico.
- CI offline y merge en Git no demuestran sincronización, permisos efectivos o ejecución Runtime Wix.
- No se ejecutaron cobros, devoluciones, cancelaciones, escrituras CMS, movimientos de caja, asientos, cierres, jobs, notificaciones, writers externos, remisiones AEAT ni publicación.
