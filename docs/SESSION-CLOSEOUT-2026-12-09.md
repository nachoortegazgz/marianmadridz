# Cierre de sesión — Marian Madrid

**Fecha de corte:** 9 de diciembre de 2026.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**Baseline de `main`:** `07334b51afaaed6939841dea4c102b101423526f`.  
**Rama de trabajo:** `chore/runtime-qa-closeout-20261209`.  
**Commit de código con CI final SUCCESS:** `f0c9b68ea6de2bbdf918574a14a76534028c7db6`.  
**PR:** [#1053](https://github.com/nachoortegazgz/marianmadridz/pull/1053), Draft, sin fusionar.  
**Estado comercial:** **NO-GO**.

## 1. Objetivo y resultado

Se ha consolidado el estado de pruebas Runtime/Playwright y se ha preparado una actualización de código y documentación en una rama separada. No se ha modificado `main`, no se ha fusionado ninguna PR y no se ha desplegado ni modificado el sitio Wix.

La intervención corrige una brecha concreta del runner TPV: antes identificaba el cliente QA por nombre más pistas de email/teléfono; ahora exige que el resultado CRM coincida con el Contact ID exacto del miembro QA autorizado, mantenido como secreto privado. Además, los modos que escriben exigen una confirmación específica de ausencia de notificaciones a clientes.

## 2. Estado GitHub comprobado

- `main` estaba en `07334b51afaaed6939841dea4c102b101423526f` al iniciar esta sesión.
- Se creó `chore/runtime-qa-closeout-20261209` directamente desde ese SHA.
- Cambios preparados:
  - Runner TPV autenticado y validación de identidad QA.
  - Test contractual del runner.
  - Política QA.
  - Runbook TPV publicado autenticado.
  - Plan Runtime.
  - Matriz de ejecución.
  - Estado vivo y archivo del snapshot anterior.
- La consulta de PR abiertas encontró #1052, #1050, #1048, #1047 y #1045, todas Draft y de ámbito fiscal/AEAT. No se tocaron: quedan fuera de este alcance.
- No se ha hecho merge a `main`.

## 3. Código modificado

### `scripts/wix-published-site-tpv-e2e.mjs`

**Antes**
- Exigía `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL` y `WIX_QA_CUSTOMER_PHONE`.
- Resolución de identidad por nombre exacto y coincidencia de email/phone hints.
- No tenía un gate independiente y explícito que representara la prohibición de notificaciones de esta batería.

**Ahora**
- Mantiene la búsqueda por nombre como localizador, pero exige coincidencia única con `WIX_QA_CUSTOMER_CONTACT_ID`, un GUID privado.
- Elimina la dependencia de email y teléfono.
- El informe conserva etiqueta QA y SHA-256 del Contact ID, nunca el identificador ni datos de contacto.
- Los modos con escrituras exigen `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES`, además de las guardas ya existentes.
- El propio mensaje de error aclara que el flag no desactiva notificaciones: representa una comprobación humana previa de configuración Wix.

**Impacto:** la selección del cliente QA deja de depender de homónimos o datos de contacto que no hacen falta. La escritura queda bloqueada si el contacto no es inequívoco o no se confirma la neutralización de comunicaciones.

### `src/backend/tests/wix.published-site.tpv-runner.contract.test.mjs`

- Actualiza el contrato para exigir el Contact ID privado.
- Verifica la presencia del gate de no notificaciones.
- Verifica que email/teléfono ya no son requisitos del runner.
- Mantiene la prohibición de hardcodear el nombre del cliente en el código.

## 4. Documentación consolidada

| Documento | Resultado |
|---|---|
| `docs/STATE-NOW.md` | Reemplazado por estado vivo fechado; el snapshot previo se conserva en archivo. |
| `docs/archive/2026-12/STATE-NOW-SNAPSHOT-THROUGH-2026-12-08.md` | Conserva el documento anterior sin perder evidencia histórica. |
| `docs/QA-TESTING-POLICY.md` | Política única de identidad, efectos externos, silencio y evidencias. |
| `docs/PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md` | Procedimiento de ejecución read-only y escrituras con gates. |
| `tests/runtime/RUNTIME-TEST-PLAN.md` | Distingue CI, smoke público, TPV autenticado y reservas bloqueadas. |
| `tests/runtime/QA-EXECUTION-MATRIX.md` | Matriz vigente de caja, ventas, pagos, devoluciones, tickets, reservas, integraciones y aceptación. |

La documentación activa ya no presenta Preview/PTY como mecanismo de ejecución. Los artefactos históricos retirados se conservan en `archive/` y los stubs de retirada no se eliminan si actúan como referencia estable o contrato de test. No se ha borrado código de negocio por inferencia: no había una prueba de consumidor/obsolescencia suficiente para justificar más eliminaciones en esta sesión.

## 5. Runtime y Playwright: diseño operativo

La ruta vigente es el sitio publicado:

- Smoke público: anónimo, HTTPS y read-only.
- TPV autenticado: Playwright con `WIX_STORAGE_STATE_PATH` local/privado.
- Escrituras: solo después de comprobar el sitio QA, identidad, guardas de pagos, automatizaciones y ausencia de notificaciones.
- Una batería escritora cada vez; sin paralelismo entre sesiones de caja.
- El operador es la sesión autenticada que maneja TPV. El cliente QA es el contacto seleccionado por Contact ID. Son identidades distintas.
- El importe de apertura debe ser explícito para cada ejecución. No asumir 300 € ni adoptar una sesión anterior.
- No realizar cargos/capturas/refunds bancarios reales.
- No ejecutar reservas en esta batería mientras no esté acreditado el silencio completo de Bookings y automatizaciones.

La URL Preview comunicada anteriormente por el propietario, `https://www.marianmadrid.es/tpv?rc=test-site`, se conserva como referencia histórica. No se utiliza como URL base del runner Runtime publicado.

## 6. Hallazgo técnico de notificaciones Bookings

**[Verificado en código]** En el baseline inspeccionado:
- `bookingSaga.js` llama a `_createBookingElevated(bookingBody, undefined)` para F1 y F2.
- La compensación usa `cancelBookingElevated(bookingId, { revision })`.
- La confirmación pasa `paymentStatus` sin opciones de notificación explícitas.
- `citasManager.web.js` llama a `rescheduleBookingElevated(bookingId, pristineSlot, { revision })`.

**[Verificado en documentación oficial Wix]**
- Create Booking admite `participantNotification.notifyParticipants` y `sendSmsReminder`; el recordatorio SMS tiene default `true`.
- Confirm Booking admite opciones de notificación y recordatorio SMS.
- Cancel Booking admite `participantNotification.notifyParticipants`.
- Reschedule Booking admite opciones de notificación y recordatorio SMS.
- La reprogramación anónima documentada puede notificar siempre a participantes.

Fuentes oficiales:
- [Create Booking — SDK V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking?apiView=SDK)
- [Confirm Booking — SDK V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/confirm-booking?apiView=SDK)
- [Cancel Booking — SDK V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/cancel-booking?apiView=SDK)
- [Reschedule Booking — SDK V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/reschedule-booking?apiView=SDK)

No se ha cambiado el comportamiento de notificaciones de las reservas en este lote porque establecer silencio global podría alterar las comunicaciones de producción. Antes de ejecutar pruebas de reservas hay que implementar y probar una política explícita para el contexto QA, y auditar por separado las notificaciones nativas y automatizaciones Wix.

## 7. Verificación y límites

- **[Verificado en GitHub]** Baseline y rama identificados; los archivos se escribieron en la rama indicada.
- **[Verificado en código]** El diff de código preparado contiene el gate de no notificaciones y la coincidencia exacta de Contact ID.
- **[Ejecutado en CI/offline]** Backend offline quality gates run [48211757810](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48211757810) SUCCESS sobre `f0c9b68ea6de2bbdf918574a14a76534028c7db6`.
- **[Ejecutado en CI/offline]** Layer 1: 41 suites / 555 PASS / 0 FAIL. Layer 2: 23 suites / 276 PASS / 0 FAIL. Suite completa: 129 suites / 1135 PASS / 0 FAIL.
- **[Ejecutado en CI/offline]** Verificadores SDK Cart V2, Order Transactions y TPV SUCCESS; ESLint SUCCESS.
- **[Ejecutado en CI/offline]** Gitleaks run [48211757816](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48211757816) SUCCESS.
- `npm audit` se omite en el workflow cuando el evento es `pull_request`; no se declara ejecutado.
- Dos ejecuciones previas fallaron por aserciones del test contractual; se corrigieron las causas y la tercera ejecución terminó SUCCESS.
- No se ha ejecutado localmente `npm test` ni `npm run lint` en un checkout local.
- **[No comprobado]** Wix Runtime, smoke público, login Playwright, persistencia CMS, sincronización GitHub-Wix, Bookings, TPV, hardware y SharePoint.
- No se han ejecutado escrituras en Wix, CMS, Wix Members, CRM, pagos, reservas ni automatizaciones.
- No se han creado/actualizado secretos, storageState ni configuración Wix.

## 8. Pendientes concretos para reanudar

1. Abrir/revisar la PR de esta rama; inspeccionar diff completo y CI.
2. Configurar de forma privada `WIX_QA_CUSTOMER_NAME` y `WIX_QA_CUSTOMER_CONTACT_ID` a partir del registro ya confirmado en Wix; no copiar IDs a GitHub público.
3. Preparar storageState local del operador y comprobar su vigencia.
4. Auditar una por una las automatizaciones activas y las notificaciones nativas de Wix Bookings/Orders/CRM. No establecer el flag de silencio si la revisión no es concluyente.
5. Confirmar qué SHA está sincronizado con Wix y ejecutar primero modo `read-only`.
6. Habilitar escrituras TPV solo tras todos los gates y autorización del propietario para esa batería concreta.
7. Mantener bloqueadas las pruebas de reservas hasta implementar opciones de notificación desactivadas en creación, confirmación, cancelación y reprogramación, y verificar el ajuste de Wix Apps.
8. Mantener **NO-GO comercial** hasta cerrar Runtime, integraciones, hardware y aceptación operativa.

## 9. Estado final

La sesión deja preparada una rama con endurecimiento del runner y documentación coherente. No hay merge, despliegue ni Runtime PASS. El siguiente paso es revisión del diff y CI, no ejecutar todavía operaciones de negocio.
