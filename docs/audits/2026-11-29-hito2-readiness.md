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

## Revalidación Wix read-only — 2026-12-01 (posterior a publicación)

**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`. `GetSiteContext` devuelve `Published`. La API oficial `List Static Pages` devuelve `published=true`, 9 páginas y TPV ID `yl5th`, título `TPV`, ruta `/tpv`. Las consultas CMS y Bookings se ejecutaron con `consistentRead=true`; no se realizaron escrituras.

### #523 — CitasF2 vs Bookings Reader V2

- CitasF2: 14 filas; Bookings Reader V2: 14/14 bookingId encontrados.
- Coincidencia de estado: 7/14. Divergencias: 7.
- Seis bookings nativos CANCELED siguen proyectados CONFIRMED/PENDING en CitasF2:
  - SIMPLE pagadas: `b18337da-2326-46fc-89c0-1843b6be0730` y `f137c63a-f704-461e-91bc-3295e853c67d`; native paymentStatus PAID, CMS paymentStatus PENDING_LEDGER.
  - SIMPLE no pagadas: `130c2b6c-ff18-4ada-aea5-53e47abdb6a1` y `d813afa4-6769-469a-8106-a7d19b1c954f`.
  - Pareja DUAL completa: `6793e96e-7e24-4128-831d-a70d82506d5b` (DUAL_F2) y `13c74dc7-b6fd-4c04-b6cf-a516c9e019e8` (DUAL_F1), ambas nativas CANCELED, no pagadas.
- Divergencia adicional no cancelada: `38a3d494-1c04-4310-be70-f675cf0a3b47`, CMS PENDING / nativo CREATED.
- ControlOperativo: 90 filas; no aparece `BOOKING_PROJECTION_RECONCILIATION_REQUIRED`, `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED` ni traceId `cron-booking-projection-reconcile`.

### Estado del cron

- [Verificado en código] `src/backend/crons.js::reconcileMissingConfirmedBookingProjections` consulta bookings nativos CONFIRMED y CANCELED; actualiza exclusivamente `CitasF2.bookingStatus=CANCELED` y registra `meta.nativeStatusReconciliation`. Para cancelaciones pagadas crea alerta de revisión financiera; no toca booking nativo, pagos ni ledgers.
- [Verificado en código] `src/backend/jobs.config` declara el cron `15,45 * * * *`.
- [No comprobado en Runtime] La consulta CMS no muestra las actualizaciones de estado ni las alertas esperadas. No se puede afirmar que el cron esté desplegado/ejecutado en el sitio publicado. La presencia del cron en GitHub no acredita su instalación en Wix.
- [No comprobado] SHA de código Velo efectivamente instalado/publicado en Wix Classic.

**Decisión:** mantener #523 abierta. No ejecutar reconciliación manual, reinyectar eventos, cambiar proyecciones ni tocar reservas/pagos hasta acreditar sincronización Runtime y revisar individualmente las dos compensaciones pagadas con #416. La pareja dual no pagada puede reconciliarse por proyección cuando el cron instalado esté acreditado.

### #522 y #188

Sin cambios de comportamiento ni nueva prueba Runtime de servicios F2 ocultos, My Bookings o My Orders. Siguen pendientes. El sitio publicado no convierte las pruebas offline en validación de Writer/Member Area.

**Seguridad de la intervención:** solo lecturas Wix; cero cambios CMS, bookings, pedidos, pagos, compensaciones, servicios, políticas, automatizaciones o ledgers.

### #522 — Revalidación Bookings Services V2 vs ServiciosCatalogo (01-12-2026)

**[Verificado en Wix, solo lectura; consistentRead=true]**
- Bookings Services V2: 94 servicios APPOINTMENT.
- `ServiciosCatalogo`: 95 filas = 94 SERVICE + 1 PRICING_PLAN.
- Correlación exacta: 94/94; 0 servicios huérfanos y 0 faltantes.
- 70 servicios visibles: 0 discrepancias de visibilidad, ONLINE o IN_PERSON.
- 24 servicios ocultos: 0 discrepancias ONLINE; 8 discrepancias IN_PERSON (Bookings nativo permite pago presencial, CMS lo restringe); 16 coinciden.
- `onlineBooking.enabled=true` en los 94 servicios.
- Los 8 casos IN_PERSON pertenecen al conjunto oculto; no se han modificado flags ni servicios.

**Decisión:** conservar el control más estricto de CMS en los 8 servicios internos hasta confirmar la intención de negocio. No actualizar masivamente Wix ni CMS. El cierre requiere probar el Writer dual real con F2 `selectedPaymentOption=OFFLINE`, importe cero y ausencia de segundo checkout/cobro. La lectura actual no demuestra aceptación del Writer.

**Sin mutaciones:** no se modificaron servicios nativos, ServiciosCatalogo, reservas, pagos ni políticas.

