# REALITY — corte verificado 2026-12-24

- **GitHub:** baseline funcional de `main` `3a3bac8c162b568f392d86134c537786cf879073`; última integración documental PR #1766 en `46f1ecde189c26aabd827aeaaa51a258c4dccb33`. No hubo cambios de lógica de negocio en #1766.
- **CI exacto del merge #1766:** Backend offline quality gates SUCCESS (run `51563560604`); Documentation quality SUCCESS (run `51563560784`).
- **Gobierno Git:** Branch API observó `main protected=false`; no se modificó esa configuración. Se mantiene entrega por rama/PR.
- **Wix:** GetSiteContext consultado en este corte devuelve MARIAN MADRID **Draft**, Editor clásico, Velo activo, EUR y Europe/Madrid. SHA sincronizado al Editor y Runtime NOT VERIFIED.
- **CMS:** colecciones propias LIVE compartidas con `?rc=test-site`. Último snapshot read-only documentado en #525/#1640: CajaActual 0; MovimientosCaja 1 sintético `not-projected`; TransaccionesTPV 8 simuladas; HistoricoCierresZ 0; ControlOperativo 37; QAE2ESimulaciones 11. No mutar evidencias heredadas.
- **TPV:** lock/CAS y bootstrap de CajaActual integrados en código; CI offline PASS. CajaActual vacía en el snapshot y no existe aceptación Runtime de apertura, concurrencia ni read-back. No abrir caja ni ejecutar writers contra CMS LIVE compartido.
- **Reservas:** lógica dual integrada; falta Runtime F1/F2, checkout, lifecycle F2, cancelación/compensación y lectura de agenda. La documentación oficial Wix citada en #1212 indica que no se puede completar compra de prueba para servicios Bookings.
- **SharePoint:** `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `QA_ANNOTATIONS_SYNC_ENABLED=false`. Paginación/checkpoint tienen cobertura offline; ruta, ACL efectiva, Graph preflight y upload/read-back SHA-256 no acreditados. No avanzar cursores ni activar writers.
- **AEAT aislada:** `AEAT_ENVIRONMENT_CONFIG.DEFAULT_ENVIRONMENT=TEST_EXTERNAL`, `PRODUCTION_APPROVED=false`, fiscal writers y comunicaciones externas `false`; `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`. No modificar `aeat*.js` ni `services/aeat_validator/`.
- **Runtime:** E2E autenticado Preview/Test Site no ejecutado. No se leyó storage state ni se realizaron escrituras de negocio, reservas, pagos, reembolsos, automatizaciones, notificaciones o uploads.
- **Decisión:** RELEASE NO-GO por aceptación Runtime/tenant pendiente. CI offline no equivale a verificación funcional Wix.
