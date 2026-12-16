# Marian Madrid — repositorio técnico

Sitio: https://www.marianmadrid.es/  
Repositorio: `nachoortegazgz/marianmadridz` · rama `main`  
Plataforma: Wix Editor clásico · Velo · JavaScript SDK V2.

## Entrada para personas y agentes IA

- **[AGENTE](AGENTE.md):** rol, expertises, reglas de comportamiento, flujos de trabajo y prompt negativo.
- [Capacidades y límites verificables](docs/AGENT-CAPABILITIES.md) · [Informe ejecutado de enlaces locales](docs/LINK-CHECK-REPORT-2026-12-13.md).
- **[AI-CONTEXT](docs/AI-CONTEXT.md):** fuente consultiva compacta; autoridad, invariantes y mapa documental.
- **[Política documental](docs/DOCUMENTATION-POLICY.md):** jerarquía, lenguaje didáctico, evidencia y mantenimiento.
- [Estado actual](docs/STATE-NOW.md): SHA, CI, PR/issues y bloqueadores.
- [Pausa técnica RAW Wix–M365](docs/audits/2026-12-13-WIX-RAW-TECHNICAL-PAUSE.md): estado consolidado, colección CMS provisionada, invariantes y checklist exacta de reanudación.
- [Directrices maestras](docs/PROJECT-DIRECTIVES.md): reglas de intervención y entrega.
- [Índice documental](docs/INDEX.md) · [Archivo histórico](docs/ARCHIVE-MANIFEST.md).

## Contratos canónicos

- [Arquitectura e invariantes](docs/PROJECT-CANON.md).
- [Política QA y efectos externos](docs/QA-TESTING-POLICY.md).
- [Contrato TPV y Cierre Z](docs/TPV-UNIFIED-FLOW.md).
- [Release readiness](docs/RELEASE-READINESS.md).
- [Plan de cierre por hitos](docs/SEVEN-MILESTONE-CLOSEOUT-PLAN.md).
- [Checklist operativa](docs/DEPLOYMENT-PENDING-CHECKLIST.md).
- [Arquitectura SharePoint](docs/architecture/SHAREPOINT-REAL-ARCHITECTURE.md).

## Código y pruebas

- [Backend general](src/backend/README.md).
- [Backend TPV](src/backend/tpv/README.md).
- [Plan Runtime](tests/runtime/RUNTIME-TEST-PLAN.md).
- [Matriz QA E2E](tests/runtime/QA-EXECUTION-MATRIX.md).
- [Smoke público read-only](docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [TPV publicado autenticado](docs/PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).

- [Auditoría CMS Draft: implementación, permisos y flujos](docs/audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).

## Estado

**NO-GO comercial.** Consultar [STATE-NOW](docs/STATE-NOW.md) y, para el frente de integración RAW, la [pausa técnica consolidada](docs/audits/2026-12-13-WIX-RAW-TECHNICAL-PAUSE.md). CI offline SUCCESS no acredita Runtime autenticado, persistencia E2E, conciliación CMS, SharePoint write/read-back, aceptación fiscal ni hardware.

## Invariantes

- Wix Apps gobierna sus dominios nativos; Wix CMS gobierna entidades propias; GitHub gobierna código versionado; SharePoint custodia evidencias.
- Frontend presenta/orquesta; backend valida y persiste según los contratos vigentes.
- Una sola lógica de dominio para pruebas y operación; fixtures/adaptadores sustituyen solo dependencias/efectos externos.
- El smoke del sitio publicado es público y read-only. No ejecuta reservas, ventas, pagos ni escrituras.
- No borrar ledgers ni cierres; rectificaciones trazables y append-only.
- No inferir despliegue Wix desde GitHub ni GO comercial desde CI.
