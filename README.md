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
- [Auditoría Gemini: seguimiento punto a punto](docs/GEMINI-AUDIT-TRACKER.md).
- [Índice documental](docs/INDEX.md) · [Archivo histórico](docs/ARCHIVE-MANIFEST.md).

## Estado
El sitio está designado como QA Published por el propietario. **El proyecto continúa NO-GO comercial** hasta demostrar aceptación Wix Runtime/E2E, conciliación y gates fiscales/operativos aplicables. La CI offline no acredita despliegue ni comportamiento en Wix. Consultar STATE-NOW para SHA, runs y evidencia actual.

## Código y pruebas
- [Backend general](src/backend/README.md).
- [Backend TPV](src/backend/tpv/README.md).
- [Plan Runtime](tests/runtime/RUNTIME-TEST-PLAN.md).
- [Matriz de ejecución QA](tests/runtime/QA-EXECUTION-MATRIX.md).

## Invariantes
- Wix Apps gobierna dominios nativos; Wix CMS gobierna entidades propias; GitHub gobierna código versionado; SharePoint custodia evidencias.
- Frontend presenta; Wix aplica permisos nativos de página/WebMethod y backend valida, autoriza donde corresponde y persiste.
- Una sola lógica de dominio. Fixtures/adaptadores solo sustituyen efectos externos.
- Marcador `PRUEBA-AAAAMMDD-0000XXX` como único clasificador sintético.
- Sin cargos bancarios reales, remisiones AEAT ni comunicaciones a terceros durante QA.
- No borrar ledgers ni cierres; rectificaciones trazables.
- CI PASS no equivale a Runtime PASS ni a GO comercial.
