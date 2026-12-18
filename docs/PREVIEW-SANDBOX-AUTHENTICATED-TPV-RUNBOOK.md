# Authenticated TPV E2E — Wix Test Site

**Estado:** Wix Test Site y Published comparten la misma base CMS. No existe aislamiento físico entre ambas revisiones. Ejecución Runtime y guardas de efectos externos pendientes.  
**Runner:** `scripts/wix-published-site-tpv-e2e.mjs`.  
**URL Test Site:** `https://www.marianmadrid.es/tpv?rc=test-site`.  
**URL LIVE:** `https://www.marianmadrid.es/tpv` (solo smoke público read-only; no E2E de escritura).

## 1. Objetivo y separación

Este runner navega a `?rc=test-site` (Wix Test Site), no a Editor Preview. Test Site y Published comparten la misma base CMS: las escrituras de cualquiera afectan a los mismos datos y los Scheduled Jobs de Published siguen ejecutándose. Antes de cualquier write hay que proteger mutaciones de cron/eventos backend, automatizaciones, notificaciones y proveedores externos. El workflow es manual y `read-only` por defecto; solo `e2e` se habilita tras verificar esas guardas y las confirmaciones explícitas. El smoke público LIVE permanece anónimo y read-only, definido en [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).

- Test Site usa `WIX_TPV_TARGET=preview` como selector interno heredado y `WIX_PREVIEW_URL=https://www.marianmadrid.es/tpv?rc=test-site`; el informe lo identifica como `WIX_TEST_SITE`.
- LIVE usa `WIX_TPV_TARGET=published` y `WIX_RUNTIME_URL=https://www.marianmadrid.es`; el runner mantiene esta ruta separada.
- No admite `wix.to`, puertos alternativos, credenciales ni parámetros adicionales.
- No bloquea service workers ni intercepta globalmente peticiones.
- Usa `WIX_STORAGE_STATE_PATH` para la sesión QA autenticada en modos `read-only` y `e2e`.
- El modo por defecto es `read-only`. No abre caja, registra ventas, cobra, devuelve ni genera Ticket X/Z.
- Los modos con escrituras requieren confirmaciones independientes; no se deben habilitar por defecto ni en CI de PR. En `main` el gate actual `WIX_TPV_ISOLATED_CMS_CONFIRMED=YES` presupone aislamiento físico y es falso para Wix Test Site (CMS compartido): no establecerlo ni ejecutar B4. La PR #1482 propone sustituirlo por `WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED=YES`, que solo confirma que los jobs y mutaciones backend de Published están protegidos durante la ventana QA; requiere CI PASS y merge autorizado.

## 2. Wix Git Integration y Local Editor

[Verificado en código] `wix.config.json` contiene el `siteId` de Marian Madrid (`188bed94-177c-4bc9-a9f0-35080d874f3e`) y `uiVersion=15941`. Coincide con el contexto devuelto por Wix. Esto indica que el repositorio está configurado con ese siteId; no demuestra por sí solo que la integración siga activa ni que el último SHA de GitHub ya esté cargado en el Editor.

La vía oficial para probar código de Wix Editor/Classic sin publicar es Git Integration + Local Editor:

1. Clonar este repositorio en un IDE local o cloud IDE.
2. Usar Node.js `24.22.1` o superior e instalar `@wix/cli` globalmente.
3. Autenticar el CLI con una API key Wix que tenga el permiso **Wix CLI - Git Integration**. En GitHub Actions se consume el secreto de repositorio `CLI_API_KEY` mediante `wix login --api-key "$CLI_API_KEY"`; nunca introducir su valor en código ni en el chat.
4. Ejecutar `wix dev`. En un cloud IDE como GitHub Codespaces, ejecutar `wix dev --tunnel`.
5. Abrir el Local Editor y pulsar **Preview**. El código local se sincroniza con el Local Editor; los cambios de código llegan al Regular Editor al hacer push a GitHub.

Límites relevantes:
- Los archivos de código son de solo lectura en Local Editor: se editan desde el IDE.
- No modificar campos de colecciones durante QA: Wix documenta que esos cambios se reflejan inmediatamente en LIVE, incluso antes de publicar.
- `wix preview` crea una vista compartible, pero no es un Test Site y usa las versiones LIVE de las HTTP Functions. No sustituye a Editor Preview/Sandbox.
- `wix publish` publica en producción. No ejecutarlo como método de prueba.

[No comprobado] No hay lectura de vuelta que confirme qué SHA está cargado ahora mismo en el Editor. El contexto Wix consultado muestra el sitio en estado Draft, Editor clásico y Velo habilitado. Este entorno de ejecución tiene Node `22.16.0`, no tiene Wix CLI instalado ni una API key Wix disponible; no se ha ejecutado `wix dev`.

La CLI API key y el storage state Playwright son credenciales distintas: `CLI_API_KEY` autentica Wix CLI, pero no crea una sesión de navegador ni sustituye `WIX_TPV_STORAGE_STATE_JSON`. El workflow valida ambas credenciales sin imprimir sus valores. La integración GitHub no permite leer ni modificar secretos desde esta sesión.

## 3. Ejecución read-only

Requisitos: Node/npm instalados, dependencias del repositorio y el secreto privado de GitHub Actions `WIX_TPV_STORAGE_STATE_JSON`, con un storage state Playwright de un miembro QA autorizado. El JSON de sesión no se versiona ni se adjunta al repositorio. La primera petición anónima desde GitHub Actions devolvió HTTP 404; no acredita un fallo del Test Site porque no llevaba sesión autenticada.

