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

## Auditorías recientes

- [Wix Runtime: read-back de fixtures QA y configuración dual, 2026-12-11](audits/2026-12-11-wix-runtime-qa-fixture-readback.md).
- [TPV Caja y Cierre Z: auditoría Wix Runtime read-only, 2026-12-11](audits/2026-12-11-tpv-caja-runtime-readonly.md).
- [Revisión del workflow Wix Runtime propuesto, 2026-12-11](audits/2026-12-11-wix-runtime-workflow-proposal-review.md).
- [TPV Caja y Cierre Z: auditoría Wix Runtime read-only, 2026-12-11](audits/2026-12-11-tpv-caja-runtime-readonly.md).
- [TPV Runtime autenticado: runbook](PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md).

- [Reserva dual: trazabilidad de checkout abandonado](audits/2026-12-11-dual-checkout-abandonment.md).

## Código y pruebas

- [Backend general](../src/backend/README.md).
- [Backend TPV](../src/backend/tpv/README.md).
- [Plan de pruebas Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
- [Matriz QA E2E](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Smoke web pública](../scripts/wix-runtime-site-smoke.mjs): navegación HTTPS pública read-only; no es E2E de negocio.
- [AEAT Phase 2B status](integraciones/AEAT-PHASE2B-STATUS-2026-12-11.md): alcance integrado, CI, PR pendientes y límites de las fases fiscales.

## Históricos y documentos retirados

Los snapshots fechados, auditorías y handoffs de `archive/` se conservan como evidencia histórica; no son instrucciones operativas ni estado actual. No cargar estos documentos por defecto.

- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) define conservación y precedencia histórica.
- Los runbooks de Wix CLI Preview y controladores PTY están fuera del flujo vigente; no ejecutarlos ni restaurarlos como requisito/fallback.
- Los estados anteriores al corte de [STATE-NOW](STATE-NOW.md) no se deben utilizar para métricas, SHA, estado de PR o lectura CMS.
- No existe un documento activo `TPV-REGISTROS-CHECKLIST.md`; el checklist histórico fue retirado. Usar [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) y [STATE-NOW](STATE-NOW.md).


## Auditoría de cancelaciones y proyecciones Bookings

- [CitasF2 ↔ Bookings V2: desincronización de cancelaciones, 2026-12-11](audits/2026-12-11-citasf2-native-cancellation-drift.md): auditoría Runtime read-only, causa no atribuida y límites de reconciliación.

## Auditoría de notificaciones Wix Bookings

- [WIX-NOTIFICATION-SAFETY-2026-12-11](WIX-NOTIFICATION-SAFETY-2026-12-11.md): controles de notificación en Create/Cancel/Reschedule y límites no verificados en Runtime.


## Registro fuente externo — decisión vigente

- [ADR: repositorio de datos fuente atómicos](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md)
- [Plan de acción y criterios de aceptación](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md)
- [Arquitectura física de SharePoint](architecture/SHAREPOINT-REAL-ARCHITECTURE.md)

- [Inventario P0 de fuentes y writers](audits/RAW-SOURCE-P0-INVENTORY-2026-12-11.md)
- [Contratos de eventos raw por dominio](architecture/RAW-SOURCE-EVENT-CONTRACTS.md)
- [Matriz de acceso fuentes/derivados](architecture/RAW-SOURCE-ACCESS-MATRIX.md)
- [Preparación QA sintética SharePoint](integraciones/CAPA3-SAFE-QA-READINESS-2026-12-11.md)
