> **HISTÓRICO — RETIRADO 2026-12-07.** No ejecutar ni restaurar. La política vigente está en [AI-CONTEXT](../../AI-CONTEXT.md) y [QA-TESTING-POLICY](../../QA-TESTING-POLICY.md).

# Addendum vigente — 2026-12-07 08:05 Europe/Madrid

> **RETIRADO PARA LA FASE ACTUAL — NO EJECUTAR.** Este runbook describe Wix CLI Preview/autenticación. Este archivo documenta únicamente el runbook Wix CLI Preview retirado. Los workflows separados de Wix Editor Preview autenticado/read-only se gobiernan por [QA-TESTING-POLICY](../../QA-TESTING-POLICY.md); el smoke público anónimo es una capa distinta. Consultar [QA-TESTING-POLICY](QA-TESTING-POLICY.md), [AI-CONTEXT](AI-CONTEXT.md) y [STATE-NOW](STATE-NOW.md). Se conserva únicamente como referencia histórica.


Este addendum conserva el contexto de la retirada y los resultados históricos. Todo el procedimiento operativo de Wix CLI Preview, autenticación y Playwright queda retirado para la fase actual; no debe ejecutarse ni restaurarse. El contenido restante se conserva exclusivamente como evidencia histórica.

**HEAD observado en main:** `699182358488e32badb62b3b9c8fb34a706a44ad`.

- Backend offline quality gates: [run 47762879040](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762879040) FAILURE; 118 suites / 1.097 PASS / 1 FAIL en `wix.preview.workflow.contract.test.mjs`.
- Wix Runtime: [run 47762878890](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762878890) FAILURE en `Validate runtime runner and PTY controller`. No alcanza Wix CLI login, creación Preview ni Playwright.
- Secret scanning: [run 47762878994](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762878994) SUCCESS.
- PR #980 contiene el nuevo control de confirmación/reintento, pero su run [47768130567](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47768130567) falla en `scripts/wix-preview-pty.py::self_test`, aserción `highlighted_source(clean_ansi_publish_selector) == "remote"`. No fusionar hasta corregir y obtener CI verde.
- El fallo histórico `PUBLISH_PIPELINE_TASK_NOT_FOUND` sigue siendo antecedente relevante, pero no es el punto de fallo del HEAD actual: el workflow actual se detiene antes de contactar con Wix CLI.

**Orden inmediato:** corregir PTY/parser y contrato; pasar CI completo; repetir autenticación CLI; generar Preview real; ejecutar primero bridge-smoke/read-only; solo después autorizar writers QA con sus gates.

No usar el dominio publicado como fallback de Preview. No afirmar que los secretos de sesión QA están validados si el paso de decodificación no se ejecutó. No declarar Playwright ni Runtime PASS mientras sus pasos estén omitidos.

**Checklist activa:** [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md). **Estado:** [STATE-NOW](STATE-NOW.md).

---

# Runbook — Wix CLI Preview + Playwright Runtime E2E

**Corte de evidencia:** 2026-12-06 20:44 Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Workflow:** `.github/workflows/wix-tpv-preview.yml`  
**Runner Playwright:** `scripts/wix-preview-tpv-e2e.mjs`  
**Smoke autenticado:** `scripts/wix-runtime-site-smoke.mjs`  
**Controlador interactivo Wix CLI:** `scripts/wix-preview-pty.py`

## 1. Objetivo y criterio de verdad

Ejecutar pruebas online contra un Wix Preview generado por Wix CLI, usando Playwright con la sesión autenticada del miembro QA. La ejecución debe probar el código del SHA exacto, atravesar navegador/HTML Component/Velo/WebMethods/Wix Apps/CMS y demostrar persistencia mediante read-back.

No son equivalentes:
- CI offline / tests unitarios: validan código y contratos con fixtures.
- Wix CLI autenticado: valida que la credencial puede iniciar sesión en Wix CLI.
- Preview creado: demuestra que Wix ha generado un destino Preview; no demuestra que Playwright haya autenticado.
- Playwright bridge smoke: demuestra que el navegador y el HTML Component intercambian mensajes.
- Runtime E2E: demuestra invocación real de WebMethods y persistencia/read-back de los flujos ejecutados.
- Publicación: cambia el sitio publicado; no es un requisito que deba repetirse para cada batería.

**Nunca sustituir un Preview fallido por `https://www.marianmadrid.es`.** El workflow actual no permite fallback al dominio publicado. Si Wix no genera Preview, la ejecución debe fallar antes de ejecutar Playwright o escrituras.

## 2. Estado comprobado al corte

