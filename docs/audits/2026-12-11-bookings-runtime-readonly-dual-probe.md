# Bookings Runtime — prueba read-only de reserva dual

**Fecha de consulta:** 2026-12-11 · **Ventana consultada:** 2026-12-12, 08:00–18:00 `Europe/Madrid`
**Sitio:** `188bed94-177c-4bc9-a9f0-35080d874f3e` · **Código GitHub observado:** `eb9f0a12e77ee28eb9b5b20ba34bab049681e46f`
**Entorno Wix:** Draft. No se acredita que el código de ese SHA esté sincronizado.

## Resultado

| Dato | F1 | F2 |
|---|---:|---:|
| Servicio | Coloración Raíces Perfectas | F2-Coloración Raíces Perfectas |
| ID | `0f7da27a-402e-47ce-9ae1-42881656575d` | `7f9b42e0-53d9-4d45-a2c9-ee1ac219d833` |
| Visibilidad | Visible | Oculta |
| Reserva online | Activada | Desactivada |
| Duración nativa | 30 min | 40 min |
| Precio | 42 EUR | NO_FEE |

CMS `ServiciosCatalogo` devolvió 95 elementos. Registro F1 `18f09575-476e-4c98-8680-59e6680fedeb`: `exposureDuration=30`, `phase1Duration=30`, `phase2Duration=40`, `totalDuration=100`, `linkedPhases` apunta a F2. Registro F2 `3bebc5b8-8766-4224-9f8e-21ae19bfccba`: `exposureDuration=0`, `phase1Duration=40`, `phase2Duration=0`, `totalDuration=40`. El gap canónico procede de F1, no de F2.

Time Slots V2 devolvió 67 slots F1 y 65 F2. Al incluir el tipo de recurso de staff, se encontraron 53 pares candidatos con:
- F2.start = F1.end + 30 minutos.
- Los mismos tres recursos disponibles en ambas fases.
- F1 `bookable=true`.
- F2 `bookable=false`, con `bookOnlineDisabled=true`.

Ejemplo: F1 08:30–09:00; F2 09:30–10:10; gap 30 min; tres recursos comunes.

## Diagnóstico

La configuración nativa de Wix coincide con el diseño: F2 no debe aparecer como servicio reservable online. Que la API devuelva franjas F2 no es un defecto; el bloqueo online es correcto. La consulta acredita compatibilidad de disponibilidad para el mismo profesional y el gap, pero no prueba la ejecución de la saga, creación interna de F2, checkout exclusivo de F1 ni persistencia CitasF2.

## Límites de seguridad y evidencia

- La primera fase de esta auditoría fue read-only; posteriormente se añadieron fixtures de prueba explícitamente autorizados, documentados al final.
- No se crearon carritos, checkouts, pedidos ni pagos.
- No se ejecutaron webhooks, automatizaciones, jobs ni crons.
- Los slots son datos de disponibilidad nativos; no son reservas ni una prueba E2E del código.
- El sitio está en Draft y no se conoce el SHA guardado/publicado. No declarar PASS de Wix Runtime para el código.

