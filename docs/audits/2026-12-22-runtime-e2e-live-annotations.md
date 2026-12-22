# Auditoría Runtime E2E — anotación LIVE controlada — 2026-12-22

## Resultado

**Runtime E2E: BLOCKED / PARTIAL.** Se creó una reserva demo real de Wix Bookings, se confirmó como no pagada y se solicitó una notificación nativa por email. No se demuestra la entrega efectiva del email. No se realizó cobro ni recordatorio SMS.

## Reserva sintética

- Escenario: servicio Barba Perfecta: Arreglo y Perfilado.
- Ventana: 2026-12-23 09:00–09:20, Europe/Madrid.
- Cliente de prueba: identidad confirmada en CRM por coincidencia exacta de email y teléfono; no replicar PII en este informe.
- Marcador QA: `QA-20261222-1H23GNN`.
- Read-back posterior de Wix Bookings confirmó el marcador en `additionalFields` (campo de notas nativo), con etiqueta de notas del formulario y tipo `SHORT_TEXT`; la anotación de agenda está persistida.
- Wix Bookings: `demo=true`, `status=CONFIRMED`, `paymentStatus=NOT_PAID`, `selectedPaymentOption=OFFLINE`. Wix define `demo` como test booking y especifica que Bookings lo maneja como cualquier otra reserva: [Create Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking). No es un sandbox de datos.
- La confirmación solicitó `notifyParticipants=true`, canal EMAIL; `sendSmsReminder=false`.
- El intento inicial de confirmación devolvió `INVALID_REVISION`; se leyó la revisión vigente y se confirmó con revisión 2. Wix devolvió revisión 3 y estado CONFIRMED.
- El intento de cancelación para liberar el hueco devolvió `BOOKING_POLICY_VIOLATION`; no se forzó `ignoreCancellationPolicy`. El hueco puede seguir ocupado y requiere gestión de la política desde Wix.

## Proyección y anotación

- Lectura de `CitasF2` por bookingId: cero registros; lectura de los últimos registros también devolvió cero.
- Lectura de `ControlOperativo`: no se observó marcador `WEBHOOK_EVENT` para la reserva; no se puede afirmar entrega o procesamiento del webhook.
- `QAE2ESimulaciones` se provisionó como colección NATIVE. Read-back confirmó los 11 campos, permisos de colección ADMIN y permisos por elemento PRIVILEGED.
- No se insertó anotación todavía: el writer backend está pendiente de PR, despliegue Wix y Runtime read-back.
- No se creó ni alteró contenido SharePoint. La resolución de sitio del conector M365 devolvió un Site ID distinto al configurado como canónico en el repositorio; no se escribió en esa ubicación.

## Restricciones preservadas

Sin cobros, sin SMS, sin TPV, sin ventas, sin cierres, sin escrituras fiscales, sin sincronización SharePoint ni Power Automate. La cancelación no se forzó ante la política de Wix.
