# Marian Madrid — repositorio técnico

Sitio: https://www.marianmadrid.es/  
Repositorio: `nachoortegazgz/marianmadridz` · rama `main`.  
Plataforma: Wix Editor clásico · Velo · JavaScript SDK V2.

## Antes de trabajar

1. Sigue [AI-CONTEXT](docs/AI-CONTEXT.md): carga mínima y ordenada de contexto para agentes.
2. Lee `REALITY.md`, `FAILURES.md`, `DELETED.md`, [STATE-NOW](docs/STATE-NOW.md), [backend](src/backend/README.md) y [SETUP](SETUP.md).
3. Revalida `main`, SHA, PR/issues y checks en GitHub. Los chats y snapshots históricos son contexto, no estado técnico vigente.
4. Abre únicamente el contrato y las pruebas del dominio que vas a modificar. Reproduce el fallo antes de cambiar comportamiento.

## Última consolidación Git (referencia histórica; revalidar STATE-NOW)

El último corte de código descrito en este README no sustituye la lectura viva de `main`. La cabecera de [STATE-NOW](docs/STATE-NOW.md) y la consulta directa de GitHub prevalecen.

- PR #2154: Bizum en `bizumAmount`, cierres Z desde `MovimientosCaja` y normalización de lectores; squash `c1d81a3e504ad80341993c62c7b8563d7958fc84`.
- PR #2157: paginación de trazas acotada hasta 10.000 registros y cableado de CSV del libro de facturas en administración/TPV; squash `aded1a04170e674bd324caa369934fb51612c9c0`.
- CI de ambas PRs: Backend offline quality gates y Wix platform guards SUCCESS en sus SHAs finales. Runtime Wix, sincronización del editor y E2E no quedan acreditados por CI.
- Evidencia detallada: [consolidación PR2/PR3](docs/audits/2026-12-29-pr2-pr3-integration.md).

## Estado de release

**RELEASE: NO-GO.** El estado operativo, los bloqueos y la evidencia por capa se mantienen exclusivamente en [STATE-NOW](docs/STATE-NOW.md). La última lectura Wix devuelve Draft; GitHub/CI no acreditan sincronización ni publicación en Wix. AEAT permanece aislada. No inferir aceptación Runtime a partir de CI.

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
