# FAILURES

## Corte verificado — 2026-12-24

- **Integraciones:** PR #1768 y #1769 integradas en `main`; PR #1769 Backend, Documentation y Wix platform guards SUCCESS.
- **Bookings QA run `51581612878`:** storage state de miembro validada; falló antes de Playwright por falta de secretos de identidad. No se creó ninguna reserva.
- **Bookings QA run `51582160707`:** storage state e identidad sintética reservada validadas; falló en el paso de contratos offline porque se invocó `node --test` sin `src/backend/tests/loader.mjs`, requerido para resolver alias `backend/*`. No llegó a Playwright; no se ejecutaron escrituras.
- **Confirmación del propietario (12:57 Europe/Madrid):** colecciones de prueba seguras, entorno Wix sin actividad real en modo test y Payments simulado. Sustituye la premisa previa de que el Test Site no era apto para QA write; es atestación del propietario, no resultado de read-back.
- **Wix:** GetSiteContext devuelve MARIAN MADRID Draft, Editor clásico y Velo activo. No está acreditado qué SHA está cargado en el Editor.
- **TPV:** runner E2E exige Preview autenticado, SHA inmutable, identidad QA y gates explícitos; workflow actual read-only. Falta ejecutar la batería en Preview.
- **Payments:** simulador confirmado; flujo Runtime no probado.
- **SharePoint:** flags general y QA annotations false; Graph preflight, ACL y upload/read-back SHA-256 no acreditados.
- **AEAT:** conexión externa no disponible; producción fiscal, escrituras y comunicaciones siguen deshabilitadas. No modificar módulos AEAT sellados.

## Criterios de aceptación pendientes

- Reejecutar Bookings QA tras corregir loader; acreditar SIMPLE/DUAL, persistencia, IDs y cero solicitudes de pago/notificaciones.
- Verificar SHA desplegado en Wix Editor Preview y ejecutar batería TPV autenticada.
- Probar pagos simulados separadamente, con read-back de órdenes/transacciones y sin gateway real.
- Verificar perfiles STAFF/PROPIETARIO/no-STAFF, eventos, idempotencia y concurrencia Runtime.
- SharePoint fuera del cutover hasta preflight ruta/ACL y upload/read-back sintético autorizado.

## Límites vigentes

- AEAT desconectada: `TEST_EXTERNAL`, sin producción, escrituras fiscales ni comunicaciones externas. No modificar `aeat*.js` ni `services/aeat_validator/`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- QA solo con identidad sintética y marcador canónico `QA-`; no secretos/PII en logs o commits.
