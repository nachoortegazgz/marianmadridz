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

- Todas las llamadas fueron GET/POST de consulta; `hasMutations=false`.
- No se crearon reservas, carritos, checkouts, pedidos, pagos, contactos ni registros CMS.
- No se ejecutaron webhooks, automatizaciones, jobs ni crons.
- Los slots son datos de disponibilidad nativos; no son reservas ni una prueba E2E.
- El sitio está en Draft y no se conoce el SHA guardado/publicado. No declarar PASS de Wix Runtime para el código.

**Fuente de API:** [End-to-End Booking Flow — Wix Bookings](https://dev.wix.com/docs/api-reference/business-solutions/bookings/skills/end-to-end-booking-flow) y [Query Data Items — Wix CMS](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items).

## Revalidación adicional — 2026-12-11 14:55 CET

Consulta repetida mediante Wix `ExecuteWixAPI` contra Time Slots V2, con `includeResourceTypeIds=STAFF_RESOURCE_TYPE_ID` y ubicación de negocio explícita. La comparación usa aritmética de fecha/hora local (sin reinterpretar los valores `LOCAL_DATE_TIME` como UTC).

| Métrica | Resultado |
|---|---:|
| F1 slots | 67 |
| F2 slots | 65 |
| F1 reservables | 67 |
| F2 con `bookOnlineDisabled=true` | 65 |
| Parejas con mismo staff y gap exacto de 30 min | 53 |
| Recursos staff comunes por pareja de muestra | 3 |

Muestra confirmada: F1 08:30–09:00 → F2 09:30–10:10; otras franjas consecutivas cada cinco minutos mantienen el mismo gap y tres recursos comunes.

Esta repetición confirma la compatibilidad nativa de disponibilidad, no la ejecución del código de `bookingSaga.js`. `writesPerformed=false`; no se crearon ni modificaron entidades. El sitio continúa en Draft y el SHA de código no está acreditado como sincronizado.

**Método:** POST de consulta `https://www.wixapis.com/_api/service-availability/v2/time-slots` para ambos servicios, con `timeZone=Europe/Madrid`, fecha 2026-12-12 y límite de 1000 resultados.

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

**Seguridad:** cuatro GET de lectura; `hasMutations=false`. Sin reservas, carritos, checkout, pedidos, pagos, notificaciones, CMS writes, jobs ni crons.
