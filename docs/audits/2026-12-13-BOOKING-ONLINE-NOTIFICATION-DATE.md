# Reservas ONLINE, notificaciones y dateYmd — MVP-17 / T-29-T-30-T-31-T-33

**Corte:** 2026-12-13
**Estado:** implementación en rama; pendiente CI y Runtime.

## 1. Contrato dateYmd

bookingCore deriva dateYmd desde slotStart en Europe/Madrid. Antes aceptaba un dateYmd de entrada discrepante y lo sobrescribía silenciosamente. Ahora, si el caller proporciona dateYmd, debe ser una cadena YYYY-MM-DD y coincidir exactamente con la fecha local derivada; si no, se devuelve INVALID_DATES antes de persistir.

Prueba BCORE-PER-07 cubre un slot que empieza a las 23:30Z y cae en el día siguiente de Madrid, rechaza la fecha UTC anterior y acepta la fecha local correcta.

## 2. Notificaciones

El contrato oficial de [Confirm or Decline Booking — Wix Bookings Writer V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/confirm-or-decline-booking) documenta `participantNotification` y `sendSmsReminder`. Wix reserva este método para flujos custom checkout; el caso ONLINE con Wix eCommerce checkout no lo invoca.

- BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED permanece false en internalConfig.
- La creación de booking mantiene el gate de release, la condición de fecha productiva y la restricción F1; F2 no envía notificación.
- La confirmación presencial mediante confirmOrDeclineBooking pasa explícitamente participantNotification.notifyParticipants=false y sendSmsReminder=false, evitando depender de defaults del SDK o duplicar el aviso de creación.
- Las pruebas simple/dual verifican la bandera y el silenciamiento de la confirmación.
- El caso ONLINE no llama confirmOrDeclineBooking; Wix eCommerce Cart V2 controla la transición de estado de pago.

## 3. Caso ONLINE

QA-ONLINE-BOOKING-01 ejecuta executeBookingSaga con canal ONLINE, mock de Cart V2 y booking de una fase. Verifica createCart → calculateCart → getCheckoutUrl, URL HTTPS, una reserva nativa, ausencia de confirmOrDeclineBooking y paymentStatus distinto de PAID.

El mock es solo una prueba offline de contrato. No simula un Runtime Wix ni una transacción bancaria.

## 4. E2E read-only

El runner read-only mantiene el aborto de POST a /bookings-service/v2/bookings y añade un guard de captura para mensajes MM_BOOK del HTML Component. El guard ejecuta antes de scripts de la página, llama stopImmediatePropagation y bloquea el handler Velo que invoca la creación por WebMethod. Cualquier intento se cuenta en bookingWebModuleSubmitMessagesBlocked y hace fallar el caso; el valor aceptado es cero.

El guard de MM_BOOK es complementario al bloqueo de POST nativo. No pretende interceptar todos los WebMethods: el runner solo navega calendario y lee disponibilidad, no invoca otras mutaciones.

## 5. Limpieza y límites

- Los contextos Playwright se cierran en finally y el workflow autenticado elimina el storage state privado tras la ejecución.
- Las reservas sintéticas del workflow sandbox-write se retienen para inspección manual. No se cancela automáticamente hasta verificar la supresión de notificaciones en cancelación y automatizaciones nativas.
- La ruta read-only no crea reservas. El flujo sandbox-write sigue siendo manual y requiere las dos attestations existentes.
- No se ha ejecutado Runtime, no se ha verificado routing email/SMS de Wix y no se ha hecho cleanup de reservas en el tenant.

## 6. Resultado

- **[Verificado en código de rama]** dateYmd discrepante rechazado; confirmación presencial silenciada; caso ONLINE offline; guard MM_BOOK y aborto POST en E2E read-only.
- **[No comprobado]** CI, ejecución Playwright en Preview, entrega/supresión real de notificaciones, cancelación automática segura y read-back CMS/Bookings.
- **Estado MVP-17:** PARCIAL hasta CI + Runtime read-only + aceptación independiente del workflow sandbox-write.