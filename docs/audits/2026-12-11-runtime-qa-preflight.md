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

## Bookings dual — discrepancia bloqueante

La consulta nativa de Bookings y la colección CMS `ServiciosCatalogo` muestran:

| Contrato | Valor |
|---|---|
| Servicio dual F1 | `0f7da27a-402e-47ce-9ae1-42881656575d` |
| Duración nativa Bookings F1 | 100 minutos |
| `ServiciosCatalogo.phase1Duration` | 30 minutos |
| `ServiciosCatalogo.exposureDuration` | 30 minutos |
| Servicio F2 oculto | `7f9b42e0-53d9-4d45-a2c9-ee1ac219d833` |
| Duración nativa Bookings F2 | 40 minutos |
| `ServiciosCatalogo.phase2Duration` | 40 minutos |

La llamada de disponibilidad para F1 con 30 minutos fue rechazada por Wix con HTTP 400:

`INVALID_DURATION_PROVIDED` — provided duration: 30; service durations: [100].

La consulta de F1 con su duración nativa de 100 minutos y la de F2 con 40 minutos devolvieron `bookable=true` y los mismos tres recursos disponibles.

El código `bookingSaga.js` construye F1 con `serviceConfig.phase1Duration` (30 minutos). Por tanto, el writer y la configuración nativa de Bookings no comparten actualmente el mismo contrato de duración.

No se debe cambiar automáticamente la duración nativa a 30 minutos ni cambiar el writer a 100 minutos: ambas opciones alteran el bloqueo de agenda y pueden afectar la reserva simultánea de F2, el gap y la disponibilidad del profesional. Hace falta definir y validar el modelo de ocupación de recursos para F1 + gap + F2 antes de cambiar configuración o código.

**RT-BK-02: BLOCKED.** No se intentó crear F1 ni F2.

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
| RT-BK-02 — reserva dual | BLOCKED por duración F1 |
| RT-PAY — TPV manual/offline | NO EJECUTADO |
| Automatizaciones/jobs/crons | No ejecutados |

### Evidencia y límites

- **[Verificado en código]** `bookingSaga.js`, `citasManager.web.js`, `qaRecordMarker.js`, política QA y runner TPV en el SHA de GitHub indicado.
- **[Verificado en Wix, solo lectura]** estado del sitio, inventario de automatizaciones, servicios nativos, configuración CMS y disponibilidad.
- **[No comprobado]** SHA desplegado, autenticación del miembro QA, creación de reservas, persistencia en `CitasF2`, ausencia total de notificaciones, TPV Runtime y read-back de operaciones.
- No se ejecutó ningún cron, job, automatización, checkout ni acción de publicación.
- No se creó ni modificó ningún registro en agenda, CMS, Orders, Payments o CRM.

## Decisión

**NO-GO para escrituras Runtime en esta sesión.** Continuar solo después de:

1. Sincronizar y acreditar el SHA que ejecuta Wix.
2. Verificar de forma controlada que los writers desplegados suprimen las notificaciones al participante y que no existe otro trigger que envíe mensajes a clientes.
3. Resolver el contrato de duración nativa F1 (100) frente a F1 de dominio (30), gap (30) y F2 (40), sin alterar la disponibilidad ni permitir solapamientos indebidos.
4. Confirmar la sesión privada del miembro QA y repetir la disponibilidad simple inmediatamente antes de crear la reserva.
5. Ejecutar pagos exclusivamente como registros manuales/offline sintéticos, sin invocar PSP.

No se requiere ni se debe activar ninguna automatización para completar estas pruebas.
