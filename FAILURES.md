# FAILURES

## Corte verificado — 2026-12-24

- **CI main `e5ae6e8979ba347f5fa16e7a685103d687776be2`:** Backend offline quality gates SUCCESS (run `51567966976`); Documentation quality SUCCESS (run `51567966969`). Layer 1/2, suite offline completa, P0 tests, SDK Cart/Transactions/TPV y ESLint SUCCESS.
- **Runtime reproducido en esta intervención:** ninguno. No se ejecutó Playwright autenticado ni se consultó storage state.
- **Confirmación del propietario (12:57 Europe/Madrid):** colecciones de prueba seguras, entorno Wix sin actividad real en modo test y Payments simulado. Sustituye la premisa documental anterior de que el Test Site no era apto para QA write. La confirmación es una atestación del propietario, no un resultado técnico de read-back.
- **Wix:** GetSiteContext devuelve MARIAN MADRID Draft, Editor clásico y Velo activo. No está acreditado qué SHA está cargado en el Editor.
- **TPV:** runner existente permite E2E write solo en Editor Preview y exige gates de identidad, QA, efectos externos y datos; workflow actualmente read-only. Falta ejecutar la batería en Preview.
- **Reservas:** el workflow write estaba bloqueado por la premisa anterior de CMS LIVE compartido. Se está sustituyendo por un runner de QA con marcador canónico `QA-`, canal presencial/offline y cero checkout/pagos; requiere secretos de miembro e identidad QA. El runner conserva las reservas sintéticas para inspección.
- **SharePoint:** flags general y QA annotations false; Graph preflight, ACL y upload/read-back SHA-256 no acreditados. No activar writers por este cambio.
- **AEAT:** conexión externa no disponible; producción fiscal, escrituras y comunicaciones siguen deshabilitadas. No modificar los módulos AEAT sellados.

## Criterios de aceptación pendientes

- Verificar el SHA desplegado en Wix Editor Preview y ejecutar la batería TPV autenticada.
- Ejecutar workflow de reservas QA y acreditar reservas simples/duales, persistencia, IDs y ausencia de solicitudes de pago/notificaciones.
- Ejecutar pruebas de pagos simulados separadas, con read-back de órdenes/transacciones y sin gateway real.
- Verificar permisos STAFF/PROPIETARIO/no-STAFF, eventos, idempotencia y concurrencia en Runtime.
- SharePoint permanece fuera del cutover hasta preflight de ruta/ACL y upload/read-back sintético autorizado.

## Límites vigentes

- AEAT desconectada: `TEST_EXTERNAL`, sin producción, escrituras fiscales ni comunicaciones externas. No modificar `aeat*.js` ni `services/aeat_validator/`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- QA solo con identidad sintética designada y marcador canónico `QA-`; no secretos/PII en logs o commits.
