> **RUNBOOK RETIRADO — 2026-12-22. NO EJECUTAR.** Este procedimiento aprovisionaba árboles RAW/QA y dependía de rutas mensuales del diseño anterior. No recrear carpetas ni reactivar workflows.

# M365 Phase 3 — referencia histórica retirada

El documento original se conserva en el historial Git. La arquitectura vigente se encuentra en:
- [Contrato Wix–SharePoint](../architecture/WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md).
- [Arquitectura física SharePoint](../architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [Playbook vigente](../architecture/WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md).
- [Linaje CMS](../architecture/WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md).

No implementar rutas RAW, Outbox ni Power Automate como writer. El estado físico y de permisos debe releerse por Graph antes de cualquier operación autorizada. RELEASE NO-GO.
