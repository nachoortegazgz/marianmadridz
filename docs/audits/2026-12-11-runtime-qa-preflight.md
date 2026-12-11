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


## Actualización de verificación CI y contrato dual — 2026-12-11

### CI de la PR documental #1093

La consulta de GitHub Actions sobre el HEAD `f563a9218e344335353ce702e83374643bf68d8c` devuelve dos ejecuciones asociadas al evento `pull_request`:

- Backend offline quality gates — run [48775413387](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48775413387): **SUCCESS**. Los pasos de sintaxis de los runners, dependencias bloqueadas, verificación Node CommonJS, Layer 1, Layer 2, suite offline completa, tres verificadores SDK y ESLint terminaron SUCCESS. Los pasos `Audit dependencies` y `Upload npm audit report` aparecen **SKIPPED**; no se atribuye resultado de auditoría de dependencias a esta ejecución.
- Secret scanning — run [48775413372](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48775413372): **SUCCESS**. El escaneo Gitleaks de historial completo terminó SUCCESS.

La PR #1093 continúa abierta en Draft. Estas ejecuciones acreditan gates CI/offline de la rama; no acreditan despliegue Wix, sincronización de SHA ni Runtime.

### Contrato temporal de la reserva dual

La lectura del código de `src/backend/booking/bookingSaga.js` en `main` confirma:

- El writer usa `serviceConfig.phase1Duration` para crear la fase F1 (zona de creación Bookings, alrededor de la línea 1805).
- Si el cliente no envía explícitamente F2, el writer calcula F2 desde el final de F1 + `exposureDuration`, y calcula su final con `phase2Duration` (líneas 1299–1315).
- `_validateDualGap` exige que el intervalo entre el final F1 y el inicio F2 coincida exactamente con `exposureDuration` (líneas 632–696 y 1318–1323).
- La configuración observada en Wix/CMS es F1 nativo 100 min, F1 de dominio 30 min, gap 30 min y F2 40 min. La suma de las fases activas y el gap es 100 min; sin embargo, Wix rechaza la consulta de F1 de 30 min porque el servicio nativo admite 100 min.

La discrepancia no se resuelve cambiando únicamente el número del writer: la duración nativa de Bookings gobierna la aceptación de slots. Tampoco se debe cambiar a ciegas el servicio público, porque su duración visible y el bloqueo de disponibilidad pueden tener un contrato distinto al de las fases internas. Antes de modificar Wix hay que decidir si el servicio público seguirá mostrando el proceso completo (100 min) mientras los writers reservan fases internas separadas (30 + 40), o si la ficha pública pasará a representar F1 (30 min) y la duración total se mostrará desde el frontend. La implementación elegida debe permitir F1 y F2 con el mismo recurso sin solapamiento, manteniendo el gap libre y sin doble cobro.

**Resultado dual actualizado: BLOCKED — decisión de modelado requerida; no se alteró servicio, código ni agenda.**

## Aclaración del propietario y contraste con API oficial — 2026-12-11

### Contrato funcional confirmado

La aclaración expresa del propietario fija el contrato de la reserva dual:

- F1 es la fase visible que el cliente selecciona y reserva desde el flujo público.
- F2 es un servicio oculto: no debe aparecer como opción reservable online ni poder reservarse directamente por el cliente.
- Al procesar F1, el backend crea F2 como parte de la misma operación lógica, vinculada al mismo profesional/recurso.
- El campo de F1 que define el intervalo entre ambas fases es `ServiciosCatalogo.exposureDuration` (en el CMS/código actual; no `exposureDuracion`).
- La duración de F2 procede de `phase2Duration` configurada en F1; `linkedPhases` identifica el servicio nativo F2.
- El checkout cobra únicamente F1. F2 se crea sin coste (`noFee: true`) y no genera un segundo cargo.
- La duración total de la experiencia se calcula como `phase1Duration + exposureDuration + phase2Duration`; el gap no es una reserva ni un cargo.

### Contraste con Wix Bookings V2

La documentación oficial de Wix para [Create Multi Service Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-multi-service-booking) declara que las reservas incluidas deben ser secuenciales y **sin gaps entre citas**. Por tanto, ese endpoint no implementa el contrato Marian Madrid cuando `exposureDuration > 0`; no debe sustituirse la saga actual por una multi-service booking como atajo.

La API oficial indica también que el precio del paquete es la suma de los servicios incluidos y que el checkout se realiza usando los IDs de las reservas individuales. No ofrece, en el contrato documentado consultado, una excepción para omitir el precio de F2 mientras se mantiene un gap. El modelo actual de dos reservas coordinadas por backend sigue siendo el candidato coherente con el gap y el cobro solo de F1, sujeto a resolver la duración nativa.

### Corrección del diagnóstico anterior

Se descarta la alternativa documental que planteaba convertir F1 en una única reserva nativa de 100 minutos. Esa reserva abarcaría también el intervalo de espera y el periodo de F2, por lo que no representa el contrato de dos fases con gap libre y puede interferir con la segunda reserva del mismo recurso.

Permanece el conflicto técnico comprobado: el servicio nativo F1 exige 100 minutos, mientras el writer solicita 30 minutos para F1; F2 requiere 40 minutos y se inicia exactamente 30 minutos después del final F1. No se debe cambiar solo el writer a 100 ni cambiar la duración nativa sin verificar el recorrido público y la disponibilidad del recurso.

**Corrección aplicada a la auditoría:** el modelo multi-service de Wix queda descartado para este caso con gap; la solución debe conservar dos bookings nativos coordinados, F1 facturable y F2 gratuita, sin hacer F2 visible ni reservable por el cliente.

**Código/configuración no modificados en esta actualización documental.** No se ha ejecutado ninguna reserva ni escritura Wix. El bloqueo Runtime permanece vigente.
