# Marian Madrid — repositorio técnico

Sitio: https://www.marianmadrid.es/  
Repositorio: `nachoortegazgz/marianmadridz` · rama `main`  
Plataforma: Wix Editor clásico · Velo · JavaScript SDK V2.

## Entrada para personas y agentes

- **[AGENTE.md](AGENTE.md):** rol, expertises, comportamiento, límites, flujos respaldados por evidencia y prompt negativo.
- **[Política documental](docs/DOCUMENTATION-POLICY.md):** jerarquía, evidencia, revisión profunda y conservación histórica.
- **[AI-CONTEXT](docs/AI-CONTEXT.md):** contexto consultivo compacto, autoridad e invariantes.
- [Estado operativo](docs/STATE-NOW.md): estado y bloqueadores; revalidar antes de actuar.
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

## Estado

**NO-GO comercial/fiscal y para escrituras externas** según la última evidencia documental disponible. Consultar [STATE-NOW](docs/STATE-NOW.md) y revalidar HEAD/CI/Runtime antes de decidir. CI offline SUCCESS no acredita Runtime autenticado, persistencia E2E, conciliación CMS, SharePoint write/read-back, aceptación fiscal ni hardware.

## Invariantes

- Wix Apps gobierna sus dominios nativos; Wix CMS gobierna entidades propias; GitHub gobierna código versionado; SharePoint custodia evidencias.
- Frontend presenta/orquesta; backend valida y persiste según los contratos vigentes.
- Una sola lógica de dominio para pruebas y operación; fixtures/adaptadores sustituyen solo dependencias/efectos externos.
- No borrar ledgers ni cierres; rectificaciones trazables y append-only.
- No inferir despliegue Wix ni GO comercial desde CI.
