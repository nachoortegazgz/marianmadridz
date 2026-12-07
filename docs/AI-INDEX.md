# AI-INDEX — mapa de recuperación

**Vigencia:** 2026-12-07. Entrada: [AI-ENTRYPOINT](AI-ENTRYPOINT.md).

| Necesidad | Fuente primaria |
|---|---|
| Estado actual, HEAD, CI y bloqueadores | [STATE-NOW](STATE-NOW.md) |
| Tareas pendientes y gates operativos | [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) |
| Secuencia y dependencias de cierre | [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md) |
| GO/NO-GO y aceptación | [RELEASE-READINESS](RELEASE-READINESS.md) |
| Directrices para IA/agentes/desarrollo | [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) |
| QA, marcador y efectos externos | [QA-TESTING-POLICY](QA-TESTING-POLICY.md) |
| Arquitectura, autoridad e invariantes | [PROJECT-CANON](PROJECT-CANON.md) |
| Contrato TPV | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) |
| Smoke del sitio publicado | [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md) |
| E2E TPV autenticado publicado | [PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK](PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md) |
| Auditoría Gemini | [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md) y [auditoría original](../AUDITORI%20GEMINI%20H2O.md) |
| Esquema físico CMS | [ESQUEMA_CMS](ESQUEMA_CMS.md), snapshot fechado |
| Código backend | [Backend README](../src/backend/README.md) y [TPV README](../src/backend/tpv/README.md) |
| Pruebas Wix Runtime | [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md) y [QA-EXECUTION-MATRIX](../tests/runtime/QA-EXECUTION-MATRIX.md) |
| Integración externa | [Dossier Capa Externa](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md) |
| Documentación histórica | [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) |

## Reglas de recuperación

- Comenzar por STATE-NOW y DEPLOYMENT-PENDING-CHECKLIST; no usar handoffs fechados como estado actual.
- Cargar solo el contrato del dominio afectado; no cargar auditorías históricas completas por defecto.
- Abrir el archivo fuente y el código vigente antes de aceptar un diagnóstico histórico.
- Un punto de auditoría no se considera bug confirmado hasta contrastarlo con el HEAD actual.
- Actualizar los documentos rectores solo cuando cambie el estado, decisión o contrato; no duplicar métricas.
- No marcar Runtime por CI offline, mocks, lint ni login CLI.
- No ejecutar Wix CLI Preview; el workflow fue retirado. El smoke publicado es read-only y no corre en PR.

