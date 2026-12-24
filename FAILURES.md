# FAILURES

## Corte verificado — 2026-12-24 · main@3a3bac8c162b568f392d86134c537786cf879073

- **CI post-merge:** Backend offline quality gates SUCCESS (51562937048); Documentation quality SUCCESS (51562937132). La suite incluye tests P0, SDK eCommerce Cart/Transactions, SDK TPV y ESLint.
- **Runtime reproducido en esta iteración:** ninguno. No se ejecutó Test Site/Preview; los bloqueos siguientes son gates de entorno/evidencia, no fallos Runtime.
- **Wix:** GetSiteContext devuelve MARIAN MADRID Draft, Editor clásico y Velo activo. No está verificada la sincronización de SHA al Editor.
- **CMS:** colecciones propias LIVE compartidas con `?rc=test-site`. No ejecutar escrituras en Test Site mientras persista este aislamiento compartido.
- **TPV:** CajaActual permanece sin registro en el snapshot read-only de #1640; apertura de caja, bootstrap, autorización Runtime y read-back no acreditados.
- **Reservas:** falta aceptación Runtime de F1/F2, checkout, lifecycle, cancelación/compensación y agenda. La compra de prueba de servicios Bookings tiene la limitación documentada en #1212.
- **SharePoint:** flags general y QA annotations false. Ruta/ACL efectiva, Graph preflight y upload/read-back con SHA-256 no acreditados; no avanzar cursores ni activar writers.
- **Seguridad Git:** Branch API observó `main protected=false`; no se cambió la protección. Las entregas continúan por rama/PR.

## Hallazgos estáticos — no etiquetar como fallos Runtime

- `tpvAdminMigrations.web.js`: WebMethods administrativos sin call site frontend/automation localizado; uso manual no descartado.
- `events.js`: handlers Wix Bookings/eCommerce permanecen exportados; no confundir desactivar captura RAW con desactivar handlers.
- `src/backend/exports/sharePointSync.js`: paginación CMS/Bookings V2, cursores separados de caja, checkpoint por página, límite temporal y reanudación tienen cobertura offline. Graph/ACL siguen sin aceptación Runtime.

## Criterios pendientes de aceptación Runtime

- E2E autenticado Preview/Test Site read-only y verificación de SHA cargado.
- Autorización por perfil, entrega de eventos, persistencia/read-back e idempotencia.
- No ejecutar escrituras en Test Site mientras CMS propio siga compartido con LIVE.
- Preflight SharePoint y ACL efectiva; upload/read-back sintético solo tras aprobación específica y con flags cerrados hasta entonces.

## Límites vigentes

- AEAT permanece en TEST_EXTERNAL, sin producción, escrituras fiscales ni comunicaciones externas. No modificar `aeat*.js` ni `services/aeat_validator/`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- No secretos/PII en logs o commits; no escrituras CMS LIVE, pagos, reservas, notificaciones ni uploads no autorizados.
