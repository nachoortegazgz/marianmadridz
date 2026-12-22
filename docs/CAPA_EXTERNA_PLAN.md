> **DOCUMENTO DEPRECIADO — 2026-12-22. NO IMPLEMENTAR.** Este nombre se conserva por compatibilidad de enlaces. Las propuestas anteriores de biblioteca Documentos, transporte RAW/outbox, ingestión Power Automate y rutas QA han sido supersedidas.

# Capa externa — índice de transición

Este archivo no contiene un plan ejecutable. La arquitectura y secuencia vigentes son:

1. [Contrato Wix–SharePoint 2026-12-22](architecture/WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md) — autoridad, writer, seguridad, biblioteca, formatos, mapping y gates.
2. [Plan unificado de implementación y cumplimiento](architecture/UNIFIED-IMPLEMENTATION-AND-COMPLIANCE-PLAN.md) — fases, prioridades y criterios PASS/FAIL.
3. [Playbook técnico Wix/Graph/Power Automate](architecture/WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md) — secuencia ejecutable, APIs, recuperación, pruebas y aceptación.
4. [Arquitectura física SharePoint](architecture/SHAREPOINT-REAL-ARCHITECTURE.md) — raíces físicas verificadas y estructura objetivo.
5. [Catálogo de colecciones CMS](architecture/WIX-CMS-COLLECTION-DOMAIN-CATALOG-2026-12-22.md), [registro de 1.230 campos](architecture/WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json) y [linaje estático de productores/consumidores](architecture/WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md).
6. [Mapa de cumplimiento CMS → SharePoint](architecture/WIX-CMS-SHAREPOINT-COMPLIANCE-MAP-2026-12-22.md).

## Documentación histórica preservada

- [ADR RAW de 2026-12-11](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md).
- [Plan de retirada RAW/outbox](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
- [Dossier operativo maestro anterior](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md).
- [Dossier Capa 3 anterior](architecture/CAPA3-REGISTRO-EXTERNO-DOSSIER.md).
- [Plan Power Automate anterior](architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md).

Estos documentos se conservan para trazabilidad, no como instrucciones vigentes. No borrar evidencias de auditoría ni recrear bibliotecas/árboles QA.

**Estado:** RELEASE NO-GO. La documentación no acredita writer Wix/Graph operativo, flujos PA configurados, read-back SharePoint ni E2E.
