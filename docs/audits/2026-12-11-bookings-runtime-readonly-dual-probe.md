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
