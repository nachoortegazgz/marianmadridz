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

## Revalidación Wix read-only — 30-11-2026

**Entorno:** Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; GetSiteContext vigente: Draft. Consultas hechas con Wix Data Items API (consistentRead) y Bookings Reader/Services V2. Sin escrituras.

### #523 — CitasF2 frente a Bookings V2

- `CitasF2`: 14 registros; los 14 `bookingId` proyectados se encontraron en Bookings Reader V2.
- 6 proyecciones continúan activas (`CONFIRMED` o `PENDING`) mientras el booking nativo está `CANCELED`:
  - `b18337da-2326-46fc-89c0-1843b6be0730` — proyección CONFIRMED, nativo CANCELED, paymentStatus PAID, orderId `d3a4ada9-6720-4816-bcef-51b7a0b64403`.
  - `f137c63a-f704-461e-91bc-3295e853c67d` — proyección CONFIRMED, nativo CANCELED, paymentStatus PAID, orderId `0749bb38-34b6-4255-988b-34e42138dab7`.
  - `130c2b6c-ff18-4ada-aea5-53e47abdb6a1` — proyección PENDING, nativo CANCELED, paymentStatus UNDEFINED.
  - `6793e96e-7e24-4128-831d-a70d82506d5b` — proyección CONFIRMED, nativo CANCELED, paymentStatus NOT_PAID.
  - `13c74dc7-b6fd-4c04-b6cf-a516c9e019e8` — proyección CONFIRMED, nativo CANCELED, paymentStatus NOT_PAID.
  - `d813afa4-6769-469a-8106-a7d19b1c954f` — proyección CONFIRMED, nativo CANCELED, paymentStatus NOT_PAID.
- Hallazgo adicional independiente: `38a3d494-1c04-4310-be70-f675cf0a3b47` figura PENDING en CitasF2 y CREATED en Bookings V2. No es una de las seis cancelaciones.
- `ControlOperativo`: 90 filas; 18 marcadores `WEBHOOK_EVENT`; ninguno de tipo `BOOKING_CANCELED`. Para los seis IDs sí aparecen markers de CREATED/CONFIRMED y, en un caso, RESCHEDULED. Esto no demuestra por qué Wix no entregó o no procesó las cancelaciones.
- `MovimientosCaja`: 0 filas en la consulta actual.
- Dos reservas canceladas y pagadas tienen compensaciones `PENDING_RECOVERY` relacionadas con los pedidos anteriores: 18,15 € (`REC_4b4d…`, processor EVENT_LOG_ORDER) y 92,45 € (`REC_bb1d…`, processor MANUAL). Existe además una tercera compensación de reembolso de 18,15 € (`REC_ecd4…`, refundId presente). Las tres siguen con attempts=0.
- No se ejecutó el handler, no se reinyectaron eventos y no se cambió ninguna proyección, booking, pedido, pago, compensación ni ledger.

### Defecto de código detectado y corrección propuesta — PR #753

En `events.js::_handleWixBookingsV2_onBookingCanceled`, una cancelación SIMPLE con `paymentStatus=PAID` y cero/múltiples movimientos fuente podía marcar el webhook como procesado sin crear una compensación específica de cancelación. La rama dual sí dejaba una marca `REPAIR_REQUIRED`; la SIMPLE no dejaba una recuperación durable.

PR #753 añade:
- compensación determinista `FISCAL_LEDGER/PENDING_RECOVERY` con transactionId `RECT-<bookingId>`;
- importe, desglose fiscal y método de pago desconocidos (no inferidos);
- processor MANUAL y error `ORIGINAL_BOOKING_LEDGER_MISSING_OR_AMBIGUOUS`;
- el marker del webhook solo se inserta después de confirmar la cola; si falla la cola, se propaga el error y el evento queda reintentable.

Se añade prueba offline que verifica la cola durable, el orden cola→marker y la ausencia de movimiento fiscal inventado. **PR abierta; CI y Runtime pendientes.** No se ha ejecutado Node local ni Wix Runtime.

### #522 — Servicios y canales de pago

- Bookings Services V2: 94 servicios APPOINTMENT.
- `ServiciosCatalogo`: 95 filas: 94 servicios correlacionados y un `PRICING_PLAN` (`Rayos V — Plan 5 sesiones`), no un servicio huérfano.
- Correspondencia de los 94 servicios: 0 nativos sin fila CMS; 0 filas CMS de tipo servicio sin servicio nativo.
- 70 servicios visibles: 0 discrepancias entre `payment.options.online/inPerson` y `ServiciosCatalogo.onlinePayment/inPersonPayment`.
- 24 servicios ocultos: 0 discrepancias de ONLINE; 8 discrepancias de IN_PERSON (CMS false, Bookings nativo true); 16 coinciden.
- `onlineBooking.enabled=true` en los 94 servicios en esta lectura. La evidencia histórica de 20 hijos F2 con el flag deshabilitado ya no describe el estado actual y queda sustituida por esta lectura fechada.
- No se modificaron flags CMS ni servicios nativos. No hay justificación para una actualización masiva.

