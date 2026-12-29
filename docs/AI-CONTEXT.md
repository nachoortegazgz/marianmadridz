# AI-CONTEXT — punto de entrada compacto

**Orden de inicio obligatorio:** [AGENTE](../AGENTE.md) → [STATE-NOW](STATE-NOW.md) → [CHAT-HANDOFF](CHAT-HANDOFF.md) → [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) → [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) → contrato del dominio afectado.

- [STATE-NOW](STATE-NOW.md) es la única fuente del estado operativo global. Revalidar rama, HEAD, PR, checks, issues y sistemas externos antes de actuar.
- [CHAT-HANDOFF](CHAT-HANDOFF.md) conserva el punto de reentrada de la última sesión: objetivo, SHA, trabajo, evidencias, pendientes, bloqueos y siguiente acción. No sustituye STATE-NOW ni constituye evidencia viva.
- [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) es el dossier transversal de arquitectura, sistemas propietarios, invariantes y mapa de código; no sustituye estado ni contratos.
- [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md) es la fuente canónica del control antibucle, registro de intentos y corrección de desviaciones.
- [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) es la fuente canónica de autoridad, SSOT, autonomía, autorizaciones y estados de resultado.
- [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) es el único procedimiento F0–F12.
- [INDEX](INDEX.md) es el catálogo de contratos, runbooks, auditorías y mapas de código.

## Precedencia y SSOT

1. Propietario: objetivos, requisitos, alcance, prioridades y autorizaciones.
2. Documentación oficial del proveedor y normativa BOE/AEAT: contratos técnicos y legales.
3. Contratos canónicos y ADR aprobados del repositorio.
4. Código y tests del SHA inspeccionado: implementación versionada.
5. Lecturas actuales de Wix/Microsoft/proveedores: configuración, permisos y datos efectivos.
6. CI, Runtime, E2E y despliegue: cada nivel acredita solo lo ejecutado.
7. Documentación histórica, handoffs y conversaciones: contexto, nunca prueba del estado actual.

Wix Apps gobierna sus dominios nativos; Wix CMS, entidades propias y proyecciones; GitHub, código versionado; SharePoint, custodia documental. GitHub no demuestra sincronización con Wix Editor.

## Baseline de auditoría — 2026-12-29

- Rama consultada: `main`.
- HEAD F0 revalidado: `d4f5a3a4c83a19f2beb59148126ffee7c58b21d1` (commit `test(wix): support eCommerce tax namespace mocks`). Es el SHA base de esta consolidación, no el SHA futuro de integración.
- PR #2166 (discriminador físico Ticket Z) fusionada: merge SHA `63d6332ca7f8d8403e6fd6f938e151dcb4293b4d`. El valor físico es `movementType=TPV_TICKET_Z`, con `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`.
- PR #2165 (auditoría post-edición) abierta en la consulta: base `dc2fcaceed0c07bfe870cb01c9dd6a48ae8f5423`, head `6542a2bfca1a09e27c56836ca57ea788b687c792`; rama documental desactualizada respecto del HEAD F0, no integrar sin reconciliación.
- PR #2167 (recuperación programada de ventas TPV pendientes) abierta: base observada `63d6332ca7f8d8403e6fd6f938e151dcb4293b4d`, head `e7aaaeda421790f19546eb2f2e4646b181ef2055`. No forma parte de esta consolidación documental.
- Checks del SHA F0: Wix platform guards SUCCESS (run `52466425882`); Backend offline quality gates SUCCESS (run `52466425938`). No se observó run Documentation quality para ese SHA en la consulta.
- Issues abiertas relevantes observadas: #1931 (auditoría/actualización selectiva de SDK Wix) y #1640 (backlog de release MVP NO-GO). Esta lista no es un recuento exhaustivo.

## Límites de entorno

- Wix Editor clásico + Velo + JavaScript SDK V2; no migrar a Wix Studio ni introducir APIs legacy.
- Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox de escrituras.
- No activar pagos/capturas reales, notificaciones, automatizaciones, jobs, writers externos, uploads Graph ni remisiones AEAT sin gates y autorización específica.
- Veri*Factu/producción fiscal fuera del MVP; mantener `TEST_EXTERNAL` y writers/comunicaciones deshabilitados.
- No asumir transacciones multi-documento Wix Data; usar locks, idempotencia, correlación, read-back y conciliación conforme a contratos.

## Mapa de lectura por dominio

- Reservas: contratos de Bookings/F1-F2, [matriz E2E](E2E-RESERVAS-MATRIZ.md), [plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
- TPV: [flujo único](TPV-UNIFIED-FLOW.md), [guía](TPV-DEVELOPMENT-GUIDE.md), [mapa backend](../src/backend/tpv/README.md).
- Wix/Velo: [contrato de desarrollo](WIX-DEVELOPMENT-CONTRACT.md), [mapa backend](../src/backend/README.md).
- QA/CMS: [política QA](QA-TESTING-POLICY.md), contratos de colección y [matriz Runtime](../tests/runtime/QA-EXECUTION-MATRIX.md).
- Fiscal: [snapshot AEAT](architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md) y dossier Veri*Factu/QR; consultar BOE/AEAT antes de cambiar código.
- M365: arquitecturas Wix→Graph/SharePoint y backlog de integración enlazados desde [INDEX](INDEX.md).
- Aceptación: [RELEASE-READINESS](RELEASE-READINESS.md) y [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).

## Disciplina

Aplicar siempre el algoritmo canónico F0–F12. Recuperar contexto progresivamente, comparar alternativas y definir PASS/FAIL antes de editar. Ante fallo, conservar evidencia, registrar hipótesis/intentos, localizar causa raíz, cambiar de estrategia tras dos intentos no concluyentes y repetir la prueba original solo con cambio de condiciones o evidencia. Distinguir EJECUTADO, VERIFICADO, CORRECTO, PARCIAL, PENDIENTE y BLOQUEADO; para pruebas conservar PASS/FAIL/NOT RUN/SKIPPED/IN_PROGRESS/CANCELLED. No repetir auditorías sin baseline nuevo ni presentar NOT RUN/BLOCKED como PASS.
