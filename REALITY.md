# REALITY — corte observado 2026-12-24

- Wix GetSiteContext: MARIAN MADRID Published, Editor clásico, Velo activo, EUR y Europe/Madrid.
- Test Site declarado: `https://www.marianmadrid.es/?rc=test-site`. CMS propio LIVE compartido; el parámetro no aísla datos ni efectos de Wix Apps.
- GitHub: main @ `80bb409a33fbe9e9d08cb950d744f3ed269a211f` (PR #1740 documental); base funcional `fa137946e8984273ad4a0700acfb66bba5fb1fa8`. CI docs PASS; backend quality sigue IN_PROGRESS en este corte; Wix platform guards PASS sobre la última base funcional.
- Deployment comunicado: `6c367723-6d4e-4300-9a68-667f64f3b781`, Status Success, con diagnósticos de validación. No hay evidencia de un deployment posterior sin diagnósticos.
- Fixes de `BigInt`/`globalThis`, `FIELD_TRACE_ID`, ámbito de `fiscalRecipient` y hooks huérfanos de catálogo están integrados en GitHub; sincronización al Editor no comprobada.
- Runtime E2E autenticado: NOT RUN. No se leyó storage state ni se ejecutaron escrituras de negocio, reservas, pagos, notificaciones o uploads.
- CMS QA: consta una anotación sintética `QAE2ESimulaciones` insertada y leída por Wix Data API; no acredita el WebMethod Velo ni TPV Runtime.
- SharePoint Sync: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; no hubo sync, upload ni avance de cursor. QA_Annotations fue declarado provisionado por el propietario, pero no hay read-back independiente aquí; `05_Paquetes_Gestoria_Trimestral/2026/T4` no está verificada.
- AEAT sigue en `TEST_EXTERNAL`; producción no aprobada, escrituras fiscales y comunicaciones externas desactivadas. `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- Decisión: RELEASE NO-GO. CI offline no acredita Runtime ni implantación funcional.
