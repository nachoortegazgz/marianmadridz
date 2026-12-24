# FAILURES

## Corte verificado — 2026-12-24

- **CI:** PR #1766 integrada en `46f1ecde189c26aabd827aeaaa51a258c4dccb33`; Backend offline quality gates SUCCESS (run `51563560604`); Documentation quality SUCCESS (run `51563560784`).
- **Runtime reproducido en esta iteración:** ninguno. No se ejecutó Test Site/Preview; los siguientes elementos son gates de entorno/evidencia, no fallos Runtime.
- **Wix:** GetSiteContext devuelve MARIAN MADRID Draft, Editor clásico y Velo activo. Sincronización de SHA al Editor y Runtime no verificados.
- **CMS:** colecciones propias LIVE compartidas con `?rc=test-site`. No ejecutar escrituras en Test Site mientras persista este aislamiento compartido.
- **TPV:** CajaActual permanece sin registro en el snapshot read-only de #525/#1640. Apertura, bootstrap, autorización Runtime, concurrencia y read-back no acreditados.
- **Reservas:** falta aceptación Runtime de F1/F2, checkout, lifecycle F2, cancelación/compensación y agenda. La compra de prueba de servicios Bookings no está soportada según la documentación Wix citada en #1212.
- **SharePoint:** flags general y QA annotations false. Ruta/ACL efectiva, Graph preflight y upload/read-back con SHA-256 no acreditados; no avanzar cursores ni activar writers.
- **Seguridad Git:** Branch API observó `main protected=false`; no se cambió la configuración.

## Criterios pendientes de aceptación Runtime

- E2E autenticado Preview/Test Site read-only y verificación del SHA cargado.
- Autorización por perfil, entrega de eventos, persistencia/read-back e idempotencia.
- Pruebas de escritura solo en tenant realmente aislado, sin efectos externos y con identidad QA autorizada.
- F1/F2: prueba soportada de ciclo de vida nativo; no simular checkout Bookings no soportado.
- SharePoint: preflight de ruta/ACL y upload/read-back sintético solo tras aprobación específica; flags permanecen cerrados.

## Límites vigentes

- AEAT permanece en TEST_EXTERNAL, sin producción, escrituras fiscales ni comunicaciones externas. No modificar `aeat*.js` ni `services/aeat_validator/`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- No secretos/PII en logs o commits; no escrituras CMS LIVE, pagos, reservas, notificaciones ni uploads no autorizados.
