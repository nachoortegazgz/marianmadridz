# Índice documental — Marian Madrid

**Entrada IA:** [AGENTE](../AGENTE.md) → [AI-CONTEXT](AI-CONTEXT.md) → [AI-ENTRYPOINT](AI-ENTRYPOINT.md).  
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
- [Backend Velo](../src/backend/README.md) y [TPV v3](../src/backend/tpv/README.md) — mapa de WebMethods, eventos y operaciones TPV.

## Estado y operación

- [STATE-NOW](STATE-NOW.md) — único estado vigente; los bloques posteriores son evidencias históricas fechadas.
- [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md) — mapa operativo.
- [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) — bloqueos y pendientes vivos.
- [EXTERNAL-LAYER-COMPLETION-CHECKLIST](EXTERNAL-LAYER-COMPLETION-CHECKLIST.md) — criterios de aceptación para cerrar la capa externa Wix → SharePoint.
- [Auditoría Ronda 3 — M365 read-only y normativa](audits/2026-12-13-ROUND3-EXTERNAL-LAYER-M365-READONLY.md) — matriz Graph G1–G6, ACL de ocho raíces, normativa N1–N7 y correcciones E1–E7.
- [CODEBASE-CLEANUP-BASELINE](CODEBASE-CLEANUP-BASELINE.md) — auditoría de limpieza, cambios confirmados y deuda pendiente.

## Integraciones y arquitectura

- [Dossier operativo maestro — Capa Externa](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md) — documento de inicio operativo y referencia central.
- [ADR raw-source vinculante](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md) — decisión de custodia de datos fuente atómicos.
- [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [RAW-SOURCE-EIGHT-ROOT-MAP](architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md) — mapa lógico aprobado de ocho raíces y rutas.
- [WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX](architecture/WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md) — matriz por dominio de orígenes Wix, contrato RAW, outbox, rutas SharePoint y brechas.
- [RAW-SOURCE-REPOSITORY-ACTION-PLAN](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
- [RAW-SOURCE-EVENT-CONTRACTS](architecture/RAW-SOURCE-EVENT-CONTRACTS.md).
- [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md) — diseño PA-01..PA-05; consultar STATE-NOW para configuración efectiva en tenant.
- [RAW-SOURCE-MONTHLY-ROUTING](architecture/RAW-SOURCE-MONTHLY-ROUTING.md) — resolvedor puro; sin writer/ACL/creación de carpetas.
- [Auditoría de alineación raw de ocho raíces](audits/2026-12-13-RAW-SOURCE-EIGHT-ROOT-ALIGNMENT.md) — cambios del router y límites de provisión SharePoint.
- [Auditoría de reconciliación documental](audits/2026-12-13-DOCUMENTATION-RECONCILIATION.md) — destinos, permisos confirmados y verificaciones pendientes.
- [Auditoría M365 / SharePoint read-only 2026-12-12](audits/2026-12-12-M365-READONLY-REVALIDATION.md).
- [Preflight M365 y repositorio 2026-12-12](audits/2026-12-12-SESSION-PREFLIGHT-M365-REPO.md).
- [M365-CURRENT-SESSION-EXECUTION](audits/2026-12-13-M365-CURRENT-SESSION-EXECUTION.md).
- [Preflight M365/Wix/Power Automate 2026-12-13](audits/2026-12-13-M365-WIX-POWER-AUTOMATE-PREFLIGHT.md).
- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) — precedencia y conservación histórica.

## Integración AEAT

- [Provisioning CMS AEAT](integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md) — contrato y estado de colecciones, permisos e índices; writers cerrados.
- [Auditoría AEAT/Playwright 2026-12-12](audits/2026-12-12-AEAT-CMS-PLAYWRIGHT-PROVISIONING.md) — evidencia online y pendientes Runtime.

## Runtime y pruebas

- [Playwright reservas autenticado read-only](../.github/workflows/wix-booking-preview-authenticated-readonly-runtime.yml).
- [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md) — secuencia read-only y gates de reserva autenticada Sandbox.
- [Smoke público read-only](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Preview Sandbox TPV](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md) — procedimiento manual/read-only; no equivale a GO.
- [Preview Sandbox reservas simples/duales](../.github/workflows/wix-booking-preview-runtime.yml) — workflow manual con escritura sintética autorizada; no se ejecuta en PR ni por push.
- [Auditoría de preparación read-only Capa 3](audits/2026-12-12-READONLY-ECOSYSTEM-RELEASE-GATE.md).
- [Barrera fiscal TPV](audits/2026-12-12-TPV-FISCAL-WRITE-GATE.md).
- [Plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Revalidación de contratos de eventos Wix MVP-01](audits/2026-12-13-WIX-EVENTS-CONTRACT-REVALIDATION.md).
- [Mapa de writers legacy MVP-02](audits/2026-12-13-LEGACY-CASH-WRITER-CALLGRAPH.md).
- [CAS de transacciones de reserva MVP-15](audits/2026-12-13-BOOKING-TRANSACTION-CAS.md).
- [Identidad y rate limit de confirmPayment MVP-15](audits/2026-12-13-CONFIRM-PAYMENT-IDENTITY-RATE-LIMIT.md).
- [Auditorías y evidencias fechadas](audits/) — evidencia de una ejecución concreta, nunca sustituto del estado live.

## Históricos

Los snapshots, handoffs y auditorías antiguas se conservan para trazabilidad. No se cargan por defecto ni sus cifras/estados se presentan como actuales. [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) define su precedencia.