[Verificado en GitHub] El último SHA observado en `main` y probado por el workflow es `e5b2f5939648cd830437582944948fe08d1b7d46` (commit `fix(wix): recognize actual default-branch Preview selector prompt`).

Ejecuciones del mismo SHA:

| Workflow | Run | Resultado | Qué demuestra |
|---|---:|---|---|
| Secret scanning | [47689709674](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709674) | SUCCESS | Gitleaks full-history scan |
| Backend offline quality gates | [47689709695](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709695) | SUCCESS | Instalación, contratos, suites, SDK checks y ESLint |
| Wix Runtime E2E — CLI Preview | [47689709687](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709687) | FAILURE | Autenticación CLI SUCCESS; creación Preview FAIL |

Detalle del run Runtime `47689709687`:
- Checkout del SHA exacto, Node, validación de runner/PTy, instalación Wix CLI y autenticación con `CLI_API_KEY`: SUCCESS.
- `wix login --api-key` y `wix whoami`: ambos pasos finalizaron SUCCESS; el secreto no se imprimió.
- Wix CLI reconoció y seleccionó `Latest commit from the default branch`, después de comprobar el SHA de `main`.
- Creación Preview: FAIL con `PUBLISH_PIPELINE_TASK_NOT_FOUND`, Request ID `1796584223.3188229702211481`.
- El segundo intento expiró con `TimeoutError: Wix CLI preview did not complete within 9 minutes`. El job terminó FAILURE.
- No se obtuvo URL `wix.to`; por tanto, no se ejecutaron decode de storage state, instalación de Playwright/Chromium, smoke web, bridge ni TPV E2E.
- No se ejecutaron escrituras de sesión, ventas, pagos, devoluciones ni Cierre Z.

**Diagnóstico actual:** la credencial CLI ya ha superado autenticación básica. El bloqueo observado está en la creación del Preview de Wix. No hay evidencia de que Playwright o el runner funcional hayan fallado: esos pasos quedaron SKIPPED porque no existía Preview.

[No comprobado] Que los secretos `STORAGE_STATE_B64`, `WIX_QA_CUSTOMER_EMAIL` y `WIX_QA_CUSTOMER_PHONE` estén configurados y vigentes. Sus pasos/uso no se alcanzaron en el último run. Tampoco se ha probado la sesión de navegador en Runtime.

## 3. Versiones y dependencias fijadas

El workflow instala:
- Node.js `24.22.1`.
- Wix CLI for Sites `@wix/cli@1.2.22`.
- Playwright `@playwright/test@1.65.1` global.
- Chromium mediante `playwright install --with-deps chromium`.

El workflow instala dependencias bloqueadas del repositorio y ejecuta validaciones de sintaxis/contratos antes de contactar con Wix. No actualizar versiones en el runbook manualmente: consultar primero el workflow y `package-lock.json`.

## 4. Secretos necesarios en GitHub

Ruta: **GitHub → repository → Settings → Secrets and variables → Actions**.

| Secret | Uso | Requisito |
|---|---|---|
| `CLI_API_KEY` | Login de Wix CLI | API key Wix con permiso de sitio **Wix CLI for Sites - Git Integration** |
| `STORAGE_STATE_B64` | Sesión Playwright autenticada | JSON Playwright `storageState` codificado en Base64; debe contener `cookies[]` y `origins[]` |
| `WIX_QA_CUSTOMER_EMAIL` | Resolver el contacto QA en modo `e2e` | Email privado del contacto QA; solo secret |
| `WIX_QA_CUSTOMER_PHONE` | Segunda pista de identidad QA en modo `e2e` | Teléfono privado del contacto QA; solo secret |

No incluir valores de estos secretos en documentación, fixtures, commits, logs, capturas ni artefactos.

### 4.1 CLI_API_KEY

El workflow ya ha demostrado que el secreto disponible permite completar `wix login --api-key` y `wix whoami` en Actions. Esto no demuestra por sí solo que el pipeline de Preview de Wix esté operativo.

Si se rota la clave:
1. Generarla en Wix con permiso **Wix CLI for Sites - Git Integration** para el sitio/proyecto correcto.
2. Actualizar el secret `CLI_API_KEY` en GitHub Actions.
3. Ejecutar el workflow en modo `read-only`.
4. Comprobar los pasos de instalación, login y `whoami`; nunca imprimir la clave.

### 4.2 STORAGE_STATE_B64

El runner no inicia sesión mediante email/contraseña. Reutiliza una sesión Playwright previamente autenticada.

