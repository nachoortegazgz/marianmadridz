# Confirmación sin contexto de lightbox y renderizado dual seguro — MVP-16 / T-27-T-28

**Corte:** 2026-12-13
**Estado:** fallback de página y DOM dual integrados por PRs separados; pendiente retorno Cart V2 real y Runtime.

## 1. Recuperación por query

ConfirmacionReserva.q5vps.js dependía exclusivamente de lightbox.getContext(). Fuera de una apertura como lightbox, la lectura podía fallar o devolver contexto vacío y la página terminaba mostrando error aunque la URL contuviera un identificador de reserva.

Corrección integrada en la rama:
- _resolveConfirmationContext() intenta primero lightbox.getContext().
- Si no hay bookingId en contexto, consulta `location.query()` de `@wix/site-location` y recupera `bookingId` o `displayToken`.
- Los errores de ambos proveedores se registran; no se convierten en reserva válida ni se leen datos de reserva directamente desde el cliente.
- Con los parámetros de retorno, la página llama a `getConfirmedBookingForDisplay({ bookingId, displayToken })`.

## 2. Autorización del WebMethod

getConfirmedBookingForDisplay está expuesto como Permissions.Anyone para soportar también el token de visualización, pero no entrega datos por conocer un bookingId:
- Si recibe displayToken, lo valida y consume.
- Si no recibe token, exige visitante autenticado y compara su memberId con contactDetails.memberId/memberId de la reserva.
- Solo devuelve registros confirmados y un DTO limitado a bookingId, bookingStatus, slotStart y totalAmount.
- Reserva inexistente, ajena o no confirmada devuelve NOT_AVAILABLE.

La ruta de query no crea un token ni omite ownership; admite un displayToken ya emitido, de un solo uso, y no expone pairing/staff/payment metadata.

## 3. Renderizado dual existente

En main, #html2.txt ya reemplaza txtDualInfo.innerHTML por createTextNode/createElement/textContent y replaceChildren(). Los valores dinámicos hora/horaF2 se agregan como texto, no se interpretan como HTML. Esta rama añade una prueba de contrato para impedir regresión.

## 4. Pruebas añadidas

- Contrato de página: lightbox.getContext() protegido, fallback location.query(), y llamada al WebMethod con bookingId.
- Contrato HTML: no existe asignación txtDualInfo.innerHTML; fases y nota se crean como nodos y se asignan mediante textContent.
- Los scripts inline del widget continúan cubiertos por el parser de htmlComponents.source-contract.test.mjs.

## 5. Límites y decisiones

- **[Verificado en código de rama]** El fallback lee bookingId de la query y usa el WebMethod con validación server-side de identidad/ownership.
- **[Verificado en código main]** El renderizado dual ya usa nodos DOM y textContent; no se modifica de nuevo.
- **[Verificado en documentación oficial]** @wix/site-location expone await location.query() y devuelve el objeto de parámetros: https://dev.wix.com/docs/sdk/frontend-modules/location/url.
- **[No comprobado]** No está demostrado que la URL de retorno Cart V2 incluya bookingId; el checkout builder actual obtiene checkoutUrl sin configurar aquí un success URL propio. No se altera ni se añade query a una URL de checkout firmada.
- **[No comprobado]** Sesión MEMBER persistente después de checkout, flujo anónimo/displayToken, visualización dual completa desde DTO mínimo y retorno real en sitio publicado.
- **[Runtime]** No se ha ejecutado un retorno Cart V2 en sitio publicado; las pruebas offline no demuestran la redirección real, persistencia de sesión MEMBER ni respuesta del WebMethod en el flujo de checkout.
- **Resultado MVP-16:** fallback de cliente implementado en rama; renderizado dual seguro ya está en main; aceptación de retorno real queda **PARCIAL** hasta confirmar origen de bookingId y autenticación Runtime.