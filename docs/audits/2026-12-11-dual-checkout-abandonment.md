# Reserva dual: trazabilidad de checkout abandonado

**Fecha de decisión:** 2026-12-13  
**Política aprobada:** ventana de retención de 10 minutos desde el inicio del checkout.  
**Estado:** política funcional fijada; `checkoutStartedAt` y `cartId` ya se persisten en F1 (PR #1205). La cancelación automática sigue bloqueada por una condición de seguridad pendiente de validar en Runtime.

## Diagnóstico verificado en código

- `src/backend/booking/bookingSaga.js` crea F1 y F2 como dos reservas nativas independientes. Para canal `ONLINE`, crea un Cart V2 que contiene exclusivamente F1.
- `src/backend/booking/bookingCore.js:createBookingCartCheckout()` devuelve el `cartId` exacto de Cart V2.
- La saga persiste el `cartId` en la metadata de la proyección F1 de `CitasF2`; F2 se relaciona mediante `pairToken` y `linkedF1BookingId`.
- `reconcileInconsistentDualPairs()` procesa flags de inconsistencia y no constituye un reconciliador de abandono ordinario.
- No se ha verificado un mecanismo completo que libere ambas reservas cuando el checkout no se paga.

## Política aprobada: 10 minutos

El periodo empieza cuando el backend crea el checkout Cart V2 y entrega al cliente el acceso al checkout. No empieza cuando Wix termina clasificándolo como `ABANDONED`, porque ese estado puede aparecer después y no representa el momento en que comenzó la retención.

Contrato requerido para F1:

- Persistir `cartId` y `checkoutStartedAt` (timestamp UTC generado por backend al crear Cart V2).
- F2 no recibe un segundo carrito ni genera otro checkout; se vincula a F1 por `pairToken`.
- F1 y F2 permanecen bloqueadas durante 10 minutos completos desde `checkoutStartedAt`.
- Al superar los 10 minutos, el reconciliador debe consultar de nuevo el estado actual del checkout/carrito y del pedido/pago antes de tomar cualquier decisión.
- Si el checkout está recuperado, existe un pedido pagado, el pago está en curso/resultado incierto o no se puede verificar el estado, conservar las dos reservas y reintentar la reconciliación; nunca liberar por incertidumbre.
- Solo si se verifica que no hay pedido/pago completado ni recuperación y que el checkout sigue abandonado/no recuperado, cancelar F1 y F2 nativamente, de forma coordinada e idempotente.
- Verificar por lectura posterior que ambas reservas nativas están canceladas y que ambas proyecciones CMS reflejan el estado correcto. Si solo una fase se cancela o la lectura falla, marcar `REPAIR_REQUIRED`, alertar y no declarar liberado el hueco.
- Una llegada tardía de pago o recuperación debe bloquear la cancelación si se detecta antes de ejecutar el cambio nativo. Si el pago se confirma después de una cancelación ya completada, escalar a recuperación operativa; no recrear reservas automáticamente sin revalidar disponibilidad.
- El estado comercial de pago de la venta dual no debe confundirse con el estado de pago nativo de F2: F1 contiene el importe completo; F2 es técnica y `NO_FEE`, sin segundo cargo.

## Contrato oficial Wix SDK

- [Abandoned Checkouts API](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/introduction?apiView=SDK): Wix genera una entidad de checkout abandonado cuando el cliente inicia checkout y no completa la compra; la entidad incluye referencia al carrito/checkout.
- [Query Abandoned Checkouts](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/query-abandoned-checkouts?apiView=SDK): SDK `@wix/ecom`, namespace `abandonedCheckouts`; permite consultar por estado y paginar.
- [Get Abandoned Checkout](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/get-abandoned-checkout?apiView=SDK): la entidad expone `cartId` y estado `ABANDONED` / `RECOVERED`.
- Los callbacks SDK `abandonedCheckouts.onAbandonedCheckoutCreated/Recovered/Updated/Deleted` existen para apps; la documentación oficial indica que, al extender un sitio Wix, se debe usar Velo backend events y que el registro de callbacks SDK no está soportado para sitios.
- Velo documenta `wixEcom_onAbandonedCheckoutRecovered`, en Developer Preview, para la recuperación; los backend events solo se ejecutan en sitios publicados y no funcionan en Preview. No se debe inventar un handler Velo `wixEcom_onAbandonedCheckoutCreated`. La detección debe apoyarse en las capacidades SDK efectivamente disponibles en el sitio Wix Classic.

## Hallazgos adicionales de contrato (revisión 2026-12-13)

- `abandonedCheckouts.queryAbandonedCheckouts()` devuelve hasta 100 registros por página y permite filtrar por estado/fechas y paginar con cursor. **No declara `cartId` como campo filtrable**; el enlace exacto requiere recorrer resultados candidatos y comparar `abandonedCheckout.cartId` en código.
- `abandonedCheckouts.getAbandonedCheckout(abandonedCheckoutId)` vuelve a leer el estado actual por ID propio del abandono. Ese ID no es el `cartId`.
- El objeto Abandoned Checkout contiene `lineItems[].catalogReference.appId` y `catalogItemId`; la verificación debe exigir Wix Bookings (`13d21c63-b5ec-5912-8397-c3a5ddb27a97`) y el booking ID F1, no solo el carrito.
- `orders.searchOrders()` permite filtrar por `lineItems.catalogReference.appId`, `lineItems.catalogReference.catalogItemId` y `paymentStatus`. La búsqueda excluye por defecto órdenes con `status=PENDING` o `REJECTED`, que deben solicitarse expresamente. **Nunca devuelve órdenes `INITIALIZED`**, incluso con filtro; Wix indica que para leer una orden INITIALIZED se necesita su order ID.
- El código actual no persiste un order ID al recibir `ORDER_CREATED`: ese webhook solo registra el marcador idempotente. Por tanto, no existe una vía comprobada para recuperar por ID una orden INITIALIZED asociada al carrito desde el reconciliador.
- Cart V2 unifica carrito y checkout; no existe una entidad checkout independiente. `cartV2.deleteCart(cartId)` elimina el carrito, pero la documentación consultada no garantiza que invalide un intento de pago/checkout que ya esté en curso ni que impida una confirmación tardía.
- Por estas razones, no es seguro cancelar F1/F2 solo porque no aparezca una orden en `searchOrders` o porque exista un registro `ABANDONED`. La ausencia en búsqueda no prueba ausencia de una orden INITIALIZED o de una operación de pago en vuelo.

### Bloqueo de seguridad para la cancelación automática

Antes de activar el borrado del carrito y la cancelación nativa, hace falta una prueba controlada en el sitio Wix (no producción) que demuestre, con Cart V2 real, que:
1. Al vencer 10 minutos, el checkout ya no puede iniciar/completar un pago después de eliminar el carrito.
2. Una operación de pago que empezó antes del vencimiento no puede terminar cobrándose después de la cancelación de F1/F2.
3. El estado de la orden creada desde Bookings puede recuperarse sin depender de un evento tardío; si se crea una orden INITIALIZED, el sistema obtiene y persiste su ID o dispone de un método oficial para consultarla.
4. El proceso soporta recuperación de checkout, webhook duplicado, respuesta incierta y cancelación parcial.

Hasta que se demuestre lo anterior, el comportamiento correcto es **fail closed**: mantener F1/F2 bloqueadas, marcar la pareja para revisión/alerta y no liberar slots automáticamente. No se debe simular que los 10 minutos son un TTL duro si Wix aún permite completar el pago.

## Implementación pendiente

1. Diseñar y ejecutar la prueba Runtime controlada descrita arriba. No habilitar cancelación automática hasta demostrar invalidación efectiva del checkout y ausencia de pagos tardíos.
2. [Implementado en PR #1205] Persistir `checkoutStartedAt` en F1 antes de devolver el checkout al cliente, con timestamp UTC. La metadata queda junto al `cartId` en F1; F2 conserva la relación por `pairToken`.
3. Añadir un job de reconciliación frecuente (objetivo: cada minuto; la precisión real depende del scheduler Wix) que seleccione parejas vencidas por `checkoutStartedAt + 10 min`.
4. Comprobar pedido/pago, estado de recuperación, pairToken y las dos reservas nativas inmediatamente antes de cancelar.
5. Cancelar F1 y F2 con control de concurrencia, idempotencia y compensación; confirmar por read-back las dos reservas y sus proyecciones CMS.
6. Si la consulta externa es ambigua, el pedido está en estado intermedio, la pareja está incompleta o falla una escritura/lectura, conservar el bloqueo y abrir reparación/alerta.
7. Añadir pruebas para: pago antes de 10 min, pago justo al vencer, checkout recuperado, abandono real, duplicado de job, webhook duplicado, respuesta Wix incierta, cancelación parcial y pago tardío.
8. No notificar al cliente ni ejecutar reservas/pagos reales durante QA; usar datos sintéticos y Preview/runtime seguro.

## Verificación y límites

- [Verificado en código y CI, PR #1205] La saga captura `checkoutStartedAt` en UTC cuando el checkout URL está listo y lo persiste únicamente en `CitasF2.meta` de F1 junto al `cartId`. F2 mantiene el enlace mediante `pairToken`. Layer 1, Layer 2, suite offline completa, verificadores SDK y ESLint SUCCESS; secret scanning SUCCESS. `npm audit` y su informe quedaron SKIPPED.
- [Verificado en Runtime read-only] Una consulta anterior devolvió un checkout `ABANDONED` cuyas líneas pertenecían a Wix Stores, no a Wix Bookings; no era un checkout de reserva dual. No se atribuye ese checkout a una reserva.
- [Verificado en Runtime read-only] Las configuraciones observadas de F1/F2 eran F1 con precio y F2 oculta `NO_FEE`; esto no demuestra por sí solo el comportamiento de la saga completa.
- [Verificado en documentación SDK] La búsqueda de órdenes no devuelve estados `INITIALIZED`; el filtro por `cartId` no está disponible en Query Abandoned Checkouts; `deleteCart` no documenta invalidación de pagos en vuelo.
- [No comprobado] Que eliminar Cart V2 impida una finalización tardía de pago en un checkout abierto; este es el bloqueo P0.
- [No comprobado] Ejecución del reconciliador propuesto en Runtime, expiración real, cancelación nativa coordinada y read-back.
- Esta decisión documenta la política; no declara implementada la liberación automática.

## Actualización de revisión oficial y correlación de Order ID (2026-12-13)

### Contratos oficiales Wix contrastados

- [Get Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/get-order) permite recuperar un pedido por su **ID**, no por número. La consulta de pedidos no sustituye esta lectura cuando el estado es `INITIALIZED`.
- [Get Cart V2](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/cart-v2/get-cart) devuelve el carrito por `cartId`; la entidad incluye `orderPlaced` y `orderId` cuando el pedido está asociado. Debe usarse como correlación complementaria, validando identidad y estado, no como prueba de que un pago en curso no pueda liquidarse.
- [Delete Cart V2](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/cart-v2/delete-cart) documenta la eliminación del carrito. No promete invalidar una URL de checkout ya abierta ni cancelar un intento de pago iniciado. Sigue siendo obligatorio el test de carrera en Runtime.
- [Confirm Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/confirm-booking) y [Confirm Or Decline Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/confirm-or-decline-booking) indican expresamente que solo deben usarse con checkout personalizado, no con Wix eCommerce checkout. En eCommerce, Wix sincroniza el estado de la reserva con el `paymentStatus` del pedido correspondiente.
- [Cancel Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/cancel-booking) es la operación nativa para cancelar una cita; la liberación coordinada del par requiere ejecutar ambas cancelaciones, verificar por lectura posterior y tratar el resultado parcial como reparación, no como liberación completa.

### Cambio de código propuesto en PR #1209

- El evento Wix `ORDER_CREATED` contiene el ID nativo del pedido y sus líneas de catálogo.
- Antes de marcar el evento como procesado, el handler identifica líneas cuyo `catalogReference.appId` es Wix Bookings, localiza la proyección `CitasF2` del booking y persiste el `orderId` canónico.
- El cambio es solo de correlación. No marca el pedido como pagado, no cambia `bookingStatus`, no altera inventario y no escribe un segundo pago.
- Conflicto de pedido existente, fila CMS ambigua o error de escritura propagan fallo para que el evento pueda reintentarse.
- Esto permite consultar posteriormente un pedido `INITIALIZED` por su ID; no elimina la necesidad de probar qué ocurre cuando el evento llega tarde o no llega antes de expirar la retención.

### Segundo bloqueo P0: ciclo de vida nativo de F2

Se abrió [issue #1210](https://github.com/nachoortegazgz/marianmadridz/issues/1210). Solo F1 está incluido en el Cart V2 y en el pedido. F2 es técnica, `NO_FEE`, y no genera una línea de pedido ni un segundo checkout. Por ello, no se puede asumir que Wix la confirme automáticamente al pagarse F1. Tampoco se debe llamar a los dos métodos de confirmación anteriores dentro del flujo eCommerce, porque Wix lo prohíbe expresamente para ese tipo de checkout. La prueba requerida es crear un par sintético en entorno no productivo, pagar únicamente F1 con método de prueba y leer el estado nativo de ambas reservas.

### Estado y límites

- [Implementado y fusionado en PR #1209, commit `774bda421aac77d69076950cc3d89a92e374e03f`] Persistencia temprana de `orderId` en la fila CitasF2 de la reserva incluida en el pedido. CI offline completo, verificadores SDK Cart V2/eCommerce transactions/TPV y ESLint: éxito; secret scanning: éxito. `npm audit` y carga del informe permanecieron omitidos por configuración del workflow.
- [Pendiente de Runtime] Probar lectura de Cart V2 al vencer la ventana, orden `INITIALIZED`, checkout recuperado y pago en vuelo.
- [Pendiente de Runtime] Probar que borrar el carrito no permite un pago tardío.
- [Pendiente de Runtime] Demostrar que F2 pasa al estado nativo correcto tras el pago de F1.
- No se activa reconciliador de expiración ni cancelación automática. Hasta superar ambos bloqueos P0, la pareja permanece bloqueada ante cualquier estado ambiguo.

### Criterio de ingeniería profesional aplicado

La decisión de no liberar reservas ante incertidumbre sigue los patrones de transacciones distribuidas documentados por AWS y Microsoft:

- Una saga coordina transacciones locales y necesita compensaciones explícitas cuando una etapa falla; no equivale a una transacción ACID atómica entre Wix Bookings, eCommerce y CMS. La cancelación de F1 y F2 es una compensación coordinada y debe tener lectura posterior de ambos resultados ([AWS Saga patterns](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/saga-patterns.html), [Microsoft Saga pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/saga)).
- Las operaciones de saga deben ser idempotentes, usar bloqueo semántico frente a concurrencia y conservar trazabilidad suficiente para resolver resultados inciertos. No se puede asumir orden perfecto ni entrega única de eventos ([AWS Saga orchestration](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/saga-orchestration.html)).
- Los consumidores de eventos con entrega al menos una vez deben tolerar duplicados; cuando el orden importa, se necesita una clave de correlación/aggregate ID y una secuencia o verificación de estado ([Microsoft transactional outbox guidance](https://learn.microsoft.com/en-us/power-platform/architecture/reference-architectures/transactional-outbox-pattern)).
- Aplicación al caso Marian Madrid: `pairToken` identifica la pareja, `cartId` y `orderId` correlacionan el checkout/pedido, el bloqueo de los dos slots evita carreras y la cancelación solo podrá declararse completa tras leer ambas reservas como canceladas. Un timeout, webhook ausente, orden `INITIALIZED` no consultable o cancelación parcial mantiene el estado en reparación y no libera la disponibilidad.

Este criterio no es una política de retención adicional ni cambia los 10 minutos aprobados; establece cómo ejecutar la compensación de forma segura una vez superadas las pruebas de Runtime.
