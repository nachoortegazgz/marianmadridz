# TPV — Runbook operador Wix Test Site / CMS LIVE / Payments TEST

**Estado:** Wix está en Draft (GetSiteContext, 2026-12-25). CMS propio en LIVE compartido; `rc=test-site` es un marcador de ruta, no aislamiento. El workflow legacy Test Site se omite por defecto con `SKIPPED_SITE_DRAFT`. Para TPV autenticado read-only mientras el sitio está en Draft, el destino canónico es el job TPV de `.github/workflows/wix-preview-readonly-battery.yml`, que usa Wix Editor `external_preview`; no ejecuta escrituras de negocio. La declaración de Payments TEST simulado no sustituye la verificación Runtime de controles de pago, automatizaciones, notificaciones y persistencia.  
**Runner TPV:** scripts/wix-published-site-tpv-e2e.mjs.  
**Estado vivo y criterios:** [STATE-NOW](STATE-NOW.md) · [RELEASE-READINESS](RELEASE-READINESS.md).

## 0. Entorno y límites de seguridad (obligatorio)

- **Test Site público:** `?rc=test-site` es solo un marcador de ruta y comparte CMS LIVE. En Draft no se navega ese destino; los workflows legacy lo omiten por defecto. No tratarlo como sandbox ni como Wix Editor Preview.
- **Wix Editor Preview:** el workflow `wix-preview-readonly-battery.yml` ofrece un job TPV autenticado/read-only con URL `external_preview/document/...`. Mantiene CMS LIVE y no habilita escrituras; es el destino de lectura disponible mientras el sitio está en Draft.
- **CMS LIVE:** el propietario confirma que Sandbox ha sido eliminado. Todas las colecciones CMS propias deben tratarse como LIVE; cualquier escritura puede ser visible/compartida con el sitio publicado. No pedir confirmación de Sandbox, no sincronizar Sandbox → Live y no declarar aislamiento por la URL de Test Site.
- **Payments TEST:** el propietario declara Payments simulado. Antes de ejecutar un caso que llegue a pago, verificar en el tenant y en el runner que el proveedor está en modo test y que no existe captura, cargo, payout o movimiento real. Si no puede demostrarse, el caso de pago queda BLOCKED; no se prueba con credenciales live.
- **Escrituras CMS QA:** usar únicamente registros marcados QA-/PRUEBA, identificados de forma explícita y con datos ficticios autorizados. Preservar evidencias; no borrar registros para “limpiar” salvo que exista una política de cleanup aprobada y el registro sea inequívocamente de prueba. Hacer read-back y conciliación después de cada escritura.
- **Wix Apps:** Bookings, Orders, Payments y automatizaciones de Apps pueden producir efectos fuera del CMS. El Test Site no prueba por sí mismo la contención de notificaciones, workflows o proveedores externos. Mantener el caso en read-only hasta demostrar esos controles; no enviar notificaciones ni realizar reservas/cobros reales.
- **Preview/Admin:** Editor Preview puede ejecutar con contexto Admin; no demuestra la autorización real de Member/no-Staff en el Test Site. La matriz de identidad debe verificarse por Runtime separado.
- **Estado de aceptación:** Runtime E2E y read-back siguen NOT RUN hasta disponer de artefactos asociados al SHA y al tenant exactos. El modo declarado como “LIVE seguro” no se eleva automáticamente a PASS.

