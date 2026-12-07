# Índice documental — Marian Madrid

**Entrada IA:** [AI-CONTEXT](AI-CONTEXT.md).  
**Estado vivo:** [STATE-NOW](STATE-NOW.md).  
**Última revisión documental:** 2026-12-07.

## Fuentes activas y autoridad

1. [AI-CONTEXT](AI-CONTEXT.md): guía consultiva compacta para modelos IA; leer primero.
2. [STATE-NOW](STATE-NOW.md): único estado de GitHub, CI, PR/issues y pendientes.
3. [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md): autoridad y reglas de ejecución.
4. [QA-TESTING-POLICY](QA-TESTING-POLICY.md): clasificación QA, trazabilidad y efectos externos.
5. [PROJECT-CANON](PROJECT-CANON.md): arquitectura, SSOT e invariantes.
6. [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md): contrato funcional TPV, pagos, caja y Cierre Z.
7. [RELEASE-READINESS](RELEASE-READINESS.md): decisión GO/NO-GO.
8. [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md): secuencia de cierre.
9. [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md): tareas verificables pendientes.
10. [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md): contrato y estado técnico SharePoint.
11. [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md): smoke público anónimo read-only.
12. [PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK](PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md): runner TPV autenticado; no ejecutado.
13. [ESQUEMA_CMS](ESQUEMA_CMS.md): referencia de esquema; no sustituye lectura CMS actual.
14. [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md): trazabilidad de hallazgos de auditoría.

## Código y pruebas

- [Backend general](../src/backend/README.md).
- [Backend TPV](../src/backend/tpv/README.md).
- [Plan de pruebas Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
- [Matriz QA E2E](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Smoke web pública](../scripts/wix-runtime-site-smoke.mjs): navegación HTTPS pública read-only; no es E2E de negocio.

## Históricos y documentos supersedidos

Los snapshots, auditorías y handoffs fechados se conservan en [archive/](archive/) y se consultan solo para reconstruir decisiones. No son instrucciones operativas ni estado actual.

- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) define conservación y precedencia histórica.
- Los runbooks de Wix CLI Preview y controladores PTY quedan fuera del flujo vigente de esta fase. No ejecutar ni restaurar Preview como requisito/fallback.
- Los documentos de estado anteriores al corte de [STATE-NOW](STATE-NOW.md) no se deben utilizar para métricas, SHA, estado de PR o lectura CMS.
