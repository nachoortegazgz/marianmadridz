# Índice documental — Marian Madrid

**Entrada agente:** [AGENTE](../AGENTE.md) → [AI-CONTEXT](AI-CONTEXT.md).  
**Política documental:** [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md).  
**Estado único:** [STATE-NOW](STATE-NOW.md).  
**Guía rápida:** [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md).

## Contratos activos

- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) — autoridad y reglas de intervención.
- [PROJECT-CANON](PROJECT-CANON.md) — arquitectura e invariantes.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md) — capas de prueba y efectos externos.
- [RELEASE-READINESS](RELEASE-READINESS.md) — gates GO/NO-GO.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — TPV, caja y Cierre Z.
- [ESQUEMA_CMS](ESQUEMA_CMS.md) — diccionario; prevalece la lectura CMS live.

## Estado y operación

- [STATE-NOW](STATE-NOW.md) — único estado vigente; revalidar SHA, CI y Runtime.
- [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md) — mapa operativo resumido.
- [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) — bloqueos y pendientes vivos.
- [CODEBASE-CLEANUP-BASELINE](CODEBASE-CLEANUP-BASELINE.md) — auditoría de limpieza y deuda pendiente.

## Integraciones y arquitectura

- [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [RAW-SOURCE-REPOSITORY-ACTION-PLAN](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
- [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md) — diseño PA-01..PA-05; no equivale a configuración en tenant.
- [RAW-SOURCE-EVENT-CONTRACTS](architecture/RAW-SOURCE-EVENT-CONTRACTS.md).
- [RAW-SOURCE-MONTHLY-ROUTING](architecture/RAW-SOURCE-MONTHLY-ROUTING.md).
- [Revisión documental 2026-12-13](audits/2026-12-13-DOCUMENTATION-REVIEW.md) — resultado de las dos pasadas y pendientes de limpieza profunda.
- Auditorías M365, linaje Wix→destinos y predespliegue: consultar [audits/](audits/) y [STATE-NOW](STATE-NOW.md).

## Fiscalidad

- [Provisioning CMS AEAT](integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md).
- Especificaciones y artefactos oficiales AEAT: consultar [integraciones/](integraciones/).

## Runtime y pruebas

- [Playwright reservas autenticado read-only](../.github/workflows/wix-booking-preview-authenticated-readonly-runtime.yml).
- [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md).
- [Smoke público read-only](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Auditorías y evidencias fechadas](audits/) — evidencia de una ejecución concreta, nunca sustituto del estado live.

## Históricos

Los snapshots, handoffs y auditorías antiguas se conservan para trazabilidad. No se cargan por defecto ni sus cifras/estados se presentan como actuales. [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) define su precedencia.
