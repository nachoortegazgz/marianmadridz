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

## Incidencia adicional — transacción sintética ff02de8a68a3c0ed (28-12-2026)

### Evidencia Runtime / tenant
- ControlOperativo _id=ff02de8a68a3c0ed: FAILED_RETRYABLE; F1 COMPENSATION_PENDING, booking 029b64eb-a850-40d1-97fe-a5d1db92a7e5, Writer CREATED; F2 INTENT, sin bookingId.
- Cola ControlOperativo _id=475fed2c-d511-4574-af71-7a92e6b88a8a: CANCEL_BOOKING/PENDING, attempts 0, lastError Cannot read properties of undefined (reading '__type').
- Bookings Reader V2 confirmó F1 CREATED, revisión 1. La consulta F2 se ejecutó con campos de filtro documentados (bookedEntity.item.slot.serviceId, recurso, startDate, endDate, contactDetails.contactId y createdDate) y devolvió cero resultados.
- Se canceló selectivamente F1 por Bookings Writer V2 con revisión 1, notifyParticipants=false y sin withRefund. Respuesta Wix: CANCELED, revisión 2. Read-back Reader V2 confirmó CANCELED.
- Proyección CitasF2 del booking F1 se actualizó por evento Wix a CANCELED. La fila es una proyección webhook SIMPLE con pairToken vacío; no se usa como fuente de relación dual.
- Tras cancelar, la cola CANCEL_BOOKING seguía PENDING y la transacción seguía FAILED_RETRYABLE. No se ejecutó cron ni se modificó manualmente CMS. La reconciliación transaccional queda pendiente del consumidor de compensaciones / recuperación controlada.
- F1 tenía selectedPaymentOption=OFFLINE y paymentStatus=UNDEFINED. No se observó checkout, order ni pago. channelType=PRESENCIAL identifica el canal de pago registrado; la reserva se envió desde la web, pero no se acreditó selección de pago online.
- Servicio F2 (Get Service): hidden=true, onlineBooking.enabled=false, payment.options={online:false,inPerson:true}, schedule d8d17baf-b310-4a9b-bac7-6427ee4a540c, revision 20.
- Servicio F1: hidden=false, onlineBooking.enabled=true, payment options online/inPerson true, schedule 7f084e8a-c237-454b-8780-f3d10bbf5478, revision 142.
- La disponibilidad F2 expuso el slot y el recurso Andrea, pero bookable=false por bookOnlineDisabled=true. El Writer F2 devolvió SLOT_NOT_AVAILABLE.

### Diagnóstico actualizado
La configuración nativa de F2 es la diferencia relevante más fuerte: servicio oculto y reserva online deshabilitada. La disponibilidad interna personalizada admite únicamente la violación bookOnlineDisabled, pero el Writer nativo sigue rechazando la creación. Esto apunta con alta probabilidad a que el Writer aplica la política nativa de reserva online; no se afirma que sea la única causa porque no se dispone del payload de Writer observado en Runtime ni de una prueba controlada con configuración alternativa.

El canal PRESENCIAL/OFFLINE no demuestra un defecto de transporte de la reserva: el HTML del widget tiene el selector de pago presencial marcado por defecto. La etiqueta del operador «reserva online» describe la reserva hecha desde la web, no necesariamente el medio de pago.

### Límites y decisión
- No se habilitó onlineBooking para F2 ni se alteró su política. Aunque hidden=true impide mostrar el servicio en las páginas de reserva, activar onlineBooking podría abrir una vía de reserva directa y contradice el contrato vigente de F2; requiere evaluación y autorización específica.
- No se usó skipAvailabilityValidation, no se creó otra reserva, no se inició checkout, no hubo pagos, notificaciones, AEAT, ejecución de jobs ni escrituras CMS manuales.
- Siguiente prueba necesaria: aislar en un entorno Wix de prueba el comportamiento de Bookings Writer con F2 oculto y onlineBooking.enabled=true, comprobar que el cliente no puede reservar por URL directa y verificar que el backend puede crear F2. Hasta entonces, F2 Writer Runtime permanece BLOCKED.
### Compatibilidad Writer y divergencia Runtime/GitHub
- La especificación oficial de Create Booking V2 no declara un parámetro internalPhase ni una excepción para bookOnlineDisabled. El único ajuste documentado que omite el chequeo de disponibilidad es flowControlSettings.skipAvailabilityValidation=true; el contrato del proyecto lo prohíbe y no se utilizó. Referencia: https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking.
- [Verificado en GitHub main] bookingSaga.js (blob SHA 932e3aa233acdbc953e07e044d142c3e40155a5c) contiene el parser que persiste NOT_CREATED solo ante SLOT_NOT_AVAILABLE explícito. bookingCore.js (blob SHA d716fbb8f37b358c450f7806b1784236f5827d54) usa Reader V2 para recuperar reservas nativas.
- [Wix Runtime] La revisión publicada observada es 16870. La transacción real de prueba conserva F2=INTENT pese al error SLOT_NOT_AVAILABLE, y la cola conserva el TypeError __type de la lectura de compensación. Estos dos comportamientos no concuerdan con la ruta actual de main inspeccionada.
- [Inferencia, no prueba] La evidencia es compatible con que la revisión Wix 16870 no tenga sincronizadas las correcciones de main posteriores a PR #1840. No existe read-back del código publicado que permita afirmar el SHA ejecutado en Wix; GitHub main no demuestra despliegue.
- [Verificado en repositorio, Runtime no comprobado] jobs.config declara runPendingCompensationsJob a las 30 de cada hora en Europe/Madrid. El job procesa varios tipos de compensación/recuperación y no se ejecutó manualmente. La activación efectiva del cron Runtime sigue sin acreditarse.
- La ejecución programada, si está activa, debe leer F1 ya CANCELED, reconciliar la proyección y correlacionar la compensación por bookingId. Como F2 sigue INTENT, no debe declarar la transacción completa COMPENSATED; el resultado esperado es reparación/reconciliación pendiente, no reapertura de idempotencia.