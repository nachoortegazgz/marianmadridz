# Diseño definitivo de flujos Power Automate — MarianMadrid

**Autoridad documental única:** [Plan de implementación de la capa externa](POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md), sección 12.  
**Versión:** 1.1 — 17-12-2026. **Estado:** diseño; no desplegado ni certificado.

## Catálogo único vigente

| ID | Nombre exacto | Función |
|---|---|---|
| PA-01 | MM-Raw-Ingest-Monitor | Observa archivos creados por Wix/Graph en la biblioteca real y registra metadatos mínimos. |
| PA-02 | MM-Raw-Reconcile | Concilia recibos en modo lectura; sin reintentos de transporte ni writeback Wix. |
| PA-03 | MM-Raw-Document-Verify | Child flow para validar metadatos/evidencias de documentos. |
| PA-04 | MM-Raw-DeadLetter | Child flow para registrar fallos técnicos minimizados. |
| PA-05 | MM-Raw-Health | Supervisa métricas agregadas y emite alertas sin PII. |

**Destino único:** sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`.  
**Autoridad de datos:** Wix es SSOT. Wix backend → Microsoft Graph es el único writer de archivos RAW.  
**Prohibiciones:** Power Automate no crea/actualiza/mueve/renombra/elimina archivos RAW, no crea carpetas, no escribe en CMS Wix, no recibe payloads RAW para archivarlos y no usa HTTP anónimo. No existe árbol QA como destino.

## Secuencia

- PA-01 se dispara por SharePoint `When a file is created (properties only)`, valida allowlist de diez dominios y escribe solo en `MM_IntegrationEvents`.
- PA-03 se invoca desde PA-01 para `documents`.
- PA-04 se invoca desde scopes de error de PA-01/02/03 y escribe solo en `MM_IntegrationDeadLetter`.
- PA-02 y PA-05 son manuales durante certificación; recurrence apagada hasta aprobación de SLA y permisos.
- Las listas técnicas auxiliares propuestas no se consideran existentes.

## Versiones anteriores retiradas

Quedan fuera de vigencia las propuestas anteriores de PA-01 por HTTP/ingesta de archivos, PA-02 con reintento de entrega, PA-03 como writer binario, PA-04 de aprovisionamiento QA, PA-01 de correo de proveedores, PA-02B/Cierre Z, PA-05 laboral y los PA-01..PA-07 de otros dossiers. No construirlas bajo estos identificadores.

Los objetos existentes del tenant (por ejemplo, Wix Fiscal España, Gestor Wix Microsoft, FLUJO CIERRE Z DIARIO y FLUJO REGISTRO CONTA) no se han inspeccionado ni eliminado. Su inventario y eventual retirada requieren una operación separada y evidencia de dependencias.

Mantener RAW_SOURCE_CAPTURE_MODE=disabled, EXTERNAL_INTEGRATION_READ_ONLY=true y RELEASE NO-GO. Para triggers, acciones, listas, esquemas, ACL, errores, licencias y pruebas, prevalece la sección 12 del plan rector.
