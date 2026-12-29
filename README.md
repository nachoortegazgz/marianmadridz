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

**RELEASE: NO-GO — cutover pendiente de aceptación Runtime.** La integración GitHub y CI no acreditan que el HEAD esté sincronizado en Wix ni sustituyen las pruebas de acceso autenticado, persistencia/read-back, conciliación TPV, identidad/roles y aceptación de Bookings/SharePoint. ``AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false` se mantienen. No activar producción ni ejecutar purgas CMS fuera de las vías de dominio autorizadas. La lectura de GetSiteContext del 2026-12-29 devuelve Wix Draft, en contradicción con la lectura Published del 2026-12-28; prevalece la lectura más reciente y no se ha publicado ni desplegado en esta intervención. El read-back de Bookings V2 del 2026-12-29 confirma 94 servicios sin depósito (70 visibles con online e inPerson habilitados; 24 F2 ocultos NO_FEE) y CMS ServiciosCatalogo con 95 registros y depositAmount=0 en todos. Política vigente: fianza fija opcional por servicio mediante ServiciosCatalogo.depositType/depositAmount (0 EUR ahora), pago presencial por defecto y online como alternativa; máximo tres complementos; calendario mensual con ventana móvil de 15 días. La PR #2235 está integrada por squash en `main@c7f1cb26`. En el SHA de la PR pasaron los 1.738 tests offline (853 Layer 1, 430 Layer 2 y 202 suites), ESLint y guards de plataforma/documentación; la CI de push sobre el merge SHA `c7f1cb26` también pasó: Backend offline quality gates run [52511670159](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670159), Wix platform guards run [52511670148](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670148) y Documentation quality run [52511670155](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670155). No se ha sincronizado ni publicado en Wix. `/my-bookings` nativo queda pendiente de verificación en issue #2236. F2 sigue siendo auxiliar, no reservable por clientes. AEAT/Veri*Factu y Control Horario quedan diferidos a Fase 2; la preparación y entrega C3 documental a SharePoint están habilitadas en código, pendientes de aceptación Runtime/Graph. Consulta [STATE-NOW](docs/STATE-NOW.md) como única fuente del estado vigente y [TPV-UNIFIED-FLOW](docs/TPV-UNIFIED-FLOW.md) para el contrato TPV. El dossier fechado 2026-12-28 es un snapshot histórico de las 05:29, no un baseline operativo actual.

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
