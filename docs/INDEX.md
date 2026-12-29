# Índice documental

Este índice localiza fuentes canónicas. El estado operativo se consulta únicamente en [STATE-NOW](STATE-NOW.md); las auditorías fechadas no lo sustituyen.

## Gobierno y entrada

- [AGENTE](../AGENTE.md) — misión, autoridad y límites.
- [AI-CONTEXT](AI-CONTEXT.md) — orden de lectura y precedencia.
- [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) — contexto estable y mapa de sistemas.
- [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) — autoridad, SSOT y autonomía.
- [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) — procedimiento de ejecución.
- [STATE-NOW](STATE-NOW.md) — estado operativo, SHA, PR y aceptación.
- [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md) — jerarquía y mantenimiento.
- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) — conservación histórica.

## Arquitectura y contratos

- [PROJECT-CANON](PROJECT-CANON.md) — sistemas de registro y arquitectura.
- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) — directrices e invariantes.
- [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md) — Wix/Velo y SDK.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md) — clasificación y ejecución QA.
- [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md) — requisito, implementación y aceptación.
- [AI-DOMAIN-ACCEPTANCE](AI-DOMAIN-ACCEPTANCE.md) — criterios transversales de aceptación.
- [RELEASE-READINESS](RELEASE-READINESS.md) — gates de release; consultar STATE-NOW para su estado.

## Dominios

### Reservas
- [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md).
- [Plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).

### TPV y caja
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md).
- [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md).
- [Backend Velo](../src/backend/README.md) · [TPV](../src/backend/tpv/README.md).

### CMS y datos
- [ESQUEMA_CMS](ESQUEMA_CMS.md).
- [Matriz QA Runtime](../tests/runtime/QA-EXECUTION-MATRIX.md).

### Microsoft 365 / SharePoint
- [Arquitectura Wix → M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md).
- [Tareas pendientes Wix → Graph](architecture/EXTERNAL-REGISTRY-PENDING-TASKS-2026-12-22.md).
- [Arquitectura física SharePoint](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [Registro de campos Wix → Excel](architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json).

### Fiscal
- [Canon fiscal AEAT](architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md).
- [Dossier Veri*Factu / QR](architecture/VERIFACTU-QR-IMPLEMENTATION-DOSSIER.md).

## Procedimientos y validación

- [Preparación local](../SETUP.md).
- [Plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
- [Matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Smoke público read-only](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).

## Evidencia histórica

Las auditorías y snapshots se consultan por fecha cuando una tarea necesita recuperar el razonamiento o comprobar una actuación concreta. No son instrucciones operativas ni fuentes del estado actual. La cronología de cambios de proyecto está en [AI-HISTORY](AI-HISTORY.md).

No mantener en este índice inventarios de PR, listas de hallazgos cerrados ni snapshots de estado. Añadir una auditoría solo cuando sea necesaria para una tarea activa o conserve evidencia relevante.
