# Marian Madrid — repositorio técnico

Sitio: https://www.marianmadrid.es/  
Repositorio: `nachoortegazgz/marianmadridz` · rama principal `main`  
Plataforma: Wix Editor clásico + Velo + JavaScript SDK V2.

## Entrada y documentación rectora

- [Estado actual](docs/STATE-NOW.md).
- [Directrices maestras](docs/PROJECT-DIRECTIVES.md).
- [Política QA](docs/QA-TESTING-POLICY.md).
- [Canon de arquitectura](docs/PROJECT-CANON.md).
- [Contrato TPV](docs/TPV-UNIFIED-FLOW.md).
- [Release readiness](docs/RELEASE-READINESS.md).
- [Plan único de cierre MVP](docs/SEVEN-MILESTONE-CLOSEOUT-PLAN.md).
- [Auditoría Gemini](docs/GEMINI-AUDIT-TRACKER.md).
- [Índice documental](docs/INDEX.md) · [Archivo histórico](docs/ARCHIVE-MANIFEST.md).

## Estado

**NO-GO comercial.** La candidata #999 pasó 120 suites / 1.085 PASS / 0 FAIL, incluidos guard POS, verificadores SDK y ESLint (run 47818064216). No se usa Wix Preview ni se ejecuta Runtime online en PR. Consultar [STATE-NOW](docs/STATE-NOW.md) para SHA y bloqueadores.

## Código y pruebas

- [Backend general](src/backend/README.md).
- [Backend TPV](src/backend/tpv/README.md).
- [Plan Runtime](tests/runtime/RUNTIME-TEST-PLAN.md).
- [Matriz QA E2E](tests/runtime/QA-EXECUTION-MATRIX.md).
- [Smoke del sitio publicado read-only](docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [E2E TPV autenticado en sitio publicado](docs/PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md).

## Invariantes

- Wix Apps gobierna dominios nativos; Wix CMS gobierna entidades propias; GitHub gobierna código versionado; SharePoint custodia evidencias tras validar transporte.
- Frontend presenta; Wix aplica permisos nativos y backend valida/persiste.
- Una sola lógica de dominio. Fixtures/adaptadores solo sustituyen efectos externos.
- Marcador `PRUEBA-AAAAMMDD-0000XXX` como clasificador sintético, conforme a la política QA.
- El sitio `www.marianmadrid.es` es el sitio QA accesible por el dominio público y carece de clientes reales, actividad comercial y registros operativos reales. Los efectos externos irreversibles (cargos/capturas bancarias y remisiones AEAT) se mantienen aislados; las notificaciones QA usan exclusivamente la identidad autorizada.
- No borrar ledgers ni cierres; rectificaciones trazables y append-only.
- CI PASS no equivale a Runtime PASS ni a GO comercial.
