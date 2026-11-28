# Wix Editor Preview: sesión autenticada y runner E2E TPV

## Preparar la sesión autenticada en el equipo del usuario

El archivo de estado contiene cookies y almacenamiento de sesión. Es una credencial: no lo subas al repositorio, no lo adjuntes a incidencias ni lo pegues en el chat.

Requisitos: Node.js 24 y npm.

```powershell
npm install --global @playwright/test@1.65.1
$env:PLAYWRIGHT_MODULE_ROOT = (npm root -g)
playwright install chromium
$env:WIX_PREVIEW_URL = "PEGA_AQUI_LA_URL_HTTPS_DEL_PREVIEW_DE_WIX_EDITOR"
node scripts/generate-wix-preview-storage-state.mjs
```

El script abre Chromium visible. Completa manualmente el login Wix, vuelve a la pestaña del Preview y comprueba que la página TPV está autenticada. Pulsa Enter en la terminal. El script vuelve a cargar el Preview y guarda el estado en `.local/wix-preview-storage-state.json`; `.local/` está excluido de Git. No imprime cookies ni el contenido del archivo.

Si el sitio redirige a login después de pulsar Enter, el script falla y no guarda un estado autenticado. Vuelve a iniciar sesión y repite el proceso.

## Crear o renovar el secreto GitHub

Copia el Base64 directamente al portapapeles, sin imprimirlo:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes(".local/wix-preview-storage-state.json")) | Set-Clipboard
```

GitHub → `nachoortegazgz/marianmadridz` → Settings → Secrets and variables → Actions → New repository secret. Nombre exacto: `WIX_STORAGE_STATE_B64`. Pega el portapapeles y guarda. Después elimina el portapapeles y el archivo local cuando no necesites regenerarlo. Si se sospecha exposición, revoca las sesiones Wix y rota el secreto.

El workflow decodifica el estado en `RUNNER_TEMP`, con permisos restrictivos, y nunca lo sube como artefacto. Solo sube el informe JSON de ejecución, con retención de 7 días.

## Lanzamiento del workflow

Actions → **Wix TPV Editor Preview E2E** → Run workflow → rama `main`.

Inputs:
- `preview_url`: URL HTTPS del Preview abierto desde Wix Editor/Local Editor. Obligatoria.
- `mode`: `read-only` por defecto; `e2e` solo para la batería con escrituras.
- `confirm_writes`: `NO` por defecto. Para E2E, `YES` autoriza expresamente las escrituras.
- `data_isolation_confirmed`: `NO` por defecto. Para E2E, `YES` confirma que se ha comprobado el aislamiento del CMS Sandbox.

El workflow no crea el Preview, no publica el sitio y no usa `CLI_API_KEY`. Requiere el secreto `WIX_STORAGE_STATE_B64`.

## Alcance de cada modo

**read-only (predeterminado):** abre el Preview autenticado, valida el bridge, estado y capacidades; si existe una sesión, consulta ledger/auditoría. Termina antes de cualquier WebMethod de escritura y devuelve `PASS_READ_ONLY`.

**e2e (escrituras autorizadas):** exige ambas confirmaciones YES. Si ya hay una sesión ABIERTA, el runner no la cierra, adopta ni modifica: termina sin escrituras. Con caja disponible, ejecuta la batería de apertura, movimiento, venta pendiente, venta con cobro offline, pedido Wix, arqueo, Ticket X y Ticket Z, con lecturas posteriores.

La confirmación manual no demuestra aislamiento. Antes de usar `e2e`, comprobar el toggle CMS Sandbox y revisar los efectos de Wix Apps: Orders/Bookings pueden escribir en Live desde Preview. Add Payments offline registra el pago en el pedido; no captura tarjeta ni recauda efectivo físicamente.

La página TPV está registrada en Wix como ID `yl5th`, ruta `/tpv`; la consulta de Site Context devuelve `published=false`. El workflow usa `WIX_TPV_PAGE_PATH=/tpv`.

## CLI y límites del sitio

Marian Madrid es un sitio Wix Editor clásico con Velo. El workflow actual ejecuta Playwright sobre una URL de Editor Preview ya abierta; no es un despliegue de Wix CLI. No usar `wix preview` de proyectos Headless/Apps ni Origami de Studio Two como sustituto del Preview del Editor. `CLI_API_KEY` no es requerido por este workflow.

## Estado de aceptación

La configuración del workflow y los contratos estáticos no acreditan Runtime. Solo declarar E2E PASS después de ejecutar Actions, revisar el artefacto JSON y comprobar los read-backs reales de CMS, Orders y Order Transactions. Mantener el release NO-GO hasta completar esa validación.
