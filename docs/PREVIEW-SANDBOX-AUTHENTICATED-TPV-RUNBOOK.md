# Authenticated TPV E2E — Wix Editor Preview

**Estado:** runner con destino Preview separado del sitio LIVE; ejecución Preview aún pendiente.  
**Runner:** `scripts/wix-published-site-tpv-e2e.mjs`.  
**URL Preview:** `https://www.marianmadrid.es/tpv?rc=test-site`.  
**URL LIVE:** `https://www.marianmadrid.es/tpv` (solo smoke público read-only; no E2E de escritura).

## 1. Objetivo y separación

Este runner prueba el HTML Component TPV, el bridge `postMessage`, los WebMethods y el read-back CMS en Wix Editor Preview. Preview asigna rol Admin. El uso de CMS Sandbox depende de que el interruptor Sandbox esté habilitado en el Editor; Wix lo mantiene deshabilitado por defecto. Esta PR no aporta evidencia de ese ajuste, por lo que el plano CMS permanece no verificado. Las colecciones de Wix Apps usan Live incluso cuando Sandbox está habilitado. El smoke público LIVE permanece anónimo y read-only, definido en [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).

- Preview usa exclusivamente `WIX_TPV_TARGET=preview` y `WIX_PREVIEW_URL=https://www.marianmadrid.es/tpv?rc=test-site`.
- LIVE usa `WIX_TPV_TARGET=published` y `WIX_RUNTIME_URL=https://www.marianmadrid.es`; el runner mantiene esta ruta separada.
- No admite `wix.to`, puertos alternativos, credenciales ni parámetros adicionales.
- No bloquea service workers ni intercepta globalmente peticiones.
- Usa `WIX_STORAGE_STATE_PATH` para la sesión QA autenticada en modos `read-only`, `session-open` y `e2e`.
- El modo por defecto es `read-only`. No abre caja, registra ventas, cobra, devuelve ni genera Ticket X/Z.
- Los modos con escrituras requieren confirmaciones independientes; no se deben habilitar por defecto ni en CI de PR.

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

Requisitos: Node/npm instalados, dependencias del repositorio y el secreto privado de GitHub Actions `WIX_TPV_STORAGE_STATE_JSON`, con un storage state Playwright de un miembro QA autorizado. El JSON de sesión no se versiona ni se adjunta al repositorio. La primera petición anónima desde GitHub Actions devolvió HTTP 404; no acredita un fallo del Editor Preview porque no llevaba sesión autenticada.

PowerShell:
```powershell
npm ci --ignore-scripts --include=dev --no-audit --no-fund
$env:WIX_TPV_TARGET = "preview"
$env:WIX_PREVIEW_URL = "https://www.marianmadrid.es/tpv?rc=test-site"
$env:WIX_TPV_PAGE_PATH = "/tpv"
$env:WIX_TPV_E2E_MODE = "read-only"
$env:WIX_TPV_CMS_SANDBOX_CONFIRMED = "" # solo establecer YES tras verificar el interruptor Sandbox en Wix Editor
$env:WIX_STORAGE_STATE_PATH = "C:\secure\marianmadrid-qa-storage-state.json"
$env:WIX_TPV_E2E_REPORT = ".\artifacts\wix-published-site-tpv-e2e-report.json"
$env:PLAYWRIGHT_MODULE_ROOT = (npm root)
$env:WIX_TPV_ENVIRONMENT = "WIX_EDITOR_PREVIEW"
$env:WIX_TPV_DATA_ENVIRONMENT = "WIX_PREVIEW_CMS_SANDBOX_CONFIRMED"
New-Item -ItemType Directory -Force .\artifacts | Out-Null
node .\scripts\wix-published-site-tpv-e2e.mjs
```

Resultado esperado: `PASS_READ_ONLY`. El informe debe confirmar:
- bridge conectado y contexto runtime resuelto;
- rol y capabilities recibidos;
- métodos invocados limitados a `CASHIER_STATE`, `CASH_MOVEMENTS_EXPORT` y `AUDIT_LIST`;
- `noBusinessWritesInvoked=true`;
- sesión preexistente intacta.

El modo read-only no debe llamar `SESSION_OPEN`, ventas, cobros, refunds, Ticket X ni Ticket Z.

## 4. Modos con escrituras — bloqueados hasta autorización explícita

El runner admite `session-open` y `e2e` únicamente cuando `WIX_TPV_TARGET=preview`. El propio runner rechaza cualquier modo de escritura contra `published`. Antes de activarlos, verificar el aislamiento de efectos externos y el read-back del entorno Preview.

Requisitos acumulativos:
- `WIX_TPV_E2E_ALLOW_WRITES=YES`
- `WIX_TPV_QA_SITE_CONFIRMED=YES`
- `WIX_TPV_EXTERNAL_EFFECTS_GUARDED=YES`
- `WIX_TPV_AUTOMATIONS_GUARDED=YES`
- `WIX_TPV_FICTITIOUS_TRANSACTIONS=YES`
- `WIX_TPV_OPENING_CASH` explícito, en euros con dos decimales como máximo.
- Para `e2e`: `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE` y `WIX_TPV_TEST_CUSTOMER_CONFIRMED=YES`. Los tres datos de identidad deben guardarse solo como secretos privados; nunca en código, documentación pública ni informes.

`session-open` abre una sesión sintética. `e2e` ejecuta ventas, pagos manuales/offline, replays idempotentes, devoluciones, exportación y cierre Z. No invoca PSP externo; el runner debe seguir registrando `externalPaymentsInvoked=false`. La prueba usa el marcador `PRUEBA-AAAAMMDD-XXXXXXX`.

No ejecutar estos modos desde PR ni contra LIVE. Las escrituras E2E solo se permiten en Editor Preview después de verificar que CMS Sandbox está habilitado; la confirmación se expresa mediante WIX_TPV_CMS_SANDBOX_CONFIRMED=YES. Las colecciones de Wix Apps no quedan aisladas por este ajuste. No habilitar los flags por inferencia: deben reflejar comprobaciones efectivas de automations, notificaciones, gateway y AEAT.

## 5. Interpretación de resultados

- `PASS_READ_ONLY`: solo acredita lectura, bridge, permisos y capacidades en Wix Editor Preview; no acredita que CMS Sandbox esté habilitado.
- `PASS_SESSION_OPEN`: acredita apertura sintética y read-back de la sesión.
- `PASS` / resultado E2E: acredita únicamente los casos y persistencias incluidos en el informe.
- `FAIL`: revisar `failedPhase`, `operations`, `postChecks` y `cleanup`. Si el runner abrió una sesión, revisar el resultado de safe cleanup y el estado de caja antes de repetir.

Un test offline o un smoke público anónimo contra LIVE no sustituye este Runtime E2E autenticado en Preview. La ejecución debe conservar SHA, testRunId, traceId, informe y read-back. No marcar aceptación fiscal por este runner.