**Fuente de API:** [End-to-End Booking Flow — Wix Bookings](https://dev.wix.com/docs/api-reference/business-solutions/bookings/skills/end-to-end-booking-flow) y [Query Data Items — Wix CMS](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items).

## Revalidación de servicio nativo y proyección CMS — 2026-12-11

Se ejecutaron GET read-only de Bookings Services V2 y Wix Data Items para los dos IDs conocidos. Ambos pares de respuestas devolvieron HTTP 200.

| Campo | F1 nativo | F1 CMS | F2 nativo | F2 CMS |
|---|---|---|---|---|
| hidden / clientHidden | false | false | true | true |
| onlineBooking.enabled / onlinePayment | true | true | false | false |
| Duración | 30 min | 30 min | 40 min | 40 min |
| Tarifa | FIXED, 42 EUR | 42 EUR | NO_FEE | 0 EUR |
| payment.options.online | true | true | false | false |
| payment.options.inPerson | true | true | true | false |
| Staff configurado | 3 | — | 3 | — |

CMS F1 confirma `exposureDuration=30`, `phase1Duration=30`, `phase2Duration=40`, `totalDuration=100` y `linkedPhases=F2`. CMS F2 conserva `exposureDuration=0`, `phase1Duration=40`, `phase2Duration=0`, `totalDuration=40`.

**Discrepancia confirmada:** F2 tiene `payment.options.inPerson=true` en Bookings V2, mientras CMS mantiene `inPersonPayment=false`. Su tarifa nativa es `NO_FEE`, su reserva online está deshabilitada y el CMS indica precio cero. No se ha modificado ninguna fuente. La diferencia coincide con la clase de discrepancia histórica documentada en la issue #522; no debe normalizarse automáticamente sin resolver la autoridad del campo. El código de la saga crea F2 con `selectedPaymentOption=OFFLINE`; esta consulta no ejecuta esa creación ni demuestra su resultado.

**Duración nativa:** procede de `schedule.availabilityConstraints.durations[0].minutes` y `sessionDurations[0]`; no del campo `durationInMinutes` en la respuesta.



## Fixtures QA creados en agenda y CMS — 2026-12-11

**Autorización:** petición explícita del usuario; sitio sin actividad comercial real.
**Run:** `MM-QA-RUN-20261211-01`
**Fecha de agenda:** 2026-12-12 · `Europe/Madrid`

Se crearon y verificaron tres reservas nativas de demostración en Bookings V2:

| Tipo | Identificador | Hora local | Estado | Pago |
|---|---|---|---|---|
| DUAL_F1 | `MM-QA-DUAL-20261212-01-F1` | 08:30–09:00 | CONFIRMED | NOT_PAID |
| DUAL_F2 | `MM-QA-DUAL-20261212-01-F2` | 09:30–10:10 | CONFIRMED | EXEMPT |
| SIMPLE | `MM-QA-SIMPLE-20261212-01` | 10:30–11:00 | CONFIRMED | NOT_PAID |

Las tres reservas tienen `demo=true`; no se proporcionaron email ni teléfono. Se asignó el mismo recurso staff a F1 y F2. La fase F2 conserva el gap exacto de 30 minutos y no se habilitó online.

**Excepción técnica F2:** el Create Booking estándar rechazó F2 con `SLOT_NOT_AVAILABLE` porque Wix expone el servicio oculto con `bookOnlineDisabled=true`. Tras volver a consultar el slot exacto y verificar que el mismo recurso staff seguía disponible, se creó exclusivamente esta reserva demo con `flowControlSettings.skipAvailabilityValidation=true`. Es un override administrativo de test; no acredita ni sustituye la validación de disponibilidad que debe ejecutar la saga productiva. F1 y SIMPLE se crearon con validación estándar.

Se insertaron tres proyecciones en `CitasF2`, cada una con:
- `recordNature=PRUEBA`.
- `meta.demo=true`, `meta.recordNature=PRUEBA`.
- `meta.fixtureId`, `meta.testRunId`, `traceId` y `pairToken` compartido por F1/F2.
- `meta.environment=WIX_DRAFT`, `meta.commitSha=NOT_SYNCED`.
- Fechas DATETIME ISO UTC, `dateYmd=2026-12-12`, importes numéricos y estados Wix válidos.

**Read-back final:** Bookings Reader V2 HTTP 200, 3/3 reservas encontradas, 3/3 `CONFIRMED`, 3/3 `demo=true`. CMS Query HTTP 200, 3/3 filas encontradas, 3/3 marcadas `PRUEBA`, 3/3 con `meta.demo=true`; las dos filas duales comparten `pairToken=MM-QA-DUAL-20261212-01`.

IDs:
- Booking F1: `f8d90487-7242-46ee-888b-366a80237200`.
- Booking F2: `a1ceb727-a77d-42a4-a79a-c10e4139d221`.
- Booking SIMPLE: `bdf3d79e-c88b-4e09-95ac-773f4aa54ddc`.
- CMS F1: `c58ab57f-5b65-4dd4-b597-9f983e085916`.
- CMS F2: `62bacd3c-d4d4-463d-b7f0-c4618dce6205`.
- CMS SIMPLE: `18423f1c-a31c-40e2-bd0a-3d0070f90fed`.

No se creó carrito, checkout, pedido ni pago. Las reservas F1/SIMPLE permanecen `NOT_PAID`; F2 `EXEMPT`. Las notificaciones a participantes y recordatorios SMS se desactivaron en las llamadas. No se ejecutaron crons ni automatizaciones.

**Límite:** estas reservas y proyecciones son fixtures creados por API de administración, no resultado de ejecutar `bookingSaga.js` ni de la UI de reserva. La prueba E2E del código Velo sigue pendiente de sincronizar el SHA en Wix y ejecutar el flujo real. La marca `demo=true` y los identificadores `MM-QA-...` permiten reconocer y filtrar los fixtures.
