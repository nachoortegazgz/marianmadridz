# Guía operativa rápida — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md). Esta guía no sustituye evidencias fechadas ni autoriza mutaciones.

## Autoridad y arquitectura
- Wix es SSOT transaccional. GitHub gobierna el código versionado, no el despliegue Velo ni el estado de Wix.
- La capa externa vigente está definida en [contrato Wix→SharePoint](architecture/WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md): Wix persiste primero; backend Wix/Graph es el writer único objetivo; SharePoint custodia; Excel es derivado; Power Automate solo observación, alertas y conciliación.
- Destino canónico: sitio MarianMadridCumplimiento, biblioteca MarianMadrid_RegistroFiscal. No usar Documents/Documentos ni crear sitio/biblioteca QA paralelos.

## Estado de Git y documentación
- PR #1512 es la PR documental de arquitectura, en Draft y sin merge. Consultar SHA/checks vivos antes de afirmar CI PASS.
- La API GitHub refs/heads/main y la base de PR #1512 devuelven 767b736e43161a931ddb619535dbdb2c8bcd4080; STATE-NOW contiene una afirmación previa e61125eb... La discrepancia está documentada y debe resolverse.
- El inventario CMS actual de esta intervención tiene 45 colecciones y 1.230 campos; ESQUEMA_CMS.md es snapshot histórico de 42 colecciones.

## Wix y deuda RAW heredada
- El sitio Wix figura Draft; no hay evidencia E2E Runtime de la capa externa.
- El código conserva callsites RAW en eventos, Booking Saga, TPV y horario. El wrapper por defecto no inyecta el adaptador atómico requerido; el core devuelve RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED y el dispatcher best-effort absorbe el error. No es captura durable.
- crons.js conserva recoverRawSourceOutboxJob y jobs.config declara cada dos horas. Eso prueba configuración en código, no ejecución en sitio publicado.
- No inyectar adaptador ni reactivar cron. Retirar dispatcher/outbox/cron heredado en PR de código separada, con grafo de consumidores, tests y conservación. No borrar sharePointGraph.js completo ni funciones C3.
- STATE-NOW informa siete automatizaciones Wix preinstaladas ACTIVE; inspeccionar trigger/acciones/destinatarios/conexiones y contener efectos antes de cualquier QA write en Wix Apps.

## CMS y mapping
- Catálogo: [WIX-CMS-COLLECTION-DOMAIN-CATALOG](architecture/WIX-CMS-COLLECTION-DOMAIN-CATALOG-2026-12-22.md).
- Registro campo a campo: [WIX-CMS-FIELD-TO-DESTINATION-REGISTER](architecture/WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json), schema 1.4.0; 1.230 filas, referencias estáticas por campo para siete dominios críticos y placeholders QA con exportEligible=false. Las referencias no prueban flujo semántico ni ejecución. El [documento de linaje](architecture/WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md) detalla productores, consumidores y gates.
- Hay 1.230 campos inventariados, 0 columnas legales Excel aprobadas y 0 campos WIX_APP aprobados. No inferir destino por nombre; completar source API/evento/productor/consumidor, privacidad, finalidad, base legal, retención y transformación con evidencia.
- eCommerce Orders API es autoridad de pedidos; CMS eCommerce/Orders es vista. Stores/Orders es colección de sistema read-only, no segunda venta.
- No asumir que TransaccionesTPV.lineas, pagos mixtos, jornada laboral o movimientos de stock están íntegros sin validar payloads compuestos y productores.

## SharePoint y permisos
- Ocho raíces objetivo en MarianMadrid_RegistroFiscal; los subárboles físicos y ACL por raíz deben releerse antes de write.
- No inferir permiso app-only a partir de admin@/marian@. Graph upload content lista Files.ReadWrite.All y createUploadSession Sites.ReadWrite.All como permisos de aplicación en sus tablas; Sites.Selected debe probarse endpoint por endpoint. Si se exige alcance global, detenerse y pedir decisión de riesgo.
- QA transporte, cuando se autorice, solo en 08_Auditoria_y_Trazabilidad/05_Evidencias_de_Pruebas_QA/AAAA/MM/QA-<runId>, con qa=true, exportEligible=false, manifest y cleanup/reset idempotente. Nunca mezclar QA en libros fiscales/laborales ni crear biblioteca QA separada.
- La carpeta física heredada 08/01_Fuentes_Atomicas_Raw se conserva sin nuevas escrituras hasta inventariar y aprobar migración.

## Power Automate
- PA-01…PA-04 del contrato nuevo están OFF: observación de archivos/manifests, conciliación read-only, alertas y health.
- No usar PA para extracción Wix, escritura de documentos/libros, writeback o reintentos del writer.
- No se ha acreditado configuración de los cuatro flujos. Verificar environment, licencias Standard, DLP, owners, connection references, permisos y run history.

## Normativa crítica
- Factura electrónica B2B: RD 238/2026 + Orden HAC/1028/2026; plazos desde 06-10-2026: 06-10-2027 para volumen anterior >8 M EUR y 06-10-2028 para el resto, sujeto a ámbito/exclusiones. No convertir tickets B2C en factura B2B; conservar UBL/EN16931 y estados/pagos cuando aplique.
- Libros IVA/IRPF AEAT V.18.02.2026: XLSX Pre303/Renta WEB ≤4 MB, hojas oficiales exactas y libros acumulados YTD; no dividir el libro legal por trimestre.
- SIF: RD 1007/2023, Orden HAC/1177/2024 y RDL 43/2026; AEAT informa adaptación de usuarios antes del 06-10-2028. Es una obligación separada de factura B2B.
- Régimen fiscal real, opción anual IVA y pagos fraccionados IRPF deben confirmarse con modelo censal/gestoría.

## Siguiente acción crítica
1. Resolver discrepancia de refs main/STATE-NOW.
2. Cerrar mapping legal por campo y contratos de dominio, empezando por TPV, caja, Z, pagos, devoluciones, facturas, laboral e inventario.
3. Preparar PR de retirada RAW/outbox heredado antes de implementar el writer Wix/Graph.
4. Verificar permisos Graph endpoint-specific y estrategia XLSX app-only; después QA reversible y pruebas Runtime/E2E autorizadas.
5. No activar Graph, jobs, pagos, remisiones AEAT, automatizaciones ni producción sin gates y autorización.

## Reglas de seguridad
- No ejecutar cron jobs manualmente como test.
- No tratar Preview como sandbox sin verificar aislamiento CMS y efectos nativos.
- No modificar secretos, grants, ACL, archivos productivos, pagos ni históricos sin autorización.
- No exponer secretos ni datos personales en logs/evidencias.
- Mantener RELEASE NO-GO hasta Runtime, tenant, read-back, conciliación y aceptación fiscal/operativa.
