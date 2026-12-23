# Marian Madrid — repositorio técnico

Sitio: https://www.marianmadrid.es/  
Repositorio: `nachoortegazgz/marianmadridz` · rama `main`  
Plataforma: Wix Editor clásico · Velo · JavaScript SDK V2.

## Entrada y gobierno

- [AGENTE](AGENTE.md) — misión, autoridad, seguridad y ejecución.
- [AI-CONTEXT](docs/AI-CONTEXT.md) — entrada compacta para agentes.
- [STATE-NOW](docs/STATE-NOW.md) — única fuente de estado, SHA, CI, bloqueos y plan.
- [REQUIREMENT-TRACEABILITY](docs/REQUIREMENT-TRACEABILITY.md) — trazabilidad requisito/código/pruebas/aceptación.
- [INDEX](docs/INDEX.md) — índice de contratos, arquitectura y runbooks.
- [AI-OPERATING-CONTRACT](docs/AI-OPERATING-CONTRACT.md) · [AGENT-EXECUTION-ALGORITHM](docs/AGENT-EXECUTION-ALGORITHM.md) · [DOCUMENTATION-POLICY](docs/DOCUMENTATION-POLICY.md).

## Contratos de negocio y técnicos

- [Canon de arquitectura](docs/PROJECT-CANON.md) · [Directrices](docs/PROJECT-DIRECTIVES.md).
- [Contrato TPV y Cierre Z](docs/TPV-UNIFIED-FLOW.md) · [Aceptación por dominio](docs/AI-DOMAIN-ACCEPTANCE.md).
- [Política QA](docs/QA-TESTING-POLICY.md) · [Contrato técnico Wix](docs/WIX-DEVELOPMENT-CONTRACT.md).
- [Arquitectura Wix → M365](docs/architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md).

## Código y pruebas

- [Backend general](src/backend/README.md) · [Backend TPV](src/backend/tpv/README.md).
- [Plan Runtime](tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](tests/runtime/QA-EXECUTION-MATRIX.md).
- [Smoke público read-only](docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Runner autenticado TPV](docs/PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).

## Estado

**NO-GO comercial y de publicación.** Los cambios de PR #1637 están integrados en main y los checks del HEAD actual están verdes dentro de su alcance. No se ha acreditado Runtime E2E, despliegue Wix, pagos reales, Graph upload/read-back, aceptación fiscal ni hardware. Consultar siempre [STATE-NOW](docs/STATE-NOW.md).

## Autoridad de datos

- Wix Apps gobierna sus dominios nativos; Wix CMS gobierna entidades propias.
- GitHub gobierna código versionado, no la revisión instalada en Wix.
- SharePoint custodia evidencias y derivados aprobados; no es ledger ni fuente transaccional.
- Power Automate se limita a alertas y conciliación auxiliar.
- No activar cobros/capturas reales, notificaciones, automatizaciones, jobs, writers externos ni remisiones AEAT sin autorización expresa y gates superados.
