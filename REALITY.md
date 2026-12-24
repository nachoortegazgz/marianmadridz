# REALITY — corte verificado 2026-12-24

- GitHub main observado: 1684f90e49f2aa735d65d91a471da0d234218710. Última base funcional: b88f468b30684533f8418e70622e3d083946ee2a. CI de main @ 17f28ce: Backend offline, Documentation quality y Wix platform guards SUCCESS; en b88f468, AEAT validator/gateway también SUCCESS.
- Wix Site Context (Updated: Dec 24, 2026, 07:25): Marian Madrid está Draft, Editor clásico, Velo activo, EUR y Europe/Madrid. El contexto no acredita qué revisión de código está instalada ni qué código está publicado.
- Deployment Wix comunicado: 6c367723-6d4e-4300-9a68-667f64f3b781; Status Success, Error count 5. El fragmento disponible incluye no-undef BigInt. Los fixes por fichero de BigInt/globalThis, FIELD_TRACE_ID y ámbito fiscalRecipient están en GitHub; no hay read-back del Editor ni deployment posterior sin diagnósticos.
- Test Site declarado: https://www.marianmadrid.es/?rc=test-site. Las colecciones CMS son LIVE compartidas; rc=test-site no aísla datos ni efectos de Wix Apps. Runtime E2E autenticado: NOT RUN; no se leyó storage state ni se ejecutaron escrituras de negocio, reservas, pagos o notificaciones.
- Tenant: una anotación sintética QAE2ESimulaciones fue insertada mediante Wix Data API en CMS LIVE y leída de vuelta por ID y testRunId (1 resultado cada consulta). Esto no acredita el WebMethod Velo ni TPV Runtime; no alterar la fila ni las evidencias heredadas.
- SharePoint canónico MarianMadrid_RegistroFiscal: QA_Annotations/2026/12 y 2027/01 verificadas en 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos. 05_Paquetes_Gestoria_Trimestral/2026/T4 provisionada mediante copia Graph de carpetas fuente vacías; read-back confirma T4 existente con 0 elementos. 2026-T4 queda intacta.
- SHAREPOINT_SYNC_CONFIG.ENABLED=false y QA_ANNOTATIONS_SYNC_ENABLED=false; no se subieron artefactos ni avanzó cursor.
- STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false. AEAT permanece en TEST_EXTERNAL; escrituras fiscales y comunicaciones externas deshabilitadas.
- Decisión: RELEASE NO-GO. No hay evidencia suficiente para declarar implantación funcional aceptada.
