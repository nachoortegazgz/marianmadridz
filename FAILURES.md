# FAILURES

## Corte verificado — 2026-12-24

- **CI:** PR #1772 integrada en `86487b09bd89156f789f0665c65564882551b955`; Backend, Documentation y Wix platform guards SUCCESS; 0 PR abiertas.
- **Wix Test Site:** GetSiteContext Draft; 9 páginas estáticas y 2 dinámicas con `published=false`; List Published Site URLs devuelve `[]`. Booking QA run `51583804453` falla HTTP antes del submit; no hizo escrituras. Workflow de reserva ahora manual-only.
- **Caja:** `CajaActual=0`; no existe singleton abierto/cerrado. `HistoricoCierresZ=0`. El movimiento único de 25 EUR es sintético QA y permanece `not-projected`; no se modificó.
- **Reconciliación financiera:** 19 reservas nativas CANCELED/PAID carecen de proyección CitasF2 (la colección contiene 3 filas, ninguna coincide). Se crearon entre abril y noviembre; no inferir que sean pruebas ni que exista refund.
- **Pedido POS #10018:** 204,50 EUR, PAID/APPROVED, pago Cash, sin refund, canal POS; no tiene fila correspondiente en TransaccionesTPV. El guard existente lo deriva a revisión manual; no ejecutar recovery fiscal.
- **Webhook claims:** 2 FAILED_RETRYABLE (BOOKING_CREATED y BOOKING_CANCELED), attempts=1/version=2, error genérico HANDLER_FAILED. No se dispone de log Runtime correlacionado; no replayar ni mutar.
- **Compensaciones históricas:** 0 filas COMPENSATION en ControlOperativo actual; las tres filas PENDING_RECOVERY de noviembre no aparecen. No hay evidencia de cuándo/cómo desaparecieron; no declararlas resueltas.
- **Idempotencia:** consulta de colección `ProcessedEvents` devuelve Collection not found; el runtime actual registra claims en ControlOperativo. No crear una colección paralela sin un consumidor demostrado.
- **Payments:** simulador confirmado por el propietario; los registros históricos PAID descritos arriba no están clasificados individualmente como simulados.
- **SharePoint:** flags general y QA annotations false; Graph preflight, ACL y upload/read-back SHA-256 no acreditados.
- **AEAT:** conexión externa no disponible; producción fiscal, escrituras y comunicaciones siguen deshabilitadas. No modificar módulos AEAT sellados.

## Aceptación pendiente

- Propietario publica primera versión desde Wix Editor; después se habilita Test Site y se ejecuta manualmente Bookings QA SIMPLE/DUAL.
- Propietario clasifica las 19 reservas canceladas pagadas y el pedido POS #10018 como sintéticos o reales; no se cambia estado ni se crea refund/asiento hasta esa clasificación.
- Diagnosticar los 2 claims fallidos con log Runtime correlacionado; comprobar efectos parciales antes de cualquier reintento.
- Ejecutar smoke TPV autenticado y pruebas de pagos simulados con read-back, solo en Test Site accesible.
- SharePoint sigue fuera del cutover hasta preflight ruta/ACL y upload/read-back sintético autorizado.

## Límites

- AEAT desconectada: `TEST_EXTERNAL`, sin producción, escrituras fiscales ni comunicaciones externas. No modificar `aeat*.js` ni `services/aeat_validator/`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- QA solo con identidad sintética y marcador canónico `QA-`; no secretos/PII en logs o commits.
