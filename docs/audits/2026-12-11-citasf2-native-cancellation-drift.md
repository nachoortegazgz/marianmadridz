# CitasF2 ↔ Bookings V2: desincronización de cancelaciones

**Fecha:** 2026-12-11  
**Tipo:** Runtime Wix read-only. Sin escrituras CMS, reservas, pagos, webhooks ni crons.

## Resultado

- `CitasF2`: 17 filas consultadas; Bookings Reader V2: 17/17 reservas nativas encontradas.
- Tras aplicar la normalización de dominio `CREATED → PENDING`, quedan 6 divergencias de estado: 5 proyecciones `CONFIRMED` y 1 `PENDING` mientras Bookings V2 indica `CANCELED`.
- Desglose: 2 SIMPLE `PENDING_LEDGER → PAID`; 2 SIMPLE no pagadas (`NOT_PAID → NOT_PAID` y `NOT_PAID → UNDEFINED`); una pareja completa DUAL_F1/DUAL_F2 con ambas reservas nativas `CANCELED` y ambas proyecciones todavía no canceladas. La pareja está confirmada por `pairToken` y `meta.linkedF1BookingId`.
- Las 6 filas no contienen `meta.nativeStatusReconciliation`.
- `ControlOperativo`: 128 filas; 0 marcadores `WEBHOOK_EVENT` con `payload.eventType=BOOKING_CANCELED`; 0 alertas `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED`; 0 alertas `BOOKING_PROJECTION_RECONCILIATION_REQUIRED`.

## Revalidación read-only — 2026-12-11

Se repitió la consulta CMS + Bookings Reader V2 por cada `bookingId`:
- 17/17 proyecciones encontraron su reserva nativa.
- Se mantienen las mismas 6 divergencias: 2 SIMPLE pagadas, 2 SIMPLE no pagadas y las 2 fases de una pareja DUAL.
- `ControlOperativo`: 128 registros; 19 marcadores `WEBHOOK_EVENT` totales, 0 con `eventType=BOOKING_CANCELED` y 0 alertas de los dos tipos de reconciliación.
- Los estados y pagos se leyeron desde los campos `bookingStatus`/`paymentStatus` de CMS y `status`/`paymentStatus` nativos. No se leyeron ni copiaron datos de contacto.

La revalidación confirma que B-05 sigue abierto; no modifica el diagnóstico causal ni autoriza la reconciliación.

## Código actual

- `src/backend/events.js::wixBookingsV2_onBookingCanceled` existe. Su handler valida el evento Bookings V2, usa idempotencia, lee `CitasF2`, actualiza la proyección y solo después persiste el marcador. Para cancelaciones pagadas sin movimiento fuente único, encola recuperación manual durable; no inventa importes ni escribe un asiento.
- `src/backend/crons.js::reconcileMissingConfirmedBookingProjections` consulta reservas nativas `CONFIRMED` y `CANCELED`. Para una proyección existente con reserva nativa cancelada, actualiza exclusivamente `bookingStatus` y `meta.nativeStatusReconciliation`; para pagos nativos conciliables/no conciliables genera las alertas correspondientes, sin crear movimientos ni asientos.
- `src/backend/jobs.config` programa el cron en `15,45 * * * *`. Se corrigió su descripción para incluir también la reconciliación de proyecciones existentes `CANCELED`.
- Las pruebas offline existentes cubren cancelación, replay, persistencia de la proyección antes del marcador, cancelación dual y reconciliación del cron.

## Diagnóstico causal

Los datos actuales demuestran que los seis estados siguen desincronizados y que no hay marcadores `BOOKING_CANCELED` ni metadatos/alertas de reconciliación para esos casos. **No demuestran por sí solos** si la causa es ausencia de entrega del webhook, código Velo no publicado, job no instalado/ejecutado, o error de ejecución previo a la escritura. El contexto Wix consultado continúa en estado `Draft`; no se acredita el SHA efectivamente publicado.

## Límites de seguridad

- No se ejecutó `reconcileMissingConfirmedBookingProjections`: es un proceso mutador que actualiza `CitasF2` y crea alertas.
- No se reinyectaron eventos ni se forzó la cancelación desde CMS.
- Las dos reservas SIMPLE pagadas siguen requiriendo conciliación financiera independiente. `PAID` no prueba movimiento bancario ni autoriza reembolso, rectificativa o asiento contable.
- La pareja DUAL_F1/DUAL_F2 no debe repararse cancelando o recreando bookings; ambas reservas nativas ya figuran canceladas. La reconciliación solo debe actualizar proyecciones tras confirmar el código desplegado y la ejecución controlada del job.

## Siguiente condición de aceptación

1. Acreditar el SHA de Velo publicado y el registro de `wixBookingsV2_onBookingCanceled`.
2. Acreditar el estado/ejecución del cron `reconcileMissingConfirmedBookingProjections` en el sitio publicado.
3. Clasificar los dos casos SIMPLE `PAID` y su ledger fuente antes de cualquier compensación financiera.
4. Ejecutar una única reconciliación controlada y comprobar read-back de las seis filas y alertas, con traceId y sin escribir pagos/ledger.

**Conclusión:** B-05 sigue abierto en Runtime. La lógica correctiva existe en código y está cubierta offline; la ejecución real no está acreditada. No se debe marcar PASS ni modificar datos por inferencia.