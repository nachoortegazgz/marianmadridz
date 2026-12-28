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


## RES-15–RES-28 — reconciliación contra main (2026-12-28)

**Baseline:** main en 285468f257bbe51a44a6c3afdeee0f2156cbe17e. El snapshot /user-code/audit-marian no está disponible en este entorno; la evaluación se hizo contra los archivos de GitHub, no contra ese snapshot. Los hallazgos se clasifican por evidencia del código y no se presume que todos sean defectos reproducidos.

| ID | Estado en el código reconciliado | Acción |
|---|---|---|
| RES-15 | Corregido parcialmente en esta PR: los tres métodos públicos de disponibilidad/resolución rechazan fechas fuera de la ventana del calendario y se bloquean servicios Bookings con onlineBooking.enabled distinto de true sin ocultar Pricing Plans, que son otro tipo de catálogo. Se mantiene rate limit. El rate limit anónimo sigue compartiendo identidad global cuando no hay memberId/IP disponible. | Tests de ventana y servicio desactivado añadidos; pendiente CI y revisar señal de visitante/IP soportada oficialmente por Wix. |
| RES-16 | Parcial: la resolución reconsulta slots reales y el servicio oculto se rechaza; el endpoint público acepta un resourceId solicitado y la respuesta/contrato frontend requiere revisión para evitar enumeración de recursos. | Pendiente: revisar consumidores y diseñar DTO público sin IDs internos antes de cambiar contrato. |
| RES-17 | Parcial: token generado con UUID, persistido como hash, expiración y límite de intentos; la credencial anónima se reutiliza como token de visualización. No se ha verificado el transporte frontend ni exposición en URL/logs. | Pendiente: inspección completa de URL, analytics, logs y cancelación/invalidez de reserva. |
| RES-18 | Corregido previamente: removeById retira lógicamente DISPLAY_TOKEN mediante bulkPatchItems con condición atómica sobre controlType y expiresAt, exige updatedItemIds y hace read-back. | Mantener; añadir prueba de concurrencia de 20 consumidores en el módulo de tokens cuando se exponga un seam de prueba sin mocks engañosos. |
| RES-19 | Parcial corregido en esta PR: Cart V2 registra cartId en writerIntent antes de validar/calcular; persiste CHECKOUT_READY y, si deleteCart falla, CLEANUP_REQUIRED con errorCode y timestamp. | Tests de callbacks y fallo de cleanup añadidos. Sigue pendiente un reconciliador operativo de CLEANUP_REQUIRED; no se crea ni activa job sin autorización. |
| RES-20 | Parcial: se comprueba una sola línea Bookings, EUR, precisión de céntimos, depósito esperado y total = payNow + payLater. No se compara explícitamente el total con el importe total nativo/configurado de la reserva. | Pendiente: definir el total esperado incluyendo complementos e impuestos antes de endurecer comparación. |
| RES-21 | Corregido en esta PR: lee la reserva nativa antes de crear carrito y vuelve a leerla antes de devolver checkout; exige CREATED, ONLINE, sin pago, misma revisión/servicio/contacto/fechas y fecha futura. Si cambia, no devuelve URL y borra el carrito. | Tests para reserva cancelada antes de cart y cambio/cancelación durante checkout; pendiente CI y Runtime. |
| RES-22 | Parcial: el método exige token para anónimo y solo responde a reserva confirmada; el DTO incluye bookingId y totalAmount. | Pendiente: revisar consumidor de confirmación y sustituir identificador nativo/importe solo si el contrato comercial permite no mostrarlos. |
| RES-23 | Pendiente: getCartV2CheckoutUrl se ejecuta con dos reintentos; no hay persistencia de la primera URL ni clave de sesión idempotente visible en el flujo. | Pendiente: validar semántica oficial Wix y elegir entre no reintentar o persistir sesión estable. |
| RES-24 | Parcial: locks usan token de fencing, versión CAS, heartbeat y expiración; liberación best-effort solo registra error y se conservan locks para reparación en ciertos fallos. | Pendiente: medir/conciliar locks activos y expirados con un mecanismo ya autorizado; no añadir jobs activos. |
| RES-25 | Parcial: la saga registra writerCallStartedAt antes de invocar Wix y comprueba heartbeat antes de iniciar la escritura; falta demostrar fencing/reconciliación de una respuesta remota tardía tras pérdida de lease. | Pendiente: prueba de respuesta tardía y recuperación por pairToken/writer intent. |
| RES-26 | Corregido en esta PR: la actualización exige revision explícita; la revisión almacenada debe ser entero seguro positivo; se eliminan los fallbacks Number(revision) || 1 en la comparación. | Tests de regresión añadidos; pendiente CI del SHA final. |
| RES-27 | La matriz propuesta no se puede aplicar a los estados nativos Wix: la documentación oficial de Bookings Reader V2 establece que todos los paymentStatus están soportados para todos los booking status. | No restringir combinaciones nativas. Si CitasF2 requiere reglas internas adicionales, definirlas separadas y derivadas de su contrato; fuente: https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/query-extended-bookings. |
| RES-28 | Corregido en esta PR: merge por campo; null, vacío y objetos anidados incompletos no borran contacto ni metadatos ya conocidos. | Tests de regresión añadidos; cualquier borrado intencional requerirá operación explícita y allowlist. |

### Correcciones aplicadas en este lote

- bookingCore.js: validación estricta de revisión existente y merge conservador de campos/nested DTOs.
- reservas.web.js: aplica la ventana de fechas del calendario a getAvailableSlots, getCertifiedDualSlots y resolveStaffForSlot; rechaza servicios Bookings cuyo Wix Bookings onlineBooking.enabled no sea true y conserva la ruta de Pricing Plans; la revalidación interna de slots permanece separada.
- booking.core.concurrency.test.mjs: pruebas RES-26 y RES-28.
- No se ha cambiado el contrato público de reservas, la política de pagos, los locks, los tokens, los jobs ni el writer Wix.
- No se ha ejecutado Runtime, Preview, tenant E2E, pago ni mutación productiva.