Requisito de generación:
1. Abrir el sitio QA e iniciar sesión manualmente con el miembro QA autorizado en un contexto de navegador controlado.
2. Exportar el estado mediante Playwright `browserContext.storageState({ path })`.
3. Comprobar localmente que el JSON contiene arrays `cookies` y `origins`.
4. Codificar el archivo completo en Base64 y guardar el resultado como secret `STORAGE_STATE_B64`.
5. Eliminar el archivo local cuando ya no sea necesario y no versionarlo.

Ejemplo de codificación en Linux:
```bash
base64 -w 0 storage-state.json
```

[Verificado en workflow] El workflow solo decodifica el secret; no realiza login de navegador ni genera el storage state. [No comprobado] No se ha acreditado un generador automatizado canónico. No inventar URL de login, selectores ni credenciales. La creación/renovación debe hacerse con el flujo de autenticación real del sitio.

El workflow decodifica el secreto en `RUNNER_TEMP/wix-auth/storage-state.json`, valida el esquema y aplica permisos `0600`. El archivo no debe adjuntarse como artefacto.

## 5. Destino y correspondencia del código

Destino QA designado:
- URL pública del sitio: `https://www.marianmadrid.es`.
- Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Editor: Wix Editor clásico + Velo.
- Página TPV esperada por el runner: `/tpv`.

El destino de los tests online debe ser la URL `https://wix.to/...` devuelta por `wix preview`, no el dominio público.

Selección de fuente:
- Push a `main`: el workflow comprueba que `HEAD`, `GITHUB_SHA` y `origin/main` son el mismo SHA; el controlador selecciona **Remote - default branch / Latest commit from the default branch**.
- Pull Request: usa **Local code** del checkout exacto de la PR; no publica el checkout.
- El job de PR de forks no recibe secretos y se excluye de la ejecución que necesita credenciales.

GitHub es la fuente del código versionado; no inferir por ello que el código del Editor clásico esté sincronizado o guardado en Wix. El workflow valida el checkout y la fuente de Preview que selecciona el CLI; no acredita por sí solo el fingerprint de cada archivo del Editor clásico.

## 6. Ejecución manual desde GitHub Actions

Ruta: **Actions → Wix Runtime E2E — CLI Preview → Run workflow**. Seleccionar la rama que se quiere probar. Para validar el estado integrado, usar `main`.

### 6.1 Primera ejecución recomendada: read-only

Valores:
- `mode=read-only`.
- `publish_site_confirmed=NO`.
- Los gates de escritura: `NO`.
- `opening_cash`: vacío.

Este modo requiere `CLI_API_KEY` y `STORAGE_STATE_B64`. No abre caja, no registra ventas/pagos, no genera Ticket X/Z ni escribe. Primero crea Preview; después decodifica el storage state, instala Playwright/Chromium, ejecuta el smoke autenticado y el runner de lectura/bridge.

**Estado actual:** volver a lanzar read-only no resolverá por sí solo el error `PUBLISH_PIPELINE_TASK_NOT_FOUND`. Antes de repetir baterías, debe resolverse la creación de Preview en Wix o demostrarse que el pipeline se ha recuperado.

### 6.2 Modos admitidos

| `mode` | Sesión de navegador | Efectos |
|---|---|---|
| `bridge-smoke` | No requiere storage state según el runner | Intención: comprobar transporte/bridge; sin escrituras. **No usar todavía:** el workflow omite el paso de decode en este modo, pero la condición del paso E2E exige que ese paso haya terminado SUCCESS; el runner puede quedar SKIPPED. Corregir el contrato del workflow antes de dar este modo por operativo |
| `read-only` | Requerida | Lecturas autenticadas; sin escrituras |
| `session-open` | Requerida | Abre sesión QA y la deja abierta intencionadamente |
| `e2e` | Requerida | Batería sintética escritora, devolución interna y Cierre Z |

No ejecutar `session-open` como prueba de disponibilidad: deja una sesión abierta de forma intencionada. Para probar el ciclo completo, usar `e2e` solo tras superar Preview y preflight.

### 6.3 Inputs del workflow_dispatch

| Input | Valores / formato | Cuándo |
|---|---|---|
| `mode` | `bridge-smoke`, `read-only`, `session-open`, `e2e` | Siempre; default `read-only` |
| `publish_site_confirmed` | `NO` / `YES` | Solo autorización excepcional de publicación inicial |
| `opening_cash` | Importe decimal no negativo, máximo 2 decimales, sin separador de miles | Obligatorio para `session-open` y `e2e`; importe sintético |
| `confirm_writes` | `NO` / `YES` | `YES` solo para `session-open`/`e2e` autorizados |
| `qa_site_confirmed` | `NO` / `YES` | Confirmar sitio QA y datos sintéticos |
| `external_effects_guarded` | `NO` / `YES` | Confirmar ausencia de cargos reales, terceros y remisiones AEAT |
| `automations_guarded` | `NO` / `YES` | Confirmar automatizaciones/destinatarios efectivos |
| `fictitious_transactions_confirmed` | `NO` / `YES` | Confirmar operaciones ficticias y pagos manuales/offline |
| `test_customer_confirmed` | `NO` / `YES` | Para `e2e`, confirmar identidad QA y secretos correspondientes |

