# Documento histórico supersedido — POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md

<badge>ARCHIVED / NOT ACTIVE</badge>

**Estado:** contenido operativo retirado el 2026-12-22. Esta ruta se conserva para no romper enlaces ni borrar la trazabilidad Git. No es un contrato vigente, no acredita configuración tenant y no debe utilizarse para implementar o activar procesos.

La única arquitectura técnica vigente de la capa externa es [Wix → Microsoft 365](WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md), junto con el [registro de 1.230 campos y destinos Excel candidatos](WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json).

Decisiones actuales:
- Wix y sus Wix Apps son autoridad de los hechos de negocio en sus dominios.
- El backend Wix + Microsoft Graph v1.0 es el único writer operativo externo.
- SharePoint es custodia documental y destino de artefactos derivados; Excel es reconstruible y no sustituye al CMS/ledger Wix.
- Power Automate se limita a observación de metadatos, alertas y conciliación auxiliar. No extrae datos de Wix, no escribe libros ni documentos fuente, no reintenta el writer Graph y no hace write-back.
- No se crea ni alimenta una segunda colección RAW/Outbox. `RawSourceOutbox` y los callsites RAW actuales quedan pendientes de retirada mediante micro-PRs.
- No crear bibliotecas, sitios ni árboles QA paralelos. No ejecutar las rutas/provisionadores de este documento.
- No habilitar pagos, notificaciones, fiscalidad, jobs, ACL, secretos, writer externo ni publicación sin autorización y gates explícitos.

**Estado de implementación:** el diseño documental no equivale a implementación. El código de la baseline aún conserva referencias RAW; el writer general Graph, el mapping legal campo→columna, el XLSX Velo y el read-back E2E no están acreditados. RELEASE NO-GO.
