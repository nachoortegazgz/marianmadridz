# Addendum — estado integrado al 30-11-2026

El trabajo de implementación offline que se describía como pendiente en la auditoría inicial ya está integrado:

- #523: PR #784 integrada. El cron existente ahora reconcilia el estado de reservas nativas CANCELED con las proyecciones CitasF2 existentes, actualizando solo bookingStatus y trazabilidad. Suite específica 7/7 PASS y CI completa 98/895 PASS. PR #785 integrada: cancelaciones SIMPLE pagadas sin ledger fuente único quedan en recuperación manual durable antes del marker webhook; suite específica 7/7 PASS y CI completa 98/893 PASS.
- #522: resuelto en la capa de configuración/read-only. 94/94 servicios correlacionados; ningún mismatch ONLINE en la revalidación actual; los ocho casos IN_PERSON se mantienen bloqueados por política CMS más restrictiva. Issue #522 cerrado. No se modificaron servicios ni flags.
- #188: PR #786 integrada con test sintético de Writer dual F2 oculto OFFLINE y cero importe; suite 3/3 PASS y CI completa 98/892 PASS. La aceptación del Writer real y el área privada continúan pendientes Runtime.
- PR #783 integrada: bridge PAYMENT_SIMULATE ahora está conectado al controlador HTML Component; el simulador sigue aislado y no invoca PSP ni escribe CMS/Orders/Payments/ledgers. Corrige además la etiqueta Total de venta.

## Estado real de cierre

**Hito 2 sigue PARCIAL.** Las suites offline, contratos y documentación están integrados, pero no se ha ejecutado Runtime. El sitio figura Draft; no hay sesión de miembro QA ni evidencia de que Wix haya entregado los backend events para las cancelaciones históricas. No se ha ejecutado el cron ni se han actualizado las seis proyecciones divergentes. Las compensaciones financieras ligadas a las reservas pagadas siguen abiertas y requieren correlación individual con #416.

Pendiente #523: verificar instalación/delivery de events.js en sitio publicado no productivo, ejecutar reconciliación controlada y confirmar read-back. Pendiente #188: reserva dual F1/F2 con Writer real, Mis reservas/Mis pedidos, ownership por memberId, notificaciones y acciones nativas. Pendiente Hito 1: HTML Component efectivo, sesión autenticada Preview y artefacto PASS_READ_ONLY.

No se publicaron cambios Wix ni se escribieron CMS, bookings, orders, pagos, refunds, caja o ledgers. No se enviaron notificaciones.

---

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
