# Wix CLI Preview y Runtime E2E en GitHub Actions — Marian Madrid

**Sitio QA:** `https://www.marianmadrid.es`  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Editor:** Wix Editor clásico + Velo  
**Workflow:** `.github/workflows/wix-tpv-preview.yml`  
**Runner browser:** `scripts/wix-preview-tpv-e2e.mjs`

## 1. Objetivo y alcance

El workflow valida en Wix Runtime el código del commit exacto que GitHub Actions está probando. No utiliza el sitio publicado como sustituto del código de la PR:

1. Checkout del SHA del evento (`github.sha`; en pull_request es el merge ref de GitHub).
2. Instalación del Wix CLI for Sites fijado a `@wix/cli@1.2.22`.
3. Login no interactivo con `CLI_API_KEY` y comprobación `wix whoami`.
4. Creación de un Wix Preview remoto desde **Local code** del checkout mediante `scripts/wix-preview-pty.py`.
5. Resolución de la URL corta `wix.to` por Playwright.
6. Navegación a `/tpv`, handshake real del HTML Component, contexto de usuario y permisos/capacidades, lectura `CASHIER_STATE` y lecturas paginadas de ledger/auditoría cuando hay sesión.
7. Informe JSON anonimizado y artefacto con retención de 7 días.

El workflow nunca ejecuta `wix publish`. Crear Preview no publica ni actualiza la versión productiva.

## 2. Activación

- `pull_request → main`: crea Preview y ejecuta E2E autenticado **read-only** sobre el merge commit. Solo se habilita el job con PR cuyo head pertenece al mismo repositorio; las PR de forks no reciben secretos.
- `push → main`: ejecuta el mismo read-only sobre el commit incorporado.
- `workflow_dispatch`: permite seleccionar `bridge-smoke`, `read-only`, `session-open` o `e2e`. La URL Preview se crea automáticamente desde el checkout; ya no se pega manualmente.

Los cambios en `src/backend/**`, `src/public/**`, `src/pages/**`, `#html*.txt`, configuración Wix, runner o workflow activan el flujo.

La concurrencia global usa `cancel-in-progress: false`: una ejecución nunca se cancela automáticamente mientras pudiera mantener una sesión de caja abierta.

## 3. Secretos de GitHub Actions

Configurar en **Repository → Settings → Secrets and variables → Actions**:

| Secreto | Uso |
|---|---|
| `CLI_API_KEY` | Wix CLI for Sites. La API key debe tener permiso **Wix CLI for Sites - Git Integration**. |
| `STORAGE_STATE_B64` | Estado Playwright autenticado del Wix Editor Preview, JSON o base64/base64url. |

El workflow falla explícitamente si falta un secreto requerido por el modo seleccionado. No se puede verificar la existencia ni el contenido de los secretos desde el código del repositorio.

`STORAGE_STATE_B64` se decodifica solo en `RUNNER_TEMP`, con permisos de archivo `0600`. Nunca se imprime ni se sube como artefacto. El artefacto contiene únicamente el informe E2E anonimizado y el localizador de Preview.

El estado de sesión Playwright caduca. Si la autenticación falla, regenerarlo localmente con `scripts/generate-wix-preview-storage-state.mjs` y actualizar el secreto sin guardar el archivo en Git.

## 4. Modos de ejecución

| Evento / modo | Autenticación | Escrituras de negocio |
|---|---|---|
| PR automática | CLI + Playwright | No; read-only |
| Push a main | CLI + Playwright | No; read-only |
| Manual `bridge-smoke` | CLI; browser sin storageState | No; handshake |
| Manual `read-only` | CLI + Playwright | No; lecturas |
| Manual `session-open` | CLI + Playwright | Sí; apertura explícita |
| Manual `e2e` | CLI + Playwright | Sí; ciclo TPV completo |

Los modos `session-open` y `e2e` exigen simultáneamente:

- `confirm_writes=YES`
- `qa_site_confirmed=YES`
- `external_effects_guarded=YES`
- `opening_cash` válido

