# REALITY — corte verificado 2026-12-24

- **GitHub:** `main` @ `3a3bac8c162b568f392d86134c537786cf879073`; PR abiertas: 0 en el último inventario.
- **CI post-merge exacto de main:** Backend offline quality gates SUCCESS (run `51562937048`); Documentation quality SUCCESS (run `51562937132`). Backend completó suite offline, tests P0, contratos SDK eCommerce Cart/Transactions, SDK TPV y ESLint.
- **PR #1765:** merge squash en el SHA anterior; Backend SUCCESS (`51562665476`) y Documentation SUCCESS (`51562665466`). Los workflows post-merge también están SUCCESS.
- **Gobierno Git:** Branch API observó `main protected=false`; no se modificó esa configuración. Se mantiene entrega por rama/PR.
- **Wix:** GetSiteContext devuelve MARIAN MADRID **Draft**, Editor clásico, Velo activo, EUR y Europe/Madrid. Sincronización de SHA al Editor y Runtime siguen NOT VERIFIED.
- **CMS:** colecciones propias LIVE compartidas; `?rc=test-site` no aísla CMS ni efectos de Wix Apps. Snapshot read-only documentado en #1640 (07:43): CajaActual 0; MovimientosCaja 1 sintético `not-projected`; TransaccionesTPV 8 simuladas; HistoricoCierresZ 0; ControlOperativo 37 (33 webhook completados, 3 rate limit activos, 1 alerta abierta); QAE2ESimulaciones 11. No mutar evidencias heredadas.
- **TPV/UI:** código Git integrado; sincronización/read-back de `#htmlTPV.txt` y `#htmlWidgetCustomService.txt` en Wix Editor no verificada. No abrir caja ni ejecutar writers contra CMS LIVE compartido.
- **Reservas:** corrección de disponibilidad dual integrada (#1760); falta Runtime para F1/F2, checkout, lifecycle F2, cancelación/compensación y lectura de agenda. La limitación oficial de checkout de prueba Bookings consta en #1212.
- **SharePoint:** `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `QA_ANNOTATIONS_SYNC_ENABLED=false`. Sin Graph upload/read-back, ACL efectiva ni avance de cursores. No crear carpetas automáticamente.
- **AEAT aislada:** `AEAT_ENVIRONMENT_CONFIG.DEFAULT_ENVIRONMENT=TEST_EXTERNAL`, `PRODUCTION_APPROVED=false`, fiscal writers y comunicaciones externas `false`; `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`. No modificar `aeat*.js` ni activar writers/comunicaciones.
- **Runtime:** E2E autenticado Preview/Test Site no ejecutado. No se leyó storage state ni se realizaron escrituras de negocio, reservas, pagos, reembolsos, automatizaciones, notificaciones o uploads.
- **Decisión:** RELEASE NO-GO por aceptación Runtime/tenant pendiente. CI offline no equivale a verificación funcional Wix.
