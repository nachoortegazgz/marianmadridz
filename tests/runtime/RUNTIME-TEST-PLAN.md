# Plan de pruebas Runtime — Marian Madrid

**Estado:** PR #1840 MERGED en `main` (`4e14bcaf71eadc5a68a4f0192b5554681f76e527`); CI post-merge 3/3 SUCCESS. Layer 1 786/786; Layer 2 420/420. Sitio Wix Published, Editor clásico, sin despliegue de código. Smoke público LIVE read-only fallido por HTTP 404; Preview Sandbox autenticado pendiente; escritura E2E bloqueada por CMS LIVE compartido.  
**Política:** [QA-TESTING-POLICY](../../docs/QA-TESTING-POLICY.md).  
**Estado vivo:** [STATE-NOW](../../docs/STATE-NOW.md).

## 1. Entornos

| Capa | Uso | Límite |
|---|---|---|
| CI offline | Unitarias, contratos, SDK, lint y análisis estático | No acredita Wix Runtime |
| Smoke público LIVE | Navegación HTTPS anónima read-only | No usa login ni storage state |
| Wix Editor Preview TPV | Runner autenticado read-only; CMS Sandbox solo si el interruptor está activado y verificado | Requiere storage state privado y comprobación visual del data plane |
| Local Editor | Pruebas interactivas de código con Wix Git Integration | Requiere Wix CLI y sesión IDE/browser |
| Escrituras QA E2E | Fuera del workflow actual | Solo Preview, autorización expresa y guardas externas verificadas |
| LIVE comercial | Operación publicada | No usar para escrituras E2E |

Editor Preview usa CMS Sandbox solo cuando el interruptor está habilitado; la API no acredita su estado actual, por lo que debe comprobarse visualmente antes de cualquier escritura. Las colecciones Wix Apps permanecen LIVE en Preview. Test Site `?rc=test-site` comparte CMS con Published. URL histórica de prueba: `https://www.marianmadrid.es/tpv?rc=test-site`.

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

- `push` a `main` por cambios TPV/páginas y `workflow_dispatch`; el job fija destino Wix Test Site y modo read-only.
- Fija `WIX_TPV_TARGET=preview` (selector heredado de Test Site) y `WIX_TPV_E2E_MODE=read-only`.
- Usa `?rc=test-site`, que comparte colecciones con Published; el dispatch permite override explícito dentro del host/ruta permitidos.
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


## 7. Preflight E3.0 — Frontend ↔ Wix Editor / Preview

**Alcance de esta fase:** contrato estático y preparación de pruebas Preview. El preflight no sincroniza ni publica código, no abre caja, no crea reservas, no compra bonos, no reembolsa y no escribe en SharePoint. La ejecución offline no acredita que el SHA esté instalado en Wix Editor.

### 7.1 Contrato estático ejecutado por CI

Suite: `src/backend/tests/frontend.editor-preflight.contract.test.mjs`, registrada en `src/backend/tests/run-layer2.mjs`.

- IDs de elementos Wix: `#htmlWidgetCustomService`, `#errorBanner`, `#html1`, `#html2`, `#htmlTPV`, y los selectores de administración `#htmlAdministracion` / `#htmlAdmin`.
- Compra de bono: `checkout.startOnlinePurchase(pricingPlanId)` con `catalogEntryType="PRICING_PLAN"`.
- Reserva ONLINE: `requiresPayment=true` navega a `checkoutUrl`; reserva PRESENCIAL abre `ConfirmacionReserva` mediante lightbox. No intercambiar ambos canales.
- Query de Preview: `mergeLocationQuery` conserva `rc=test-site` y los parámetros funcionales `serviceId`, `slug` y `addOnIds` al pasar de página de servicio al calendario.
- Cinco widgets HTML: protocolo v1, bridgeId, nonce CSPRNG de 256 bits (64 hex), validación de origen HTTPS permitido y envío al origen padre exacto. Los controles de origen se verifican según el transporte real de cada iframe; no se degrada a wildcard.

### 7.2 Casos Preview — precondiciones y límites

| Caso | Preparación / ejecución permitida | Evidencia y límite |
|---|---|---|
| E3-PV-01 — compra de bono `PRICING_PLAN` | Verificar en Preview el catálogo/CTA y la ruta de compra sin confirmar un pedido ni completar checkout. Para ejecutar la compra funcional se requiere autorización QA independiente, sandbox de pagos confirmado, plan de prueba y automatizaciones/notificaciones externas auditadas. | Guardar captura y traceId. No usar tarjetas reales ni activar compra en este preflight. |
| E3-PV-02 — reserva dual F1 + F2 | Verificar selección de dos fases, exposición de slots y DTO esperado sin enviar `MM_BOOK`. La reserva real requiere autorización QA independiente, identidad QA y confirmación de aislamiento CMS Sandbox. | Contratos offline no demuestran creación F1/F2 en Runtime. No generar reservas durante E3.0 estático. |
| E3-PV-03 — query `?rc=test-site` | Abrir la URL Preview aprobada `https://www.marianmadrid.es/tpv?rc=test-site` y navegar por rutas de servicio/calendario en modo read-only. Comprobar `rc`, `serviceId`, `slug` y `addOnIds` en la URL/estado resultante. | No alterar catálogo ni CMS. Si Wix Editor Preview no conserva el parámetro, registrar URL y traceId; no corregirlo con una navegación que elimine query. |
| E3-PV-04 — devoluciones TPV | Solo inspección de disponibilidad de UI/guards y estado actual en modo read-only. No enviar `REFUND`, no invocar proveedor y no crear compensación. | QA-040 Runtime sigue pendiente; la devolución externa requiere una transacción QA identificada y autorización explícita separada. |
| E3-PV-05 — preflight incremental F1-T5 | Ejecutar `runSharePointSyncDryRun` con identidad Admin/Marian Manager y dominios acotados. Verificar resumen, SHA-256 y rutas Graph GET; confirmar cero escrituras CMS (incluido `ControlOperativo`), cero uploads, cero cursores y cero alertas. | El follow-up `3e54bcb7` y su test demuestran el contrato offline de cero escrituras CMS en dry-run. PR #2074 retiró el latch global y el cron invoca el worker normal; Runtime Wix/Graph autenticado, upload/read-back SHA y conciliación siguen NOT RUN; CI no los sustituye. |

### 7.3 Puertas de entrada a Preview

1. Confirmar Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado Draft y destino Preview; nunca usar LIVE para escrituras QA.
2. Confirmar el SHA exacto sincronizado en Wix Editor mediante read-back humano; GitHub `main` no acredita sincronización Velo.
3. Ejecutar el runner existente solo en `read-only`, con `WIX_TPV_TARGET=preview`, URL Preview exacta y storage state QA privado disponible. No mostrar ni copiar secretos.
4. Mantener `wix-published-site-runtime.yml` exclusivamente read-only; E3.0 no cambia sus permisos, comandos ni modo.
5. Cualquier prueba que cree pedidos, reservas, movimientos, devoluciones o ficheros SharePoint queda fuera de esta PR y requiere autorización, sandbox y guardas externas verificadas por separado.
