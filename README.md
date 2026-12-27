# Marian Madrid — repositorio técnico

Sitio: https://www.marianmadrid.es/  
Repositorio: `nachoortegazgz/marianmadridz` · rama `main`.  
Plataforma: Wix Editor clásico · Velo · JavaScript SDK V2.

## Antes de trabajar

1. Lee [AGENTE](AGENTE.md), [STATE-NOW](docs/STATE-NOW.md) y el [dossier único de continuidad](docs/AI-PROJECT-CONTEXT.md).
2. Revalida el SHA de `main`, PR/issues y checks. El dossier no sustituye la lectura viva.
3. Lee el [algoritmo maestro F0–F12](docs/AGENT-EXECUTION-ALGORITHM.md) y el [protocolo autocorrector](docs/AGENT-SELF-CORRECTION-PROTOCOL.md).
4. El algoritmo F0–F12 es el único procedimiento. Recupera contexto progresivamente, compara alternativas antes de editar y abre el contrato/runbook del dominio antes de tocar código o sistemas externos.

## Estado de release

**RELEASE: NO-GO.** Wix Draft está registrado por GetSiteContext en la PR #1818 integrada; los crawlers públicos se omiten como `SKIPPED_SITE_DRAFT`, que no es un PASS funcional ni demuestra indisponibilidad HTTP. El último fallo conocido de reservas fue `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`. Runtime/E2E de reservas, TPV/caja, conciliación, roles y SharePoint siguen sin aceptación. Consulta [STATE-NOW](docs/STATE-NOW.md) y la [auditoría/checklist vigente](docs/audits/2026-12-25-deep-audit-deployment-checklist.md).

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
