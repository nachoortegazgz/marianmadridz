# REALITY — corte 2026-12-24 08:22 Europe/Madrid

- Wix Site Context: Marian Madrid está Published, Editor clásico, Velo activo, EUR y Europe/Madrid.
- Test Site declarado: https://www.marianmadrid.es/?rc=test-site. Las colecciones CMS son LIVE compartidas; el parámetro no aísla datos ni efectos de Wix Apps.
- GitHub main documental: fa137946e8984273ad4a0700acfb66bba5fb1fa8; baseline funcional: b88f468b30684533f8418e70622e3d083946ee2a. CI funcional de baseline: 4/4 SUCCESS.
- Deployment Wix comunicado: 6c367723-6d4e-4300-9a68-667f64f3b781; Status Success, Error count 5. El fragmento disponible incluye no-undef BigInt.
- La corrección por fichero de BigInt/globalThis, FIELD_TRACE_ID y ámbito fiscalRecipient está integrada en GitHub. No está verificado que esos archivos se hayan sincronizado al Editor ni que el deployment posterior quede sin errores.
- Runtime E2E: NOT RUN. No se leyó storage state ni se ejecutaron escrituras de negocio, reservas, pagos, notificaciones o uploads.
- Snapshot tenant read-only 07:36: CajaActual 0; MovimientosCaja 1 sintético no proyectado; TransaccionesTPV 8 simuladas; HistoricoCierresZ 0; ControlOperativo 37. No abrir caja ni reconciliar datos desde CMS.
- SharePoint: biblioteca canónica `MarianMadrid_RegistroFiscal` localizada por drive ID; `QA_Annotations/2026/12` y `QA_Annotations/2027/01` verificadas por lectura directa. La ruta de paquetes `05_Paquetes_Gestoria_Trimestral/2026/T4` no existe; sí existe la ruta distinta `2026-T4`. Sync deshabilitado; no se ha ejecutado upload/read-back.
- AEAT permanece en TEST_EXTERNAL; escrituras fiscales y comunicaciones externas deshabilitadas.
- Decisión: RELEASE NO-GO. No hay evidencia suficiente para declarar implantación funcional aceptada.