Para `session-open` y `e2e`, el workflow exige los cinco gates de escritura: `confirm_writes`, `qa_site_confirmed`, `external_effects_guarded`, `automations_guarded` y `fictitious_transactions_confirmed`, todos en `YES`. En `e2e`, además exige `test_customer_confirmed=YES` y los secretos de email/teléfono QA.

### 6.4 Publicación: acción separada y peligrosa

`publish_site_confirmed=YES` autoriza `wix publish` desde `main`; **publica en el sitio de producción**. No es lo mismo que crear Preview ni ejecutar Playwright.

- Mantener `NO` para las pruebas habituales.
- No usar `YES` como reintento genérico del Preview.
- Solo usarlo si el propietario autoriza expresamente una publicación inicial necesaria y se ha revisado el SHA integrado que se publicará.
- La publicación no repara necesariamente el error de pipeline Preview; el run actual ya demuestra autenticación CLI correcta y Preview fallido. El workflow también admite el bootstrap excepcional de primer push a `main` cuando el título del commit de merge empieza exactamente por `[WIX-PUBLISH-BOOTSTRAP]`; no usar ese mecanismo salvo autorización expresa del propietario.
- No publicar código de una PR ni código local no integrado.

## 7. Qué ejecuta Playwright

### Site-wide smoke

`scripts/wix-runtime-site-smoke.mjs`:
- Usa el storage state QA.
- Recorre enlaces internos del Preview, hasta 40 páginas y profundidad 3.
- Solo navega por GET; no pulsa botones ni envía formularios.
- Detecta fallos de documento, cuerpo vacío, excepciones JS y recursos 4xx/5xx del mismo origen.
- Comprueba señales del widget/calendario cuando encuentra `#html1`.
- Omite rutas sensibles como logout, cancelación, pago, carrito y TPV; TPV se prueba con runner dedicado.
- Los errores de consola se registran como diagnóstico no bloqueante.

### Runner TPV

`scripts/wix-preview-tpv-e2e.mjs`:
- Abre la página `/tpv` en Preview con Chromium.
- Usa el storage state autenticado.
- Comprueba bridge, contexto y estado inicial read-only.
- En `read-only`, consulta capacidades/estado/ledger/auditoría sin invocar writers.
- En `session-open`, abre sesión y deja la sesión abierta.
- En `e2e`, resuelve el cliente QA por nombre y pistas email/teléfono; exige una coincidencia única antes de abrir caja.
- Genera marcadores sintéticos `PRUEBA-AAAAMMDD-XXXXXXX` y correlaciones de test.
- Ejecuta ventas/pagos manuales u offline, replays idempotentes, devolución interna y Cierre Z según el código vigente del runner.
- No invoca pasarelas externas, no almacena datos de tarjeta, no emite facturas fiscales ni remite declaraciones AEAT.
- Tarjeta/Bizum son anotaciones manuales/offline con referencias sintéticas; no prueban captura de PSP.
- La devolución cubierta no es un reembolso externo de PSP.

El alcance real de la batería es el código que contiene el runner en el SHA probado. La matriz `tests/runtime/QA-EXECUTION-MATRIX.md` incluye escenarios adicionales que el runner puede no cubrir todavía: reservas duales completas, pagos PSP, devoluciones externas, hardware, notificaciones y fiscalidad. No marcar esos dominios PASS por ejecutar TPV E2E.

## 8. Preflight obligatorio antes de escrituras

Antes de autorizar `session-open` o `e2e`:
1. Confirmar Site ID y URL de Preview; no usar la web publicada como destino de E2E.
2. Identificar SHA probado y conservar el run ID.
3. Confirmar que `CLI_API_KEY` autentica y que Preview se crea.
4. Verificar que `STORAGE_STATE_B64` pertenece al miembro QA autorizado y no ha caducado.
5. En `e2e`, comprobar que los secretos de cliente QA son correctos sin imprimirlos.
6. Consultar el estado actual de caja/sesión, pedidos, reservas, movimientos y cierres con lectura previa; no adoptar una sesión ajena.
7. Auditar Wix Automations activas, triggers, acciones y destinatarios efectivos; no confiar en un recuento histórico.
8. Confirmar que no se invocan pagos externos, capturas reales, facturas fiscales ni AEAT.
9. Confirmar concurrencia exclusiva de la batería escritora y posibilidad de reconciliar el resultado.
10. Autorizar los inputs YES correspondientes en el dispatch.

