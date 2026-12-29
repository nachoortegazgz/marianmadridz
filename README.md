# Marian Madrid — repositorio técnico

Sitio: https://www.marianmadrid.es/  
Repositorio: `nachoortegazgz/marianmadridz` · rama `main`.  
Plataforma: Wix Editor clásico · Velo · JavaScript SDK V2.

## Antes de trabajar

1. Lee [AGENTE](AGENTE.md), [STATE-NOW](docs/STATE-NOW.md), [CHAT-HANDOFF](docs/CHAT-HANDOFF.md) y el [dossier único de continuidad](docs/AI-PROJECT-CONTEXT.md).
2. Revalida el SHA de `main`, PR/issues y checks. El dossier no sustituye la lectura viva.
3. Lee el [algoritmo maestro F0–F12](docs/AGENT-EXECUTION-ALGORITHM.md) y el [protocolo autocorrector](docs/AGENT-SELF-CORRECTION-PROTOCOL.md).
4. El algoritmo F0–F12 es el único procedimiento. Recupera contexto progresivamente, aplica el protocolo antibucle y abre el contrato/runbook del dominio antes de tocar código o sistemas externos.

## Última consolidación Git (referencia histórica; revalidar STATE-NOW)

El último corte de código descrito en este README no sustituye la lectura viva de `main`. La cabecera de [STATE-NOW](docs/STATE-NOW.md) y la consulta directa de GitHub prevalecen.

- PR #2154: Bizum en `bizumAmount`, cierres Z desde `MovimientosCaja` y normalización de lectores; squash `c1d81a3e504ad80341993c62c7b8563d7958fc84`.
- PR #2157: paginación de trazas acotada hasta 10.000 registros y cableado de CSV del libro de facturas en administración/TPV; squash `aded1a04170e674bd324caa369934fb51612c9c0`.
- CI de ambas PRs: Backend offline quality gates y Wix platform guards SUCCESS en sus SHAs finales. Runtime Wix, sincronización del editor y E2E no quedan acreditados por CI.
- Evidencia detallada: [consolidación PR2/PR3](docs/audits/2026-12-29-pr2-pr3-integration.md).

## Estado de release

**RELEASE: NO-GO — aceptación Runtime pendiente.** GitHub/CI no demuestran sincronización ni publicación Wix. GetSiteContext devuelve Wix Draft. Read-back Bookings/CMS: 94 servicios nativos, 95 registros ServiciosCatalogo, todos con fianza 0 EUR; pago presencial por defecto y online alternativo. Se corrigieron 34 textos de complementos «hasta 2»; read-back de 68 grupos confirma cero límites superiores a tres y cero textos «hasta 2». PR #2235 (código) y #2237 (documentación) están integradas; CI offline de la PR funcional y su merge pasó con 1.738 tests, ESLint y guards. El intento E2E autenticado [52542193545](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52542193545) se detuvo antes del submit por respuesta no satisfactoria en la ruta `?rc=test-site` mientras Wix estaba Draft (el artefacto no registró el código HTTP exacto): no creó reservas ni modificó CMS. `/my-bookings` F1-only sigue pendiente en issue #2236. No se ha publicado ni desplegado. AEAT/Veri*Factu permanece aislado, sin lecturas ni escrituras en este lote. Consulta [STATE-NOW](docs/STATE-NOW.md) para el estado vigente.

El código integrado por PR #1891 permite consultar y liquidar saldos pendientes de reservas en el pedido Wix original desde el TPV. Requiere sesión abierta, confirmación explícita e idempotencia; la aceptación Wix Runtime sigue pendiente. RELEASE permanece NO-GO.

## Desarrollo local

Requisitos y comandos verificados en `package.json` y [SETUP](SETUP.md):

```bash
node --version
npm ci
npm test
npm run lint
npm run test:layer1
npm run test:layer2
```

Contratos SDK:
```bash
npm run verify:wix-ecom-cart-v2
npm run verify:wix-ecom-order-transactions
npm run verify:wix-tpv-native-sdk
```

Node.js de referencia: **24.22.1**. No ejecutar `wix publish` ni writers contra CMS LIVE durante QA.

## Mapa técnico

- [Backend Velo](src/backend/README.md) · [TPV v3](src/backend/tpv/README.md).
- [Preparación local](SETUP.md).
- [Plan Runtime](tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](tests/runtime/QA-EXECUTION-MATRIX.md).
- [Índice documental](docs/INDEX.md) · [AI-CONTEXT](docs/AI-CONTEXT.md).

## Autoridad

Wix Apps gobierna sus dominios nativos; Wix CMS, las entidades propias; GitHub, el código versionado; SharePoint, la custodia documental aprobada. GitHub no demuestra qué revisión está instalada en Wix. No activar cobros reales, automatizaciones, jobs, writers externos, notificaciones ni remisiones AEAT sin gates y autorización expresa.
