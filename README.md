# Marian Madrid — repositorio técnico

Sitio: https://www.marianmadrid.es/  
Repositorio: `nachoortegazgz/marianmadridz` · rama `main`.  
Plataforma: Wix Editor clásico · Velo · JavaScript SDK V2.

## Antes de trabajar

1. Sigue [AI-CONTEXT](docs/AI-CONTEXT.md): carga mínima y ordenada de contexto para agentes.
2. Lee `REALITY.md`, `FAILURES.md`, `DELETED.md`, [STATE-NOW](docs/STATE-NOW.md), [backend](src/backend/README.md) y [SETUP](SETUP.md).
3. Revalida `main`, SHA, PR/issues y checks en GitHub. Los chats y snapshots históricos son contexto, no estado técnico vigente.
4. Abre únicamente el contrato y las pruebas del dominio que vas a modificar. Reproduce el fallo antes de cambiar comportamiento.

## Última consolidación Git

El estado operativo, deuda y próximos pasos se mantienen en [STATE-NOW](docs/STATE-NOW.md). Último HEAD documental verificado: `3375b4aaf5ecd2023f79608843df71c7775c5593`; el último baseline de código funcional es `7cf91d12ffbc0f9c5c18e036eff501a7c1f2afc2`. PR #2292, #2293, #2294, #2295 y #2297 son exclusivamente documentales. En el HEAD documental, Backend offline quality gates [52897665837](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52897665837) y Documentation quality [52897665876](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52897665876) terminaron SUCCESS. El último Wix platform guards PASS corresponde al SHA funcional `7cf91d1...`.

No usar los SHA históricos de auditorías anteriores como HEAD actual. CI no demuestra sincronización con Wix, publicación, Runtime autenticado ni aceptación E2E.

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
