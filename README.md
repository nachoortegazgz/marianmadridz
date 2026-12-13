# Marian Madrid — ingeniería y operación

Repositorio: nachoortegazgz/marianmadridz · Wix Editor clásico · Velo · JavaScript SDK V2.

## Fuentes canónicas

- AGENTE.md: reglas de ejecución, autonomía, seguridad y evidencia.
- docs/AI-CONTEXT.md: contexto consultivo y precedencia de fuentes.
- docs/STATE-NOW.md: estado operativo, SHA y bloqueos.
- docs/PROJECT-CANON.md: arquitectura e invariantes.
- docs/QA-TESTING-POLICY.md y docs/RELEASE-READINESS.md: pruebas y gates.
- docs/TPV-UNIFIED-FLOW.md y docs/E2E-RESERVAS-MATRIZ.md: contratos funcionales.
- docs/INDEX.md: mapa documental mínimo.

## Código y pruebas

- src/backend/README.md y src/backend/tpv/README.md.
- tests/runtime/RUNTIME-TEST-PLAN.md y tests/runtime/QA-EXECUTION-MATRIX.md.
- docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md y docs/PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md.

## Invariantes

Wix Apps gobierna sus dominios nativos; CMS propio gobierna entidades propias. Frontend no decide permisos. Los ledgers y cierres son append-only. No asumir atomicidad multi-documento. CI no demuestra Wix Runtime, configuración tenant, E2E ni cumplimiento fiscal. No activar cobros reales, escritores externos ni remisiones AEAT sin gates y autorización.

Estado de liberación: consultar STATE-NOW.md y RELEASE-READINESS.md; no inferir GO por CI.
