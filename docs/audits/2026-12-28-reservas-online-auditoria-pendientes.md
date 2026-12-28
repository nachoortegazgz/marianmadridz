# Auditoría enfocada en reservas online — backlog de correcciones y aceptación

Fecha: 2026-12-28  
Ámbito: disponibilidad, creación, reservas duales F1/F2, checkout/pagos online, cancelación, reprogramación, identidad, eventos y proyección CMS/Wix Bookings.

## Autoridad y baseline

El informe inicial del propietario referencia el commit `02e52b6feadf7eb505f91808768b26b08a6cb0ea`. La revisión complementaria de código se realizó contra los archivos disponibles en `main` al abrir esta auditoría; sus SHA de blob se registran en la evidencia de GitHub, pero no se ha afirmado que coincidan con aquel commit. Antes de implementar cualquier parche se debe reconciliar el commit auditado con el HEAD vigente.

Wix Bookings es la fuente de verdad de las reservas nativas. `CitasF2` es una proyección interna. La reserva dual conserva el contrato del proyecto: F1 visible/reservable y F2 auxiliar no reservable por clientes, creada por backend, con el mismo recurso y comienzo `F1.end + exposureDuration`. No convertir el flujo en Bookings multyservice.

## Clasificación inicial

Los puntos siguientes se incorporan al backlog. “Pendiente” significa que falta completar evidencia/pruebas o verificar tenant/Runtime; no equivale automáticamente a bug reproducido. Se evita duplicar correcciones que ya aparecen implementadas en el código actual.

| ID | Prioridad | Clasificación inicial | Siguiente acción |
|---|---|---|---|
| RES-01 | P0 | Protección parcial localizada; aceptación pendiente | Prueba de timeout/red en F1 y F2, lectura nativa y reconciliación antes de permitir replay |
| RES-02 | P0 | Saga y compensaciones existentes; atomicidad distribuida imposible | Probar todos los cortes F1/F2/CMS/checkout y estados durables/recovery |
| RES-03 | P0 | Cron de checkout abandonado existente; política/tenant pendiente | Verificar TTL y relectura de Order/Bookings inmediatamente antes de cancelar en Preview |
| RES-04 | P2 | No es defecto bajo el contrato vigente | Mantener mismo recurso F1/F2; solo reconsiderar con cambio expreso de requisito por servicio |
| RES-05 | P1 | Revalidación de slots localizada | Probar slot caducado/manipulado, servicio y recurso alterados, concurrencia |
| RES-06 | P1 | Identidad server-side localizada en processDualBooking | Auditar todos los puntos de entrada online y TPV/reconciliación |
| RES-07 | P1 | Pendiente de matriz de políticas | Comparar custom/native reschedule y validar límites/estado de pago |
| RES-08 | P1 | Tenant Wix no verificado | Leer configuración real de cancelación y contrastar 24 h backend/frontend |
| RES-09 | P1 | Proyección y reconciliación existentes; revisión de orden de revisiones pendiente | Verificar nativeRevision/event ordering y recuperación de eventos retrasados |
| RES-10 | P1 | Ledger de idempotencia por eventId localizado | Probar repetición/reordenación de todos los eventos, pagos parciales y reembolsos |
| RES-11 | P0 | Protección de checkout y conciliación existente; contrato completo pendiente | Verificar Order, transacción, importe, moneda, cliente, líneas y Booking antes de confirmar |
| RES-12 | P1 | Mapper documenta validación de depósito nativo del 30 % | Probar servicios con depósito distinto/ausente y reconciliar cantidades |
| RES-13 | P1 | Conversión Europe/Madrid localizada; cobertura DST pendiente | Añadir pruebas de cambios de marzo/octubre, límites de día y F1/F2 |
| RES-14 | P1 | Validaciones distribuidas entre módulos | Definir contrato común solo tras inventariar reglas y evitar duplicar lógica |

## Evidencia de código observada en la revisión complementaria