PowerShell:
```powershell
npm ci --ignore-scripts --include=dev --no-audit --no-fund
$env:WIX_TPV_TARGET = "preview"
$env:WIX_PREVIEW_URL = "https://www.marianmadrid.es/tpv?rc=test-site"
$env:WIX_TPV_PAGE_PATH = "/tpv"
$env:WIX_TPV_E2E_MODE = "read-only"
$env:WIX_STORAGE_STATE_PATH = "C:\secure\marianmadrid-qa-storage-state.json"
$env:WIX_TPV_E2E_REPORT = ".\artifacts\wix-published-site-tpv-e2e-report.json"
$env:PLAYWRIGHT_MODULE_ROOT = (npm root)
New-Item -ItemType Directory -Force .\artifacts | Out-Null
node .\scripts\wix-published-site-tpv-e2e.mjs
```

Resultado esperado tras la PR #1482: `result=PASS` con `executionMode=read-only`. El informe debe confirmar:
- bridge conectado y contexto runtime resuelto;
- rol y capabilities recibidos;
- métodos invocados limitados a `CASHIER_STATE`, `CASH_MOVEMENTS_EXPORT` y `AUDIT_LIST`;
- `noBusinessWritesInvoked=true`;
- sesión preexistente intacta.

El modo read-only no debe llamar `SESSION_OPEN`, ventas, cobros, refunds, Ticket X ni Ticket Z.

## 4. Modos con escrituras — autorización explícita en workflow_dispatch

El runner admite `e2e` únicamente cuando `WIX_TPV_TARGET=preview` (selector interno heredado de Test Site). El propio runner rechaza cualquier modo de escritura contra `published`. Antes de activarlo, confirmar guardas de efectos externos y protección de mutaciones sobre el CMS compartido; el read-back Runtime queda como evidencia de cierre. El gate de aislamiento físico de `main` impide una confirmación veraz. La PR #1482 contiene la corrección `WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED`; hasta que esté integrada y el operador confirme las guardas reales, B4 sigue bloqueado. En `workflow_dispatch`, `execution_mode` permanece en `read-only` por defecto; el modo de escritura requiere seleccionar `e2e` y marcar todas las confirmaciones. `opening_cash` es obligatorio para `e2e`. `e2e` exige además los secretos privados `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL` y `WIX_QA_CUSTOMER_PHONE`; si faltan, el runner se detiene antes de crear ventas.

Requisitos acumulativos:
- `WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED=YES` — solo tras integrar PR #1482 y verificar que los jobs/eventos de Published están protegidos; no significa CMS aislado.
- `WIX_TPV_QA_WINDOW_RESERVED=YES` — no debe haber operaciones de caja reales durante la prueba; si E2E falla, verificar y cerrar manualmente la sesión QA antes de reanudar.
- `WIX_TPV_E2E_ALLOW_WRITES=YES`
- `WIX_TPV_QA_SITE_CONFIRMED=YES`
- `WIX_TPV_EXTERNAL_EFFECTS_GUARDED=YES`
- `WIX_TPV_AUTOMATIONS_GUARDED=YES`
- `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES`
- `WIX_TPV_FICTITIOUS_TRANSACTIONS=YES`
- `WIX_TPV_OPENING_CASH` explícito, en euros con dos decimales como máximo.
- Para `e2e`: `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE` y `WIX_TPV_TEST_CUSTOMER_CONFIRMED=YES`. Los tres datos de identidad deben guardarse solo como secretos privados; nunca en código, documentación pública ni informes.

`e2e` abre y cierra una sesión sintética, ejecuta ventas, pagos manuales/offline, replays idempotentes, devoluciones, exportación y cierre Z. No invoca PSP externo; el runner debe seguir registrando `externalPaymentsInvoked=false`. La prueba genera marcadores `QA-AAAAMMDD-XXXXXXX`; los marcadores históricos `PRUEBA-` siguen siendo reconocibles para clasificar registros antiguos.

El workflow permite seleccionar estos modos solo desde `workflow_dispatch`; el valor por defecto sigue siendo `read-only`. No ejecutar estos modos desde PR ni contra LIVE. Las escrituras E2E impactan el CMS compartido con Published; no existe un CMS aislado para Test Site. El modo parcial que dejaba una sesión abierta se eliminó; si el E2E falla antes de Ticket Z, el runner solo inspecciona la sesión y exige cierre manual antes de permitir operaciones reales. El gate `WIX_TPV_ISOLATED_CMS_CONFIRMED=YES` no es válido y debe permanecer sin confirmar. La PR #1482 propone el gate veraz `WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED=YES`; no usarlo hasta integrar la PR y verificar las guardas. No habilitar los flags por inferencia: deben reflejar comprobaciones efectivas de automations, notificaciones, gateway y AEAT.

## 5. Interpretación de resultados

- `PASS` con `executionMode=read-only`: acredita lectura, bridge, permisos y capacidades en Wix Test Site; no verifica por sí mismo la protección de mutaciones del CMS compartido.
- `PASS` / resultado E2E: acredita únicamente los casos y persistencias incluidos en el informe.
- `FAIL`: revisar `failedPhase`, `operations`, `postChecks` y `cleanup`. Si el runner abrió una sesión, revisar el resultado de safe cleanup y el estado de caja antes de repetir.

Un test offline o un smoke público anónimo contra LIVE no sustituye este Runtime E2E autenticado en Test Site. La ejecución debe conservar SHA, testRunId, traceId, informe y read-back. No marcar aceptación fiscal por este runner.
