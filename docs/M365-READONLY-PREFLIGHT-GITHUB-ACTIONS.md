> **WORKFLOW Y RUNBOOK RETIRADOS — 2026-12-22. NO EJECUTAR.** Este preflight verificaba el árbol RAW/QA anterior. No configurar sus secrets, no activar el workflow y no reconstruir rutas mensuales.

# GitHub Actions — preflight SharePoint RAW retirado

La referencia actual es:
- [Contrato Wix–SharePoint](architecture/WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md).
- [Arquitectura física SharePoint](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [Playbook de implementación](architecture/WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md).
- [Linaje estático CMS](architecture/WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md).

No se debe usar RawSourceOutbox ni el antiguo transporte para la captura de negocio. El wiring residual del código no es una ruta durable. Cualquier auditoría actual de biblioteca debe ser GET-only y no debe cambiar ACL ni crear carpetas. RELEASE NO-GO.
