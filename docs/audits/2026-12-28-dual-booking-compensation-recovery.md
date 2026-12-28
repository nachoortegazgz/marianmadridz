# Reservas duales — compensación parcial y reconciliación transaccional

Fecha: 2026-12-28 (Europe/Madrid)
Repositorio: `nachoortegazgz/marianmadridz`
Baseline `main`: `c76f2c6381309e60c460de63f4bb37b3339b24a9`

## Incidencia observada

El propietario informó de una saga dual en la que una fase devolvió `SLOT_NOT_AVAILABLE`, la otra creó una reserva nativa, y la cancelación compensatoria falló. Los reintentos posteriores fueron bloqueados por `Previous transaction failed`.

## Evidencia de tenant, solo lectura

Wix Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.

`GetSiteContext` devolvió estado **Published** en esta lectura. Esto contradice el snapshot histórico de `STATE-NOW.md` que describía Draft; no se ha cambiado el estado del sitio.

Reserva nativa consultada mediante Bookings Reader V2:
- Booking ID: `02235a5c-7405-4046-ab4e-4d97b66d9f39`.
- Estado: `CREATED`; revisión: `1`; `doubleBooked=false`; pago `UNDEFINED`.
- Inicio: `2026-12-30T09:45:00Z`; fin: `2026-12-30T10:25:00Z`.
- La reserva sigue existiendo; no se ha cancelado ni modificado.

Cola `ControlOperativo`:
- Compensación `38ee6b4f-8c97-4668-88bb-a3a022776f04`, tipo `COMPENSATION`, estado `PENDING`, intentos `0`.
- `lastError`: `Cannot read properties of undefined (reading '__type')`.
- Fase `F1`; revisión en cola `null`; el registro antiguo no contiene `pairToken`.

Transacción `ControlOperativo`:
- `pairToken`: `9b3e5154f857f827`; estado `FAILED_RETRYABLE`; `error=Error`.
- F1: `COMPENSATION_PENDING`, bookingId coincide con la reserva nativa; `writerStatus=CREATED`.
- F2: `INTENT`, sin bookingId; `writerCallStartedAt` existe, pero no hay `writerCallCompletedAt`, `errorCode` ni resultado persistido.
- El payload no persiste `resultUncertain`; el valor no pudo confirmarse en el registro almacenado.

No se ejecutaron escrituras CMS, cancelaciones, crons ni modificaciones de la reserva.

## Causa raíz y certeza

**Causa inmediata de la compensación fallida: alta certeza.**

El productor de compensación deja `revisionForQueue=null` si falla antes de obtener la reserva nativa y leer su revisión. El registro real tiene exactamente `revision=null`. Por tanto, el error `__type` se produjo en el paso de lectura `bookings.getBooking`, antes de llamar a `cancelBooking`; la cancelación no llegó a disponer de una revisión actual.

El flujo usaba `bookings.getBooking` para leer, mientras que Wix documenta Bookings Reader V2 como `extendedBookings.queryExtendedBookings` y el repositorio ya emplea este último para consultas nativas. Se sustituye esa lectura en la saga y en el worker de compensaciones por Reader V2, validando identidad y unicidad antes de utilizar `revision`.

La causa interna exacta del TypeError `__type` dentro del SDK no puede afirmarse sin stack trace de Runtime. La evidencia de revisión nula acota el fallo al paso de lectura, no al writer de cancelación.

**Estado de F2: no reconciliado.**

Aunque el propietario informa de `SLOT_NOT_AVAILABLE`, el registro transaccional no conserva ese código ni un resultado conocido: F2 sigue `INTENT`. El sistema no debe convertirlo automáticamente en `NOT_CREATED` en la recuperación de este registro antiguo. Se exige verificación explícita antes de permitir reintento.

## Correcciones en la rama

- Añadido `_getNativeBookingById` en `bookingCore.js`: consulta Reader V2 por `booking.id`, exige una única coincidencia y valida el ID.
- Saga y cron de compensación leen revisión y estado con el helper común; eliminada la lectura `bookings.getBooking` de esos dos flujos.
- Una respuesta exacta `SLOT_NOT_AVAILABLE` se persiste como `NOT_CREATED` en la fase correspondiente. No se clasifica como ausencia cuando el error es ambiguo o un timeout.
- Si la cancelación nativa falla, o una fase permanece sin resultado definitivo, la saga persiste `REPAIR_REQUIRED`; no sobrescribe el estado con `FAILED` ni libera explícitamente los locks. Los locks se dejan expirar por su lease.
- El cron, tras verificar `CANCELED` en Wix y actualizar la proyección, localiza la transacción por bookingId, marca la fase compensada y solo declara `COMPENSATED` cuando todas las fases están `COMPENSATED` o `NOT_CREATED`.
- Solo un estado `COMPENSATED` permite reabrir el mismo pairToken en una nueva petición explícita. No se genera un token alternativo para esquivar la idempotencia.
- Si la otra fase continúa `INTENT`, se mantiene `REPAIR_REQUIRED` para reconciliación manual.

## Pruebas y estado

Tests contractuales y unitarios añadidos/modificados:
- Lectura nativa de compensación por Reader V2.
- Propagación de fallo compensatorio a `REPAIR_REQUIRED`.
- Bloqueo de reintentos mientras una fase permanezca sin reconciliar.
- Reapertura del mismo pairToken solo tras estado compensado completo.
- Marcado `NOT_CREATED` solo para error explícito `SLOT_NOT_AVAILABLE`.

Ejecución de tests offline y CI: pendiente de ejecutar sobre el SHA final de la PR. No declarar PASS hasta que exista evidencia.

## Pendientes operativos

1. El booking nativo continúa `CREATED` y la compensación está `PENDING`; no se ha cancelado.
2. La cola antigua no contiene pairToken; el worker nuevo lo resuelve mediante búsqueda fuerte por bookingId.
3. Tras cancelar F1, la transacción antigua pasará a `REPAIR_REQUIRED` porque F2 sigue `INTENT`. El propietario/operador debe verificar el resultado F2 y solo entonces marcarlo `NOT_CREATED` o compensar la reserva F2 si existe.
4. No reintentar la reserva ni cambiar el pairToken hasta que ambas fases estén reconciliadas.
5. El sitio aparece Published en la lectura actual; no se ha desplegado, publicado ni cambiado la configuración Wix.

## Límites

Sin cobros, notificaciones, escritura de reserva, cancelación, cambio de CMS, ejecución manual del cron, modificación de automatizaciones, despliegue o publicación. La PR queda separada de `main` y requiere CI PASS y revisión antes de integración.
