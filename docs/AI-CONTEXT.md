# AI-CONTEXT — punto de entrada

**Inicio:** [AGENTE](../AGENTE.md) → [STATE-NOW](STATE-NOW.md) → [CHAT-HANDOFF](CHAT-HANDOFF.md) → [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) → [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) → contrato del dominio.

## Autoridad

- [STATE-NOW](STATE-NOW.md): estado operativo único; revalidar HEAD, PR, CI, issues y sistemas externos.
- [CHAT-HANDOFF](CHAT-HANDOFF.md): siguiente acción, sin duplicar el estado.
- [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md): arquitectura e invariantes estables.
- [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md): autoridad, SSOT, permisos y evidencia.
- [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md): procedimiento F0–F12.
- [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md): control antibucle.
- [INDEX](INDEX.md): catálogo documental.

## Baseline Git — 2026-12-29

- `main@bbbf5ea0d7b1efb96b62668183b941228b20907a`; PR #2192 integrada.
- PR #2176 sigue Draft/dirty y no debe integrarse sin revisión y autorización específica para el job TPV.
- 30 issues abiertas; RELEASE NO-GO por aceptación Runtime/tenant pendiente.
- Documentation quality SUCCESS; Backend offline quality gates IN_PROGRESS al último corte; Wix platform guards aún no observados en el SHA.
- Branch protection no acreditada desde esta conexión.

## Invariantes

- Wix Editor clásico + Velo + SDK V2; no migrar a Wix Studio ni introducir APIs legacy.
- `?rc=test-site` no aísla CMS LIVE.
- No cobros/capturas reales, reservas de prueba en sitio compartido, notificaciones, jobs financieros, uploads Graph, purgas CMS ni publicación sin gates.
- AEAT en `TEST_EXTERNAL`; writers fiscales deshabilitados y producción no aprobada.
- Wix Apps gobierna sus dominios nativos; Wix CMS las entidades propias; GitHub el código; SharePoint la custodia documental. CI no demuestra Runtime ni sincronización del Editor.

## Mapa de dominio

- Reservas: contratos Bookings/F1-F2, [matriz E2E](E2E-RESERVAS-MATRIZ.md) y [plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
- TPV: [flujo único](TPV-UNIFIED-FLOW.md), [guía](TPV-DEVELOPMENT-GUIDE.md) y [mapa backend](../src/backend/tpv/README.md).
- Wix/Velo: [contrato](WIX-DEVELOPMENT-CONTRACT.md) y [mapa backend](../src/backend/README.md).
- QA/CMS: [política QA](QA-TESTING-POLICY.md) y [matriz Runtime](../tests/runtime/QA-EXECUTION-MATRIX.md).
- Fiscal: [snapshot AEAT](architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md); consultar normativa oficial antes de cambios.
- M365: arquitecturas Wix→Graph/SharePoint enlazadas desde [INDEX](INDEX.md).
- Release: [RELEASE-READINESS](RELEASE-READINESS.md) y [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).

