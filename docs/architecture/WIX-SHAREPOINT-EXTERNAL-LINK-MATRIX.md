# Documento histórico supersedido — WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md

**Estado:** contenido operativo retirado el 2026-12-22. Se conserva esta ruta para no romper enlaces ni borrar la trazabilidad Git. No es un contrato vigente, no acredita configuración tenant y no debe utilizarse para implementar o activar procesos.

La única arquitectura técnica vigente es [Wix → Microsoft 365](WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md), junto con el [registro de 1.230 campos CMS → destinos Excel candidatos](WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json).

Decisiones actuales:
- Wix y sus Wix Apps son autoridad de los hechos de negocio en sus dominios.
- Backend Wix + Microsoft Graph v1.0 es el único writer operativo externo.
- SharePoint custodia documentos/artefactos derivados; Excel es reconstruible y no sustituye al CMS/ledger Wix.
- Power Automate se limita a observación de metadatos, alertas y conciliación auxiliar. No extrae datos de Wix, no escribe libros ni documentos fuente, no reintenta Graph y no hace write-back.
- No se crea ni alimenta una segunda colección RAW/Outbox. La retirada de `RawSourceOutbox` y callsites RAW requiere micro-PRs posteriores y comprobación de consumidores/datos.
- No crear bibliotecas, sitios ni árboles QA paralelos.

**Estado de implementación:** el diseño documental no equivale a implementación. Call sites RAW siguen presentes en el código; el writer general Graph, el mapping legal, el XLSX Velo y el read-back E2E no están acreditados. RELEASE NO-GO.
