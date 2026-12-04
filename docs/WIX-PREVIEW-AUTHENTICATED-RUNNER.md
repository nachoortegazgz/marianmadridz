# Wix Editor Preview: CLI for Sites, sesión autenticada y runner E2E TPV

## Estado y vigencia del procedimiento

> **Advertencia de vigencia — 2026-12-04:** la afirmación de este documento de que el sitio está Draft/no publicado procede de un Site Context histórico y está supersedida por la designación QA Published confirmada por el propietario y recogida en [QA-TESTING-POLICY](QA-TESTING-POLICY.md), revisión 2. Este documento describe un procedimiento técnico; no acredita el estado actual del workflow, la sesión autenticada, el aislamiento de Orders/Bookings ni la sincronización Git↔Wix. Revalidar inputs, gates y automatizaciones contra el workflow y la política QA antes de ejecutar.

## Entorno del sitio y CLI aplicable

Marian Madrid es un sitio Wix Editor clásico con Velo y Git Integration. El repositorio está configurado con `wix.config.json`:

- `siteId`: `188bed94-177c-4bc9-a9f0-35080d874f3e`
- `uiVersion`: `15941`

El CLI aplicable es **Wix CLI for Sites** (distinto del CLI for Apps/Headless). La documentación oficial confirma:
- `wix dev` abre el Local Editor y sincroniza los cambios del checkout local en tiempo real.
- `wix preview` crea un Preview compartible, pero solo funciona si el sitio ya se ha publicado previamente.
- En GitHub Actions, la autenticación documentada es `npm run wix login -- --api-key ...`, seguida de los comandos CLI necesarios.

El Site Context actual indica Draft/no publicado. Por eso este flujo no ejecuta `wix preview` ni `wix publish`. El workflow manual autentica el CLI y ejecuta `wix whoami`, pero usa una URL de Editor Preview ya abierta para Playwright. Para abrir el Local Editor desde un equipo con el repo clonado, usar `npm run dev` (`wix dev`).

## Preparar la sesión autenticada de Playwright en el equipo del usuario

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

## Secrets de GitHub Actions

El workflow manual requiere dos secretos:

1. `CLI_API_KEY`: API key Wix con permiso **Wix CLI for Sites - Git Integration**. El workflow instala `@wix/cli`, ejecuta `npm run wix login -- --api-key "$WIX_CLI_API_KEY"` y comprueba autenticación con `npm run wix whoami`.
2. `WIX_STORAGE_STATE_B64`: estado autenticado de Playwright. Copia el Base64 directamente al portapapeles, sin imprimirlo:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes(".local/wix-preview-storage-state.json")) | Set-Clipboard
```

GitHub → `nachoortegazgz/marianmadridz` → Settings → Secrets and variables → Actions. Crea/renueva `WIX_STORAGE_STATE_B64` pegando el portapapeles. No pegues ninguno de los dos secretos en el chat. Después elimina el portapapeles y el archivo local cuando no necesites regenerarlo. Si se sospecha exposición, revoca las sesiones Wix y rota las credenciales.

El workflow decodifica el estado en `RUNNER_TEMP`, con permisos restrictivos, y nunca lo sube como artefacto. Solo sube el informe JSON de ejecución, con retención de 7 días.

## Lanzamiento del workflow

Actions → **Wix TPV Editor Preview E2E** → Run workflow → rama `main`.

Inputs:
- `preview_url`: URL HTTPS del Preview abierto desde Wix Editor/Local Editor. Obligatoria.
- `mode`: `read-only` por defecto; `e2e` solo para la batería con escrituras.
- `confirm_writes`: `NO` por defecto. Para E2E, `YES` autoriza expresamente las escrituras.
- `qa_site_confirmed`: `NO` por defecto. Para E2E, `YES` confirma el sitio QA designado por el propietario.
- `external_effects_guarded`: `NO` por defecto. Para E2E, `YES` confirma que el caso no puede generar efectos externos no autorizados y que las automatizaciones/destinatarios aplicables están controlados.
- No se exige `data_isolation_confirmed` ni CMS Sandbox como requisito general. Prevalece [QA-TESTING-POLICY](QA-TESTING-POLICY.md): notificaciones únicamente al cliente QA autorizado.

El workflow no crea el Preview ni publica el sitio. Autentica Wix CLI for Sites con `CLI_API_KEY` y requiere `WIX_STORAGE_STATE_B64` para Playwright.

## Alcance de cada modo

**read-only (predeterminado):** abre el Preview autenticado, valida el bridge, estado y capacidades; si existe una sesión, consulta ledger/auditoría. Termina antes de cualquier WebMethod de escritura y devuelve `PASS_READ_ONLY`.

**e2e (escrituras autorizadas):** exige ambas confirmaciones YES. Si ya hay una sesión ABIERTA, el runner no la cierra, adopta ni modifica: termina sin escrituras. Con caja disponible, ejecuta la batería de apertura, movimiento, venta pendiente, venta con cobro offline, pedido Wix, arqueo, Ticket X y Ticket Z, con lecturas posteriores.

Wix documenta dos entornos de datos separados (Live y Sandbox) y el uso de Sandbox para el Editor/Preview. La lectura actual de Site Data Usage devuelve LIVE `247` items / `312235` bytes y SANDBOX `0` items / `208027` bytes. Este recuento no prueba dónde escriben Wix Apps: Orders/Bookings pueden tener efectos Live. Add Payments offline registra el pago en el pedido; no captura tarjeta ni recauda efectivo físicamente.

La página TPV está registrada en Wix como ID `yl5th`, ruta `/tpv`; la consulta de Site Context devuelve `published=false`. El workflow usa `WIX_TPV_PAGE_PATH=/tpv`.

## Estado de aceptación

La configuración del workflow y los contratos estáticos no acreditan Runtime. Solo declarar E2E PASS después de ejecutar Actions, revisar el artefacto JSON y comprobar los read-backs reales de CMS, Orders y Order Transactions. Mantener el release NO-GO hasta completar esa validación.
