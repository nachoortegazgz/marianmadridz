# Estado vigente post-merge — 2026-12-28

- PR #1840 integrada por squash en `main`, commit `4e14bcaf71eadc5a68a4f0192b5554681f76e527`.
- CI post-merge: Wix platform guards, Documentation quality y Backend offline quality gates SUCCESS.
- Reserva simple online: Cart V2 3/3 PASS. Dual online: 9/9 PASS. EVENT-BOOKING-04 confirma F2 EXEMPT después del pago F1; QA-DUAL-BOOKING-08 valida la compensación de SLOT_NOT_AVAILABLE.
- Runtime Wix no actualizado: sitio Published, Editor clásico. La disponibilidad nativa fue comprobada en lectura, pero no se ha creado ni cancelado una reserva de prueba.
- Booking F1 `9fd6a4d4-1ea3-4aca-887c-5b4fd77df62a` continúa CREATED; compensación RETRYING attempts 1 revision null; transacción F1 COMPENSATION_PENDING / F2 INTENT. F2 no tiene coincidencia nativa por identidad exacta.
- El workflow de escritura E2E sigue deshabilitado fail-closed por CMS LIVE compartido; no desplegar ni escribir hasta verificar CMS Sandbox, pagos TEST y contención de notificaciones.

---

# Matriz E2E de reservas — Test Site read-only / escrituras bloqueadas

Estado actual: Wix Published confirmado por GetSiteContext (2026-12-28). Los probes públicos simple/dual usan `expected_site_state=draft` por defecto y deben terminar como `SKIPPED_SITE_DRAFT`, nunca como PASS. En la batería de Preview, el job TPV sí usa Wix Editor external_preview autenticado; el job Bookings usa dominio público `?rc=test-site` y se omite en Draft. Workflows autenticados NO despachados. El workflow de escritura quedó deshabilitado fail-closed por PR #1663. CMS LIVE compartido; `rc=test-site` no aísla escrituras.

## Secuencia obligatoria

1. Despachar `.github/workflows/wix-preview-readonly-battery.yml` con `expected_site_state=draft` mientras el sitio esté Draft: el job TPV prueba solo el Wix Editor external_preview autenticado; Bookings debe quedar `SKIPPED_SITE_DRAFT`. Si Wix está Published, seleccionar `expected_site_state=published` para habilitar el probe público read-only de Bookings.
2. Descargar el artefacto `wix-booking-preview-readonly-<run_id>`.
3. Revisar `wix-booking-preview-readonly-report.json`. Solo aceptar rutas que aparezcan en `cases[].route` con `cases[].result=PASS` y tipo esperado.
4. Introducir las URLs completas obtenidas en las entradas `simple_booking_url` y `dual_booking_url` del workflow autenticado. Mantener `rc=test-site`; no reconstruir rutas a partir de slugs supuestos.
5. Despachar únicamente el workflow autenticado read-only con su secreto privado de miembro. No usar confirmaciones ni workflow de escritura; el flujo de escritura está deshabilitado.

## Evidencia read-only que debe conservarse

| Campo | Criterio |
|---|---|
| `result` | `PASS_READ_ONLY` |
| `discovery.result` | `PASS` |
| `discovery.simpleRouteFound` | `true` |
| `discovery.dualRouteFound` | `true` |
| `cases[].route` | Ruta observada por Playwright, sin IDs ni datos personales |
| `cases[].detectedType` | `simple` / `dual` según el caso |
| `cases[].result` | `PASS` |
| `bookingSubmissionAttempted` | `false` |
| `bookingCreateRequestsObserved` | `0` |
| `bookingWebModuleSubmitMessagesBlocked` | `0` |
| `businessWritesInvoked` | `false` |

No registrar URLs completas con parámetros sensibles ni datos personales en documentación versionada. Las rutas publicables son solo pathname; las URLs completas se transfieren directamente a los inputs protegidos del workflow, conservando el marcador `rc=test-site`.

## Matriz de escrituras E2E — BLOCKED (no ejecutable)

