# Plan de pruebas Runtime — Marian Madrid

**Estado:** CI offline del refactor dual en SUCCESS; smoke público LIVE read-only ejecutado y fallido por HTTP 404; Preview Sandbox autenticado pendiente.  
**Política:** [QA-TESTING-POLICY](../../docs/QA-TESTING-POLICY.md).  
**Estado vivo:** [STATE-NOW](../../docs/STATE-NOW.md).

## 1. Entornos

| Capa | Uso | Límite |
|---|---|---|
| CI offline | Unitarias, contratos, SDK, lint y análisis estático | No acredita Wix Runtime |
| Smoke público LIVE | Navegación HTTPS anónima read-only | No usa login ni storage state |
| Wix Editor Preview TPV | Runner autenticado read-only sobre CMS Sandbox | Requiere storage state privado |
| Local Editor | Pruebas interactivas de código con Wix Git Integration | Requiere Wix CLI y sesión IDE/browser |
| Escrituras QA E2E | Fuera del workflow actual | Solo Preview, autorización expresa y guardas externas verificadas |
| LIVE comercial | Operación publicada | No usar para escrituras E2E |

El propietario confirma que Wix Editor Preview usa automáticamente CMS Sandbox y que LIVE publicado convive en paralelo. URL Preview aprobada: `https://www.marianmadrid.es/tpv?rc=test-site`.

## 2. Wix Git Integration y Local Editor

- [Verificado en código] `wix.config.json` contiene el `siteId` de Marian Madrid y `uiVersion=15941`; coincide con el contexto Wix consultado. No acredita qué SHA está cargado en el Editor.
- Wix documenta el flujo Local Editor para sitios Wix Editor/Classic: clonar el repo, Node.js `24.22.1+`, instalar `@wix/cli`, autenticar con una API key con permiso **Wix CLI - Git Integration** y ejecutar `wix dev`. En cloud IDE se usa `wix dev --tunnel`.
- El botón Preview del Local Editor ejecuta el código local. Los archivos de código se editan desde el IDE; no desde el Local Editor.
- No modificar campos de colecciones durante QA: Wix documenta que esos cambios pueden reflejarse en LIVE inmediatamente, antes de publicar.
- `wix preview` crea una vista compartible, no un Test Site, y usa HTTP Functions LIVE. No sustituye a Editor Preview/Sandbox.
- `wix publish` publica en producción. No usarlo para pruebas.

[No comprobado] No hay read-back del SHA Velo cargado en Wix ni ejecución de `wix dev` en esta intervención. No se ha leído ni modificado `WIX_CLI_API_KEY` ni `WIX_TPV_STORAGE_STATE_JSON`.

## 3. Workflows read-only

### Preview Sandbox TPV

Archivo: `.github/workflows/wix-preview-sandbox-tpv.yml`.

- `push` a `main` por cambios TPV/páginas y `workflow_dispatch`; el job fija destino Preview y modo read-only.
- Fija `WIX_TPV_TARGET=preview` y `WIX_TPV_E2E_MODE=read-only`.
- Usa la URL Preview aprobada por defecto; el dispatch permite override explícito.
- Requiere `WIX_TPV_STORAGE_STATE_JSON`; valida cookies/origins, materializa el JSON temporal con permisos restrictivos y lo elimina en `always()`.
- Si falta el secreto, falla antes de abrir el navegador.
- No abre caja, registra ventas, cobra, reembolsa ni genera Ticket X/Z.
- El evento push [run 48855570465](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855570465) tuvo cero jobs: no validó secretos, no abrió navegador y no llamó a Wix.
- Post-merge #1115 [run 48854905623](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854905623) y push del HEAD posterior [run 48857796384](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48857796384) terminaron en failure con cero jobs. No se validó el secreto, no se abrió navegador y no hubo llamada a Wix. Causa del job vacío no determinada.

### Smoke público LIVE

Archivo: `.github/workflows/wix-published-site-runtime.yml`.

