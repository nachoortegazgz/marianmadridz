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
| RES-15 | Corregido en código: los tres métodos públicos limitan fechas a la ventana del calendario y rechazan servicios Bookings sin onlineBooking.enabled=true; Pricing Plans no se bloquean. Persiste el rate limit anónimo global cuando no hay memberId/IP disponible. | CI PASS en SHA 3ddd36d3f48e4a168bfde1b8d797693305d1e551; falta rate limit por visitante/IP soportado oficialmente por Wix. |
| RES-16 | Corregido e integrado por PR #2072: retirado el webMethod público `resolveStaffForSlot`; métodos públicos de disponibilidad ignoran el resourceId legacy y devuelven DTO allowlist sin identificadores/nombres de staff/recursos. | CI PASS en SHA `a05e63f12015e1eb26eb85e6d82df31dab9823bf`; runtime y consumidores externos del tenant aún no verificados. |
| RES-17 | Parcial, PR #2072 integrada: tokens nuevos CSPRNG 256-bit, SHA-256, propósito, ACTIVE/TTL, consumo único y errores uniformes; legacy UUID v4 temporal. Confirmación aún acepta token en query y no hay emisor guest/consumidor frontend localizado en repo. | CI PASS en SHA `a05e63f12015e1eb26eb85e6d82df31dab9823bf`; pendiente transporte sin query, productor guest legítimo e invalidación al cancelar. |
| RES-18 | Corregido: consumo condicional CAS; PR #2072 añade prueba offline de 20 consumidores simultáneos con exactamente un éxito. | CI PASS en SHA `a05e63f12015e1eb26eb85e6d82df31dab9823bf`; Runtime aún no probado. |
| RES-19 | Parcial corregido: Cart V2 registra cartId en writerIntent antes de validar/calcular; persiste CHECKOUT_READY y, si deleteCart falla, CLEANUP_REQUIRED con errorCode y timestamp. | CI PASS en SHA aebe6c7ebb5d1d5d5aa9dfa0ae8f271e4029dd84; sigue pendiente reconciliador operativo de CLEANUP_REQUIRED, sin job activo. |
| RES-20 | Corregido e integrado por PR #2077: la saga calcula el importe completo desde el snapshot nativo de servicio + add-ons; bloquea online si el snapshot requiere reconciliación; Cart V2 compara `priceSummary.subtotal` en céntimos, rechaza descuentos/cupones/entrega/cargos extra y mantiene impuestos dentro del total calculado. | CI PASS en head `d8717583e761aba0f941b6ecd990fc3a67bd47fb`: Layer 1 62/849, Layer 2 42/417, suite 197/1.696/0. Runtime/tenant pendientes. |
| RES-21 | Corregido en código: lee la reserva nativa antes de crear carrito y vuelve a leerla antes de devolver checkout; exige CREATED, ONLINE, sin pago, misma revisión/servicio/contacto/fechas y fecha futura. Si cambia, no devuelve URL y borra el carrito. | CI PASS en SHA c1d0006084711e9ddfef599fc9dc2493ce4d0396; Runtime pendiente. |
| RES-22 | Corregido e integrado por PR #2077: el DTO público devuelve `bookingReference` `MM-` + 12 hex del GUID y no devuelve el bookingId nativo; la página y el widget muestran esa referencia y omiten el ID interno de F2. `totalAmount` se conserva porque el ticket de confirmación lo necesita. | CI PASS en head `d8717583e761aba0f941b6ecd990fc3a67bd47fb`; tests de whitelist y ausencia del GUID nativo incluidos. Runtime pendiente. |
| RES-23 | Pendiente: getCartV2CheckoutUrl se ejecuta con dos reintentos; no hay persistencia de la primera URL ni clave de sesión idempotente visible en el flujo. | Pendiente: validar semántica oficial Wix y elegir entre no reintentar o persistir sesión estable. |
| RES-24 | Parcial: locks usan token de fencing, versión CAS, heartbeat y expiración; liberación best-effort solo registra error y se conservan locks para reparación en ciertos fallos. | Pendiente: medir/conciliar locks activos y expirados con un mecanismo ya autorizado; no añadir jobs activos. |
| RES-25 | Parcial: la saga registra writerCallStartedAt antes de invocar Wix y comprueba heartbeat antes de iniciar la escritura; falta demostrar fencing/reconciliación de una respuesta remota tardía tras pérdida de lease. | Pendiente: prueba de respuesta tardía y recuperación por pairToken/writer intent. |
| RES-26 | Corregido en código: la actualización exige revision explícita; la revisión almacenada debe ser entero seguro positivo; se eliminan los fallbacks Number(revision) || 1 en la comparación. | CI PASS en SHA 3ddd36d3f48e4a168bfde1b8d797693305d1e551. |
| RES-27 | La matriz propuesta no se puede aplicar a los estados nativos Wix: la documentación oficial de Bookings Reader V2 establece que todos los paymentStatus están soportados para todos los booking status. | No restringir combinaciones nativas. Si CitasF2 requiere reglas internas adicionales, definirlas separadas y derivadas de su contrato; fuente: https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/query-extended-bookings. |
| RES-28 | Corregido en código: merge por campo; null, vacío y objetos anidados incompletos no borran contacto ni metadatos ya conocidos. | CI PASS en SHA 3ddd36d3f48e4a168bfde1b8d797693305d1e551; cualquier borrado intencional requiere operación explícita y allowlist. |