La tabla siguiente conserva criterios de aceptación futura; no constituye un procedimiento ejecutable. El workflow de escritura está deshabilitado por PR #1663 hasta disponer de entorno aislado y autorización específica.

| Caso | Reserva simple | Reserva dual |
|---|---|---|
| Ruta | Input exacto read-only | Input exacto read-only |
| Host y entorno | HTTPS, `www.marianmadrid.es`, `rc=test-site` | HTTPS, `www.marianmadrid.es`, `rc=test-site` |
| Sesión | Storage state de miembro QA autorizado | Mismo miembro QA autorizado |
| Datos QA | Perfil completo; marcador `PRUEBA-RUNTIME` | Perfil completo; marcador `PRUEBA-RUNTIME` |
| Disponibilidad | Día y slot simple | Slot con segunda fase |
| Canal y consentimiento | `PRESENCIAL`, RGPD marcado | `PRESENCIAL`, RGPD marcado |
| Resultado bridge | `SUCCESS`, origen y correlación válidos | `SUCCESS`, origen y correlación válidos |
| Reservas devueltas | Un UUID | Dos UUID distintos |
| Pago | Sin solicitud de pago | Sin solicitud de pago |
| Confirmación UI | Mensaje de confirmación | Mensaje de confirmación |
| Persistencia | Pendiente de read-back independiente | Pendiente de read-back independiente |

## Criterios adicionales de aceptación E2E

El runner autenticado actual no demuestra por sí solo todos estos controles. Deben verificarse mediante lectura posterior en Wix Bookings/CMS antes de declarar E2E completo:

- Reserva simple persistida y asociada al servicio, profesional y cliente esperados.
- Reserva dual: F1 y F2 persistidas, IDs distintos, mismo cliente y profesional conforme a la regla de asignación.
- Duración de cada fase y gap entre F1/F2 iguales a la configuración del servicio.
- Ausencia de duplicados tras una única confirmación.
- No se han generado cargos ni notificaciones reales.
- No quedan locks o estados intermedios huérfanos.

## Ejecución autenticada read-only sin escrituras

El workflow `.github/workflows/wix-booking-preview-authenticated-readonly-runtime.yml` reutiliza el runner de disponibilidad en modo `read-only` y carga `WIX_BOOKING_MEMBER_STORAGE_STATE_JSON` desde un secreto privado de Actions. Solo se usa para autenticar la navegación/lectura del calendario y slots; no rellena formularios, no pulsa confirmar y aborta cualquier POST a creación de reservas antes de enviarlo y falla la prueba si lo detecta. No crea ni cancela reservas. El estado privado se materializa con permisos `0600`, se elimina al terminar y nunca aparece en el artefacto. Los contextos de navegador se cierran siempre; las reservas sintéticas del workflow sandbox-write se conservan deliberadamente para inspección manual y no se cancelan automáticamente hasta validar que la cancelación no activa notificaciones externas.

## Condiciones de ejecución

El workflow de escritura `.github/workflows/wix-booking-preview-runtime.yml` fue sustituido por un guard fail-closed mediante PR #1663. Solo expone `workflow_dispatch`, escribe un resumen de bloqueo y termina antes de checkout, secretos, Playwright o ejecución del runner. No hay confirmaciones `sandbox-write`, secretos de identidad ni acceso a datos en ese workflow. El workflow autenticado read-only permanece separado: utiliza una sesión privada de miembro, navega calendario/slots y bloquea `MM_BOOK` antes de que el handler Velo invoque el WebMethod de creación; también aborta cualquier POST nativo a Bookings V2. Los contadores de intentos de creación deben permanecer en cero. Como no se ejecuta escritura, no se afirma aislamiento de notificaciones/automatizaciones ni se prueba el checkout; ambas condiciones siguen pendientes para cualquier futura habilitación de escritura.

No se crean reservas sintéticas con los workflows actuales. No ejecutar escrituras contra el Test Site compartido ni usar credenciales de clientes reales.



