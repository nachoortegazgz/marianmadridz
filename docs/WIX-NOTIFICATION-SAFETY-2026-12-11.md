# Seguridad de notificaciones nativas — Wix Bookings

Fecha: 2026-12-11

## Objetivo

Evitar que los writers Velo disparen notificaciones nativas al cliente durante operaciones coordinadas de reservas duales, compensación y reprogramación. Los mensajes de negocio propios deben gestionarse mediante un flujo independiente y auditable.

## Cambios de código

- `bookingSaga.js::_createBookingElevated()`: fuerza `participantNotification.notifyParticipants=false` y `sendSmsReminder=false`, también cuando el llamador no proporciona opciones.
- `bookingSaga.js::_compensateCreatedBookings()`: la cancelación compensatoria pasa `participantNotification.notifyParticipants=false`.
- `citasManager.web.js::_rescheduleBookingNative()`: pasa `participantNotification.notifyParticipants=false` y `sendSmsReminder=false`.

## Contrato oficial Wix

- [Create Booking — Wix Bookings Writer V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking): documenta `participantNotification.notifyParticipants` y `sendSmsReminder`; el recordatorio SMS puede enviarse 24 horas antes.
- [Cancel Booking — Wix Bookings Writer V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/booking-object): permite configurar `participantNotification.notifyParticipants`.
- [Reschedule Booking — Wix Bookings Writer V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/reschedule-booking): expone controles de notificación del cliente y recordatorio SMS.

## Límites

- Estos parámetros controlan las notificaciones al participante documentadas por Wix; no demuestran que se supriman todas las notificaciones internas de Wix a propietarios/colaboradores.
- No se ha acreditado la supresión de notificaciones en `ConfirmOrDeclineBooking` ni en otros eventos nativos no cubiertos por estos writers.
- No se ha ejecutado Wix Runtime/Preview. La eficacia real y el comportamiento de automatizaciones conectadas requieren una prueba aislada y read-back.
- No se deshabilitan notificaciones desde la configuración global de Wix ni se cambian automatizaciones de la cuenta.

## Verificación

Las pruebas offline verifican que los writers pasan los flags explícitos. No son una prueba de entrega/supresión real en Wix.
