# Preflight Runtime QA online — 2026-12-11

## Alcance solicitado

Preparar y ejecutar con seguridad una campaña de pruebas en el sitio Wix publicado, con reservas simples/duales y registros operativos identificados como prueba, usando exclusivamente la identidad QA existente autorizada por el propietario. Sin notificaciones a clientes, sin pasarela bancaria real y sin automatizaciones.

Este documento registra el preflight efectuado. **No acredita una reserva ni una escritura Runtime.**

## Baseline de repositorio y sitio

- Repositorio: `nachoortegazgz/marianmadridz`.
- `main` observado: `d0346492032dd7600807933df87d50ebc584efbf`.
- Sitio: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Wix GetSiteContext devuelve estado **Draft**, Editor Clásico, Velo habilitado, zona `Europe/Madrid`, moneda EUR.
- La información de Wix indica última actualización del sitio el 2026-12-09; el HEAD de GitHub observado es posterior. No existe evidencia de que el SHA de `main` esté sincronizado/desplegado en Wix.
- No se ha publicado el sitio ni modificado el Editor.

**Gate RT-01: BLOCKED.** Antes de cualquier escritura debe identificarse la versión exacta de código que ejecuta Wix y comprobarse que corresponde al código auditado. La URL pública, por sí sola, no demuestra sincronización con GitHub.

## Automatizaciones Wix — lectura real

Consulta de `automations-service/v2/automations/query` y lectura individual de todos los elementos devueltos:

- 161 automatizaciones consultadas.
- 10 con estado `ACTIVE`.
- 0 errores al leer el detalle de las automatizaciones.
- No se modificó, desactivó ni ejecutó ninguna automatización.

Entre las activas se identificaron:

- Guardado de tarjeta de cliente → notificación.
- Abandono de carrito → recuperación por email.
- Cambio de sesiones de cursos Bookings → SMS al cliente.
- Confirmación y restablecimiento de contraseña de miembros → email.
- Cambios de suscripción → notificaciones.
- Avisos internos de tareas, asistente y límite CMS.

La automatización de sesiones de cursos no equivale a una regla de citas APPOINTMENT. Las notificaciones nativas de Bookings son un canal distinto: los flags `participantNotification.notifyParticipants=false` y `sendSmsReminder=false` documentados en el código controlan los efectos de esos writers, pero no demuestran la supresión de todos los avisos internos Wix ni de rutas no cubiertas como `ConfirmOrDeclineBooking`.

El código de `bookingSaga.js` inspeccionado en `main` fija F1 sin notificaciones antes del corte `2027-01-01` en `Europe/Madrid`, y F2 siempre sin notificaciones. Esta comprobación de código no demuestra qué versión está desplegada.

**Gate RT-04/RT-05: BLOCKED para escrituras.** No se ha demostrado el aislamiento absoluto de todas las notificaciones del entorno publicado. No se deben crear carritos, guardar tarjetas, modificar cursos/suscripciones ni registrar nuevos miembros durante esta campaña.

## Bookings — servicio simple

Consulta nativa de Bookings y disponibilidad:

- Servicio: Corte Clásico.
- Service ID: `9c98d417-c6ff-4ac0-a410-f7f953c98dbd`.
- Duración nativa: 30 minutos.
- Precio consultado: 19 EUR.
- Pago online y presencial permitidos; depósito desactivado.
- Franja consultada: 2026-12-12 08:30–09:00, `Europe/Madrid`.
- Resultado: `bookable=true`.
- Recursos devueltos: MARIAN MADRID, ALBA STAFF y ANDREA STAFF.

Esta es una **consulta de disponibilidad**, no una reserva ni un bloqueo de agenda. La disponibilidad debe volver a consultarse inmediatamente antes de cualquier creación.

**RT-BK-01: PRECHECK PASS / BOOKING NOT EXECUTED.** El slot era bookable en el momento de la consulta. La reserva no se creó porque RT-01 y el aislamiento Runtime de notificaciones no están acreditados.

## Bookings dual — contrato corregido y revalidado

La consulta inicial detectó F1 nativo 100 min frente a `ServiciosCatalogo.phase1Duration` 30 min; el gap está definido en `exposureDuration=30` y F2 dura 40 min. El writer ya creaba F1 con 30 min y calculaba F2 desde el final de F1 más `exposureDuration`.

**Corrección aplicada en Wix el 2026-12-11:** `Update Service` de Bookings V2 cambió únicamente `schedule.availabilityConstraints.sessionDurations` de `[100]` a `[30]`. Respuesta HTTP 200; revisión `24 → 25`. Se hizo después de consultar reservas: 12 F1 y 4 F2, todas `CANCELED`; cero reservas activas o futuras. Se preservaron `hidden=false`, `onlineBooking.enabled=true`, precio fijo 42 EUR, opciones online/presencial y los tres recursos asignados a F1.

