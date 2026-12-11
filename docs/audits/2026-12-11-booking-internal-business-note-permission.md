# Incidencia de reservas — permiso internalBusinessNote — 2026-12-11

## Evidencia de Runtime aportada

El Writer de Wix Bookings V2 rechazó la creación con:

`UNAUTHORIZED_OPERATION`  
`Missing required permission BOOKINGS.BOOKING_EDIT_INTERNAL_BUSINESS_NOTE to edit internalBusinessNote`

El error se produjo en el paso `CreateBookings`; `executeBookingSaga` devolvió después `BOOKING_CREATION_FAILED`. El log declara `resultUncertain: false`, por lo que la operación concreta no se clasificó como timeout/resultado incierto.

## Causa raíz [Verificado en código]

En `src/backend/booking/bookingSaga.js`, `executeBookingSaga()`:
- La nota se normaliza en `appointmentNote`.
- Se persiste en la proyección `CitasF2.meta.appointmentNote` y en los metadatos de la operación. No se añade al campo superior de CitasF2.
- Antes del parche, también se copiaba al campo nativo `internalBusinessNote` de `bookingBodyF1` y `bookingBodyF2`.
- Es esa propiedad nativa la que dispara la autorización que Wix deniega.

La función `auth.elevate(bookings.createBooking)` no evitó este control de permiso en el Runtime observado. No se debe asumir que elevación sustituye cualquier permiso de campo.

## Corrección propuesta en esta rama

- Eliminar la asignación de `internalBusinessNote` de ambos cuerpos nativos de creación.
- Mantener `appointmentNote` en `CitasF2.meta.appointmentNote` y en los metadatos de la operación.
- No ampliar scopes, no cambiar roles, no conceder permisos adicionales ni degradar seguridad.
- Añadir contrato estático y pruebas offline simple/dual que exijan que el campo nativo esté ausente y la nota siga persistida en CMS.

**Impacto funcional:** la reserva ya no solicita el permiso de edición de nota interna a Wix. La nota continúa disponible en `CitasF2.meta.appointmentNote`; no se mostrará automáticamente como nota interna en el panel nativo de Wix Bookings. Si esa visualización nativa es un requisito operativo, deberá tratarse como una integración separada con autorización explícita y prueba propia.

## Referencia oficial Wix

- [Create Booking — Bookings Writer V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking): documentación de la operación, permisos y uso intencional de elevated permissions.
- [Permissions](https://dev.wix.com/docs/overview/auth-permissions/permissions): Wix valida cada operación contra los permisos del caller.

## Verificación

- [Verificado en código] Localización de las dos asignaciones F1/F2 y de la persistencia CMS.
- [No comprobado todavía] CI de esta rama hasta completar el workflow de PR.
- [No comprobado todavía] Wix Preview Runtime posterior al parche.
- No se ejecutó una reserva real, no se escribieron datos CMS en Wix y no se cambió la configuración de permisos.
