# Wix Editor Preview, Wix CLI for Sites y runner E2E — Marian Madrid

**Corte:** 2026-12-04 · Sitio QA designado: `https://www.marianmadrid.es` · Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`.

## 1. Estado verificado del workflow

Archivo: `.github/workflows/wix-tpv-preview.yml`.

- En `pull_request`: valida sintaxis del runner, contrato estático y scripts. No usa credenciales Wix ni ejecuta Runtime.
- En `workflow_dispatch`: recibe `preview_url`, `mode`, `confirm_writes`, `qa_site_confirmed` y `external_effects_guarded`.
- Modos: `bridge-smoke` (por defecto), `read-only`, `e2e`.
- El modo `read-only` y `e2e` decodifican el secreto **`STORAGE_STATE_B64`** a `RUNNER_TEMP`. El estado nunca se sube como artefacto.
- El modo `e2e` requiere las tres confirmaciones YES y una sesión autenticada.
- El runner sube solo el informe JSON con retención de 7 días.
- `cancel-in-progress: false` evita interrumpir una batería que pueda dejar una sesión de caja abierta.
- El workflow no instala Wix CLI, no ejecuta `wix login` ni `wix whoami`, y no consume `CLI_API_KEY`. No afirmar que el CLI está autenticado en GitHub Actions.
- El secreto correcto es `STORAGE_STATE_B64`; cualquier referencia anterior a `WIX_STORAGE_STATE_B64` queda supersedida.

## 2. Wix CLI aplicable

El sitio es Wix Editor clásico + Velo. Se utiliza **Wix CLI for Sites**, no Wix CLI for Apps/Headless.

La instalación local oficial es global:

```powershell
npm install -g @wix/cli
```

Con el repositorio clonado y Node.js 24.22.1 o superior:

```powershell
git fetch origin
git checkout main
git pull --ff-only origin main
npm ci
wix login
wix whoami
npm run dev
```

`npm run dev` invoca el script `wix dev` y abre Local Editor. Para probar main, trabajar sobre un checkout limpio y no modificar archivos sin commit.

`wix preview` crea un Preview compartible y requiere que el sitio se haya publicado previamente. No es el Preview del Editor ni un Test Site. El runner actual está diseñado para URL de Wix Editor Preview o URL QA Published. No introducir una URL CLI Preview hasta verificar que el origen padre está permitido por el bridge y por el runner.

`wix publish` es un despliegue productivo. Solo tras GO y autorización expresa, elegir **Latest commit from origin/main**. No publicar **Local code**, porque puede dejar Wix y GitHub desincronizados. El CLI usa la UI version declarada en `wix.config.json`.

## 3. CLI API key y GitHub Actions

Wix documenta que GitHub Actions puede autenticar Wix CLI for Sites con una API key que tenga permiso **Wix CLI for Sites - Git Integration**. El repositorio tiene un procedimiento histórico que menciona `CLI_API_KEY`, pero el workflow actual no lo utiliza.

No añadir pasos de publicación automática a `main` hasta disponer de:
- confirmación de que el secreto `CLI_API_KEY` existe, tiene el scope mínimo y pertenece al sitio correcto;
- workflow separado de preview no productivo;
- prueba de que el comando es no interactivo y el preview resultante es compatible con el bridge;
- política de retención y logs que nunca expongan la clave.

## 4. Preparar estado Playwright

El archivo de estado contiene cookies y almacenamiento de sesión. Es una credencial; no se sube al repo, issues, chat ni artefactos.

```powershell
npm install --global @playwright/test@1.65.1
$env:PLAYWRIGHT_MODULE_ROOT = (npm root -g)
playwright install chromium
$env:WIX_PREVIEW_URL = "PEGA_AQUI_LA_URL_HTTPS_DEL_PREVIEW_DE_WIX_EDITOR"
node scripts/generate-wix-preview-storage-state.mjs
```

Completar login Wix en Chromium y confirmar que el Preview está autenticado. El script guarda el estado local bajo `.local/`, excluido de Git. Para Actions, codificar el archivo y guardar el contenido en el secreto `STORAGE_STATE_B64`; nunca imprimirlo.

## 5. Ejecución

Actions → **Wix TPV Runtime E2E — Editor Preview / Published QA** → Run workflow → rama `main`.

1. `bridge-smoke`: smoke de bridge sin estado autenticado.
2. `read-only`: sesión autenticada; consulta capacidades/estado; no escribe.
3. `e2e`: solo después de auditar automatizaciones, destinatarios y efectos externos; requiere confirmaciones YES.

La batería TPV no acredita reservas Bookings simples/duales. #211 requiere un runner browser específico que interactúe con la UI real de reservas. No crear bookings con token owner como sustituto del flujo de visitante.

## 6. Limitaciones vigentes

- No hay Runtime PASS acreditado en el corte.
- No se ha comprobado el SHA/fingerprint instalado en Wix Editor/Published.
- Las automatizaciones Wix se han reconsultado: 8 activas; 7 bloqueadas para cambio de estado y 1 modificable. Los emails nativos de Bookings requieren auditoría separada.
- El workflow manual actual no usa `CLI_API_KEY`; la integración CLI local es un procedimiento del desarrollador.
- El runner E2E TPV no cubre toda la matriz de Bookings, pagos, automatizaciones, hardware y Capa 3.


## Referencias oficiales

- [Wix CLI for Sites — setup](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/setting-up-git-integration-wix-cli-for-sites).
- [Wix CLI for Sites — commands](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/wix-cli-for-sites-commands).
- [Local Editor](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/test-your-code-in-the-local-editor).
- [GitHub Actions](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/set-up-github-actions-with-wix-cli-for-sites).