**Read-back y disponibilidad tras el cambio:**

| Elemento | Resultado |
|---|---|
| F1 Bookings | 30 min, visible, online habilitado, 42 EUR |
| Gap | 30 min según `ServiciosCatalogo.exposureDuration` |
| F2 Bookings | 40 min, `hidden=true`, `onlineBooking.enabled=false`, `NO_FEE`, pago online desactivado |
| CMS F1 | `phase1Duration=30`, `exposureDuration=30`, `phase2Duration=40`, `totalDuration=100`, `price=42` |
| CMS F2 | `clientHidden=true`, `price=0`, `onlinePayment=false` |

Consulta de slots para el 2026-12-12: F1 08:30–09:00 y F2 09:30–10:10; ambos `bookable=true`. El gap resultante es exactamente 30 minutos. Ambos slots devolvieron los mismos tres recursos: MARIAN MADRID, ALBA STAFF y ANDREA STAFF.

**Contrato de código verificado:** `bookingSaga.js` construye F1 con `phase1Duration`, calcula F2 desde `F1.end + exposureDuration` y valida el gap exacto. Crea F2 con `selectedPaymentOption=OFFLINE`; Cart V2 checkout se crea únicamente para F1. La suite offline dual verifica dos bookings nativos independientes, mismo recurso y F2 con importe cero. F2 permanece oculta y `onlineBooking.enabled=false`; la consulta interna devuelve `bookable=false` únicamente por `bookOnlineDisabled=true`, estado que el backend acepta solo para F2 interna.

**RT-BK-02: PRECHECK PASS / BOOKING NOT EXECUTED.** La incompatibilidad de duración queda corregida en Wix y la combinación F1-gap-F2 es bookable para la franja consultada. No se creó ninguna reserva ni se abrió checkout. Los gates Runtime generales siguen bloqueando escrituras.

## Pagos

- No se ha invocado ningún proveedor PSP, autorización/captura bancaria ni Wix Payments.
- La vía disponible para la prueba TPV es el registro de pagos manuales/offline, que representa una confirmación externa ya recibida; no es una pasarela simulada ni una transacción bancaria de sandbox.
- El runner `scripts/wix-published-site-tpv-e2e.mjs` declara que no invoca PSP externo y exige guards verificadas antes de escrituras.
- No se ha ejecutado el runner, abierto caja, creado pedido, registrado pago, devolución ni Cierre Z.

**RT-PAY: NOT EXECUTED.** Para la prueba solicitada debe mantenerse el medio de pago offline/manual con referencias `PRUEBA-...`; no se debe describir como prueba de pasarela.

## Identidad y privacidad

La identidad QA debe ser el miembro existente indicado por el propietario. El email y demás datos personales no se reproducen en este documento, código, commits, informes ni logs. La sesión debe ser privada y resolverse desde Wix Members; el backend debe obtener `memberId` y `contactId` desde el contexto autenticado, no aceptar identificadores enviados por el navegador.

No se ha consultado ni modificado el perfil del cliente en esta intervención.

## Resultado de ejecución

| Caso | Resultado |
|---|---|
| RT-01 — SHA desplegado | BLOCKED: Wix devuelve Draft; SHA desplegado no acreditado |
| RT-02 — sesión QA autenticada | NO COMPROBADO |
| RT-03 — perfil QA | NO COMPROBADO |
| RT-04/05 — aislamiento de notificaciones | BLOCKED para escrituras |
| RT-06 — disponibilidad simple | PRECHECK PASS; sin reserva |
| RT-07 — marcador | Contrato de marcador verificado en código; no se escribió |
| RT-BK-01 — reserva simple | NO EJECUTADA |
| RT-BK-02 — reserva dual | PRECHECK PASS; booking no ejecutado por gates Runtime generales |
| RT-PAY — TPV manual/offline | NO EJECUTADO |
| Automatizaciones/jobs/crons | No ejecutados |

### Evidencia y límites

- **[Verificado en código]** `bookingSaga.js`, `citasManager.web.js`, `qaRecordMarker.js`, política QA y runner TPV en el SHA de GitHub indicado.
- **[Verificado en Wix]** estado del sitio e inventario de automatizaciones (solo lectura); configuración nativa F1 actualizada mediante API; read-back de F1/F2, CMS y disponibilidad tras el cambio.
- **[No comprobado]** SHA desplegado, autenticación del miembro QA, creación de reservas, persistencia en `CitasF2`, ausencia total de notificaciones, TPV Runtime y read-back de operaciones.
- No se ejecutó ningún cron, job, automatización, checkout ni acción de publicación.
- No se creó ni modificó ningún registro en agenda, CMS, Orders, Payments o CRM.

## Decisión

**NO-GO para escrituras Runtime en esta sesión.** Continuar solo después de:

