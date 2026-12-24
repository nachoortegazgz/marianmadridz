# FAILURES

## Corte verificado — 2026-12-24

- **PR #1768 integrada:** merge `709303cb9f3887347b755ae4ce21b58ddbfd7617`. Backend, Documentation y Wix platform guards SUCCESS; suite offline completa: 1.544 tests, 0 fallos.
- **Runtime reproducido:** workflow Bookings QA write `51581612878` falló antes de Playwright en `Validate QA member state and identity secrets`: faltaban los tres secretos de identidad. La comprobación de storage state de miembro pasó; no se ejecutó ninguna reserva ni escritura.
- **Confirmación del propietario (12:57 Europe/Madrid):** colecciones de prueba seguras, entorno Wix sin actividad real en modo test y Payments simulado. Sustituye la premisa previa de que el Test Site no era apto para QA write; es atestación del propietario, no resultado de read-back.
- **Wix:** GetSiteContext devuelve MARIAN MADRID Draft, Editor clásico y Velo activo. No está acreditado qué SHA está cargado en el Editor.
- **TPV:** runner E2E exige Preview autenticado, SHA inmutable, identidad QA y gates explícitos; workflow actual read-only. Falta ejecutar la batería en Preview.
- **Reservas:** se sustituye la identidad QA dependiente de secretos por identidad sintética reservada `example.test`; storage state autenticado continúa protegido por secret. La nueva ejecución deberá acreditar SIMPLE y DUAL, persistencia, IDs y cero solicitudes de pago.
- **Payments:** el simulador está confirmado por el propietario, pero el flujo de pagos no ha sido probado en Runtime.
- **SharePoint:** flags general y QA annotations false; Graph preflight, ACL y upload/read-back SHA-256 no acreditados. No activar writers.
- **AEAT:** conexión externa no disponible; producción fiscal, escrituras y comunicaciones siguen deshabilitadas. No modificar módulos AEAT sellados.

## Criterios de aceptación pendientes

- Reejecutar Bookings QA con identidad sintética y acreditar SIMPLE/DUAL, persistencia, IDs y ausencia de pagos/notificaciones.
- Verificar SHA desplegado en Wix Editor Preview y ejecutar batería TPV autenticada.
- Probar pagos simulados separadamente, con read-back de órdenes/transacciones y sin gateway real.
- Verificar perfiles STAFF/PROPIETARIO/no-STAFF, eventos, idempotencia y concurrencia Runtime.
- SharePoint fuera del cutover hasta preflight ruta/ACL y upload/read-back sintético autorizado.

## Límites vigentes

- AEAT desconectada: `TEST_EXTERNAL`, sin producción, escrituras fiscales ni comunicaciones externas. No modificar `aeat*.js` ni `services/aeat_validator/`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- QA solo con identidad sintética y marcador canónico `QA-`; no secretos/PII en logs o commits.
