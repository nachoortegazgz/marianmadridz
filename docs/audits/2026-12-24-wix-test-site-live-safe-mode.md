# Corrección de entorno Wix: Test Site con CMS LIVE y Payments TEST

**Fecha de confirmación:** 2026-12-24  
**Sitio:** Marian Madrid · Site ID 188bed94-177c-4bc9-a9f0-35080d874f3e  
**URL objetivo:** https://www.marianmadrid.es/?rc=test-site  
**Autoridad:** confirmación expresa del propietario.

## Decisión vigente

El entorno de pruebas objetivo es el **Wix Test Site** (rc=test-site), no Editor Preview. El propietario confirma que el modo CMS Sandbox ha sido eliminado y que las colecciones CMS propias existen únicamente en LIVE. También confirma que el sitio está en modo TEST con Payments simulado y que la operación LIVE está configurada como segura.

Esta es una directiva del propietario y una definición del entorno objetivo. No debe confundirse con una verificación independiente del tenant ni con evidencia de que todos los flujos de pago, automatizaciones o notificaciones están contenidos.

## Consecuencias técnicas

1. No crear, esperar ni consultar colecciones CMS Sandbox como requisito de QA. No solicitar atestación del interruptor Sandbox ni ejecutar sincronizaciones Sandbox → Live.
2. Tratar toda escritura CMS como escritura LIVE compartida con el sitio publicado, aunque la navegación se haga desde Test Site. La query rc=test-site no constituye aislamiento de datos.
3. Mantener los registros de prueba inequívocamente marcados QA-/PRUEBA, con datos ficticios, idempotencia, read-back y conciliación. Preservar evidencias existentes; no hacer borrados heurísticos.
4. Payments solo puede ejercitarse con credenciales y configuración TEST verificadas. No se permite captura, cargo, payout ni movimiento real. Si el modo TEST efectivo no se puede demostrar, bloquear el caso de pago.
5. Las operaciones de Wix Apps (Bookings/Orders/Payments) y las automatizaciones pueden tener efectos LIVE. Antes de E2E con escritura hay que comprobar rutas de notificación, automatizaciones, integración del proveedor y alcance exacto de cada operación.
6. Editor Preview no es sustituto del Test Site solicitado y su contexto Admin no demuestra RBAC real de Member/no-Staff.

## Reconciliación documental requerida

- STATE-NOW.md registra esta directiva como confirmación del propietario, sin elevarla a PASS Runtime.
- PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md se sustituye como runbook operativo por el modelo Test Site / CMS LIVE / Payments TEST. Su nombre histórico se conserva para no romper enlaces; el título y contenido identifican el destino real.
- RELEASE-READINESS.md conserva NO-GO hasta evidencias Runtime, read-back CMS LIVE, pagos TEST, contención de efectos externos y aceptación.
- La auditoría 2026-12-22-wix-editor-preview-sandbox-live-isolation.md es histórica y no describe el estado actual tras la confirmación del propietario. No se reescribe para preservar la evidencia original.

## Evidencia y límites de esta actualización

- Confirmación del propietario recibida el 2026-12-24.
- Wix Site Context consultado anteriormente: Editor clásico, Velo activo, estado Draft; no prueba por sí solo el target rc=test-site, el modo de pago ni la contención de efectos externos.
- No se modificó configuración Wix, CMS, Payments, reservas, automatizaciones ni SharePoint.
- No se ejecutó Runtime E2E ni se hicieron escrituras.
- Estado de aceptación: **DIRECTIVA REGISTRADA; TENANT/TEST PAYMENTS/EFECTOS EXTERNOS PENDIENTES DE VERIFICACIÓN**.



## Alineación con bloqueo de Bookings en main — 2026-12-24

La revisión de main HEAD 06e10fcac4e65176b460a9abf0f2cb3efc74c587 encontró una protección más reciente que prevalece sobre propuestas previas: el workflow de escritura Bookings está bloqueado fail-closed mientras el Test Site comparta CMS LIVE con Published y las automatizaciones puedan producir efectos externos. Esta rama no modifica ni elude ese bloqueo.

El único cambio funcional de esta PR es hacer explícito WIX_TPV_TARGET=test-site en el runner/workflow TPV manteniendo read-only y rechazando E2E writes. Payments TEST declarado no equivale a aislamiento de Wix Bookings. No se despacharon workflows, no se crearon reservas ni se escribieron colecciones. Runtime y read-back siguen NOT RUN; el release continúa NO-GO.