## Evidencia Runtime nativa — 2026-12-28 (read-only)

- Sitio Wix: `Published` según GetSiteContext; no se ha desplegado el HEAD de GitHub.
- Reserva parcial observada: booking F1 `9fd6a4d4-1ea3-4aca-887c-5b4fd77df62a`, estado nativo `CREATED`, revision 1, pago `UNDEFINED`, 2026-12-29 14:30–15:10 Europe/Madrid, profesional Andrea. Transacción `d374b87d19d63970`: F1 `COMPENSATION_PENDING`, F2 `INTENT`; compensación `RETRYING`, attempts 1, revision null. Sin escrituras en esta auditoría.
- Disponibilidad simple: Corte Clásico 2026-12-29 09:00–09:30, bookable true, recurso Andrea.
- Disponibilidad dual: F1 14:30–15:10 y F2 15:50–16:40, ambos recurso Andrea; exposición exacta 40 minutos. F2 devuelve `bookable=false` por `bookOnlineDisabled=true`, como exige el contrato de fase interna. GetAvailabilityTimeSlot da `SLOT_NOT_FOUND` para F2; ListAvailabilityTimeSlots devuelve el slot interno.
- Esto valida disponibilidad nativa y compatibilidad de recurso/gap en lectura; NO valida creación, cancelación ni E2E de escritura.
- El flujo de escritura sigue bloqueado por CMS LIVE compartido y aislamiento de notificaciones no verificado. Requiere entorno Preview realmente aislado y fixture explícito `PRUEBA-RUNTIME`.

## Estado de esta matriz