El workflow aplica concurrencia `wix-tpv-editor-preview-e2e` sin cancelar automáticamente el run anterior. Las escrituras no deben lanzarse en paralelo desde otro runner o desde el Editor.

## 9. Resultados, artefactos y criterios PASS

Artefactos del workflow (retención configurada: 7 días):
- `wix-runtime-e2e-<run_id>`.
- `wix-tpv-e2e.json` (informe de fases, operaciones y read-back, si se alcanza el runner).
- `wix-runtime-site-smoke-report.json`.
- `wix-preview-url.txt`.
- `wix-preview.log` y logs de intentos.
- `wix-publish.log` si se ejecutó bootstrap de publicación.

Un PASS Runtime requiere como mínimo:
- Preview creado por Wix CLI y URL `https://wix.to/...` validada.
- Playwright instalado y Chromium disponible.
- Sesión QA autenticada y aceptada por Wix.
- Bridge conectado y handshake correcto.
- WebMethods invocados en Wix Runtime para los casos ejecutados.
- Persistencia comprobada con read-back de las entidades correspondientes.
- Replays idempotentes y ausencia de locks/conciliaciones pendientes en los casos escritores.
- Cierre Z y evidencia final correctos cuando el modo `e2e` lo incluye.
- Informe asociado al SHA, run ID, entorno y testRunId; sin PII ni secretos.

Un job FAILURE antes de crear Preview no es un fallo funcional del TPV ni un PASS parcial de Playwright: es un fallo de infraestructura/precondición. Un job SUCCESS solo en contratos offline no es Runtime PASS.

## 10. Diagnóstico actual y siguiente acción técnica

Run observado: [47689709687](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709687).

Secuencia probada:
1. Checkout exacto de `e5b2f5939648cd830437582944948fe08d1b7d46`.
2. Instalación Wix CLI y autenticación correcta.
3. Selección de la fuente remota `Latest commit from the default branch`.
4. Primer intento: `PUBLISH_PIPELINE_TASK_NOT_FOUND`.
5. Segundo intento: timeout de nueve minutos.
6. Workflow FAILURE; Playwright y Runtime E2E SKIPPED.

No se debe resolver este fallo publicando de nuevo a ciegas ni relajando la condición de Preview. La investigación debe centrarse en la respuesta del servicio de deployment/Preview de Wix, el estado del pipeline del sitio y el permiso Git Integration de la API key. La autenticación básica ya ha pasado; pedir otra API key sin evidencia de permiso incorrecto no está justificado.

Acciones de diagnóstico recomendadas:
- Reproducir `wix preview` con la misma versión CLI `1.2.22`, el mismo proyecto y una API key con Git Integration, desde una ejecución controlada.
- Conservar el log íntegro y el Request ID devuelto por Wix.
- Comprobar en Wix Dashboard/CLI el estado del sitio y del pipeline Preview.
- Si el servicio devuelve de nuevo `PUBLISH_PIPELINE_TASK_NOT_FOUND`, abrir incidencia con Wix Support adjuntando Request ID, timestamp UTC, Site ID y versión CLI; no adjuntar secretos ni storage state.
- Corregir el controlador/reintentos solo después de identificar la causa. No convertir timeout en éxito ni permitir fallback a producción.

## 11. Brechas que siguen abiertas

- [No comprobado] Existencia/validez de `STORAGE_STATE_B64` y secretos privados de cliente QA.
- [Verificado en workflow] Desajuste de condición en `bridge-smoke`: el decode del storage state se omite para este modo, pero el paso que ejecuta el runner exige `steps.auth_state.outcome == 'success'`. No confiar en ese modo hasta corregir y probar la condición.
- [No comprobado] Playwright/Chromium instalados en una ejecución Runtime que alcance el paso correspondiente.
- [No comprobado] Autenticación real del miembro QA en Preview y handshake bridge online.
- [No comprobado] Read-back online de TPV, Orders, pagos offline, movimientos, auditoría y Cierre Z.
- [No comprobado] E2E completo de Bookings simple/dual y calendario.
- [No comprobado] Wix Payments/PSP, devoluciones externas, impresión física, SharePoint y SIF/Veri*Factu.

**Estado de salida:** Runtime E2E [FAIL — Preview no creado]. Release comercial continúa **NO-GO**.