### Correcciones aplicadas en este lote

- bookingCore.js: validación estricta de revisión existente y merge conservador de campos/nested DTOs.
- reservas.web.js: aplica la ventana de fechas del calendario a getAvailableSlots, getCertifiedDualSlots y resolveStaffForSlot; rechaza servicios Bookings cuyo Wix Bookings onlineBooking.enabled no sea true y conserva la ruta de Pricing Plans; la revalidación interna de slots permanece separada.
- booking.core.concurrency.test.mjs: pruebas RES-26 y RES-28.
- RES-16/RES-17: se reduce el DTO público de disponibilidad, se retira el resolver de staff anónimo y se endurece el almacenamiento de tokens; la URL con token sigue pendiente. RES-20/RES-22 se registran en el lote siguiente. No se modifican writer Wix, pagos reales, locks, jobs ni políticas del tenant.
- No se ha ejecutado Runtime, Preview, tenant E2E, pago ni mutación productiva.


## Segunda pasada RES-16/RES-17 — implementación en rama (2026-12-28)

**Baseline:** `main` `318d968f0b49c281ffe3f332e61a7d2f1dda8ec6`.
**Rama:** `fix/res16-res17-public-booking-surface-20261228`.

- RES-16: el endpoint `resolveStaffForSlot` público se retiró al no existir consumidores en el código versionado. La asignación interna `_resolveStaffForSlotInternal` se conserva para la saga. Los dos métodos públicos de disponibilidad mantienen compatibilidad posicional pero ignoran el filtro de recurso; el DTO se construye por allowlist, conservando el contrato mínimo usado por la página y suprimiendo `resourceId`, `candidateResourceIds`, `resourceName` y objetos nativos de slot.
- RES-17: tokens nuevos generados con `node:crypto` (`randomBytes(32)`), 43 caracteres base64url; el CMS guarda SHA-256, nunca el bearer. El registro queda ligado a bookingId, serviceId, expiración y propósito. Se conserva lookup legacy limitado a UUID v4 para tokens ya emitidos; no se reemiten credenciales de baja entropía. Los fallos de token en el endpoint de lectura comparten `NOT_AVAILABLE`.
- La prueba de concurrencia pasa de 2 a 20 consumidores simultáneos; se añade prueba de DTO público sin identificadores internos y de token CSPRNG/hash/purpose.
- Límite RES-17 todavía abierto: `ConfirmacionReserva.q5vps.js` sigue leyendo `displayToken` desde `location.query()`. No se cambia a fragment/session storage sin validar el contrato real de retorno del checkout y el productor del token. No se localizó productor anónimo ni invocación frontend de `generateDisplayToken` en el repositorio. La exposición de URL/logs/analytics y la invalidación proactiva por cancelación requieren cierre adicional.
- No se ejecutó Wix Preview/Runtime, no se cambió configuración del tenant, no se publicó y no se realizaron reservas ni pagos.
- CI PASS sobre SHA `e73146eae031ce0704c1699f663b032df07285b1`: Layer 1 62 suites / 842 tests; Layer 2 42 / 417; suite completa 197 / 1.689 / 0 fallos; Wix platform guards y Markdown local links PASS. Este SHA es el validado; cualquier cambio posterior requiere nueva CI.


## Segunda pasada RES-20/RES-22 — implementación en rama (2026-12-28)

**Baseline:** `main` `815d18d154822a9c000001b37d4a7df6c994b5e3`.
**Rama:** `fix/res20-res22-cart-amount-public-reference-20261228-v2` (actualizada desde el HEAD actual de main).

- RES-20: `bookingSaga.js` deriva `expectedOnlineBookingAmountMinor` del snapshot calculado desde servicio nativo y add-ons; si falta precio reconciliable, no inicia checkout. `bookingCore.js` compara el subtotal Cart V2 con ese importe en céntimos. La semántica Cart V2 distingue subtotal (tras descuentos de línea y antes de descuentos de carrito, entrega, impuestos y fees); por eso se permiten impuestos y se rechazan descuentos, cupones, entrega y fees no contemplados. El total Cart V2 sigue reconciliándose con payNow + payLater.
- RES-22: el endpoint de confirmación deja de devolver `bookingId`; devuelve `bookingReference` `MM-` derivada de 12 hex del GUID. La página y el widget muestran esa referencia; no transmiten el GUID F1/F2 en el payload de presentación. `totalAmount` se conserva porque el ticket de confirmación lo necesita.
- Tests añadidos: mismatch de subtotal, impuesto válido, descuentos/cupones/fees, requisito de snapshot completo en saga, whitelist de referencia pública y ausencia del GUID nativo.
- CI PASS sobre SHA `bbb2644dc54d85eb011075692517f1ce1733dea4`: Layer 1 62 suites / 849 tests; Layer 2 42 / 417; suite completa 197 / 1.696 / 0 fallos; Wix platform guards y Documentation quality PASS. El commit actual de esta rama contiene además la consolidación documental y se volverá a validar.
- Sin Preview/Runtime, tenant, pagos, publicación ni mutaciones productivas.
