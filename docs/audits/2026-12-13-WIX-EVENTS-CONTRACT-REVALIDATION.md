# Revalidación de contratos de eventos Wix — MVP-01 / T-01

**Corte:** 2026-12-13  
**Base revisada:** `main` antes de esta rama.  
**Método:** lectura de código y pruebas del repositorio contrastadas con documentación oficial Wix. Sin ejecución Runtime, Preview, escritura CMS, pedidos, pagos ni reservas.

## Resultado

**Código de handlers: alineado documentalmente. Runtime: no verificado.** No se justifica renombrar ni migrar los handlers revisados.

### Bookings V2

| Evento | Export Velo del repositorio | Contrato oficial |
|---|---|---|
| Booking Created | `wixBookings_onBookingCreated` | `wixBookings_onBookingCreated(event)`; la documentación muestra `metadata.id` y `entity._id`. |
| Booking Confirmed | `wixBookingsV2_onBookingConfirmed` | `wixBookingsV2_onBookingConfirmed(event)`; evento contiene `metadata` y `data.booking`. |
| Booking Rescheduled | `wixBookings_onBookingRescheduled` | `wixBookings_onBookingRescheduled(event)`; documentación muestra `metadata.id` y `data.booking._id`. |
| Booking Canceled | `wixBookingsV2_onBookingCanceled` | `wixBookingsV2_onBookingCanceled(event)`; evento contiene `metadata` y `data.booking`. |

Los prefijos distintos son intencionados y están confirmados por las páginas oficiales específicas de cada evento. Los handlers V1 `wixBookings_onBookingConfirmed`, `wixBookings_onBookingCanceled` y `wixBookings_onBookingScheduleUpdated` están deprecados; Wix indica su retirada desde el 30-06-2026. No se detectó exportación de esos handlers V1 en el contrato de producción inspeccionado.

### Wix eCommerce

| Evento | Export Velo del repositorio | Uso |
|---|---|---|
| Order Created | `wixEcom_onOrderCreated` | Correlación del `orderId` nativo con la proyección Bookings; no confirma pago ni escribe stock custom. |
| Order Payment Status Updated | `wixEcom_onOrderPaymentStatusUpdated` | Relee pedido/transacciones; canal WEB validado antes de efectos fiscales y conciliación de reembolsos. |
| Order Updated | `wixEcom_onOrderUpdated` | Complementa la detección de estados de reembolso y relectura de transacciones. |
| Order Canceled | `wixEcom_onOrderCanceled` | Actualiza proyecciones vinculadas y registra marcador idempotente. |

La suite de contrato comprueba los ocho exports, su wrapper de claim por `metadata.id`, la propagación de fallos de persistencia y la ausencia de handlers inventados `onOrderRefunded` / `onOrderTransactionsUpdated`.

## Contrato de payload y adaptación

- `_normalizeBookingsEvent()` acepta el shape `data.booking` y el shape `entity`; esto cubre los ejemplos oficiales de Created, Confirmed, Rescheduled y Canceled consultados.
- Los handlers reciben eventos administrados por Wix. No deben tratarlos como HTTP webhook raw ni verificar JWT manualmente en este archivo.
- Los wrappers reclaman idempotencia antes de ejecutar el handler de dominio; los errores de persistencia se propagan para permitir reintento.
- El marcador `WEBHOOK_EVENT` no es una copia raw del evento y no debe presentarse como archivo fuente íntegro.

## Evidencia del repositorio

- `src/backend/events.js` — blob SHA `2a532599e05fc88494c57d88a0ab88804bc38efe`.
- `src/backend/tests/events.backend-events.contract.test.mjs` — blob SHA `ec70205b6095aa336b41919f173316b33f9f683b`; aserciones de nombres Velo y ausencia de export V1 para Created/Rescheduled.
- `src/backend/tests/events.order-id-validation.contract.test.mjs` — blob SHA `ba2950aaa29c2274c65009c18018115e38cfc521`; matriz de ocho exports, claims y propagación de errores.
- `src/backend/tests/events.unknown-booking-recovery.test.mjs` — fixtures offline para recuperación simple/dual de resultado incierto.
- `src/backend/tests/events.booking-canceled.integrity.test.mjs` — fixtures offline para cancelación y reconciliación de pareja dual.

## Fuentes oficiales Wix

- [Bookings Velo events introduction](https://dev.wix.com/docs/velo/apis/wix-bookings-backend/events/introduction?apiView=SDK): deprecación de Bookings V1, sustitución por SDK V2 y aviso de que backend events no se ejecutan en Preview.
- [Bookings V2 Booking Created](https://dev.wix.com/docs/velo/events-service-plugins/bookings/events/on-booking-created): prefijo `wixBookings_`, ejemplo `event.entity._id`.
- [Bookings V2 Booking Confirmed](https://dev.wix.com/docs/velo/events-service-plugins/bookings/events/on-booking-confirmed): prefijo `wixBookingsV2_`, ejemplo `event.data.booking._id`.
- [Bookings V2 Booking Rescheduled](https://dev.wix.com/docs/velo/events-service-plugins/bookings/events/on-booking-rescheduled): prefijo `wixBookings_`, ejemplo `event.data.booking._id`.
- [Bookings V2 Booking Canceled](https://dev.wix.com/docs/velo/events-service-plugins/bookings/events/on-booking-canceled): prefijo `wixBookingsV2_`, ejemplo `event.data.booking._id`.
- [eCommerce Order Created](https://dev.wix.com/docs/velo/events-service-plugins/e-commerce/events/on-order-created), [Order Payment Status Updated](https://dev.wix.com/docs/velo/events-service-plugins/e-commerce/events/on-order-payment-status-updated), [Order Updated](https://dev.wix.com/docs/velo/events-service-plugins/e-commerce/events/on-order-updated) y [Order Canceled](https://dev.wix.com/docs/velo/events-service-plugins/e-commerce/events/on-order-canceled).

## Cierre y límites

- **[Verificado en código]** Nombres de los ocho exports, estructura de wrappers y contrato de claims comprobados contra el HEAD leído.
- **[Verificado en documentación oficial]** Los cuatro prefijos Bookings V2 y la deprecación V1 contrastados con Wix.
- **[No comprobado]** Entrega real de eventos en el sitio Marian Madrid, revisión de payloads Runtime, reintentos de Wix, orden de eventos y ausencia de duplicados reales.
- **[Bloqueo de entorno]** Wix documenta que backend events no se ejecutan en Preview. La aceptación exige un sitio publicado y prueba controlada con registros sintéticos, sin pagos reales ni notificaciones externas.
- **Decisión:** MVP-01 queda cerrado en su parte de inspección estática/documental; permanece PARCIAL como gate de despliegue hasta completar Runtime. No cambiar código de producción por esta revisión.
