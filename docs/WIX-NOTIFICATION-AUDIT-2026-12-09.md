# Auditoría Wix de automatizaciones y notificaciones

**Fecha de consulta:** 2026-12-09.  
**Sitio:** Marian Madrid Peluquería y Estética.  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`.  
**Tipo de consulta:** solo lectura. No se modificaron automatizaciones, notificaciones, CMS ni publicación.

## 1. Resultado de Wix Automations

Consultas oficiales ejecutadas sobre el sitio mediante `Query Automations` y `Query Automations With Drafts`, con paginación completa:

| Consulta | Resultado |
|---|---:|
| Automatizaciones publicadas | 161 |
| Automatizaciones activas | 9 |
| Filas devueltas por Query With Drafts | 168 |
| Mapeos de borrador sobre automatizaciones existentes | 1 |

La única automatización activa identificada cuyo trigger pertenece a Bookings es:

- **Nombre:** `Send SMS to clients when there's a change to their course`.
- **Trigger:** `wix_bookings-course_sessions_updated`.
- **Acción:** `wix-sms-send-message`.
- **Estado:** `ACTIVE`.

Ese trigger corresponde a cambios de sesiones de cursos, no a la creación/cancelación/reprogramación de citas individuales de peluquería. No obstante, demuestra que hay un canal de mensajería activo en Bookings; no se considera prueba de silencio global.

Las automatizaciones de cliente relacionadas con reservas individuales, cancelaciones, reprogramaciones, confirmaciones, recordatorios y confirmación de pedidos que aparecieron en la consulta estaban en estado `INACTIVE`. No se detectó una automatización publicada activa para esos triggers en la consulta realizada.

## 2. Borrador pendiente de revisión

`Query Automations With Drafts` devolvió un mapeo de borrador asociado a la automatización:

- **Automatización original:** `Send clients an email confirmation when they book`.
- **Estado de la automatización original:** `INACTIVE`.
- **Borrador:** existe una referencia de borrador; su configuración, acciones y estado no quedaron expuestos por la consulta de listado.

No se ha abierto ni modificado el borrador. Debe revisarse manualmente en el editor de Wix Automations antes de ejecutar reservas. No se debe inferir que el borrador está inactivo ni que no contiene acciones de comunicación.

## 3. Supresión implementada en los writers

Según los schemas SDK oficiales de Wix Bookings V2:

| Writer | Supresión incorporada |
|---|---|
| `createBooking` | `participantNotification.notifyParticipants=false` y `sendSmsReminder=false` |
| `cancelBooking` | `participantNotification.notifyParticipants=false` |
| `rescheduleBooking` | `participantNotification.notifyParticipants=false` |
| `confirmOrDeclineBooking` | El schema SDK consultado solo expone `paymentStatus`; no ofrece override de notificación en sus opciones |

No se ha sustituido `confirmOrDeclineBooking` por `confirmBooking`: el segundo writer tiene una semántica distinta respecto a la validación de disponibilidad y no sería una sustitución equivalente.

La ruta de confirmación, las notificaciones nativas de Bookings y el borrador de automatización siguen pendientes de verificación. Por tanto, las pruebas Runtime de reservas continúan bloqueadas.

## 4. Estado de Wix y entornos

La consulta de contexto del sitio devolvió estado `Draft` el 2026-12-09.

- Preview del Editor: ruta comunicada por el propietario `https://www.marianmadrid.es/tpv?rc=test-site`; utiliza Sandbox.
- Sitio publicado: `https://www.marianmadrid.es/tpv`; utiliza Online.
- No se ha acreditado que el código de GitHub esté sincronizado con Wix ni qué SHA está guardado/publicado.
- No ejecutar el perfil Published/Online hasta verificar que el sitio esté efectivamente Published y que el SHA desplegado corresponda al commit bajo prueba.

## 5. Decisión operativa

**Permitido ahora:** CI/offline y preflight Playwright autenticado en modo `read-only` sobre Preview/Sandbox, sin escrituras de negocio.

**Bloqueado:** ventas/caja con persistencia Runtime, reservas simples/duales, cancelaciones y reprogramaciones hasta revisar el borrador, notificaciones nativas y la ruta de confirmación.

**No se ha hecho:** desactivar automatizaciones, editar configuración de Wix, crear reservas, abrir caja, registrar ventas, enviar emails/SMS/WhatsApp, realizar cargos ni publicar el sitio.

## 6. Fuentes oficiales

- [Wix Bookings V2 — Create Booking (SDK)](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking?apiView=SDK)
- [Wix Bookings V2 — Confirm or Decline Booking (SDK)](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/confirm-or-decline-booking?apiView=SDK)
- [Wix Bookings V2 — Cancel Booking (SDK)](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/cancel-booking?apiView=SDK)
- [Wix Bookings V2 — Reschedule Booking (SDK)](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/reschedule-booking?apiView=SDK)
- [Wix Automations — Query Automations](https://dev.wix.com/docs/api-reference/business-management/automations/automations/automations-v2/query-automations)
- [Wix Automations — Query Automations With Drafts](https://dev.wix.com/docs/api-reference/business-management/automations/automations/automations-v2/query-automations-with-drafts)
