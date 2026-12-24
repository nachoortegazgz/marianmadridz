# REALITY — corte observado 2026-12-24

- **GitHub:** `main` @ `915401796081cdbe79299c884ce9798bfc360505`; PR #1751–#1754 integradas; 0 PR abiertas en este corte.
- **CI:** `main@491f2f4`: Backend offline, Wix platform guards y Documentation quality SUCCESS (51550458712, 51550458795, 51550458740). PR #1753: backend + platform guards SUCCESS (51550747681, 51550747779). PR #1754: backend + docs SUCCESS (51550811152, 51550811203). No se observó run push separado para el merge SHA 9154017.
- **Wix:** GetSiteContext del 2026-12-24 confirma MARIAN MADRID Published, Editor clásico, Velo activo, EUR y Europe/Madrid. Esto no acredita sincronización del SHA al Editor ni ejecución Runtime.
- **CMS:** colecciones propias LIVE compartidas; `?rc=test-site` no aísla datos ni efectos de Wix Apps. Última lectura read-only documentada: CajaActual 0; MovimientosCaja 1 sintético not-projected; TransaccionesTPV 8 simuladas; QAE2ESimulaciones 11; ControlOperativo 63.
- **ControlOperativo:** 19 alertas de reserva cancelada pagada, 1 alerta de reconciliación de pedido y 2 claims fallidas (`BOOKING_CREATED`, `BOOKING_CANCELED`). No se reintentaron ni modificaron; requieren conciliación por su origen.
- **TPV/UI:** fixes de `BigInt`, `globalThis`, `FIELD_TRACE_ID`, `fiscalRecipient` y hooks de catálogo integrados en Git. `#htmlTPV.txt` y `#htmlWidgetCustomService.txt` requieren sincronización manual en Wix Editor; no verificada.
- **Runtime:** E2E autenticado Preview/Test Site NOT RUN; no se leyó storage state ni se ejecutaron escrituras de negocio, reservas, pagos, notificaciones o uploads.
- **SharePoint:** `05_Paquetes_Gestoria_Trimestral/2026/T4` devuelve 404; `2026-T4` es otra ruta. No se crearon carpetas ni se subieron archivos. `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; cursores sin avance. PR #1753 añade regresiones para 412 + SHA read-back y carpeta mensual ausente.
- **AEAT:** permanece `TEST_EXTERNAL`; `PRODUCTION_APPROVED=false`, escrituras fiscales y comunicaciones externas desactivadas. `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- **Decisión:** RELEASE NO-GO por aceptación Runtime/tenant no acreditada. El desarrollo de código continúa con AEAT aislada; CI offline no se presenta como verificación funcional Wix.
