# Fase 2 — Auditoría del flujo de reserva online

Fecha: 2026-12-06  
Repositorio: `nachoortegazgz/marianmadridz`  
Rama: `fix/phase2-online-booking-flow-audit-2026-12-06`  
PR: [#967 — Audit and harden end-to-end online booking widgets](https://github.com/nachoortegazgz/marianmadridz/pull/967)

## 1. Alcance y criterio de evidencia

Auditoría estática y pruebas automatizadas offline del recorrido:

1. Página de servicio y carga del servicio desde catálogo.
2. Resolución de parámetros de navegación y construcción de URL canónica.
3. Handshake entre Wix Velo y el iframe HTML del servicio.
4. Selección de complementos y coherencia de precio/payload.
5. Handshake del calendario, contexto de servicio y disponibilidad.
6. Selección de franja simple o pareja dual F1/gap/F2.
7. Envío de solicitud, correlación de respuesta y prevención de reintento inseguro.
8. Presentación de confirmación y estados de error.

**Límite:** no se ejecutó Wix Preview ni una sesión autenticada contra el sitio publicado. No se crearon, cancelaron ni modificaron reservas reales. Los resultados PASS de este informe son Capa 0/offline, no aceptación Runtime.

## 2. Hallazgos y cambios

### 2.1 Resolución del servicio y navegación canónica

Archivo: `src/pages/Pagina de servicio 2.xnfr4.js`

- Símbolo: `resolveServiceLookup()`, alrededor de la línea 323.
- Causa: la lectura de `location.url` estaba condicionada a que `location.query()` no contuviera ni `serviceId` ni `slug`. En Preview, un slug de ruta podía ocultar el `serviceId` y el slug explícitos de la URL canónica.
- Corrección: utiliza `mergeLocationQuery(query, location.url)`. Los parámetros explícitos de la URL prevalecen para `serviceId`, `slug`, `addOnIds` y `referral`.
- Cobertura: `SERVICE-ROUTE-05` comprueba funcionalmente la precedencia con un GUID y un slug de Preview.

Resultado: [Verificado en código] y [Ejecutado en Capa 0].

### 2.2 Handshake del widget de servicio

Archivos:
- `src/pages/Pagina de servicio 2.xnfr4.js`, líneas aproximadas 691–697.
- `#htmlWidgetCustomService.txt`, líneas aproximadas 166, 531 y 649.
- `src/public/widgetBridge.js` (contrato compartido, sin cambio en esta intervención).

Causa:
- El controlador permitía `allowOpaqueOrigin: true` y no exigía nonce.
- El iframe validaba origen, pero no vinculaba el mensaje entrante a `event.source === window.parent` ni a un nonce criptográfico de sesión.
- Las respuestas MM_BOOK no quedaban correlacionadas con el identificador de la solicitud activa.

Corrección:
- Transporte Wix HtmlComponent.
- `requireNonce: true` y `requireBridgeId: true`.
- Nonce aleatorio de 256 bits generado con `crypto.getRandomValues`; fallo cerrado si no existe.
- El controlador devuelve en MM_CONTEXT el nonce recibido en MM_READY.
- El iframe comprueba ventana padre, HTTPS, origen exacto del padre y nonce.
- Las solicitudes MM_BOOK incluyen nonce y bridgeId; las respuestas deben coincidir con bridgeId y messageId activos.
- Se elimina `allowOpaqueOrigin: true`.

Prueba runtime offline de bridge: rechaza BOOK sin nonce, acepta el nonce correcto y lo devuelve en la respuesta.

Resultado: [Verificado en código] y [Ejecutado en Capa 0]. La validación en Wix real sigue pendiente.

### 2.3 Complementos y coherencia del precio

Archivo: `#htmlWidgetCustomService.txt`, alrededor de la línea 372.

Causa: el widget podía permitir seleccionar más complementos que el máximo enviado en el payload. El precio visible podía incluir complementos que no se transmitían al calendario.

Corrección: bloquea la selección que exceda `CONFIG.MAX_ADDONS`, revierte el checkbox y conserva el conjunto seleccionado y el precio en coherencia con el payload.

Resultado: [Verificado en código] y [Ejecutado en Capa 0].

### 2.4 Disponibilidad dual y presentación de F1/gap/F2

Archivo: `#html1.txt`, líneas aproximadas 155 y 244.

Causa: el DTO dual incluía `slotF2`, pero la interfaz mostraba solo la hora de Fase 1. El cliente no podía distinguir visualmente las parejas que compartían inicio F1 pero diferían en F2.

Corrección:
- Muestra la hora de Fase 1 y la hora de Fase 2 en cada opción dual.
- Calcula y muestra la espera entre el fin de F1 y el inicio de F2 cuando el DTO permite calcularla.
- El resumen de reserva presenta las dos horas y el gap.
- Añade `aria-label` y `aria-pressed` a las opciones.

El payload conserva ambas fases; no se altera el algoritmo de disponibilidad, la selección de staff ni la validación del gap en backend.

Resultado: [Verificado en código] y [Ejecutado en Capa 0].

### 2.5 Envío y correlación de solicitudes de reserva

Archivo: `#html1.txt`, líneas aproximadas 83 y 294–365.

Causa: `confirmBooking()` no comprobaba el resultado de `post()`. Si el mensaje no podía salir del iframe, la interfaz seguía en procesamiento y acababa mostrando un resultado incierto aunque no se hubiera enviado la solicitud. Además, la respuesta BOOK no se correlacionaba con el messageId de la solicitud activa.

Corrección:
- Genera y conserva `activeBookingMessageId`.
- Si `post()` falla, restaura `processing`, limpia el estado visual y permite un nuevo intento seguro.
- Ignora respuestas BOOK con messageId distinto.
- Mantiene el bloqueo cuando el resultado es realmente incierto o llega tarde; no habilita reintentos ciegos.

Resultado: [Verificado en código] y [Ejecutado en Capa 0].

### 2.6 Fallo de navegación después del ACK MM_BOOK

Archivo: `#htmlWidgetCustomService.txt`, bloque de respuesta MM_BOOK.

Causa: el controlador envía ACK SUCCESS antes de `location.to()` para no perder la confirmación al navegar. Si `location.to()` rechazaba después, el controlador enviaba ERROR con el mismo messageId, pero el iframe ya había borrado la correlación al recibir SUCCESS; por tanto ignoraba el ERROR y mantenía el botón bloqueado.

Corrección: el iframe conserva `activeBookMessageId` tras SUCCESS y solo lo borra al recibir una respuesta no exitosa. Así puede procesar el ERROR tardío y restaurar el botón sin duplicar una reserva. El widget de servicio solo inicia la navegación; la creación de la reserva sigue ocurriendo en el calendario.

Resultado: [Verificado en código]. La aserción de contrato se ejecuta en Capa 0.

## 3. Contratos y módulos preservados

No se modificaron:
- `src/backend/reservas.web.js`
- `src/backend/citasManager.web.js`
- `src/backend/booking/bookingSaga.js`
- `src/backend/booking/bookingCore.js`
- Writers Bookings V2.
- Locks, idempotencia, compensación y reconciliación.
- Persistencia `CitasF2`.
- Asociación Cart V2/checkout y métodos de pago.
- Permisos `Permissions.SiteMember` ni la autenticación de miembros.

La reserva simple y la dual continúan usando el contrato backend existente `processDualBooking`, con `slotF2: null` para reserva simple y ambas fases para reserva dual. No se introdujo una segunda implementación de negocio en frontend.

## 4. Pruebas offline — evidencia literal de GitHub Actions

Código de producción final: `63a9ea54e642dc38518748c8e4e230a8d7c895ba` (incluye los parches previos de esta rama). Último commit de contratos offline: `3ff67418f04ee5ae08da6f933060529bbffcf35b`. HEAD completo verificado por Actions: `3d46b162a8d37c3918bbd2fd40e9ae8a31c7c559`.

Workflow: [Backend quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47601560404)

Salida literal:
- `LAYER 1 TOTAL: suites=40 pass=527 fail=0 failedSuites=0`
- `LAYER 2 TOTAL: suites=18 pass=291 fail=0 failedSuites=0`
- `TOTAL: suites=118 pass=1072 fail=0 failedSuites=0`

Suites relevantes:
- `htmlComponents.source-contract.test.mjs`: 30/30 PASS.
- `servicePage.bookingRoute.contract.test.mjs`: 6/6 PASS.
- `widget.handshake.contract.test.mjs`: 14/14 PASS, incluyendo ejecución funcional offline de nonce 256-bit y cálculo del gap dual.

Otros controles:
- Wix eCommerce Cart V2 SDK: SUCCESS.
- Wix eCommerce Transactions SDK: SUCCESS.
- Wix TPV SDK: SUCCESS.
- ESLint: SUCCESS.
- Gitleaks full-history scan: SUCCESS — no leaks found.
- TPV workflow static contract (sin credenciales Wix): SUCCESS.

La primera ejecución de esta rama detectó dos aserciones heredadas que describían el comportamiento anterior de la interfaz dual y del bridge. Se actualizaron para comprobar el nuevo contrato. Después se añadieron pruebas funcionales offline para el generador de nonce y el cálculo de la espera F1/F2. La ejecución final completa terminó con 1.072 tests y cero fallos.

Referencias:
- [Backend quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47600915178)
- [Gitleaks](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47601560454)
- [TPV static contract](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47601560365)

## 5. Runtime pendiente — no declarar aceptación final

No se han ejecutado:
- Wix Preview con sesión autenticada.
- Dominio publicado con sesión autenticada.
- Navegación real desde el widget de servicio al calendario.
- Reserva simple real con read-back Bookings V2 y CitasF2.
- Reserva dual real F1/gap/F2 con read-back de las dos reservas.
- Pago online/checkout real.
- Cancelación y reprogramación real.
- Eventos backend y reconciliación de estados en Wix Runtime.
- Pruebas reales de interacción y renderizado responsive en navegador.

Estos puntos quedan expresamente fuera del PASS offline.

## 6. Estado de entrega

- PR #967 abierta, en draft, sin merge.
- No se ha desplegado el código a Wix.
- No se han ejecutado escrituras en CMS ni Bookings.
- Capa 0: SUCCESS.
- Wix Runtime: NO EJECUTADO.
- Aceptación productiva: NO ACREDITADA.

El código que supera Capa 0 está identificado por el SHA indicado. Cualquier commit documental posterior no modifica ese código probado.
