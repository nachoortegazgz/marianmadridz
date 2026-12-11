# Índice documental — Marian Madrid

**Entrada IA:** [AI-CONTEXT](AI-CONTEXT.md).  
**Estado vivo:** [STATE-NOW](STATE-NOW.md).  
**Última revisión:** 2026-12-11.

## Fuentes activas

1. [AI-CONTEXT](AI-CONTEXT.md): entrada consultiva compacta.
2. [STATE-NOW](STATE-NOW.md): único estado vivo de SHA, CI, PR/issues y pendientes.
3. [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md): autoridad y reglas de intervención.
4. [QA-TESTING-POLICY](QA-TESTING-POLICY.md): clasificación QA, trazabilidad y efectos externos.
5. [PROJECT-CANON](PROJECT-CANON.md): arquitectura, SSOT e invariantes.
6. [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md): contrato funcional TPV, pagos, caja y Cierre Z.
7. [RELEASE-READINESS](RELEASE-READINESS.md): gates GO/NO-GO.
8. [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md): secuencia de cierre.
9. [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md): pendientes operativos.
10. [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md): smoke público anónimo read-only.
11. [PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK](PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md): TPV autenticado; consultar STATE-NOW para saber si se ejecutó.
12. [ESQUEMA_CMS](ESQUEMA_CMS.md): referencia del esquema; no sustituye lectura CMS actual.
13. [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md): trazabilidad de hallazgos de auditoría.
14. [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md): contrato y estado técnico SharePoint.
15. [VERIFACTU-VELO-COMPATIBILITY](architecture/VERIFACTU-VELO-COMPATIBILITY.md): evaluación OSS, smoke Node CJS y límites de compatibilidad Wix Velo.
16. [INTEGRACION-OPERATIVA-CIERRE-2026-12-09](integraciones/INTEGRACION-OPERATIVA-CIERRE-2026-12-09.md): checklist real, decisiones y handoff de la integración Wix/Graph/SharePoint/AEAT.
17. [PLAN-EJECUCION-M365-CAPA-EXTERNA-2026-12-11](integraciones/PLAN-EJECUCION-M365-CAPA-EXTERNA-2026-12-11.md): diagnóstico y fases de ejecución de la capa externa con Microsoft 365 Business Standard.

## Código y pruebas

- [Backend general](../src/backend/README.md).
- [Backend TPV](../src/backend/tpv/README.md).
- [Plan de pruebas Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
- [Matriz QA E2E](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Smoke web pública](../scripts/wix-runtime-site-smoke.mjs): navegación HTTPS pública read-only; no es E2E de negocio.

## Históricos y documentos retirados

Los snapshots fechados, auditorías y handoffs de `archive/` se conservan como evidencia histórica; no son instrucciones operativas ni estado actual. No cargar estos documentos por defecto.

- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) define conservación y precedencia histórica.
- Los runbooks de Wix CLI Preview y controladores PTY están fuera del flujo vigente; no ejecutarlos ni restaurarlos como requisito/fallback.
- Los estados anteriores al corte de [STATE-NOW](STATE-NOW.md) no se deben utilizar para métricas, SHA, estado de PR o lectura CMS.
- No existe un documento activo `TPV-REGISTROS-CHECKLIST.md`; el checklist histórico fue retirado. Usar [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) y [STATE-NOW](STATE-NOW.md).
- [Conciliación fiscal Wix ↔ AEAT y estado de integración (2026-12-09)](integraciones/INTEGRACION-FISCAL-WIX-AEAT-RECONCILIACION-2026-12-09.md)