- Workflow read-only anónimo: configuración inspeccionada; ejecución y artefacto pendientes.
- Workflow authenticated read-only: PR [#1188](https://github.com/nachoortegazgz/marianmadridz/pull/1188) fusionada; CI Backend (146 suites / 1.286 PASS / 0 FAIL) y Gitleaks SUCCESS. Pendiente `workflow_dispatch` con secreto privado y artefacto `PASS_READ_ONLY`.
- Rutas simples/duales: no fijadas hasta observar el artefacto read-only.
- Batería autenticada read-only: especificada; no despachada.
- Workflow de escritura: deshabilitado fail-closed por PR #1663; sin acceso a secretos ni runner.
- Runtime Wix: no verificado.


## Correcciones históricas de seguridad del workflow sandbox-write (13-12-2026)

> Registro histórico supersedido en el plano operativo por PR #1663 (2026-12-24), que deshabilita el workflow de escritura hasta contar con un entorno aislado y autorización.

- En el corte histórico del 13-12, el workflow era manual (`workflow_dispatch`) y ambas confirmaciones permanecían `false`. Desde PR #1663 (2026-12-24), el workflow está deshabilitado fail-closed y ya no contiene esas entradas.
- La identidad del cliente QA procede de secretos separados (`WIX_BOOKING_TEST_NAME`, `WIX_BOOKING_TEST_EMAIL`, `WIX_BOOKING_TEST_PHONE`). El runner sustituye los valores precargados y verifica igualdad exacta antes de enviar la reserva. El informe solo conserva el booleano de verificación, nunca nombre, email ni teléfono.
- El workflow comprueba presencia/formato de los secretos y el runner vuelve a validarlos.
- Pago: el runner solo acepta servicios que devuelvan `requiresPayment=false` y falla si observa solicitudes de checkout/pago durante el envío. **No existe un simulador de pago conectado al flujo nativo de Wix Bookings**. El simulador TPV existente no autoriza ni liquida reservas; por tanto, el informe declara `NO_CHARGE_ONLY; BOOKING_PAYMENT_SIMULATOR_NOT_IMPLEMENTED`. No afirmar que se probó un pago simulado.
- Notificaciones: el workflow exige confirmación manual de aislamiento, pero no puede inspeccionar ni modificar las automatizaciones de Wix. Antes de despachar hay que aportar evidencia de que email/SMS solo se dirigen al cliente QA. Si no puede demostrarse, no ejecutar.
- El workflow histórico no cancelaba reservas. En el estado actual no se crean reservas con este workflow, que está deshabilitado.
- La corrección de código no constituye autorización de ejecución. No se ha despachado el workflow ni creado reservas.


## Verificación conectada de notificaciones y límites de pago (13-12-2026)

### Wix Automations — lectura real del sitio Draft

Consulta de solo lectura sobre el sitio Marian Madrid (188bed94-177c-4bc9-a9f0-35080d874f3e), filtrando el appId de Wix Bookings y leyendo cada automatización completa:

- 46 automatizaciones con trigger de Wix Bookings.
- 45 en estado INACTIVE.
- 1 en estado ACTIVE: Send SMS to clients when there's a change to their course, trigger wix_bookings-course_sessions_updated.
- La única activa dirige el SMS al teléfono del contacto de la reserva (booking_contact_phone); no es un trigger de creación/confirmación de cita ni un aviso a personal.
- Las automatizaciones de cita/reserva nueva, confirmación y recordatorios relevantes para la prueba simple/dual están inactivas. No se modificó ninguna automatización.

**Límite de evidencia:** esta consulta confirma el estado y las asignaciones de Wix Automations. No demuestra el comportamiento de notificaciones nativas de Wix Bookings que no se expongan en esta API; no se declara aislamiento absoluto de todas las notificaciones del producto. La confirmación manual del workflow sigue siendo una atestación, no una lectura automática de esas preferencias nativas.

### Pago — límite del entorno Preview

El runner actual selecciona PRESENCIAL, exige requiresPayment=false y falla si observa peticiones de checkout/pago. Esto valida únicamente la reserva offline; no valida el precio/cobro de F1 ni una pasarela simulada. El informe declara ahora:

    PRESENCIAL_OFFLINE; PAYMENT_FLOW_NOT_TESTED; NO_REAL_CHARGE

La documentación de Wix indica que no se puede previsualizar el checkout de servicios Wix Bookings en el Editor Preview. La función de test order se realiza desde el sitio publicado; el modo de prueba general puede convertir en pruebas las compras de cualquier persona que alcance checkout durante su ventana temporal. Por tanto, no se activa Test mode ni se usa LIVE para esta prueba. Fuentes:
- https://support.wix.com/en/article/previewing-the-checkout-process-2
- https://support.wix.com/en/article/placing-a-test-order

**Resultado histórico (13-12):** el runner Preview podía validar creación de reservas simples/duales offline sin cobro real. Estado vigente: workflow de escritura deshabilitado por PR #1663; no se ha despachado, no se han creado reservas y no se han enviado notificaciones.

## Revisión técnica del contrato de pago dual F1/F2 (13-12-2026)

### Flujo verificado en código

- bookingSaga.js crea dos reservas nativas independientes para el servicio dual. F1 es la fase visible y tarifada; F2 se crea como fase interna vinculada por pairToken / linkedF1BookingId.
- Para ONLINE, bookingCore.js:createBookingCartCheckout() crea un Cart V2 que contiene exactamente un elemento de Wix Bookings: la reserva F1. Comprueba identidad de miembro/contacto, que el carrito calculado conserva un único elemento correspondiente a F1, que no hay violaciones y que Wix devuelve una URL HTTPS.
- citasManager.web.js:confirmPayment parte del bookingId recibido, valida titularidad, amplía el conjunto mediante pairToken y valida también la titularidad de la reserva emparejada.
- La confirmación consulta el pedido Wix y exige estado pagado. El pedido debe contener la reserva indicada; el importe y los datos fiscales se obtienen del pedido, no de un importe calculado por el navegador.
- El registro fiscal/ledger se hace una sola vez por ORDER-{orderId} con los IDs de ambas fases. Después se actualiza el estado de pago de las filas F1/F2. Hay tratamiento de idempotencia y recuperación de escritura parcial.
- Por tanto, el contrato de negocio es: se cobra F1 una sola vez; F2 no se añade al carrito ni genera un segundo cargo; el pago confirmado del pedido F1 valida el conjunto dual correlacionado.

### Lo que NO demuestra el workflow actual

- El workflow Preview de PR #1200 selecciona PRESENCIAL, exige requiresPayment=false y falla si observa tráfico de checkout/pago. No atraviesa createBookingCartCheckout, el checkout online de Wix, orders.getOrder en estado pagado ni confirmPayment.
- El simulador TPV histórico es un doble determinista sin proveedor, persistencia ni efectos externos. No crea un pedido Wix pagado, no invoca confirmPayment y no puede utilizarse para marcar F1/F2 como cobradas.
- La documentación oficial consultada para Wix Editor Preview indica que el checkout de servicios Wix Bookings no se puede previsualizar. No se habilita el sitio LIVE ni el modo de prueba global de pagos para salvar esa limitación.

### Pruebas necesarias antes de declarar E2E de pago aprobado

1. Contrato offline con mocks aislados: Cart V2 debe contener solo F1; F2 debe seguir NO_FEE/oculta; mismo profesional, pairToken y separación exacta por exposureDuration.
2. Confirmación con pedido sintético en tests: simular orders.getOrder como PAID, con una única línea Wix Bookings de F1 y total igual al precio de F1; invocar confirmPayment bajo identidad SiteMember simulada.
3. Aserciones de pareja: el ledger recibe ambos booking IDs una sola vez; F1 y F2 quedan vinculadas al mismo orderId y estado de pago; el importe registrado es exclusivamente el total del pedido F1, nunca la suma de dos fases.
4. Casos negativos: pedido NOT_PAID, línea de otro booking, booking de otro miembro, pairToken incompleto/duplicado, F2 sin F1, importe/currency incoherentes y pedido reutilizado con otra pareja deben fallar sin escribir un ledger nuevo.
5. Idempotencia/recuperación: repetir la misma confirmación no duplica el ledger; una actualización parcial de F1/F2 se repara con el mismo ORDER-{orderId}.
6. Prueba Runtime separada: solo en un sitio Wix de QA aislado, con proveedor y destinatarios controlados, cuando exista autorización explícita y una vía de pago de prueba compatible con Wix Bookings. No usar LIVE del negocio ni el modo global de pruebas de la cuenta para esta fase.

### Hallazgo relacionado: checkout abandonado

La trazabilidad de cartId en F1 permite correlacionar el checkout con Wix Abandoned Checkouts; F2 se enlaza por pairToken/linkedF1BookingId. La compensación automática de reservas abandonadas sigue pendiente de definir periodo de gracia y política de recuperación. No cancelar por estado CREATED, PENDING, NOT_PAID ni por una primera lectura ABANDONED; volver a consultar el checkout y el pedido antes de cualquier futura compensación. Esta PR no implementa ni ejecuta cancelaciones.

Resultado de revisión: el diseño de cobro F1/validación de pareja es coherente en el código inspeccionado, pero su aceptación Runtime no está demostrada. Las guardas de Preview e identidad QA quedaron integradas por PR #1227 (squash `3b0ceb7c37e63cbb037081bae71bb987ebc3358a`); el workflow no se ha despachado. No se modifica la lógica de reservas ni de pagos en esta intervención.


## Resultado CI actualizado — simple y dual online (2026-12-28)

- SHA `e89cbd3e6ea28f38d549c888f7bb64844150d924`: Wix platform guards SUCCESS; Documentation quality SUCCESS; Backend offline quality gates SUCCESS.
- Layer 1: 61 suites / 786 PASS / 0 FAIL. Layer 2: 44 suites / 420 PASS / 0 FAIL.
- Reserva simple online Cart V2: 3/3 pruebas PASS. Dual online: 9/9 PASS; solo F1 entra en Cart V2, F2 queda OFFLINE/sin cargo y se confirma tras pago por el flujo de eventos; F2 oculto/no reservable se consulta como fase interna.
- Parser de `SLOT_NOT_AVAILABLE` anidado, compensación y transición `COMPENSATED` verificada offline: PASS.
- CI/offline no acredita Runtime ni escritura E2E. No hay reserva online real de prueba creada.


## Intento E2E autenticado con identidad QA y rutas Wix vigentes (2026-12-29)

### Autorización y salvaguardas aplicadas

- El propietario/SSOT ha confirmado expresamente que CMS, biblioteca y el cliente QA **Nacho Ortega** son seguros para pruebas sintéticas anotadas.
- El runner se configura para usar la sesión autenticada del miembro y comprobar que el formulario presenta el nombre exacto **Nacho Ortega**. No sobrescribe email ni teléfono del perfil autenticado ni expone esos datos en el informe.
- El flujo selecciona **PRESENCIAL**. No ejecuta checkout ni cobros; el código mantiene `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false`, `notifyParticipants=false` y `sendSmsReminder=false`.
- El workflow de escritura queda disponible únicamente mediante `workflow_dispatch` y exige las dos confirmaciones explícitas de escritura QA y notificaciones protegidas. La rama de trabajo no se fusiona ni publica Wix.

### Estado real de Wix y URLs

- `GetSiteContext` devuelve estado **Draft**.
- El endpoint oficial `GET /ricos/v1/site-context/site-url` devuelve `published=false` para `https://www.marianmadrid.es`. Por ello, las rutas públicas `?rc=test-site` no constituyen una prueba de Preview accesible mientras el sitio permanezca en Draft.
- El endpoint oficial `GET /editor-urls` devuelve el Editor URL y Preview URL actuales en `editor.wix.com`. El Preview redirige al host `nachoortegazgz-marianmadrid.editor.wix.com`. Se actualizó la allowlist para aceptar únicamente ambos hosts, el documento exacto y el `metaSiteId` exacto; se eliminaron parámetros históricos no devueltos por Wix.
- La sesión combinada de Editor y miembro QA autentica correctamente en el Editor. Sin embargo, la URL oficial de Preview responde HTTP 200 con título `Preview`, sin texto visible, enlaces ni frame de contenido del sitio. No se descubren páginas de reserva ni el HTML Component de Bookings.

### Ejecuciones y resultado

- La primera ejecución del runner llegó a validar la sesión, pero el rastreo de la raíz pública no encontró páginas de reserva.
- Se intentó la ruta de catálogo `/reserva-online?rc=test-site` y las rutas de servicio que constaban en contratos del repositorio. La disponibilidad pública no pudo descubrirse.
- La sonda autenticada del Editor Preview confirmó el shell vacío. La sonda del runner TPV también encontró una divergencia entre la URL oficial de Wix y el host de redirección; el contrato se corrigió para aceptar la redirección exacta, sin comodines.
- **No se ha enviado ningún mensaje `MM_BOOK` de confirmación, no se ha creado ninguna reserva F1/F2, no se ha persistido ningún marcador PRUEBA, no se ha bloqueado ningún slot, no se han observado cobros ni notificaciones.**
- Los informes E2E registran `bookingSubmissionAttempted=false`, `businessWritesInvoked=false` y `externalPaymentsObserved=false`. No hay evidencia de lectura posterior de una nueva reserva porque no se creó ninguna.
- AEAT/Veri*Factu, ledger fiscal, certificados y remisiones no se han consultado ni modificado.

### Criterio de desbloqueo pendiente

La barrera restante no es una confirmación del propietario ni una validación de identidad: es la ausencia de una página Wix accesible que renderice el componente real de reservas. Para completar E2E con escritura se necesita que el Editor Preview actual cargue una página con el HTML Component de Bookings, o que el Test Site tenga una ruta de reservas accesible. No se publicará el sitio para sortear este bloqueo.

**Resultado:** E2E de escritura **NO EJECUTADO / BLOQUEADO ANTES DEL SUBMIT**. La validación de sesión, guards y herramientas de navegador sí se ejecutó. No se declara operatividad de reserva, persistencia, conciliación F1/F2 ni «Mis reservas».