1. Sincronizar y acreditar el SHA que ejecuta Wix.
2. Verificar de forma controlada que los writers desplegados suprimen las notificaciones al participante y que no existe otro trigger que envíe mensajes a clientes.
3. La duración nativa F1 ya está alineada con `phase1Duration=30`; se ha validado por consulta de slots el gap de 30 min, F2 de 40 min y los mismos tres recursos. Mantener este contrato y no cambiar `exposureDuration` ni la visibilidad/pago de F2.
4. Confirmar la sesión privada del miembro QA y repetir la disponibilidad simple inmediatamente antes de crear la reserva.
5. Ejecutar pagos exclusivamente como registros manuales/offline sintéticos, sin invocar PSP.

No se requiere ni se debe activar ninguna automatización para completar estas pruebas.


## Actualización de verificación CI y contrato dual — 2026-12-11

### CI de la PR documental #1093

La consulta de GitHub Actions sobre el HEAD `f563a9218e344335353ce702e83374643bf68d8c` devuelve dos ejecuciones asociadas al evento `pull_request`:

- Backend offline quality gates — run [48775413387](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48775413387): **SUCCESS**. Los pasos de sintaxis de los runners, dependencias bloqueadas, verificación Node CommonJS, Layer 1, Layer 2, suite offline completa, tres verificadores SDK y ESLint terminaron SUCCESS. Los pasos `Audit dependencies` y `Upload npm audit report` aparecen **SKIPPED**; no se atribuye resultado de auditoría de dependencias a esta ejecución.
- Secret scanning — run [48775413372](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48775413372): **SUCCESS**. El escaneo Gitleaks de historial completo terminó SUCCESS.

La PR #1093 continúa abierta en Draft. Estas ejecuciones acreditan gates CI/offline de la rama; no acreditan despliegue Wix, sincronización de SHA ni Runtime.

### Corrección Wix aplicada y revalidación dual — 2026-12-11

La decisión funcional queda fijada: el servicio público F1 representa el servicio dual; el catálogo muestra la duración total (100 min), mientras Bookings reserva los tramos internos por separado: F1 30 min, gap libre de 30 min definido por `ServiciosCatalogo.exposureDuration`, F2 40 min. F2 permanece oculta en CMS y Wix Bookings, no se ofrece como reserva directa ni genera cobro.

**Cambio real en Wix:** `Update Service` sobre F1 con precondición de revisión `24` y duración `[100]`; actualización HTTP 200; revisión resultante `25`, `sessionDurations=[30]`. Sin cambios a precio, pagos, `hidden`, `onlineBooking` o recursos. Antes del cambio se consultaron reservas: 12 F1 y 4 F2; todas `CANCELED`, ninguna activa/futura.

**Read-back y disponibilidad tras la actualización:**

- F1: 30 min, visible, reserva online habilitada, precio 42 EUR.
- F2: 40 min, `hidden=true`, `onlineBooking.enabled=false`, `NO_FEE`, pago online desactivado; item CMS oculto, precio 0 y `onlinePayment=false`.
- CMS F1: `phase1Duration=30`, `exposureDuration=30`, `phase2Duration=40`, `totalDuration=100`, `price=42`.
- Slots consultados para 2026-12-12: F1 08:30–09:00 (`bookable=true`) y F2 09:30–10:10 (`bookable=false`, `bookOnlineDisabled=true`, resto de violaciones temporales `false`); gap exacto 30 min.
- Recursos comunes de ambos slots: MARIAN MADRID, ALBA STAFF y ANDREA STAFF.

**Contrato de código verificado:** `bookingSaga.js` construye F1 con `phase1Duration`, calcula F2 desde `F1.end + exposureDuration` y valida el gap exacto. Crea F2 con pago `OFFLINE`; el checkout Cart V2 se crea únicamente para F1. El test offline dual verifica dos bookings nativos separados, mismo recurso y F2 con importe cero. Esto no sustituye un E2E Runtime.

**Corrección adicional de F2:** el read-back nativo detectó `onlineBooking.enabled=true`, aunque F2 estaba oculta y sin pago online. El test dual y el contrato backend esperan F2 con reserva online desactivada. Se actualizó el servicio F2 con `Update Service`: revisión `17 → 18`, `onlineBooking.enabled=false`; se preservaron `hidden=true`, 40 min, `NO_FEE`, pago online false y recursos. Reconsulta de disponibilidad interna devuelve F2 con `bookable=false` y únicamente `bookOnlineDisabled=true`, que `_isUsableAvailabilitySlotForContext(..., true)` admite para fase interna; F1 sigue bookable. Ambos conservan los mismos tres recursos y el gap de 30 min.

**Resultado dual:** PRECHECK PASS para la franja consultada; F1 reservable por cliente, F2 no reservable online y disponible para el writer interno. Reserva no ejecutada. Los gates Runtime generales (SHA desplegado, notificaciones nativas y sesión QA) siguen bloqueando escrituras. No se creó agenda.
