# Playwright — autenticación Wix con Microsoft Edge

## Objetivo

Capturar localmente una sesión autenticada de Wix Editor Preview usando Microsoft Edge instalado en Windows y reutilizarla en el diagnóstico TPV. La sesión queda en `.local/wix-preview-storage-state.json`, excluido de Git.

## Requisitos

- Microsoft Edge instalado.
- Node.js y Playwright accesible desde el módulo global indicado por `PLAYWRIGHT_MODULE_ROOT`.
- El sitio debe abrirse mediante una URL HTTPS válida de Wix Preview del siteId Marian Madrid.
- No copiar cookies, tokens ni el contenido del storage state a chats, incidencias o commits.

## Capturar sesión autenticada

Desde PowerShell, en la raíz del repositorio:

```powershell
$env:PLAYWRIGHT_MODULE_ROOT = (npm root -g).Trim()
$env:PLAYWRIGHT_CHANNEL = "msedge"
$env:WIX_PREVIEW_URL = "PEGA_AQUI_LA_URL_HTTPS_DE_WIX_EDITOR_PREVIEW"

node scripts/generate-wix-preview-storage-state.mjs
```

Playwright abre Edge visible. Completar manualmente el inicio de sesión Wix y la verificación MFA si aparece. Volver a la página Preview y pulsar Enter en PowerShell cuando la página esté autenticada. El generador navega a `/tpv`, captura cookies, localStorage e IndexedDB y escribe el archivo local. Nunca imprime valores de autenticación.

Si el puente TPV no conecta, el estado autenticado se conserva igualmente para diagnóstico, salvo que se establezca explícitamente `WIX_TPV_HANDSHAKE_REQUIRED=YES`.

## Ejecutar diagnóstico autenticado en Edge

Una vez capturado el estado:

```powershell
$env:WIX_STORAGE_STATE_PATH = (Join-Path (Get-Location) ".local/wix-preview-storage-state.json")
$env:WIX_TPV_E2E_REPORT = (Join-Path $env:TEMP "wix-tpv-edge-report.json")
$env:WIX_TPV_E2E_MODE = "read-only"
$env:WIX_TPV_E2E_ALLOW_WRITES = "NO"
$env:WIX_TPV_QA_SITE_CONFIRMED = "NO"
$env:WIX_TPV_EXTERNAL_EFFECTS_GUARDED = "NO"
$env:PLAYWRIGHT_CHANNEL = "msedge"

node scripts/wix-preview-tpv-e2e.mjs
```

El runner usa el storage state y ejecuta en modo `read-only`; no abre caja, registra ventas ni ejecuta escrituras de negocio. La opción `PLAYWRIGHT_CHANNEL=msedge` hace que el runner use el Edge local. Si se omite, usa el Chromium administrado por Playwright, lo que mantiene compatible el workflow de GitHub Actions.

## Ejecutar tests Playwright configurados

```powershell
$env:PLAYWRIGHT_CHANNEL = "msedge"
playwright test
```

`playwright.config.js` usa Edge por defecto y permite cambiar el canal mediante `PLAYWRIGHT_CHANNEL`.

## Seguridad

- El storage state contiene credenciales de sesión equivalentes a una sesión iniciada: tratarlo como secreto.
- `.local/` está excluido de Git; comprobar `git status --short` antes de commit.
- No subir `wix-preview-storage-state.json` como artifact ni guardarlo en el repositorio.
- No activar modo `e2e` ni autorizar escrituras sin aislamiento Preview verificado y autorización explícita.
- La autenticación de navegador no se sustituye por `TOTAL_TOKEN` ni `CLI_API_KEY`: estos son tokens API, no una sesión web Wix de usuario.
