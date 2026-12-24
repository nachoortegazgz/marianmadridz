# FAILURES

## Corte verificado — 2026-12-24

- **CI:** PR #1768, #1769 y #1770 integradas. PR #1770 Backend, Documentation y Wix platform guards SUCCESS; suite offline completa SUCCESS.
- **Bookings QA run `51582742648`:** storage state e identidad sintética validadas; Playwright se ejecutó. El crawler visitó la raíz una vez, encontró cero páginas de reserva y terminó `SIMPLE_BOOKING_ROUTE_NOT_DISCOVERED`. No llegó a ejecutar casos SIMPLE/DUAL ni realizó escrituras.
- **Lectura Wix que explica la corrección:** CMS `ServiciosCatalogo` devuelve 95 registros. Get Service confirma Corte Clásico como simple visible/bookable y Balayage Signature como F1 dual visible/bookable, con F2 vinculada y misma política. Las rutas exactas proceden de `service.urls.bookingPage`, no de slugs inferidos.
- **Confirmación del propietario:** colecciones seguras, entorno test sin actividad real y Payments simulado. Se autoriza QA sintético en el entorno designado; esta atestación no sustituye el resultado de Runtime.
- **Wix:** GetSiteContext devuelve MARIAN MADRID Draft. No está acreditado qué SHA está cargado en Editor.
- **TPV:** runner E2E exige Preview autenticado, SHA inmutable, identidad QA y gates explícitos; workflow actual read-only. Falta ejecutar la batería en Preview.
- **Payments:** simulador confirmado; flujo Runtime no probado.
- **SharePoint:** flags general y QA annotations false; Graph preflight, ACL y upload/read-back SHA-256 no acreditados.
- **AEAT:** conexión externa no disponible; producción fiscal, escrituras y comunicaciones siguen deshabilitadas. No modificar módulos AEAT sellados.

## Criterios de aceptación pendientes

- Reejecutar Bookings QA con rutas nativas explícitas; acreditar SIMPLE/DUAL, persistencia, IDs y cero solicitudes de pago/notificaciones.
- Verificar SHA desplegado en Wix Editor Preview y ejecutar batería TPV autenticada.
- Probar pagos simulados separadamente, con read-back de órdenes/transacciones y sin gateway real.
- Verificar perfiles STAFF/PROPIETARIO/no-STAFF, eventos, idempotencia y concurrencia Runtime.
- SharePoint fuera del cutover hasta preflight ruta/ACL y upload/read-back sintético autorizado.

## Límites vigentes

- AEAT desconectada: `TEST_EXTERNAL`, sin producción, escrituras fiscales ni comunicaciones externas. No modificar `aeat*.js` ni `services/aeat_validator/`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- QA solo con identidad sintética y marcador canónico `QA-`; no secretos/PII en logs o commits.
