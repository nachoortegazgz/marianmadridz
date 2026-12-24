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


## Implementación de runners en rama aislada — 2026-12-24

Se creó fix/wix-test-site-live-qa-runners-20261224 desde la rama documental de PR #1649 y se adaptaron los siguientes componentes:

- scripts/wix-published-site-tpv-e2e.mjs: target explícito test-site, validación por validateWixPreviewUrl para el host oficial y rc=test-site. El workflow TPV queda read-only y el runner rechaza E2E writes para Test Site; no abre caja ni registra ventas, pagos, devoluciones o Ticket Z.
- .github/workflows/wix-preview-sandbox-tpv.yml: URL predeterminada exacta de Test Site, target test-site, input confirm_cms_live_qa_writes y confirmación confirm_payments_test; el modo predeterminado sigue siendo read-only.
- scripts/wix-booking-preview-runtime-e2e.mjs: modo test-site-live-qa-write, gates explícitos para CMS LIVE, Wix Apps LIVE, ventana QA, efectos externos, notificaciones, registros ficticios y Payments TEST. El navegador aborta solicitudes de checkout/payment-intent/payment-session/Wix Payments y el runner falla si observa alguna, incluso antes de enviar el formulario. El workflow bloquea reintentos de la misma ejecución y exige confirmación manual de conciliación/no-existencia de una reserva QA previa. No se implementa idempotencia transaccional backend; una nueva dispatch aún requiere preflight humano.
- .github/workflows/wix-booking-preview-runtime.yml: workflow manual que solo habilita la ejecución cuando todas las confirmaciones requeridas están presentes.
- Se actualizaron contratos TPV, reservas y workflow para reflejar el nuevo modelo.

Límites: los flags son atestaciones humanas, no lecturas verificadas de configuración tenant. El runner de reservas crea bookings reales en el plano Wix Apps LIVE si se despacha; por ello no se ejecutó. El bloqueo de tráfico de pago reduce riesgo de cobro, pero no evita por sí solo notificaciones/automatizaciones nativas. No se despachó ningún workflow, no hubo escrituras, pagos ni comunicaciones. CI, pruebas offline y Runtime siguen NOT RUN en esta rama. La evidencia histórica de sitio Draft/HTTP 404 permanece pendiente de nueva comprobación. No declarar PASS ni GO.


### Revisión de CI intermedia

El run 51479284044 sobre el SHA 014427ee033ecfe3f2351585418c700b001a2aa0 pasó la validación de sintaxis y Layer 1 (61 suites / 765 tests). Layer 2 detectó dos aserciones históricas obsoletas de Preview/Sandbox en el contrato de workflow; no fueron fallos del runner de reservas ni del contrato TPV. Se corrigieron las expectativas en el test de workflow. No se considera CI PASS hasta que los workflows se completen sobre el SHA final de esta PR. No hay Runtime E2E.