## CI offline — evidencia por SHA

Sobre HEAD 144f149a94bb2b739cf3d5eb137f63618b123469 terminaron SUCCESS Backend offline quality gates (run 51480018354), Documentation quality (run 51480018309) y Wix platform guards (run 51480018365). Backend quality completó validación de sintaxis, Layer 1, Layer 2, suite offline completa, pruebas P0 modificadas, verificaciones SDK e ESLint. La actualización documental posterior genera un SHA nuevo; esos checks deben volver a confirmarse sobre el HEAD final de esta PR. Runtime E2E sigue NOT RUN.

## Inspección tenant TPV read-only — 2026-12-24

**Método:** Wix Data API mediante `scope=site`, solo `GET /data/v2/collections` y `POST /wix-data/v2/items/query` con `consistentRead=true`. Se solicitaron únicamente marcadores QA, estados, importes de prueba y referencias no personales. No se consultaron nombres, NIF, direcciones, tokens, payloads fiscales ni datos de cliente.

| Colección | Resultado | Evidencia relevante |
|---|---:|---|
| `CajaActual` | **0 items** | Colección NATIVE, permisos ADMIN-only; no existe el singleton `CAJA_PRINCIPAL` en el tenant en este corte. |
| `MovimientosCaja` | 1 | `recordNature=qa-evidence`, `environment=synthetic`, fixture y testRun presentes, importe 25 EUR; `projectionStatus=not-projected`; sin enlace de apertura, arqueo ni auditoría. |
| `TransaccionesTPV` | 8 | Todos `qa-evidence`, `status=simulated`, `sourceType=qa`, `requiresReconciliation=false`, EUR; comparten un sessionId, cuyo valor no se expone. |
| `QAE2ESimulaciones` | 10 | 2 `SYNTHETIC_TEST` heredados y 8 `qa-evidence`; ocho escenarios de simulación figuran como pasados. |
| `ControlOperativo` | 3 | Dos entradas `RATE_LIMIT` de `TPV_READ`; no se encontró lock TPV/FISCAL_LEDGER activo o residual. |

**Interpretación y límites:**

- La proyección `CajaActual` está vacía. El código de `abrirSesionCaja` contiene bootstrap canónico mediante el repositorio y read-back, después de resolver el operador, autorizarlo y validar `expectedSessionId`; el método no se ejecutó en Runtime. No se insertó directamente el singleton por CMS REST.
- La apertura de referencia de 300 EUR no está aplicada ni acreditada. El flujo requiere una declaración de apertura autenticada; no se ha abierto sesión ni se ha creado un movimiento económico.
- El registro único de `MovimientosCaja` está marcado QA y no proyectado. Se conserva íntegro; no se reconcilia ni elimina automáticamente.
- Las ocho transacciones son simuladas y no requieren conciliación; no acreditan cobros ni una sesión de caja abierta.
- El resultado es una lectura del tenant, no una prueba del HTML Component, autorización MEMBER/STAFF, ejecución de WebMethods, Runtime, persistencia posterior ni conciliación E2E.

**Efectos:** cero escrituras, actualizaciones, borrados, pagos, reservas, notificaciones, SharePoint uploads o comunicaciones AEAT.
## Alineación explícita del target TPV — PR #1668

- Merge en `main`: `339e61a9b422064d74da5c0d28b55df3d9bf01c6`.
- `WIX_TPV_TARGET=test-site` es ahora un target explícito; valida HTTPS, host oficial y un único `rc=test-site`.
- El workflow TPV permanece fijado a `WIX_TPV_E2E_MODE=read-only`. El runner rechaza cualquier modo de escritura para `test-site` y mantiene el guard `TPV_TEST_SITE_SHARED_CMS_IS_READ_ONLY_ONLY`.
- Clasificación de informe: `WIX_TEST_SITE_READ_ONLY`; CMS compartido LIVE con Published; no se atribuye aislamiento a Wix Apps.
- CI del head PR `f075d3696e648d3a1b054b8135de32ca9439eec3`: Backend quality gates, Wix platform guards y Documentation quality PASS. Runtime E2E NOT RUN.