### Decisiones y pendientes

1. Mantener #523 abierto: confirmar el registro/delivery de eventos en el período de las cancelaciones y reconciliar los seis bookings individualmente; revisar también el caso CREATED/PENDING.
2. Mantener #416 abierto: no reintentar compensaciones ni crear movimientos/asientos mientras falte ledger fuente y correlación fiscal completa.
3. Mantener #522 abierto solo por las 8 discrepancias IN_PERSON ocultas y por la prueba real del Writer dual F2; no tocar servicios sin una decisión de negocio.
4. Mantener #188 pendiente: el sitio está Draft y no hay evidencia E2E autenticada del área privada. Los eventos backend Wix no se validan en Preview; no afirmar delivery Runtime.
5. No se han ejecutado mutaciones ni pruebas de Writer en Wix. Todas las cifras de esta sección son lecturas, no pruebas de comportamiento.

### #416 — estado de caja y ledger, lectura adicional 30-11-2026

- `CajaActual`: 0 filas en la consulta CMS actual (frente a 1 singleton ABIERTA en la evidencia histórica de #416). No se ha recreado ni inicializado.
- `MovimientosCaja`: 0 filas en la consulta actual.
- `LibroAsientosContablesDetalle`: 3 filas, todas `projectionStatus=SIMULATED_ONLY`, `estadoEnvioAEAT=NOT_SENT`: venta CASH +20 €, venta CARD +35 €, devolución CARD -35 €. Todas llevan traceId `TPV-QA-1795437582366-*` y fecha operativa 2026-11-23.
- `HistoricoCierresZ`: 1 fila, `closingStatus=SIMULATED`, `closingType=Z_SIMULATED`, `closingSource=TPV_FUNCTIONAL_TEST`, `closingSignatureStatus=NOT_SIGNED`, `estadoEnvioAEAT=NOT_SENT`, `isIntegrityVerified=true`, fecha 2026-11-23.
- No se ha demostrado una sesión de caja abierta ni un ledger económico productivo. El cierre Z existente es explícitamente sintético; no debe confundirse con un cierre fiscal real.
- Las tres compensaciones de ControlOperativo continúan `PENDING_RECOVERY`, attempts=0. No se han reintentado ni modificado.
- Diferencia frente a la evidencia histórica de 21-22 Nov: la lectura actual devuelve CajaActual=0 y MovimientosCaja=0, pero ya hay 3 proyecciones contables sintéticas y 1 cierre Z simulado. Mantener #416 abierto hasta explicar la desaparición del singleton y cerrar la correlación de las compensaciones.

### CI de las PR de Hito 2 — 30-11-2026

**PR #752**
- Backend offline quality gates: run `46519553797`, FAILED.
- Secret scanning: run `46519553816`, SUCCESS.
- Layer 1: 32 suites, 419 PASS, 9 FAIL, 2 suites fallidas; Layer 2 y suite completa omitidas por el fallo de Layer 1.
- La suite modificada `qa.dual-booking.writer.offline.test.mjs`: 3/3 PASS.

**PR #753**
- Backend offline quality gates: run `46520585435`, FAILED.
- Secret scanning: run `46520585424`, SUCCESS.
- Layer 1: 32 suites, 420 PASS, 9 FAIL, 2 suites fallidas; Layer 2 y suite completa omitidas por el fallo de Layer 1.
- La suite modificada `events.booking-canceled.integrity.test.mjs`: 7/7 PASS.

Los 9 fallos se concentran en dos suites no modificadas por estas PR:
- `tpv-ui.qa-source.test.mjs`: 5 tests, 2 PASS, 3 FAIL.
- `tpv-widget.contract.test.mjs`: 14 tests, 8 PASS, 6 FAIL.

Los fallos comparan aserciones históricas de UI/bridge con el contenido actual de `#htmlTPV.txt` y `src/public/tpvPageController.js` (por ejemplo, disponibilidad de medios de pago, contrato de devolución, marker de build y mapping de impresión). No se han cambiado esas fuentes ni relajado sus tests dentro de las PR de Hito 2. Se mantiene la integración abierta hasta resolver la discrepancia de contrato TPV y volver a ejecutar la suite completa.

**Estado:** tests focalizados de Hito 2 PASS; quality gate global FAIL; secret scanning PASS; Runtime no ejecutado. No hacer merge mientras el quality gate global siga rojo.

### #188 — atribución de pedidos y área privada, lectura 30-11-2026

Consulta read-only de Wix eCommerce Get Order sobre los dos pedidos vinculados a las cancelaciones:

- Pedido #10033 (`d3a4ada9-6720-4816-bcef-51b7a0b64403`): `status=APPROVED`, `paymentStatus=FULLY_REFUNDED`, `buyerInfo.memberId=null`, `buyerInfo.contactId` presente; una línea de reserva, bookingId `b18337da-2326-46fc-89c0-1843b6be0730`.
- Pedido #10032 (`0749bb38-34b6-4255-988b-34e42138dab7`): `status=APPROVED`, `paymentStatus=PAID`, `buyerInfo.memberId=null`, `buyerInfo.contactId` presente; tres líneas: dos productos Stores y una línea de reserva, bookingId `f137c63a-f704-461e-91bc-3295e853c67d`.

**Conclusión:** hay asociación a contacto, pero no atribución de miembro en `buyerInfo.memberId` para ninguno de los dos pedidos. No se puede afirmar que aparezcan en la página nativa My Orders. El pedido #10032 además contiene líneas de Stores y Bookings en el mismo pedido; no se atribuye el origen a la saga custom sin revisar su traza/cart de origen.

El conector no permite inspeccionar la sesión autenticada ni la configuración efectiva de páginas Members Area en Editor. `/my-bookings` mantiene su página Velo stub; el comportamiento nativo no se ha verificado visualmente. No se han leído datos de email/nombre ni se han modificado pedidos.

**Pendiente #188:** comprobar con miembro QA que My Bookings muestra las reservas nativas correctas, que My Orders incluye pedidos atribuibles a ese miembro y que las fases duales se presentan sin duplicidad/confusión. GetSiteContext devuelve Draft; no hay E2E autenticado ni prueba de eventos backend Runtime.
### Clasificación de las seis divergencias #523 — 30-11-2026

- Cuatro son SIMPLE: b18337da-2326-46fc-89c0-1843b6be0730, f137c63a-f704-461e-91bc-3295e853c67d, 130c2b6c-ff18-4ada-aea5-53e47abdb6a1 y d813afa4-6769-469a-8106-a7d19b1c954f.
- Dos forman la pareja dual completa: 13c74dc7-b6fd-4c04-b6cf-a516c9e019e8 (DUAL_F1, 99 €) y 6793e96e-7e24-4128-831d-a70d82506d5b (DUAL_F2, 0 €), pairToken `6a24393428b6f7d5`. Ambos nativos CANCELED y ambas proyecciones CONFIRMED; ambos NOT_PAID.
- d813afa4 tiene pairToken, pero bookingType=SIMPLE; no se clasifica como fase dual.

PR #754 propone ampliar el cron programado para reconciliar las proyecciones CitasF2 ya existentes cuando Bookings Reader V2 confirma CANCELED. Actualiza solo bookingStatus y meta de trazabilidad; para una pareja dual, no toca la fase hermana si no está también cancelada y emite alerta. No se ha ejecutado el cron ni se han modificado las seis filas.
https://github.com/nachoortegazgz/marianmadridz/pull/754

### Hito 2 #188 — pedido/miembro

Los pedidos #10032 y #10033 devuelven buyerInfo.memberId=null aunque buyerInfo.contactId existe. #10032 incluye dos productos Stores y una reserva Bookings en el mismo pedido. No se acredita la visibilidad en My Orders ni se atribuye el origen del pedido a la saga custom sin revisar su traza/cart. La pareja dual cancelada anterior sigue pendiente de visualización en My Bookings con sesión QA autenticada.
### PR #754 — resultado CI inicial

- Run #46521700318 Backend offline quality gates: FAILED; 32 suites, 419 PASS / 12 FAIL, 3 suites fallidas.
- La suite `crons.booking-projection-reconciliation.test.mjs` tuvo 4/7 PASS y 3 FAIL en los nuevos casos por fixtures CitasF2 sin `scheduleId`, campo obligatorio validado por los hooks.
- Los fixtures se corrigieron en commit `44a4ef85d10698442897d5becd965a9579bd7bc6` añadiendo `scheduleId` válido.
- Secret scanning run #46521700289: SUCCESS.
- No hay resultado de workflow/status disponible todavía para el HEAD corregido; la suite corregida y el quality gate global siguen pendientes de rerun.
- No se ha ejecutado cron ni se han actualizado proyecciones Wix.