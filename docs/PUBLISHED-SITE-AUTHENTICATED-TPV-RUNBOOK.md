# Authenticated TPV E2E on the published QA site

**Estado:** runner adaptado a sitio publicado el 2026-12-07; ejecución Runtime aún no realizada.  
**Runner:** `scripts/wix-published-site-tpv-e2e.mjs`.  
**URL:** `https://www.marianmadrid.es/tpv`.  
**PR:** no se ejecuta en eventos `pull_request`; los PR permanecen offline-only.

## 1. Objetivo y separación

Este runner prueba el HTML Component TPV, el bridge `postMessage`, los WebMethods y el read-back CMS en el sitio publicado. Es independiente del smoke público anónimo definido en [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).

- Solo admite `WIX_RUNTIME_URL` con HTTPS y hosts exactos `marianmadrid.es` o `www.marianmadrid.es`.
- No admite `WIX_PREVIEW_URL`, `wix.to`, puertos alternativos, query strings, credenciales ni rutas en la URL base.
- No bloquea service workers ni intercepta globalmente peticiones.
- Usa `WIX_STORAGE_STATE_PATH` para la sesión QA autenticada en modos `read-only`, `session-open` y `e2e`.
- El modo por defecto es `read-only`. No abre caja, registra ventas, cobra, devuelve ni genera Ticket X/Z.
- Los modos con escrituras requieren confirmaciones independientes; no se deben habilitar por defecto ni en CI de PR.

## 2. Ejecución read-only

Requisitos: Node/npm instalados, dependencias del repositorio y un storage state Playwright de un miembro QA autorizado. El JSON de sesión no se versiona ni se adjunta al repositorio.

PowerShell:
```powershell
npm ci --ignore-scripts --include=dev --no-audit --no-fund
$env:WIX_RUNTIME_URL = "https://www.marianmadrid.es"
$env:WIX_TPV_PAGE_PATH = "/tpv"
$env:WIX_TPV_E2E_MODE = "read-only"
$env:WIX_STORAGE_STATE_PATH = "C:\secure\marianmadrid-qa-storage-state.json"
$env:WIX_TPV_E2E_REPORT = ".\artifacts\wix-published-site-tpv-e2e-report.json"
$env:PLAYWRIGHT_MODULE_ROOT = (npm root)
$env:WIX_TPV_ENVIRONMENT = "WIX_PUBLISHED_SITE"
$env:WIX_TPV_DATA_ENVIRONMENT = "OWNER_CONFIRMED_SYNTHETIC_QA"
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

El runner admite `session-open` y `e2e`, pero no se deben ejecutar hasta verificar el aislamiento de efectos externos en el sitio QA.

Requisitos acumulativos:
- `WIX_TPV_E2E_ALLOW_WRITES=YES`
- `WIX_TPV_QA_SITE_CONFIRMED=YES`
- `WIX_TPV_EXTERNAL_EFFECTS_GUARDED=YES`
- `WIX_TPV_AUTOMATIONS_GUARDED=YES`
- `WIX_TPV_FICTITIOUS_TRANSACTIONS=YES`
- `WIX_TPV_OPENING_CASH` explícito, en euros con dos decimales como máximo.
- Para `e2e`: `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE` y `WIX_TPV_TEST_CUSTOMER_CONFIRMED=YES`. Los tres datos de identidad deben guardarse solo como secretos privados; nunca en código, documentación pública ni informes.

`session-open` abre una sesión sintética. `e2e` ejecuta ventas, pagos manuales/offline, replays idempotentes, devoluciones, exportación y cierre Z. No invoca PSP externo; el runner debe seguir registrando `externalPaymentsInvoked=false`. La prueba usa el marcador `PRUEBA-AAAAMMDD-XXXXXXX`.

No ejecutar estos modos desde PR ni en un sitio con actividad comercial real. No habilitar los flags por inferencia: deben reflejar comprobaciones efectivas de automations, notificaciones, gateway y AEAT.

## 4. Interpretación de resultados

- `PASS_READ_ONLY`: solo acredita lectura, bridge, permisos y capacidades.
- `PASS_SESSION_OPEN`: acredita apertura sintética y read-back de la sesión.
- `PASS` / resultado E2E: acredita únicamente los casos y persistencias incluidos en el informe.
- `FAIL`: revisar `failedPhase`, `operations`, `postChecks` y `cleanup`. Si el runner abrió una sesión, revisar el resultado de safe cleanup y el estado de caja antes de repetir.

Un test offline o un smoke público anónimo no sustituye este Runtime E2E autenticado. La ejecución debe conservar SHA, testRunId, traceId, informe y read-back. No marcar aceptación fiscal por este runner.


## 5. GitHub Actions — manual authenticated read-only probe

Workflow: `.github/workflows/wix-published-site-tpv-readonly.yml`.

- Trigger: `workflow_dispatch` only. Requires the exact confirmation `SOLO_LECTURA`.
- Uses the published URL and `WIX_TPV_E2E_MODE=read-only`; no write-mode input exists.
- Requires a private GitHub Actions secret `WIX_TPV_STORAGE_STATE_JSON` containing the Playwright storage-state JSON for the authorized QA member. The workflow validates its shape, writes it only under `$RUNNER_TEMP` with restrictive permissions, and deletes it in an `always()` step. The secret is never printed or uploaded.
- The artifact contains only the runner's redacted JSON report; storage state is never an artifact.
- It runs the repository's offline suite before the authenticated browser probe.
- It does not open or close sessions, create sales, record payments, issue refunds, or generate Ticket X/Z.
- The report's `commitSha` identifies the checked-out GitHub runner code, **not** the code currently deployed in Wix. Do not treat this workflow as proof that the Wix backend matches the selected commit.

The workflow cannot be dispatched until its file is present on the default branch. After that, select the desired branch in the manual Actions run. Missing secret or invalid confirmation fails before browser access.

## 6. Session migration and write tests

The 300 EUR synthetic legacy CajaActual migration is implemented as an Admin-only Velo WebMethod. The current published site has no confirmed matching GitHub SHA, and the migration method is not exposed by the TPV HTML UI. Therefore this workflow intentionally does not call it or bypass it with direct CMS REST writes. First synchronize/deploy the reviewed Velo code, invoke the Admin-only migration through an authorized Velo surface, and read back the canonical closed projection. Only then consider a separately gated `session-open` test. Never run `e2e` on this workflow.
