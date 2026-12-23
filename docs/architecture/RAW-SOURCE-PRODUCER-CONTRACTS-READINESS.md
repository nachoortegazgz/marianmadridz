# P0 — contratos de productores y adquisición de fixtures raw

> **SUPERSEDIDO — 2026-12-23:** los contratos de productores RAW y la adquisición de fixtures asociada están retirados. No conectar productores a RawSourceOutbox ni reconstruir captura RAW. La exportación futura parte de colecciones Wix originales, con mapping aprobado y gates separados. Ver [STATE-NOW](../STATE-NOW.md).


**Corte:** 2026-12-13  
**Base:** `main` en `c968bd1fc3be53bc578c77c9018dd57434cf7d07`  
**Estado de esta entrega:** diseño de contratos y plan de adquisición cerrados para reservas, pedidos y pagos. **Captura raw conectada y E2E siguen NO-GO.**

## 1. Objetivo y límite

Esta fase convierte el inventario estático en un contrato de adquisición verificable para los tres primeros dominios P0. No fabrica payloads, IDs, revisiones ni timestamps. Los ejemplos de Wix en documentación son ilustrativos y no se copian como fixtures del negocio.

La unidad raw es cada evento recibido, sin sustituirlo por una consulta posterior ni por una proyección CMS. Si se hace un GET para ampliar contexto, su respuesta se conserva como un **snapshot independiente**, con su método, instante, paginación y límites; nunca se presenta como el payload original del evento.

## 2. Contratos de productor

| Dominio | Productor / handler existente | Identidad que se debe preservar | Contrato de captura | Lo que no debe inferirse |
|---|---|---|---|---|
| Reservas | Wix Bookings V2 Velo: `wixBookings_onBookingCreated`, `wixBookingsV2_onBookingConfirmed`, `wixBookings_onBookingRescheduled`, `wixBookingsV2_onBookingCanceled` | `event.metadata.id` como ID del evento cuando esté presente; `booking.id`/`_id` como ID del registro. Conservar el objeto recibido completo. | Guardar el evento Velo decodificado completo antes de `_normalizeBookingsEvent`, sincronización `CitasF2` o cualquier proyección. | No convertir el booking en pedido, pago ni factura. No usar la fila `CitasF2` como copia raw. |
| Pedidos | Wix eCommerce Velo: `wixEcom_onOrderCreated`, `wixEcom_onOrderUpdated`, `wixEcom_onOrderCanceled` | `event.metadata.id` y el ID nativo del pedido. Preservar cada versión/evento, no solo el último pedido consultado. | Guardar el evento íntegro antes de extracción de line items, resolución de booking IDs, ledger fiscal o markers. | Un pedido creado/aprobado/actualizado no prueba por sí solo el pago ni la liquidación. |
| Pagos | Wix eCommerce Velo: `wixEcom_onOrderPaymentStatusUpdated`; Wix Cashier **Payment Event** (REST webhook, pendiente de verificar suscripción/delivery); Order Transactions API / PSP | ID del evento de estado del pedido; ID nativo del Payment Event; y por separado cada `transactionId`/`paymentId`/referencia PSP que la fuente proporcione. | Preservar el evento de estado del pedido y cada Payment Event como eventos distintos. Capturar cada transacción original o snapshot explícito separado, con IDs y respuesta completa de la API. | No equiparar `order.paymentStatus` a una transacción concreta, autorización, captura o settlement. No derivar pago de la fila fiscal ni de `TransaccionesTPV`. |

### Velo y REST no son el mismo contrato

- Los handlers de este sitio son eventos backend gestionados por Wix Velo. Reciben el objeto de evento ya decodificado por la plataforma; el código actual no es un endpoint HTTP de webhooks y no debe recibir ni almacenar un JWT como si fuera el objeto de evento.
- Los REST webhooks para apps externas llegan como JWT firmado. Solo un receptor REST separado puede verificar y decodificar ese JWT. No pasar ese formato al normalizador Velo.
- El sobre común `raw-source-envelope:1.0.0` transporta la identidad y el payload original, pero no define por sí mismo el schema interno de cada productor.

## 3. Semántica oficial que condiciona los contratos

1. Wix advierte que los webhooks pueden no incluir la entidad completa; una consulta GET posterior puede ampliar contexto, pero debe mantenerse separada del evento recibido.
2. Wix documenta entregas duplicadas y fuera de orden, reintentos cuando no se recibe HTTP 200 dentro del umbral indicado, y una política de reenvío. La idempotencia debe preservar el evento original y no descartar silenciosamente revisiones/eventos diferentes.
3. En el flujo estándar de Bookings con checkout eCommerce, el checkout crea un pedido; el evento **Order Approved** desencadena el paso de confirmación de Bookings y los cambios de estado de reserva producen sus propios eventos. Por ello, no se debe asumir que el evento de pago sustituye a los eventos nativos de reserva.
4. Wix distingue Orders de Payments/Transactions. Los pagos pendientes pueden confirmarse asíncronamente; para el estado final hay que consultar transacciones o escuchar sus eventos, sin convertir un estado de pedido en evidencia de una transacción específica. La auditoría de productores identifica Wix Cashier Payment Event como productor transversal recomendado; la suscripción efectiva, endpoint y entrega de este sitio siguen sin verificarse.