La batería escritora puede crear movimientos de caja, ventas, pedidos Wix y pagos offline de prueba, Ticket X y Ticket Z. Add Payments registra un pago offline ya recibido; no procesa tarjeta ni recauda fondos. No se invocan PSP reales ni remisiones AEAT.

La batería de escritura no se ejecuta automáticamente por cada commit: usa la sesión de caja del sitio QA, Ticket Z la cierra y la sesión diaria no se puede reabrir por diseño. Los registros son append-only. Lanzarla en cada actualización de PR haría que ejecuciones repetidas chocasen con la sesión ya cerrada o acumulasen operaciones QA sin necesidad.

## 5. Seguridad y trazabilidad

- La API key solo se entrega al job en push, dispatch y PR del mismo repositorio; nunca a PR de forks.
- No se usa `pull_request_target`.
- El checkout usa `github.sha`, no una rama mutable.
- No se imprime `CLI_API_KEY` ni el storageState.
- El proceso de Preview comprueba que Wix seleccionó explícitamente **Local code** y exige el mensaje de Preview listo y una URL `wix.to` verificable.
- El runner rechaza hosts ajenos a Wix/Marian Madrid y valida el bridge sin destino `*`.
- La navegación de prueba bloquea Service Workers y recoge errores de consola/página.
- El runner read-only solo permite `CASHIER_STATE`, `CASH_MOVEMENTS_EXPORT` y `AUDIT_LIST`; falla si detecta un WebMethod de escritura.
- Una sesión de caja preexistente nunca se adopta, modifica ni cierra.
- El workflow no hace deploy ni publish.

## 6. Qué acredita cada resultado

**PASS CI/offline:** contratos, suites, SDK y lint en el SHA probado.

**PASS Wix Runtime read-only:** el código del SHA se cargó en Wix Preview; se completó el handshake real, se resolvió el contexto autenticado y las lecturas WebMethod permitidas respondieron correctamente.

**PASS Wix Runtime E2E escritor:** además, los writers canónicos persistieron las operaciones sintéticas y los read-backs, ledger, proyecciones y auditoría coincidieron; Ticket X/Z y cierre finalizaron correctamente.

Un Preview creado, un `wix whoami` correcto, un HTTP 200, un contrato estático o un informe sin `result=PASS_READ_ONLY`/`PASS` no acreditan Runtime PASS.

El runner TPV no cubre toda la matriz de Bookings simples/duales, inventario, devoluciones externas, automatizaciones, hardware ni aceptación fiscal. Esas áreas requieren runners y criterios específicos; no se deben dar por aprobadas por este workflow.

## 7. Diagnóstico de fallos

- `Missing GitHub Actions secret CLI_API_KEY`: configurar la API key Wix con el permiso exacto.
- `wix whoami` falla: revisar permiso, cuenta, revocación y acceso de red a Wix.
- `PUBLISH_PIPELINE_TASK_NOT_FOUND` o falta del selector Preview: Wix rechazó o no ofreció la creación de Preview; no se continúa con URL inventada.
- `Missing GitHub Actions secret STORAGE_STATE_B64`: configurar el storageState para los modos autenticados.
- `TPV_WIDGET_FRAME_NOT_FOUND`: revisar ruta `/tpv`, publicación/sincronización, HTML Component y carga del Preview.
- `TPV_PARENT_ORIGIN_UNAVAILABLE`: comprobar el origen padre real del Preview y el allowlist; no introducir comodines.
- `PASS_READ_ONLY` ausente: Runtime no aceptado, aunque CLI Preview haya sido creado.

## 8. Referencias oficiales Wix

- [Git Integration & Wix CLI for Sites](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/setting-up-git-integration-wix-cli-for-sites).
- [Set Up GitHub Actions to Work with the Wix CLI for Sites](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/set-up-github-actions-to-work-with-the-wix-cli-for-sites).
- [Wix CLI for Sites commands](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/wix-cli-for-sites-commands).
- [Local Editor](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/test-your-code-in-the-local-editor).
