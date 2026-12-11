# Índice documental — Marian Madrid

**Entrada IA:** [AI-CONTEXT](AI-CONTEXT.md) → [AI-ENTRYPOINT](AI-ENTRYPOINT.md).  
**Estado único:** [STATE-NOW](STATE-NOW.md).  
**Guía rápida:** [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md).

## Contratos activos

- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) — autoridad y reglas de intervención.
- [PROJECT-CANON](PROJECT-CANON.md) — arquitectura e invariantes.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md) — capas de prueba y efectos externos.
- [RELEASE-READINESS](RELEASE-READINESS.md) — gates GO/NO-GO.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — TPV, caja y Cierre Z.
- [ESQUEMA_CMS](ESQUEMA_CMS.md) — diccionario; prevalece la lectura CMS live.

## Integraciones y auditorías

- [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [RAW-SOURCE-REPOSITORY-ACTION-PLAN](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
- [RAW-SOURCE-EVENT-CONTRACTS](architecture/RAW-SOURCE-EVENT-CONTRACTS.md).
- [RAW-SOURCE-MONTHLY-ROUTING](architecture/RAW-SOURCE-MONTHLY-ROUTING.md) — resolvedor puro; sin writer/ACL/creación de carpetas.
- [WIX-DESTINATION-SOURCE-FIELD-LINEAGE](audits/WIX-DESTINATION-SOURCE-FIELD-LINEAGE-2026-12-11.md).
- [MONTHLY-FOLDER-ROUTING](audits/MONTHLY-FOLDER-ROUTING-PREDEPLOY-2026-12-11.md).
- [AEAT Phase 2B status](integraciones/AEAT-PHASE2B-STATUS-2026-12-11.md).
- [Seguimiento post-fusión y gate Runtime (evidencia histórica, 2026-12-11)](audits/2026-12-11-post-merge-runtime-followup.md).

- [PREDEPLOY-RECOVERED-WORK-2026-12-12](PREDEPLOY-RECOVERED-WORK-2026-12-12.md) — recuperación de revisiones interrumpidas, deuda de writer y paquete de pruebas predespliegue.

## Runtime y pruebas

- [Preview Sandbox TPV runbook](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).
- [Preflight Wix Runtime QA — reservas simples/duales y automatizaciones, 2026-12-11](audits/2026-12-11-wix-runtime-qa-preflight.md).
- [Read-back fixtures QA Bookings, 2026-12-11](audits/2026-12-11-wix-runtime-qa-fixture-readback.md).
- [TPV Caja y Cierre Z — auditoría read-only, 2026-12-11](audits/2026-12-11-tpv-caja-runtime-readonly.md).
- [Revisión de seguridad del workflow Wix propuesto, 2026-12-11](audits/2026-12-11-wix-runtime-workflow-proposal-review.md).
- [Smoke público read-only](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Smoke público](../scripts/wix-runtime-site-smoke.mjs): HTTPS anónimo/read-only; no es E2E autenticado.
- [Workflow Preview](../.github/workflows/wix-preview-sandbox-tpv.yml): dispatch manual solamente; destino Sandbox y read-only.

## Históricos

[ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) define precedencia. Snapshots y handoffs antiguos se conservan para trazabilidad, no se cargan por defecto. No usar cifras/estados históricos como actuales.
