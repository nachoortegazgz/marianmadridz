# Authenticated TPV E2E — Wix Preview Sandbox

**Estado:** runner con destino Preview separado del sitio LIVE; ejecución Preview aún pendiente.  
**Runner:** `scripts/wix-published-site-tpv-e2e.mjs`.  
**URL Preview:** `https://www.marianmadrid.es/tpv?rc=test-site`.  
**URL LIVE:** `https://www.marianmadrid.es/tpv` (solo smoke público read-only; no E2E de escritura).

## 1. Objetivo y separación

Este runner prueba el HTML Component TPV, el bridge `postMessage`, los WebMethods y el read-back CMS en Wix Editor Preview. Según la configuración confirmada por el propietario, Preview usa CMS Sandbox mientras el sitio LIVE publicado continúa atendiendo usuarios. El smoke público LIVE permanece anónimo y read-only, definido en [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).

- Preview usa exclusivamente `WIX_TPV_TARGET=preview` y `WIX_PREVIEW_URL=https://www.marianmadrid.es/tpv?rc=test-site`.
- LIVE usa `WIX_TPV_TARGET=published` y `WIX_RUNTIME_URL=https://www.marianmadrid.es`; el runner mantiene esta ruta separada.
- No admite `wix.to`, puertos alternativos, credenciales ni parámetros adicionales.
- No bloquea service workers ni intercepta globalmente peticiones.
- Usa `WIX_STORAGE_STATE_PATH` para la sesión QA autenticada en modos `read-only`, `session-open` y `e2e`.
- El modo por defecto es `read-only`. No abre caja, registra ventas, cobra, devuelve ni genera Ticket X/Z.
- Los modos con escrituras requieren confirmaciones independientes; no se deben habilitar por defecto ni en CI de PR.

## 2. Ejecución read-only

Requisitos: Node/npm instalados, dependencias del repositorio y el secreto privado de GitHub Actions `WIX_TPV_STORAGE_STATE_JSON`, con un storage state Playwright de un miembro QA autorizado. El JSON de sesión no se versiona ni se adjunta al repositorio. La primera petición anónima desde GitHub Actions devolvió HTTP 404; no acredita un fallo del Editor Preview porque no llevaba sesión autenticada.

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
$env:WIX_TPV_ENVIRONMENT = "WIX_EDITOR_PREVIEW_SANDBOX"
$env:WIX_TPV_DATA_ENVIRONMENT = "WIX_PREVIEW_SANDBOX"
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

## 3. Modos con escrituras — bloqueados hasta autorización explícita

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

No ejecutar estos modos desde PR ni contra LIVE. Las escrituras E2E se limitan a Preview Sandbox. No habilitar los flags por inferencia: deben reflejar comprobaciones efectivas de automations, notificaciones, gateway y AEAT.

## 4. Interpretación de resultados

- `PASS_READ_ONLY`: solo acredita lectura, bridge, permisos y capacidades en Preview Sandbox.
- `PASS_SESSION_OPEN`: acredita apertura sintética y read-back de la sesión.
- `PASS` / resultado E2E: acredita únicamente los casos y persistencias incluidos en el informe.
- `FAIL`: revisar `failedPhase`, `operations`, `postChecks` y `cleanup`. Si el runner abrió una sesión, revisar el resultado de safe cleanup y el estado de caja antes de repetir.

Un test offline o un smoke público anónimo contra LIVE no sustituye este Runtime E2E autenticado en Preview. La ejecución debe conservar SHA, testRunId, traceId, informe y read-back. No marcar aceptación fiscal por este runner.
