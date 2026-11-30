# Hito 2 — readiness reservas y pagos nativos

**Fecha de auditoría:** 29-11-2026  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama base:** `main`  
**Hito 1:** sigue parcial; Hito 2 se ejecuta en paralelo solo en tareas independientes.  
**Entorno Wix:** la evidencia de reservas/pagos procede de auditorías read-only fechadas 21–23-11-2026 y de código versionado. No se ha repetido una lectura live en esta intervención.

## 1. Alcance y dependencias del Hito 2

Según el plan de ejecución de 23-11-2026, Hito 2 incluye:
- #523 — reconciliar las proyecciones `CitasF2` con cancelaciones nativas Bookings V2.
- #522 — coherencia de los canales de pago entre `ServiciosCatalogo` y Bookings Services V2.
- #188 — E2E autenticado de Mis reservas, Mis pedidos y reservas duales, condicionado a corregir/verificar las divergencias anteriores.

## 2. Trabajo independiente completado en esta pasada

### H2-STATIC-523 — Auditoría estática del flujo de cancelación

**Estado:** auditoría estática completada.

**[Verificado en código]**
- `src/backend/events.js` exporta `wixBookingsV2_onBookingCanceled` y su handler interno `_handleWixBookingsV2_onBookingCanceled`.
- El handler normaliza el evento Bookings V2, comprueba idempotencia, lee la proyección `CitasF2`, calcula el estado de cancelación dual, actualiza el estado de la proyección y persiste el marcador `BOOKING_CANCELED` después de la actualización.
- El replay no se descarta silenciosamente: vuelve a reconciliar la proyección.
- Si falta la proyección o falla la lectura, el handler propaga error y no marca el evento como procesado.
- La suite `src/backend/tests/events.booking-canceled.integrity.test.mjs` cubre: persistencia antes del marker, ausencia de proyección, fallo de lectura, replay, cancelación parcial de pareja dual sin reembolso y resolución al cancelar la segunda fase.

**Decisión:** no añadir otro writer ni modificar el handler por duplicidad. El código y los tests offline ya contienen el flujo esencial. La ausencia histórica de markers y las seis divergencias no se pueden reparar con análisis estático.

**Pendiente Runtime:** acreditar que el handler está registrado/sincronizado en Wix Editor y que Wix entrega eventos de cancelación; después reconciliar los seis IDs individualmente con su origen, pagos/pedidos y #416. No reinyectar eventos, cambiar CitasF2, recrear reservas ni tocar ledgers por inferencia.

### H2-STATIC-522 — Auditoría estática de canales de pago y reserva dual

**Estado:** auditoría estática completada.

**[Verificado en código]**
- `src/backend/booking/bookingSaga.js` consulta el servicio nativo con `services.getService` antes de invocar el Writer y exige `onlineBooking.enabled === true` para el servicio padre solicitado.
- La saga valida el canal solicitado frente a los flags de política `onlinePayment` / `inPersonPayment` de `ServiciosCatalogo`.
- La fase F2 de una reserva dual se construye con `selectedPaymentOption: OFFLINE`; el contrato de diseño auditado especifica importe cero y ausencia de segundo checkout/cobro.
- `src/backend/tests/qa.dual-booking.writer.offline.test.mjs` comprueba dos bookings independientes, F2 `OFFLINE`, importe proyectado F2 igual a cero, disponibilidad nativa de ambas fases, dos proyecciones enlazadas y compensación si falla el Writer F2 o la persistencia parcial.
- `src/backend/tests/booking.availability.saga.test.mjs` comprueba que una reserva pública no se inicia cuando `onlineBooking.enabled=false`, y que los flags personalizados restringen los canales configurados como no permitidos.

**Evidencia histórica read-only (auditoría 23-11-2026, no revalidada live hoy):**
- 94 servicios nativos y 94 filas SERVICE con correspondencia exacta en `ServiciosCatalogo`; 70 visibles y 24 ocultos.
- Los 70 servicios visibles no tenían discrepancias de canales.
- Los 24 ocultos eran fases F2 enlazadas: las 24 admitían pago presencial nativo; 16 tenían discrepancia `onlinePayment` CMS frente a `payment.options.online` nativo; 8 tenían restricción CMS presencial más estricta que Wix.
- 20 de esos hijos tenían `onlineBooking.enabled=false`. La auditoría concluyó que no procedía cambiar masivamente servicios ni introducir otra consulta en cada lookup: F2 se crea como `OFFLINE`, sin segundo cobro.