Fuentes oficiales revisadas:
- [Wix — About Webhooks](https://dev.wix.com/docs/build-apps/develop-your-app/api-integrations/events-and-webhooks/about-webhooks)
- [Wix — Flow: Single-Service Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/flow-single-service-booking)
- [Wix — Working with Payments, Transactions, and Orders](https://dev.wix.com/docs/api-reference/business-solutions/stores/working-with-payments-transactions-and-orders)
- [Wix — Bookings API Introduction](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/introduction)
- [Wix — Capture Authorized Payments](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-billing/capture-authorized-payments)

## 4. Fixture acquisition — no fabricar datos

Se acepta un fixture solo cuando se captura desde el productor real en entorno sintético aislado y se conserva la evidencia de procedencia. Cada fixture debe incluir:

- bytes/objeto recibido exactamente en la frontera, content type y versión del handler;
- evento y registro nativo IDs separados; revisión nativa solo si el productor la expone;
- instante original del evento y timestamp de recepción separados;
- fuente de captura, entorno, correlación técnica y evidencia de autenticidad;
- resultado de read-back como artefacto separado, nunca sobrescribiendo el payload inicial;
- redacción/minimización documentada y aprobada antes de almacenar datos personales; no incluir credenciales, tokens ni secretos.

Matriz de captura inicial:

| Caso | Fixture mínimo requerido | Prueba de integridad |
|---|---|---|
| Booking created | Evento Velo original + bookingId | Repetir entrega; el mismo evento no duplica captura ni side effects. |
| Booking confirmed / canceled / rescheduled | Un evento original por transición, con bookingId y metadata nativa disponible | Mantener eventos distintos y orden de recepción; no reemplazar por el estado final consultado. |
| Order created / updated / canceled | Evento original por transición + orderId | Comparar claves/tipos/null/ausentes y preservar revisiones distintas. |
| Payment status updated | Evento original de cambio de estado del pedido | No crear transacción ficticia ni afirmar settlement. |
| Order transactions | Respuesta íntegra de List Transactions For Single Order, con paginación/consulta documentadas | Cada transacción conserva su ID, estado, importe y moneda exactamente como devuelve Wix; las consultas se etiquetan como snapshots. |

## 5. Reglas de idempotencia y reintento

- La clave de transporte debe usar productor + tipo de evento + ID de evento nativo + revisión, cuando exista. Si no hay ID/revisión de evento, definir una clave técnica documentada y no presentarla como identidad nativa.
- El mismo ID de evento repetido es replay; un ID diferente para el mismo registro es otro hecho y debe preservarse.
- Los eventos fuera de orden se almacenan en el orden de recepción junto con su timestamp de origen; no se reordena ni se muta el raw.
- El conflicto de revisión no autoriza overwrite. Se conserva evidencia y se deriva a conciliación.
- Claims y markers `WEBHOOK_CLAIM`/`WEBHOOK_EVENT` no son almacenamiento raw ni sustituyen la captura.
- No ejecutar efectos de dominio antes de que la captura raw independiente sea durable, una vez que exista un writer aprobado.

## 6. Gates de salida

| Gate | Resultado en este corte |
|---|---|
| Inventario estático de productores/callers principales | **PASS documental** para reservas, pedidos y pagos; inventario global por dominio sigue abierto. |
| Separación entre evento original, GET snapshot y proyección | **PASS de diseño**. |
| Contrato común envelope v1 y tests offline | **PASS**; integrado por PR #1223. |
| Fixtures auténticos de Wix Runtime por dominio | **PENDIENTE**; no se han generado ni inventado. |
| Schemas internos de payload por evento | **PENDIENTE** hasta capturar fixtures representativos y contrastarlos con el contrato oficial. |
| Idempotencia/replay/out-of-order sobre writer raw | **PENDIENTE**; el helper actual no implementa writer ni outbox. |
| SHA-256 de bytes originales + SharePoint read-back | **PENDIENTE**; no se ha fijado aún una serialización canónica de frontera ni existe entrega habilitada. |
| ACL, retención, ubicación física y QA aislado | **PENDIENTE**; no autoriza escritura externa. |

## 7. Decisión de seguridad

No conectar todavía los handlers ni habilitar ningún writer. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`. No modificar Wix, SharePoint, Power Automate, ACL, secretos, automatizaciones, webhooks ni datos. No activar el exportador C3 como sustituto raw. No ejecutar pagos ni reservas de prueba en producción.

**Cierre de fase:** queda completada la fase de descubrimiento y diseño contractual de los tres dominios iniciales. La fase P0 de captura raw no queda completada hasta obtener fixtures auténticos, aprobar schemas de payload y superar el round-trip sintético Wix → almacenamiento → read-back/hash.


## Addendum de implementación — 2026-12-17

El estado de wiring descrito en el corte 2026-12-13 ha evolucionado. La búsqueda de código actual encuentra productores parciales:
- eCommerce Orders/payment status desde el wrapper de claims de events.js;
- refunds como snapshots separados tras la resolución de Order Transactions;
- bookingSaga para la creación de reservas propias;
- TPV ventas confirmadas y cierres Z;
- fichajes laborales.

La PR #1446 quedó integrada en main (merge commit 41a51514ba5566e2ff133bc7acbc004446c731f1) y adelanta la captura de eventos eCommerce originales al interior del claim y antes del handler de negocio, añade ORDER_CANCELED y captura todos los estados de ORDER_PAYMENT_STATUS_UPDATED conservando el ID/tipo original. El evento payment-status se clasifica como fuente Orders, no como una fila OrderTransactions. La captura sigue siendo best-effort.

No se considera cerrado:
- los eventos nativos Booking Created/Confirmed/Rescheduled/Canceled completos;
- los productores de facturas, inventario y documentos;
- Cashier Payment Event / Refund Created / Refund Updated;
- fixtures auténticos de Wix Runtime, insert/read-back y conciliación SharePoint;
- la autorización de captura sintética local y el deploy verificado.

Los gates continúan cerrados. Esta actualización no habilita escritores ni cambia el criterio NO-GO.