Fuentes oficiales Wix para distinguir Test Site y Preview:
- [Wix — About Test Sites](https://dev.wix.com/docs/develop-websites-sdk/test-your-site/work-with-test-sites/about-test-sites)
- [Wix — Test Site Considerations](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/test-sites/test-site-considerations)
- [Wix — Testing Code in Preview Mode](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/testing-troubleshooting/about-testing-your-code-in-preview-mode)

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

## 2. Confirmar URL del Test Site y detectar aparcamiento

Usa exactamente `https://www.marianmadrid.es/?rc=test-site`. Valida HTTPS, hostname `www.marianmadrid.es` y `rc=test-site`. No uses la URL `external_preview` de Editor Preview. El test HTTP solo acredita reachability; no acredita identidad del widget, sesión autenticada, seguridad de Payments TEST ni persistencia correcta en CMS LIVE.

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

Verifica en Wix Dashboard, sin modificar roles, las identidades y sus roles efectivos. La autorización TPV se basa en identidad Wix activa y consulta server-side de roles; el título visible no sustituye al ID de rol configurado en código. Bookings Staff es atribución opcional, nunca autorización. No uses la asignación a Bookings Staff ni el rol ADMIN de Bookings como sustituto de `ROL MIEMBROS STAFF` / `ROL MIEMBROS PROPIETARIO`.

El runner actual con dos perfiles solo permite un smoke de identidad autorizada/no autorizada. No acredita por sí solo toda la matriz RBAC ni distingue un Member no-staff de una sesión anónima. La aceptación completa de #1616 requiere sesiones independientes y llamadas directas a WebMethods protegidos; registrar perfil lógico/rol probado, resultado y traceId sin PII ni cookies.

### Matriz de autorización que debe acreditarse en Runtime

| Identidad Wix | Rol efectivo | Operaciones ordinarias TPV | Operaciones manager-only |
|---|---|---|---|
| Visitante/anónimo | Ninguno | DENY | DENY |
| MEMBER | `ROL MIEMBROS STAFF` | ALLOW | DENY |
| MEMBER | `ROL MIEMBROS PROPIETARIO` | ALLOW | ALLOW (solo lectura en esta batería) |
| MEMBER | Sin rol TPV autorizado | DENY | DENY |
| USER colaborador | `ROL MIEMBROS STAFF` | ALLOW | DENY |
| USER colaborador | `ROL MIEMBROS PROPIETARIO` o Admin Wix | ALLOW | ALLOW (solo lectura en esta batería) |
| USER colaborador | Token activo sin rol TPV autorizado, aunque tenga Bookings Staff asociado | DENY | DENY |

**Límite de esta fase:** no se ejecutan cierres, migraciones, apertura de caja, ventas, cobros, devoluciones ni movimientos. Un ALLOW en esta matriz solo puede acreditarse con una llamada directa al WebMethod y evidencia Runtime asociada al SHA instalado; la visibilidad de página, el login correcto o una sesión Preview con Admin no son prueba suficiente. Si el entorno Preview no permite distinguir los perfiles o ejecutar la llamada directa, registrar BLOCKED/NOT RUN, nunca PASS.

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

1. Confirma la URL del Test Site `?rc=test-site`. No busques ni habilites Sandbox: el propietario confirma que está eliminado. El modo `read-only` es el predeterminado.
2. Sincroniza Wix Editor al SHA exacto de `main`; registra la revisión que muestra Wix.
3. Ejecuta primero B3 `read-only`. Acepta solo artefacto con `result=PASS`, `tpvPageIdentity=WIX_TPV_WIDGET`, sesión autenticada, QA-001 `FORBIDDEN`, `requiresReconciliation=false`, allowlist read-only y `externalPaymentsInvoked=0`.
4. B4 requiere B3 PASS, autorización explícita en `workflow_dispatch` y evidencia de que los writes están acotados a datos QA en CMS LIVE. El gate `confirm_cms_sandbox_enabled` es obsoleto y debe retirarse del workflow antes de ejecutar E2E write. La aceptación de escrituras Wix Apps LIVE debe ser explícita y separada.
5. B4 permanece BLOCKED mientras no exista evidencia de Payments TEST efectivo, contención de automatizaciones/notificaciones y allowlist de escrituras LIVE QA. El inventario Wix del 2026-12-22 mostró siete automatizaciones preinstaladas ACTIVE; no se modificaron. Si se autoriza después, B4 solo pasa con registros QA-, idempotencia, read-back CMS, conciliación de Wix App LIVE, Ticket Z y `cleanup.closed=true`; no se invoca PSP externo ni se notifican clientes.
6. Si un artefacto falla, no repitas a ciegas: revisa `failedPhase`, operaciones, read-back y cleanup. Resuelve la sesión QA antes de otra ejecución.

### Diagnóstico de navegación Preview

El runner busca primero controles semánticos accesibles (button/link) y solo después texto exacto. Si no encuentra el menú, el artefacto conserva título, URL saneada, frames y etiquetas de navegación/login permitidas; no vuelca el texto completo de la página ni cookies. El fallo sigue siendo FAIL: este diagnóstico no sustituye la identidad del widget ni el handshake autenticado.

Si aparece `WIX_PREVIEW_MENU_ITEM_NOT_FOUND`, revisa `previewNavigationFailure.diagnostics` antes de cambiar selectores o repetir la ejecución. Si la interfaz muestra login, renueva la sesión mediante login interactivo y vuelve a cargar los dos storage states; no reutilices cookies caducadas ni fabriques sesiones.

## 7. Evidencia y estados

Registra SHA de main, URL sin credenciales, run_id, artifact name y valores literales del informe. Usa únicamente `PASS`, `FAIL`, `SKIPPED`, `NOT RUN` o `BLOCKED_OPERATOR`. CI no es Runtime; HTTP 200 no es widget; workflow completado no equivale a despliegue. No publiques Wix ni ejecutes producción desde este procedimiento.



## Actualización — Test Site read-only y Bookings bloqueado (2026-12-24)

El runner TPV reconoce WIX_TPV_TARGET=test-site y la URL exacta https://www.marianmadrid.es/?rc=test-site. El workflow permanece fijado a read-only y el runner rechaza E2E writes para ese target; no usarlo para apertura de caja, ventas, pagos, devoluciones o Ticket Z.

El workflow de escritura Bookings de main se ha sustituido por un bloqueo fail-closed mientras el Test Site comparta CMS LIVE con Published y Wix Apps/automatizaciones puedan producir efectos externos. No reactivar mediante inputs o atestaciones. La condición de reapertura es un entorno Bookings no productivo soportado, aislamiento de efectos externos verificado y autorización explícita del propietario. No se ejecutó Runtime ni se escribieron registros.
