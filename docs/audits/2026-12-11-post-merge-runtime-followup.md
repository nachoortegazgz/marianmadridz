# Seguimiento post-fusión y gate Runtime — 2026-12-11

## Baseline confirmado

- Repositorio: `nachoortegazgz/marianmadridz`.
- `main`: `eb9f0a12e77ee28eb9b5b20ba34bab049681e46f`.
- PR #1095, #1096 y #1097: cerradas y fusionadas por Squash.
- El sitio Wix Marian Madrid sigue devolviendo estado **Draft**, Editor Clásico y Velo habilitado. Última actualización indicada por Wix: 2026-12-09.
- No se ha acreditado que Wix ejecute el SHA actual de GitHub. No se ha publicado ni sincronizado código desde esta intervención.

## CI post-fusión sobre main

Ejecuciones asociadas al push del commit actual:

- Backend quality gates: [run 48790720809](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48790720809) — **SUCCESS**.
- Secret scanning: [run 48790720813](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48790720813) — **SUCCESS**.

Salida literal del job Backend quality gates:

- Layer 1: 52 suites, 642 PASS, 0 FAIL.
- Layer 2: 26 suites, 293 PASS, 0 FAIL.
- Suite offline completa: 140 suites, 1.227 PASS, 0 FAIL, 0 suites fallidas.
- `crons.booking-projection-reconciliation.test.mjs`: 7/7 PASS.
- `events.booking-canceled.integrity.test.mjs`: 7/7 PASS.
- Tres verificadores de contratos SDK Wix: SUCCESS.
- ESLint: SUCCESS.
- `npm audit` y publicación del informe: pasos SUCCESS. La ejecución comprueba y bloquea vulnerabilidades HIGH/CRITICAL; este log no se usa para afirmar un recuento total de vulnerabilidades.
- Se registran avisos de obsolescencia de Node 20 en acciones y de dependencias/deprecaciones; no fallaron los gates.

Esto acredita CI offline sobre el commit de GitHub, no ejecución de Velo ni Runtime Wix.

## Revisión de código posterior a la fusión

**[Verificado en código]**

- `src/backend/events.js` exporta `wixBookingsV2_onBookingCanceled` y lo envuelve en `_runClaimedWixEvent`, con claim idempotente por evento.
- El handler actualiza la proyección `CitasF2` antes de persistir el marcador `BOOKING_CANCELED`; si la proyección no existe o falla la lectura/escritura, propaga error y no marca el evento como procesado.
- `src/backend/crons.js` contiene `reconcileMissingConfirmedBookingProjections`; consulta Bookings Reader V2 en estados CONFIRMED y CANCELED. Para CANCELED actualiza solo el estado de la proyección y metadatos de reconciliación; los pagos PAID/PARTIALLY_PAID/REFUNDED generan revisión financiera, sin escribir movimientos ni asientos.
- `src/backend/jobs.config` declara el cron `reconcileMissingConfirmedBookingProjections` a los minutos 15 y 45 de cada hora, zona `Europe/Madrid`.
- Las pruebas offline incluyen replay idempotente, reserva pagada cancelada sin movimiento fiscal y cancelación de ambas fases duales solo cuando ambas reservas nativas están canceladas.
- **Contrato oficial Wix Velo:** [Bookings V2 — onBookingCanceled](https://dev.wix.com/docs/velo/events-service-plugins/bookings/events/on-booking-canceled) confirma el nombre exportado `wixBookingsV2_onBookingCanceled`, el payload `event.metadata.id` + `event.data.booking._id`, y marca el evento como Developer Preview. Wix indica que los backend events no funcionan en Preview. La coincidencia del export en GitHub no acredita su registro ni entrega en el sitio publicado.

## Hallazgo Runtime B-05 — sin cambios

La auditoría read-only anterior detectó seis divergencias entre `CitasF2` y Bookings Reader V2; el detalle está en [auditoría CitasF2](2026-12-11-citasf2-native-cancellation-drift.md).

No se ejecutó el cron. La corrección es mutadora sobre CMS y alertas. No se deben reparar las dos reservas SIMPLE PAID mediante reembolso, rectificativa o asiento inferido. Tampoco se debe alterar la pareja dual cancelada nativamente.

## Gate operativo

**NO-GO para reconciliación Runtime y pruebas con escrituras** mientras Wix siga en Draft y no se acredite la versión de código que ejecuta el sitio.

Orden seguro pendiente:

1. Sincronizar el código del repositorio con Wix Editor Clásico por el mecanismo soportado para el proyecto y acreditar la versión guardada/publicada; no declarar despliegue por el mero estado de GitHub.
2. En sitio publicado, comprobar que el handler de evento está registrado y que el cron figura instalado/ejecutable. Los exports del repositorio y `jobs.config` no prueban registro efectivo en Wix.
3. Revisar individualmente los dos casos SIMPLE PAID contra su movimiento fuente y dejar la decisión financiera fuera del cron.
4. Ejecutar una única reconciliación controlada solo después de verificar SHA y precondiciones; read-back de las seis filas y alertas, sin escribir pagos ni ledger.
5. Repetir lectura de Bookings/CitasF2 para acreditar que no quedan divergencias.

## Evidencia y límites

- **[Verificado en GitHub]** merges, SHA de main y workflows post-fusión.
- **[Verificado en CI offline]** resultados y métricas indicados arriba.
- **[Verificado en código]** exports del handler, lógica de reconciliación y configuración declarativa del cron.
- **[Verificado en Wix read-only]** estado Draft y configuración general del sitio.
- **[No comprobado]** SHA Velo sincronizado/publicado, registro real del handler, instalación/ejecución del cron, entrega de eventos, corrección Runtime de las seis proyecciones.
- No se han ejecutado crons, automatizaciones, escrituras CMS, reservas, pagos ni publicaciones.
