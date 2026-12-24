# REALITY — corte observado 2026-12-24

- Wix GetSiteContext (Updated 2026-12-24 07:25): MARIAN MADRID Draft, Editor clásico, Velo activo, EUR y Europe/Madrid.
- Test Site declarado: `https://www.marianmadrid.es/?rc=test-site`. CMS propio LIVE compartido; el parámetro no aísla datos ni efectos de Wix Apps.
- GitHub: main @ `816c9af662a43fdc395c8bb08446ea08a049cf3c` (último commit documental); base funcional `d63053884cbd16fb2a843727118cdead751c2a9f`. No hay cambios funcionales posteriores en el corte; CI backend/docs sobre main @ `816c9af` PASS.
- Deployment comunicado: `6c367723-6d4e-4300-9a68-667f64f3b781`, Status Success, con diagnósticos de validación. No hay evidencia de un deployment posterior sin diagnósticos.
- Fixes de `BigInt`/`globalThis`, `FIELD_TRACE_ID`, ámbito de `fiscalRecipient` y hooks huérfanos de catálogo están integrados en GitHub; sincronización al Editor no comprobada.
- Runtime E2E autenticado: NOT RUN. No se leyó storage state ni se ejecutaron escrituras de negocio, reservas, pagos, notificaciones o uploads.
- CMS QA: consta una anotación sintética `QAE2ESimulaciones` insertada y leída por Wix Data API; no acredita el WebMethod Velo ni TPV Runtime.
- SharePoint canónico MarianMadrid_RegistroFiscal: `QA_Annotations/2026/12` y `QA_Annotations/2027/01` verificadas por list_folder_items bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos`. `05_Paquetes_Gestoria_Trimestral/2026/T4` creada mediante copia Graph de dos carpetas fuente vacías; get_drive_item confirma T4 existente con 0 elementos; `2026-T4` queda intacta. list_item_permissions devuelve roles owner/read/write, pero no identifica un principal app-only atribuible: Sites.Selected no verificado. `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; sin upload de artefactos, checksum/read-back de archivo ni avance de cursor.
- AEAT sigue en `TEST_EXTERNAL`; producción no aprobada, escrituras fiscales y comunicaciones externas desactivadas. `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- Decisión: RELEASE NO-GO. CI offline no acredita Runtime ni implantación funcional.
