# TPV — Runbook operador Wix DRAFT / Sandbox

**Estado:** guía operativa. Auditoría tenant 2026-12-22: Site Data Usage muestra 16 colecciones NATIVE y contadores LIVE/SANDBOX separados. El endpoint no informa si el interruptor Sandbox está activo ahora; debe confirmarse visualmente en CMS Advanced Settings antes de escribir. Wix App collections siguen usando LIVE; no están aisladas por Sandbox. Runtime E2E no validado.  
**Runner:** `scripts/wix-published-site-tpv-e2e.mjs`.  
**Estado vivo y criterios:** [STATE-NOW](STATE-NOW.md) · [RELEASE-READINESS](RELEASE-READINESS.md).

## 0. Diferenciar los entornos Wix (control obligatorio)

- **Editor Preview:** ejecuta la revisión de trabajo desde el Editor. Site Data Usage con `consistentRead=true` devolvió 16 colecciones NATIVE, 140 items LIVE y 148 SANDBOX. La API no expone el interruptor actual; Wix mantiene datos hasta 7 días después de desactivar Sandbox. Antes de cualquier escritura, comprueba visualmente CMS > Your Collections > Manage > More Actions > Advanced Settings > Sandbox y confirma que está activado. Solo entonces Preview usa Sandbox para las colecciones CMS nativas. Wix asigna contexto Admin en Preview; por tanto, no acredita permisos de Member/no-Staff.
- **Test Site (`?rc=test-site`):** es una revisión publicada de prueba distinta de Editor Preview. No confundir ese destino con la URL `external_preview` usada por el workflow actual.
- **Wix App collections:** usan LIVE incluso cuando Preview utiliza Sandbox; los cambios en ellas desde Preview se reflejan en el sitio publicado. Las escrituras E2E de Orders/Bookings/Payments no están aisladas por CMS Sandbox.
- **Este proyecto:** GetSiteContext confirma Wix Editor clásico, Velo enabled y estado Draft. El workflow actual usa la URL `external_preview` del mismo Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; por tanto, el target correcto es Editor Preview, no un Test Site independiente.
- `WIX_TPV_TARGET=preview` selecciona la ruta de Preview; la URL exacta y el `metaSiteId` deben seguir validados por el runner. El reporte clasifica el CMS como `WIX_EDITOR_PREVIEW_NATIVE_CMS_SANDBOX_UNVERIFIED` hasta atestación del operador, y Wix Apps como `LIVE_SHARED_WITH_PUBLISHED_SITE`.

