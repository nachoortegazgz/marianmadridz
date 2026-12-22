# Documento histórico supersedido — Wix SharePoint mapping matrix 2026-12-17

**Estado:** contenido operativo retirado el 2026-12-22. Se conserva la ruta para trazabilidad; no es una especificación activa ni acredita Runtime/tenant.

La única arquitectura vigente es [Wix → Microsoft 365](../architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) y el [registro de 1.230 campos CMS → Excel](../architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json).

Wix conserva los hechos de negocio; SharePoint custodia documentos/artefactos derivados; backend Wix + Graph v1.0 es el writer externo único; Power Automate solo observa, alerta y concilia. No se crea una segunda RAW Outbox ni se habilitan writers, jobs o efectos externos sin gates y autorización.

El contenido anterior describía una arquitectura RAW/Outbox y rutas/flows que ya no gobiernan el diseño. No ejecutar sus instrucciones. El código legado permanece pendiente de retirada por micro-PRs. RELEASE NO-GO.