- Push a `main` ante cambios de reservas/TPV; también admite dispatch manual.
- Navegación HTTPS anónima, sin cookies ni storage state y sin acciones de escritura.
- Informa por separado el estado del widget de reservas: `READY`, `NOT_DETECTED` o `FAIL`. `NOT_DETECTED` no demuestra que el widget esté roto ni que funcione; un widget detectado con errores sí hace fallar el smoke.
- No acredita que el SHA de GitHub esté sincronizado con Velo ni sustituye al runner autenticado Preview.

**Última ejecución:** [run 48855574291](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855574291), SHA `607d8b7321997dbe92fb848b69147355735bc9dd`.
- `FAIL_SITE_SMOKE`; `/` respondió HTTP 404.
- Una página recorrida; cero contenedores Wix detectados; widget `NOT_DETECTED`; un fallo de navegación y un error de consola.
- Cero errores de página, fallos de recursos y fallos del widget.
- Modo read-only; cero escrituras de negocio.
- No prueba el nuevo código Velo: el commit de GitHub no se ha desplegado.

**Ejecuciones posteriores a PR #1115:**
- [run 48854908641](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854908641), SHA merge `f3296d4`: smoke fallido en la navegación LIVE.
- [run 48857798842](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48857798842), HEAD `e4245d2`: mismo resultado: `FAIL_SITE_SMOKE`, una página, widget `NOT_DETECTED`, un fallo de navegación y un error de consola; cero errores de página/recursos.
- Ambos runs fueron read-only; no se ejecutaron escrituras de negocio. El resultado no demuestra por sí solo un fallo de Bookings ni del código Velo recién integrado.

No interpretar un fallo por secreto ausente como fallo funcional de Wix. Tampoco interpretar un workflow en verde como prueba de escrituras o conciliación: revisar siempre el informe y sus operaciones.

## 4. Runbooks y auditorías

- [Preview Sandbox TPV autenticado](../../docs/PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).
- [Smoke público read-only](../../docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Preflight Wix Runtime QA](../../docs/audits/2026-12-11-wix-runtime-qa-preflight.md).
- [Read-back fixtures QA Bookings](../../docs/audits/2026-12-11-wix-runtime-qa-fixture-readback.md).
- [Auditoría TPV Caja y Cierre Z](../../docs/audits/2026-12-11-tpv-caja-runtime-readonly.md).
- [Revisión de seguridad del workflow propuesto](../../docs/audits/2026-12-11-wix-runtime-workflow-proposal-review.md).
- [Criterios de aceptación](../../docs/RELEASE-READINESS.md).

## 5. Evidencia obligatoria

Registrar SHA completo, workflow/run, entorno, caso, identidad técnica (sin PII), request/response, `traceId`, `testRunId`, informe y read-back. Distinguir:

- [Ejecutado en CI/offline]
- [Ejecutado en web pública]
- [Ejecutado en Wix Runtime]
- [No comprobado]

No ejecutar dos baterías de escritura simultáneamente. No adoptar ni cerrar una sesión preexistente. No hacer cargos bancarios reales ni remisiones AEAT no autorizadas. Si una batería E2E falla después de abrir su propia sesión, el runner solo consulta `CASHIER_STATE`: no ejecuta Cierre Z ni fabrica un arqueo. El Ticket Z de esa sesión requiere intervención manual y recuento real. Los modos de escritura también exigen `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES`, una confirmación humana posterior a auditar las notificaciones nativas y automatizaciones; el flag no desactiva ningún canal por sí mismo. Cierre Z permanece manual en el flujo de negocio.

## 6. Criterio

La existencia de workflows no es evidencia Runtime. Un resultado read-only acredita únicamente los casos, identidad, bridge, capabilities y lecturas que figuren en su informe. No acredita apertura/cierre de caja, ventas, cobros, reembolsos, exportación, conciliación ni conformidad fiscal. Consultar [STATE-NOW](../../docs/STATE-NOW.md) para el SHA y los resultados actuales.