Fuentes oficiales:
- [Wix — About Test Sites](https://dev.wix.com/docs/develop-websites-sdk/test-your-site/work-with-test-sites/about-test-sites)
- [Wix — Test Site Considerations](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/test-sites/test-site-considerations)
- [Wix — Testing Code in Preview Mode](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/testing-troubleshooting/about-testing-your-code-in-preview-mode)
- [Wix CMS — Sandbox and Live Collections](https://support.wix.com/en/article/cms-about-sandbox-and-live-collections-and-syncing)

## 1. Preparar el equipo

Desde PowerShell, en una terminal nueva:

```powershell
$ErrorActionPreference = "Stop"
npm install -g playwright --force
$env:PLAYWRIGHT_MODULE_ROOT = (npm root -g).Trim()
if (-not (Test-Path (Join-Path $env:PLAYWRIGHT_MODULE_ROOT "playwright"))) {
  throw "BLOCKED_OPERATOR: PLAYWRIGHT_GLOBAL_INSTALL_MISSING"
}
```

Clona o actualiza el repositorio y entra en su raíz. No ejecutes comandos desde otra carpeta:

```powershell
git clone https://github.com/nachoortegazgz/marianmadridz.git
Set-Location .\marianmadridz
git fetch origin
git switch main
git pull --ff-only origin main
if ((git rev-parse --show-toplevel) -ne (Get-Location).Path) {
  throw "BLOCKED_OPERATOR: NOT_REPOSITORY_ROOT"
}
git rev-parse HEAD
```

El SHA mostrado debe ser el HEAD de `main` indicado en [STATE-NOW](STATE-NOW.md). No sincronices Wix Editor con una rama de PR.

## 2. Confirmar URL Preview/Test y detectar aparcamiento

Usa la URL exacta de Editor Preview configurada en el workflow y confirma que contiene el Site ID correcto. No sustituyas por `?rc=test-site` ni por LIVE. El test HTTP solo acredita reachability; no acredita que el widget haya cargado ni que una escritura del backend haya persistido en Sandbox.

```powershell
$TestUrl = (Read-Host "URL HTTPS exacta de Wix DRAFT / Test").Trim()
$uri = [Uri]$TestUrl
if (-not $uri.IsAbsoluteUri -or $uri.Scheme -ne "https") {
  throw "BLOCKED_OPERATOR: TEST_URL_MUST_BE_HTTPS"
}
if ($TestUrl -match '[?#].*(token|code|password|session)=') {
  throw "BLOCKED_OPERATOR: URL_MUST_NOT_CONTAIN_CREDENTIALS"
}

$status = 0
$body = ""
try {
  $response = Invoke-WebRequest -Uri $TestUrl -MaximumRedirection 5 -TimeoutSec 30 -UseBasicParsing
  $status = [int]$response.StatusCode
  $body = [string]$response.Content
} catch {
  $http = $_.Exception.Response
  if ($null -eq $http) {
    throw "BLOCKED_OPERATOR: URL_UNREACHABLE_OR_TLS_ERROR"
  }
  $status = [int]$http.StatusCode
  $reader = New-Object System.IO.StreamReader($http.GetResponseStream())
  try { $body = $reader.ReadToEnd() } finally { $reader.Dispose() }
}

$parkingTokens = @("connected to a site", "Get a Domain", "Claim one now")
$parkingHit = $parkingTokens | Where-Object { $body.IndexOf($_, [StringComparison]::OrdinalIgnoreCase) -ge 0 }
if ($parkingHit) {
  throw "BLOCKED_OPERATOR: WIX_DOMAIN_PARKING_PAGE ($($parkingHit -join ', '))"
}
if ($status -eq 404) {
  throw "BLOCKED_OPERATOR: WIX_HTTP_404_NOT_PARKING (URL/page not found; not classified as domain parking)"
}
if ($status -ne 200) {
  throw "BLOCKED_OPERATOR: HTTP_STATUS_$status"
}
Write-Output "URL_HTTP=200"
Write-Output "PARKING_SUBSTRINGS=NONE"
```

Interpretación obligatoria:
- Las subcadenas estables `connected to a site`, `Get a Domain` o `Claim one now` identifican la página de aparcamiento; el texto completo puede cambiar.
- Un HTTP 404 sin esas subcadenas es `WIX_HTTP_404_NOT_PARKING`, no un PASS ni una página de aparcamiento.
- HTTP 200 solo acredita respuesta HTTP. No acredita que se haya cargado el widget TPV. El runner debe demostrar `tpvPageIdentity=WIX_TPV_WIDGET`.

## 3. Capturar sesiones reales

Instala dependencias del repositorio y crea una sesión por perfil. Completa login y MFA manualmente en el navegador; nunca fabriques cookies ni edites el JSON.

```powershell
npm ci --ignore-scripts --include=dev --no-audit --no-fund
$authDir = Join-Path $HOME ".playwright-auth"
New-Item -ItemType Directory -Force $authDir | Out-Null
$env:PLAYWRIGHT_MODULE_ROOT = (npm root -g).Trim()

node .\scripts\playwright-auth.mjs login --profile tpv-staff --url $TestUrl --module-root $env:PLAYWRIGHT_MODULE_ROOT --auth-dir $authDir
node .\scripts\playwright-auth.mjs login --profile tpv-nonstaff --url $TestUrl --module-root $env:PLAYWRIGHT_MODULE_ROOT --auth-dir $authDir
```

Verifica en Wix, fuera del runner, las identidades: perfil Staff con rol Wix `ROL MIEMBROS STAFF`; perfil propietario con `ROL MIEMBROS PROPIETARIO` o Wix Admin; perfil QA-001 es Member activo sin roles TPV. El runner no puede distinguir por sí solo un Member sin rol TPV de una sesión anónima.

## 4. Validar y subir storage states a GitHub Actions

El siguiente bloque se niega a subir JSON ausente, inválido o sin cookies. No muestra ni registra valores de sesión.

```powershell
$staffState = Join-Path $authDir "tpv-staff.json"
$nonStaffState = Join-Path $authDir "tpv-nonstaff.json"

foreach ($file in @($staffState, $nonStaffState)) {
  if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
    throw "BLOCKED_OPERATOR: STORAGE_STATE_FILE_MISSING"
  }
  try { $state = Get-Content -LiteralPath $file -Raw | ConvertFrom-Json -ErrorAction Stop }
  catch { throw "BLOCKED_OPERATOR: STORAGE_STATE_JSON_INVALID" }
  if ($null -eq $state.cookies -or @($state.cookies).Count -lt 1) {
    throw "BLOCKED_OPERATOR: STORAGE_STATE_HAS_NO_COOKIES"
  }
}
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  throw "BLOCKED_OPERATOR: GITHUB_CLI_MISSING"
}
gh auth status
if ($LASTEXITCODE -ne 0) { throw "BLOCKED_OPERATOR: GH_NOT_AUTHENTICATED" }

$staffJson = Get-Content -LiteralPath $staffState -Raw
$nonStaffJson = Get-Content -LiteralPath $nonStaffState -Raw
gh secret set WIX_TPV_STORAGE_STATE_JSON --body $staffJson
if ($LASTEXITCODE -ne 0) { throw "BLOCKED_OPERATOR: STAFF_SECRET_UPLOAD_FAILED" }
gh secret set WIX_TPV_NON_STAFF_STORAGE_STATE_JSON --body $nonStaffJson
if ($LASTEXITCODE -ne 0) { throw "BLOCKED_OPERATOR: NONSTAFF_SECRET_UPLOAD_FAILED" }
Remove-Variable staffJson, nonStaffJson, state
```

Ejecuta `gh secret set` solo desde el repositorio correcto y tras confirmar que `gh auth status` corresponde al repositorio autorizado. No escribas secretos en archivos versionados, consola, issues o informes.

## 5. Datos ficticios de cliente para B4

Solicita los datos al operador en tiempo de ejecución. Rechaza placeholders y no los guardes en el repositorio:

```powershell
$name = (Read-Host "Nombre del cliente QA ficticio").Trim()
$email = (Read-Host "Email del cliente QA").Trim()
$phone = (Read-Host "Teléfono del cliente QA, formato internacional").Trim()
$placeholder = '(?i)^(test|testing|example|sample|placeholder|changeme|foo|bar|xxx|123456|000000|qa@|test@)'
if (-not $name -or $name -match $placeholder) { throw "BLOCKED_OPERATOR: QA_NAME_PLACEHOLDER" }
if ($email -notmatch '^[^\s@]+@[^\s@]+\.[^\s@]+$' -or $email -match $placeholder) { throw "BLOCKED_OPERATOR: QA_EMAIL_INVALID_OR_PLACEHOLDER" }
if ($phone -notmatch '^\+[1-9][0-9]{7,14}$' -or $phone -match $placeholder) { throw "BLOCKED_OPERATOR: QA_PHONE_INVALID_OR_PLACEHOLDER" }

$name | gh secret set WIX_QA_CUSTOMER_NAME
if ($LASTEXITCODE -ne 0) { throw "BLOCKED_OPERATOR: QA_NAME_SECRET_UPLOAD_FAILED" }
$email | gh secret set WIX_QA_CUSTOMER_EMAIL
if ($LASTEXITCODE -ne 0) { throw "BLOCKED_OPERATOR: QA_EMAIL_SECRET_UPLOAD_FAILED" }
$phone | gh secret set WIX_QA_CUSTOMER_PHONE
if ($LASTEXITCODE -ne 0) { throw "BLOCKED_OPERATOR: QA_PHONE_SECRET_UPLOAD_FAILED" }
Remove-Variable name, email, phone
```

El nombre, email y teléfono deben pertenecer a un contacto ficticio autorizado por el operador. Los valores no se imprimen ni se incluyen en artefactos.

## 6. Secuencia de pruebas

1. Confirma Site Context Draft y Editor Preview. Verifica visualmente que Sandbox esté activado en CMS Advanced Settings; la API de uso no demuestra el estado del interruptor. No sincronices Sandbox → Live. El modo `read-only` es el predeterminado.
2. Sincroniza Wix Editor al SHA exacto de `main`; registra la revisión que muestra Wix.
3. Ejecuta primero B3 `read-only`. Acepta solo artefacto con `result=PASS`, `tpvPageIdentity=WIX_TPV_WIDGET`, sesión autenticada, QA-001 `FORBIDDEN`, `requiresReconciliation=false`, allowlist read-only y `externalPaymentsInvoked=0`.
4. B4 requiere B3 PASS y autorización explícita en `workflow_dispatch`. El runner exige `confirm_cms_sandbox_enabled=true` (atestación de que verificaste el interruptor en Advanced Settings) y `confirm_wix_app_live_writes=true`: las escrituras sobre Wix App collections siguen en LIVE y pueden afectar al sitio publicado. No lo marques sin aceptar expresamente ese efecto.
5. B4 permanece BLOCKED mientras no exista evidencia de contención de automatizaciones y notificaciones y no se confirme el interruptor Sandbox. El inventario Wix del 2026-12-22 mostró siete automatizaciones preinstaladas ACTIVE; no se modificaron. Si se autoriza después, B4 solo pasa con registros QA-, idempotencia, read-back CMS, conciliación de Wix App LIVE, Ticket Z y `cleanup.closed=true`; no se invoca PSP externo ni se notifican clientes.
6. Si un artefacto falla, no repitas a ciegas: revisa `failedPhase`, operaciones, read-back y cleanup. Resuelve la sesión QA antes de otra ejecución.

### Diagnóstico de navegación Preview

El runner busca primero controles semánticos accesibles (button/link) y solo después texto exacto. Si no encuentra el menú, el artefacto conserva título, URL saneada, frames y etiquetas de navegación/login permitidas; no vuelca el texto completo de la página ni cookies. El fallo sigue siendo FAIL: este diagnóstico no sustituye la identidad del widget ni el handshake autenticado.

Si aparece `WIX_PREVIEW_MENU_ITEM_NOT_FOUND`, revisa `previewNavigationFailure.diagnostics` antes de cambiar selectores o repetir la ejecución. Si la interfaz muestra login, renueva la sesión mediante login interactivo y vuelve a cargar los dos storage states; no reutilices cookies caducadas ni fabriques sesiones.

## 7. Evidencia y estados

Registra SHA de main, URL sin credenciales, run_id, artifact name y valores literales del informe. Usa únicamente `PASS`, `FAIL`, `SKIPPED`, `NOT RUN` o `BLOCKED_OPERATOR`. CI no es Runtime; HTTP 200 no es widget; workflow completado no equivale a despliegue. No publiques Wix ni ejecutes producción desde este procedimiento.