**Decisión:** no cambiar flags CMS ni servicios nativos. No hay defecto acreditado en los 70 servicios públicos. Las discrepancias de los 24 hijos no justifican una actualización masiva sin alterar el contrato dual.

**Pendiente Runtime:** ejecutar una reserva dual aislada y demostrar que Wix Bookings Writer acepta las fases F2 ocultas, incluidos los 20 hijos con `onlineBooking.enabled=false`, con opción `OFFLINE`, importe cero y sin segundo checkout/cobro ni notificaciones externas. La CI offline no demuestra este comportamiento.

## 3. Dependencias que no se pueden cerrar todavía

| Tarea | Estado | Dependencia concreta |
|---|---|---|
| #523 — seis cancelaciones CitasF2 | PENDIENTE | Delivery/registro Runtime de eventos; correlación individual con pedidos, pagos y compensaciones #416 |
| #522 — F2 ocultas en Bookings V2 | PENDIENTE | Ejecución real del Writer en Wix Runtime para las fases ocultas |
| #188 — Mis reservas / Mis pedidos / dual | PENDIENTE | Preview autenticado, datos QA aislados y efectos externos controlados |
| Validación de notificaciones | PENDIENTE | Identificar y controlar automatizaciones/destinatarios antes del E2E |

## 4. Cambios realizados y límites

Esta entrega es una auditoría estática/documental. No se ha cambiado lógica de negocio, flags de servicios, reservas, CitasF2, pagos, pedidos, CMS, automatizaciones ni ledgers. No se ha publicado el sitio ni se ha ejecutado Runtime.

No se reporta ningún test como ejecutado en esta intervención: se verificó la existencia y el contenido de las suites versionadas, no se ejecutó Node/CI/Preview desde un checkout.

## 5. Criterio de avance siguiente

1. Mantener #523 y #522 abiertas hasta superar sus criterios Runtime.
2. Antes de ejecutar #188, confirmar entorno y cuentas de prueba, destino de notificaciones y ausencia de cobros reales.
3. Ejecutar primero una prueba dual mínima con trazas por F1/F2; verificar `selectedPaymentOption`, total, `noFee`, estados nativos y proyecciones.
4. Reconciliar cancelaciones solo con origen y evidencia por bookingId; separar estado de reserva de estado de pago/reembolso.
5. Tras cada ejecución, registrar SHA, entorno, IDs sintéticos, resultados y artefactos. No convertir resultados offline en PASS Runtime.

**Resultado del Hito 2 a esta fecha:** auditoría estática de #523 y #522 completada; correcciones de datos y aceptación funcional siguen pendientes de Runtime. No declarar Hito 2 cerrado ni release GO.

## Actualización 30-11-2026 — ampliación Capa 0 de #522 / #188

**PR #752 — [test(bookings): cover hidden F2 native booking contract](https://github.com/nachoortegazgz/marianmadridz/pull/752)**  
Rama: `test/h2-f2-hidden-native-booking-contract`  
HEAD: `d75e67a880a55040ee8f3e89f0cb0d3d6507c4c5`

Se amplió `src/backend/tests/qa.dual-booking.writer.offline.test.mjs` para representar explícitamente la condición histórica de los hijos F2 ocultos:

- El mock de Bookings Services V2 devuelve `onlineBooking.enabled=true` para el servicio padre F1 y `false` para el servicio hijo F2.
- La prueba exige que el gate público consulte únicamente F1; F2 no se rechaza por tener `onlineBooking.enabled=false`.
- El Writer de F2 sigue recibiendo `selectedPaymentOption=OFFLINE`; la proyección F2 conserva importe cero.
- Se mantiene la consulta de disponibilidad nativa F2 y no se deshabilita su validación de disponibilidad.

**Interpretación:** el test protege el contrato deliberado de reserva dual: F2 es una fase interna enlazada, no un servicio reservable directamente por el público. Esto amplía la cobertura offline, pero no demuestra que el Writer real de Wix acepte esos 20 servicios ocultos. Esa comprobación sigue pendiente en Runtime.

**Validación:** diff GitHub verificado: 1 archivo, 12 inserciones y 1 eliminación, 1 commit sobre main. Al actualizar este informe, la integración no devuelve todavía checks/status para el HEAD de PR #752; CI queda pendiente de lectura. No se ha ejecutado Node local ni Wix Runtime.

**Sin mutaciones:** no se modificaron servicios nativos, flags CMS, reservas, pagos, pedidos, notificaciones ni automatizaciones.