- `src/backend/booking/bookingSaga.js`: `_markPhaseNotCreatedForSlotUnavailable` solo escribe `NOT_CREATED` cuando el error se identifica expresamente como `SLOT_NOT_AVAILABLE`; los bloques de creación F1/F2 tratan `TIMEOUT` como resultado incierto, y el catch superior persiste `RESULT_UNKNOWN` mediante `markTransactionResultUnknown`. Esto reduce el riesgo descrito en RES-01, pero no demuestra que todos los errores de red/SDK sean clasificados correctamente ni que el replay espere la reconciliación.
- La saga persiste intents por fase y contiene compensación, estados de reparación y locks retenidos ante recuperación requerida. No existe atomicidad ACID entre Wix Bookings, CMS y eCommerce; la aceptación depende de recuperación/reconciliación comprobada.
- `src/backend/crons.js`: `reconcileAbandonedBookingCheckouts` valida integridad del par, consulta Order, protege pagos pagados/desconocidos, lee estado nativo de Booking, vuelve a leer Order/Booking antes de cancelar y verifica cancelación nativa antes de actualizar la proyección. La configuración efectiva del TTL y el comportamiento Runtime siguen pendientes.
- `src/backend/citasManager.web.js`: `processDualBooking` exige `Permissions.SiteMember`, obtiene member/contact desde sesión Wix y revalida disponibilidad F1/F2 en backend. La revalidación dual comprueba el servicio y slot retornado por Wix.
- `src/backend/bookingUtils.js` documenta como invariante vigente que F1 y F2 deben resolver al mismo `resourceId`; por ello RES-04 no se trata como defecto mientras siga vigente el requisito del propietario.
- `src/backend/events.js` mantiene claims/ledger de eventos por identidad de evento y handlers de reconciliación. Falta demostrar con pruebas que eventos atrasados o con revisiones nativas antiguas no sobrescriben proyecciones nuevas.
- El mapper de reserva online documenta que el depósito del 30 % se valida contra configuración nativa antes de seleccionar `depositSelected`; no se ha verificado esa configuración en el tenant en esta auditoría.

## Pruebas de aceptación obligatorias

1. Dos miembros reservan simultáneamente el mismo slot; solo una reserva obtiene el slot.
2. Timeout/red tras enviar F1, tras F2 y tras crear checkout: resultado incierto durable, sin nuevo createBooking en replay ciego.
3. Reintento con mismo `traceId`/`pairToken`: recuperar resultado o quedar bloqueado para reconciliación, nunca duplicar F1/F2.
4. F1 creada y F2 no disponible; compensación nativa verificada y proyección reconciliada, o `REPAIR_REQUIRED` durable.
5. Error/timeout al persistir CMS después de creación nativa: lectura nativa y reparación sin recrear reserva.
6. Checkout abandonado con pago que cambia durante la ventana de expiración: relectura de Order y Booking inmediatamente antes de cancelar; no cancelar si el pago es pagado/desconocido.
7. Eventos duplicados y fuera de orden para CREATED, CONFIRMED, CANCELED, RESCHEDULED, pagos parciales y reembolsos; no duplicar efectos ni degradar la revisión de la proyección.
8. Intentos no autenticados, miembro distinto del titular y payload con memberId/contactId/bookingId/slot alterados.
9. Servicio oculto/desactivado, staff no disponible, slots caducados y cambios de disponibilidad entre consulta y escritura.
10. Política de cancelación/reprogramación en 49 h, 24 h exactas, 23 h, inicio de reserva, pago parcial y pago completo.
11. Depósito efectivo por servicio, moneda EUR, importe del Order, transacción y saldo pendiente.
12. Horarios Europe/Madrid antes/después de cambios DST, cambio de día y cálculo de exposición F1/F2.
13. Lectura posterior de Bookings nativo, `CitasF2`, order/payment y conciliación por `bookingId`, `orderId`, `paymentId`, `pairToken` y `traceId`.

## Gates y límites

- Primero pruebas unitarias/contractuales/offline. Después Wix Preview/Test Site readonly y E2E sintético solo con autorización y gates.
- No ejecutar pagos/capturas reales, notificaciones, automatizaciones, jobs nuevos, cambios de configuración Wix ni remisiones fiscales.
- No modificar reglas de F1/F2, políticas del tenant, permisos ni datos productivos sin autorización explícita.
- Ninguna prueba offline acredita Runtime, tenant ni E2E.
- No habilitar producción mientras RES-01, RES-02, RES-03 y RES-11 no tengan evidencia de aceptación suficiente.

## Registro de lote

- Objetivo: incorporar y clasificar la auditoría de reservas online.
- Causa raíz: transición entre escritores externos (Bookings/eCommerce) y proyección interna; resultados inciertos, pagos y eventos asíncronos.
- Archivos de producción modificados: ninguno.
- Archivos documentales previstos: este backlog, `docs/STATE-NOW.md`, `docs/INDEX.md`.
- Pruebas ejecutadas: lectura estática focalizada de código. No se ejecutaron pruebas unitarias, Preview, Runtime ni E2E en este lote.
- SHA/PR: pendiente de CI y revisión documental.
- Riesgos/pendientes: baseline `02e52b6...` no reconciliado con HEAD actual; tenant y Runtime no verificados.
