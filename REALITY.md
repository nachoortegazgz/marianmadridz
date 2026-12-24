# REALITY — corte verificado 2026-12-24

- **GitHub:** PR #1768 integrada en `main` (`709303cb9f3887347b755ae4ce21b58ddbfd7617`); PR #1769 integrada (`3a268592affe087d85c2eed20dcbc26a835a5628`). PR #1769 CI SUCCESS: Backend offline, Documentation quality y Wix platform guards. Layer 1/2 y suite offline completa SUCCESS.
- **Wix:** GetSiteContext devuelve MARIAN MADRID **Draft**, Editor clásico, Velo activo, EUR y Europe/Madrid. No acredita SHA sincronizado ni Runtime.
- **Confirmación del propietario (12:57 Europe/Madrid):** colecciones de prueba seguras; Wix en modo test, sin actividad real; Payments simulado. Autoriza pruebas sintéticas con marcador QA en el entorno designado. Es una atestación del propietario, no un read-back técnico.
- **CMS / datos:** usar el entorno de prueba confirmado y marcadores `QA-YYYYMMDD-XXXXXXX`; no tratar registros de prueba como actividad comercial. No borrar evidencias heredadas.
- **TPV:** lock/CAS, bootstrap, operaciones y conciliación cubiertos offline. Runner E2E exige Preview autenticado, SHA inmutable, identidad QA y gates explícitos; workflow actual read-only. No se ha ejecutado apertura ni ciclo TPV Runtime.
- **Reservas:** saga simple/dual y compensaciones cubiertas offline. Workflow write QA con identidad sintética reservada `example.test`, canal PRESENCIAL, sin checkout/pago y notificaciones de participantes desactivadas. Run `51581612878` pasó storage state pero paró por falta de secretos de identidad; run `51582160707` validó identidad y storage state, pero paró en tests offline por ejecutar node:test sin el loader de alias Velo. Ninguno llegó a Playwright ni escribió reservas.
- **Payments:** simulador de pruebas confirmado por el propietario; no se ha probado aún el flujo de pagos simulado en Runtime.
- **SharePoint:** `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `QA_ANNOTATIONS_SYNC_ENABLED=false`. Graph preflight, ACL y upload/read-back SHA-256 no ejecutados; mantener writers cerrados.
- **AEAT — único bloqueo de integración externa:** conexión/gateway AEAT no disponible. Mantener `TEST_EXTERNAL`, `PRODUCTION_APPROVED=false`, fiscal writers y comunicaciones externas `false`; no modificar `aeat*.js` ni `services/aeat_validator/`.
- **Staff:** `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- **Runtime/publicación:** E2E autenticado no ejecutado; SHA cargado en Wix Editor no acreditado. No se ha publicado desde el agente.
- **Decisión:** desarrollo y QA sintético continúan; AEAT sigue desconectada. Publicación/cutover tras verificar el SHA en Wix Preview y cerrar aceptación funcional. CI offline no equivale a Runtime PASS.
