# Capa 1 — reservas online: ronda de ejecución y contrato Wix

**Fecha de consulta de documentación:** 2026-12-13  
**Rama:** `fix/layer1-abandoned-checkout-reconciliation`  
**Base de esta rama:** `main` en `004a246ed87e14730f9a2bef4ba4aa7100775555`.  
**Alcance:** reserva online, Bookings V2, Cart V2/eCommerce, Wix Data y runtime Velo.  
**Regla de seguridad:** no se han creado reservas, cobros, cancelaciones, notificaciones ni cambios de configuración en Wix. No se ha activado ningún cron, webhook o flag.

## 1. Versión Wix instalada y superficie del sitio

Leído en el repositorio:

| Fuente | Valor |
|---|---|
| `package.json` | `@wix/bookings 1.0.1704`, `@wix/ecom 1.0.2539`, `@wix/data 1.0.527`, `@wix/sdk 1.21.17` |
| `wix.lock` | Resuelve las mismas versiones directas de Bookings, eCommerce y Data; incluye los paquetes auto-SDK asociados. |
| `wix.config.json` | `siteId=188bed94-177c-4bc9-a9f0-35080d874f3e`, `uiVersion=15941`. |
| Manifiesto de app | No hay `manifest.json` de aplicación en la raíz ni se trata de un proyecto Wix CLI app; es un sitio Velo. |
| Contexto del sitio | Marian Madrid Peluquería y Estética; Plan Premium; Editor clásico; Velo habilitado; Bookings instalado; zona `Europe/Madrid`; EUR. |

Las páginas consultadas son las referencias oficiales de los métodos Bookings V2, eCommerce, CMS Data Items y Velo. Los paquetes instalados identifican la versión SDK; la documentación pública consultada no presenta una instantánea histórica por cada patch de paquete. No se ha supuesto compatibilidad de un método no documentado.

## 2. Contratos oficiales W1–W8

Todas las fuentes siguientes fueron consultadas el **2026-12-13**. “Abierto” significa que la documentación oficial leída no garantiza ese comportamiento; no se sustituye por una suposición.

### W1 — Bookings V2: estado inicial y OFFLINE

**Contrato verificado**

- [About the Bookings APIs](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/introduction): estados `CREATED`, `PENDING`, `CONFIRMED`, `WAITING_LIST`, `CANCELED`, `DECLINED`. `CREATED` significa que el cliente aún no ha completado el pago, no aparece en el calendario y no bloquea disponibilidad. `CONFIRMED` sí aparece y bloquea disponibilidad.
- [Create Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking): la creación establece `status=CREATED` por defecto. El evento oficial [Booking Created](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/booking-created) incluye un payload de ejemplo con `status=CREATED`, `paymentStatus=NOT_PAID` y `selectedPaymentOption=OFFLINE`. El campo `selectedPaymentOption` expresa cómo pretende pagar el cliente. Para checkout eCommerce Wix sincroniza el estado de pago desde el pedido. La documentación no declara que `selectedPaymentOption=OFFLINE`, por sí solo, confirme automáticamente la reserva.
- En la saga online, F2 se crea con `selectedPaymentOption: OFFLINE`. El flujo online crea el Cart V2 de F1 y retorna antes del bucle de confirmación usado por la ruta presencial; no hay una llamada explícita a `confirmOrDeclineBooking` para F2 en esa rama.

**Actualización contractual:** [Mark Booking As Pending](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/mark-booking-as-pending) solo aplica a servicios con `onlineBooking.requireManualApproval=true` (salvo overwrite administrativo) y se reserva a pagos por checkout personalizado. Para Wix eCommerce checkout, Wix Bookings administra automáticamente los estados a partir del procesamiento del pago. No se debe llamar manualmente a `markBookingAsPending` para este flujo Cart V2.

**Lectura real del catálogo del sitio:** 94 servicios; 10 declaran `requireManualApproval=false`, 84 no incluyen el campo y ninguno declara `true` en la respuesta consultada. Un servicio tiene `onlineBooking.enabled=false`; 24 tienen `payment.options.online=false`. La ausencia de `requireManualApproval` se mantiene como no especificada; no se interpreta como true ni false.

**Consecuencia en código:** no inferir `CONFIRMED` ni `CREATED` terminal para F2 solo por OFFLINE. Registrar y leer el estado nativo devuelto por Wix; para Wix eCommerce, dejar que Wix sincronice estado de reserva/pago y no invocar el flujo de aprobación manual.

**Archivo afectado:** `src/backend/booking/bookingSaga.js` (creación F2 y bifurcación online); `src/backend/booking/bookingCore.js` (persistencia de proyección).

**Pendiente acotado:** la lectura actual no devuelve `requireManualApproval=true`; 84 servicios no exponen el campo. La regla de pago/status eCommerce sí queda documentada, pero una verificación completa por servicio requiere revisar los 84 valores omitidos en el panel o confirmar el significado del valor ausente con Wix.

### W2 — Bookings V2: cancelación

**Contrato verificado**

- [Cancel Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/cancel-booking): requiere la `revision` actual para evitar cambios en conflicto; la reserva se cancela siempre. Para appointments, el evento correspondiente se elimina del calendario.
- `waiveCharges=true` puede cancelar también el pedido eCommerce asociado solo si todas las líneas son Bookings, el pago está `NOT_PAID` o `PARTIALLY_PAID`, hay saldo pendiente positivo y no hay fees en la reserva ni fees adicionales en la línea. `waiveCharges` por defecto es `false`. `flowControlSettings.withRefund` es distinto y por defecto `false`.
- La referencia no declara una garantía de latencia de liberación de inventario ni idempotencia para una segunda cancelación.

**Consecuencia en código:** cualquier cancelación exige releer la reserva y su `revision` justo antes de actuar, verificar después y no activar `waiveCharges` ni `withRefund` por defecto. El nuevo reconciliador de abandono no cancela: no existe transacción atómica entre la lectura del pedido y la cancelación Bookings; un pago concurrente puede ganar esa carrera.

**Archivo afectado:** `src/backend/booking/bookingSaga.js` (`_compensateCreatedBookings`); `src/backend/crons.js` (`CANCEL_BOOKING`).

**Decisión abierta:** liberación “inmediata” e idempotencia/error de cancelación repetida no quedan demostradas por la documentación consultada.

### W3 — Exclusión nativa de Bookings

**Contrato verificado**

- [Bookings Writer V2 introduction](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/introduction): Wix Bookings previene doble reserva por defecto, pero reconoce que pueden ocurrir conflictos; entonces marca `doubleBooked=true` y requiere resolución manual. Recomienda consultar Time Slots V2 antes de crear/reprogramar.
- [Create Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking): especificar `resource` activa una comprobación de disponibilidad; la llamada falla si el recurso no está disponible. Si se omite `resource`, asignación y validación se difieren a la confirmación.

**Consecuencia en código:** Wix es la autoridad de disponibilidad nativa; la respuesta de Create Booking y `doubleBooked` son controles obligatorios. El lock local no puede presentarse como la garantía primaria del inventario de Wix ni elimina la necesidad de validar slots y comprobar el resultado.

**Archivo afectado:** `src/backend/booking/bookingCore.js` (clave/lock); `src/backend/booking/bookingSaga.js` (Time Slots, Create Booking y `_checkDoubleBookingFlag`).

### W4 — Cart V2, pedidos, pagos y abandono

**Contrato verificado**

- [Order Created](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/order-created): webhook de pedido creado.
- [Order Approved](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/order-approved): webhook de pedido aprobado.
- [Payment Status Updated](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/payment-status-updated): existe un evento específico de cambio de estado de pago. La colección de webhooks de Orders no incluye un webhook llamado `Order Paid`; no se debe inventar ese nombre.
- [Abandoned Checkout Created](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/abandoned-checkout-created), [Recovered](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/abandoned-checkout-recovered) y [Updated](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/abandoned-checkout-updated): existen como eventos de Abandoned Checkouts; la entidad expone `cartId` y estado `ABANDONED` / `RECOVERED`.
- [Query Abandoned Checkouts — SDK @wix/ecom](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/query-abandoned-checkouts?apiView=SDK): permite filtrar por `status`, paginar con cursor y devuelve hasta 100 registros por petición; la respuesta contiene `cartId`. El contrato consultado declara cerrada la lista de campos filtrables; no se debe asumir que `cartId` sea filtro. [Get Abandoned Checkout](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/get-abandoned-checkout?apiView=SDK) lee por el ID de la entidad de abandono, que no es el `cartId`.
- [About Backend Events — Velo](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/events/about-backend-events): para sitios Wix Editor/Studio se consumen eventos mediante Velo `events.js`; handlers SDK no están soportados para sitios extendidos. Los eventos backend solo se disparan en el sitio publicado, no en Preview.
- [Events — delivery](https://dev.wix.com/docs/overview/backend-services/events): entrega asíncrona y **at least once**; pueden duplicarse y llegar fuera de orden; los handlers deben ser idempotentes.

**Consecuencia en código:** `src/backend/events.js` ya maneja `wixEcom_onOrderCreated`, `wixEcom_onOrderPaymentStatusUpdated`, `wixEcom_onOrderUpdated` y `wixEcom_onOrderCanceled`. No contiene un handler Velo de abandono. La nueva función `reconcileAbandonedBookingCheckouts` importa `abandonedCheckouts.queryAbandonedCheckouts`, consulta `status=ABANDONED` con cursor y límite 100, cruza el `cartId` devuelto con `CitasF2.meta.cartId`, aplica TTL de 10 minutos y verifica pairToken, pedido y reservas nativas. Solo genera una alerta interna deduplicada; no cancela, reembolsa ni modifica CitasF2. El export se valida contra el SDK instalado por `scripts/verify-wix-ecom-cart-v2.mjs`.

**Archivo afectado:** `src/backend/events.js`, `src/backend/booking/bookingSaga.js`, `src/backend/crons.js`.

**Decisión cerrada en código:** la vía de abandono ordinario es polling por cron, no un callback SDK supuesto. El cron corre cada hora (`10 * * * *`) y crea `BOOKING_ABANDONED_CHECKOUT_REVIEW_REQUIRED` con `automaticCancellation=false`. La cancelación automática queda bloqueada deliberadamente por la ausencia de transacción atómica Orders↔Bookings y la semántica de `waiveCharges`.

### W5 — Eventos Bookings y entrega

**Contrato verificado**

- [Booking Created](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/booking-created) y [Booking Canceled](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/booking-canceled) son eventos Bookings V2 documentados.
- [Events — delivery](https://dev.wix.com/docs/overview/backend-services/events): entrega asíncrona, at least once, duplicados y posible desorden.
- `src/backend/events.js` exporta handlers Velo `wixBookings_onBookingCreated` y `wixBookingsV2_onBookingCanceled`, entre otros.

**Consecuencia en código:** tratar eventos como señales idempotentes, no como una transacción sincronizada ni como garantía de llegada dentro de un plazo. Mantener reconciliación periódica como red de seguridad. En Preview no se disparan los eventos reales.

**Archivo afectado:** `src/backend/events.js`, `src/backend/webhookEventClaims.js`, `src/backend/crons.js`.

### W6 — Wix Data: insert, update y exclusión

**Contrato verificado**

- [Insert Data Item — SDK @wix/data](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/insert-data-item?apiView=SDK): operación create-only; si el `_id` proporcionado ya existe, falla. No es un upsert.
- [Update Data Item — SDK @wix/data](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/update-data-item?apiView=SDK): actualiza un item existente y reemplaza el payload; no describe un compare-and-swap por revisión en la llamada SDK ordinaria.
- [Bulk Patch Data Items](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/bulk-patch-data-items): admite `condition.filter` y acciones de patch; los incrementos/decrementos son atómicos en servidor.
- [Bulk Patch Data Items — SDK](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/bulk-patch-data-items?apiView=SDK): expone `items.bulkPatch(dataCollectionId,itemIds,fieldModifications,options)`.
- [Eventual Consistency](https://dev.wix.com/docs/api-reference/business-solutions/cms/eventual-consistency): lecturas normales pueden ir a réplicas; `consistentRead: true` lee la instancia primaria actualizada.

**Consecuencia en código:** primitiva de exclusión usada por el proyecto: insert create-only con `_id` determinista para ganar la creación, seguido de `bulkPatchItems(..., { condition: { filter } })` para cambios condicionados por propietario/token/versión. La lectura del lock debe ser strong. No existe una transacción general multi-item/multi-colección documentada aquí; no tratar dos escrituras separadas como atómicas.

**Archivo afectado:** `src/backend/dataAccess.js` (`insertItem`, `bulkPatchItems`, `getItem`); `src/backend/booking/bookingCore.js` (`_getLock`, `_patchSlotLockConditionally`, fencing).

### W7 — Límites de ejecución Velo

**Contrato verificado**

- [Compute Features — Velo](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/limits-and-optimization/compute-features): Wix limita el tiempo de solicitudes frontend→backend y devuelve 504 al superar el máximo; la documentación advierte que el código puede seguir ejecutándose aunque la conexión con el cliente se cierre. El código instalado fija `SDK_CONFIG.TIMEOUTS.API_MS=15000`, `CHECKOUT_MS=20000`, `BOOKING_CREATION_MS=25000` y `WEBHOOK_MS=30000`; `DEFAULT_TIMEOUT_MS=15000` es el default compartido.
- [Using Velo with a Free Wix Site](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/premium-plans/using-velo-with-a-free-wix-site): para sitios Free documenta backend request timeout de 14 s.
- [Legacy Data, Compute, and Developer Tools Limits](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/premium-plans/legacy-data-compute-and-developer-tools-limits): para planes Premium legacy documenta backend request timeout de 14 s y Data request timeout de 5 s.
- [Velo Backend Events](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/events/about-backend-events): confirma que los handlers de sitios Wix Editor/Studio se definen en `events.js` y solo se disparan en sitio publicado; no publica una duración máxima del handler. No se ha encontrado un límite numérico de duración para cron job en la documentación oficial consultada.
- El sitio está en plan Premium, pero GetSiteContext no determina si es Premium nuevo o legacy. Wix documenta cómo distinguirlos en Dashboard > Settings > Manage plan > View Plan Features. La tabla legacy permite hasta 20 scheduled jobs y exige un intervalo mínimo de 1 hora; el `jobs.config` actual declara 15 jobs, varios cada 5, 15 o 30 minutos. Si el sitio es Premium legacy, esas frecuencias no cumplen el mínimo publicado. `runPendingCompensationsJob` sí está programado `30 * * * *` (una vez por hora).

**Comparación:** el timeout local de Bookings Writer es 25 s por creación, Cart V2 20 s y API 15 s. En el camino online dual, F1 y F2 se crean secuencialmente y después se crea Cart V2; el presupuesto nominal de esas tres llamadas ya suma hasta 70 s, sin contar disponibilidad, lecturas, persistencia ni reintentos. No hay un deadline global de saga en el código examinado. Si el sitio fuera Premium legacy, cada uno de esos límites locales supera los 14 s publicados para una solicitud backend. El Data request timeout de 5 s también es relevante para locks: `dataAccess.getItem()` llama a `elevatedGet` directamente y no aplica un `withTimeout` local de 15 s en esa ruta. No obstante, Wix dice que el código puede continuar después de cerrar la conexión; la hipótesis “el runtime mata necesariamente la función antes de ejecutar el timeout local” no queda probada. Tampoco hay evidencia documental suficiente para trasladar el número 14 s a los handlers de eventos o cron jobs.

**Consecuencia en código:** los side effects no pueden depender de que el catch del timeout en proceso siempre alcance a persistir la compensación. La cola durable y los reconciliadores son necesarios como recuperación independiente. El presupuesto total no está acotado por un deadline global y puede exceder cualquier límite de request.

**Archivo afectado:** `src/public/mmUtils.js`, `src/backend/booking/bookingSaga.js`, `src/backend/crons.js`, `src/backend/jobs.config`.

**Decisión abierta:** tipo de plan Premium (nuevo/legacy) y límite numérico real aplicable al sitio; límite específico de duración de cron/event handlers no publicado en las fuentes consultadas. `jobs.config` declara `executionConfig.timeout` de 60–300 s, pero no se ha verificado que esos campos sean límites runtime aceptados por Velo; no se consideran garantía del proveedor. El límite de frecuencia legacy (1 h) sí está documentado y puede afectar los jobs configurados cada 5–30 minutos.

### W8 — Consistencia de lectura

**Contrato verificado**

- [Wix Data and Eventual Consistency](https://dev.wix.com/docs/api-reference/business-solutions/cms/eventual-consistency): las lecturas normales pueden reflejar retrasos de replicación; `consistentRead=true` consulta la instancia primaria actualizada.
- `src/backend/dataAccess.js:302-326` traduce `CONSISTENCY.STRONG` a `{ consistentRead: true }`.
- `src/backend/booking/bookingCore.js` define `elevatedGet` llamando `dalGet(collection,id,"strong")`; `_getLock()` usa ese wrapper.

**Consecuencia en código:** la lectura del lock no usa la lectura eventual por defecto; la ruta examinada pide strong read. Mantenerlo como invariante y no sustituirlo por `getItem` sin consistencia. El contrato de consistencia no crea por sí solo una transacción distribuida.

**Archivo afectado:** `src/backend/dataAccess.js`, `src/backend/booking/bookingCore.js`.

## 3. Abandono de checkout: tabla de verdad

### Hechos del código actual

- `bookingSaga.js` persiste `checkoutStartedAt` y `cartId` en la metadata de la proyección F1 de `CitasF2`; F2 se relaciona mediante `pairToken`.
- La ventana documentada por la auditoría previa es de 10 minutos desde `checkoutStartedAt`.
- `runPendingCompensationsJob()` en `src/backend/crons.js:753-760` consulta exclusivamente `CONTROL_OPERATIVO` con `controlType = CONTROL_TYPE.COMPENSATION`, `status ∈ {PENDING, RETRYING, PENDING_RECOVERY}` y `attempts < MAX_COMPENSATION_ATTEMPTS`. Procesa acciones ya encoladas como `CANCEL_BOOKING`.
- `reconcileInconsistentDualPairs()` en `src/backend/crons.js:1453-1462` consulta flags de inconsistencia y pares por `pairToken` para comprobar integridad; no selecciona por `checkoutStartedAt`, TTL o estado del pedido y no es un reconciliador de abandono ordinario.
- La saga guarda `checkoutStartedAt` en la metadata F1 en `src/backend/booking/bookingSaga.js:2223-2225`; no existe consumidor de cron que use ese campo para caducar la pareja.
- Antes de esta rama no existía consulta de abandono. La nueva consulta hace el cruce `cartId` y valida `checkoutStartedAt + TTL`, `orderId`, estado del pedido y reservas nativas; los casos no correlacionados o inciertos no se cancelan.

**Respuesta directa:** el nuevo cron sí busca checkouts `ABANDONED`, cruza `cartId` con F1, aplica TTL, verifica pedido y reservas y abre una alerta manual deduplicada. No ejecuta cancelaciones automáticas. El job de compensaciones sigue procesando solo fallos explícitos encolados por la saga.

### Tabla cruzada

Regla de seguridad: nunca cancelar si el pedido está pagado o si el resultado del pedido es desconocido. Una lectura fallida del pedido o de la reserva equivale a desconocido, nunca a impagado.

| Pedido F1 | F2 nativa | TTL | Qué hace hoy el cron | Qué debería hacer | Hueco exacto |
|---|---|---|---|---|---|
| Impagado | CREATED | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | Mantener F1/F2; no liberar antes del TTL. | No existe selector de pares por TTL. |
| Impagado | CREATED | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | Consultar abandono real, pedido y ambas reservas; cancelar F1+F2 solo si impago y abandono están confirmados. | No consulta cartId/orderId/pairToken ni checkoutStartedAt+TTL. |
| Impagado | CONFIRMED | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | Mantener F1/F2; no liberar antes del TTL. | No existe selector de pares por TTL. |
| Impagado | CONFIRMED | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | Consultar abandono real, pedido y ambas reservas; cancelar F1+F2 solo si impago y abandono están confirmados. | No consulta cartId/orderId/pairToken ni checkoutStartedAt+TTL. |
| Impagado | CANCELED | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | Mantener F1; verificar y reconciliar la cancelación ya existente. | No existe selector de pares por TTL. |
| Impagado | CANCELED | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | Verificar F1; si impago y abandono están confirmados, cancelar F1; verificar F2 ya cancelada y reconciliar proyecciones. | No consulta cartId/orderId/pairToken ni checkoutStartedAt+TTL. |
| Impagado | DESCONOCIDO | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | Mantener F1/F2; no liberar antes del TTL. | No existe selector de pares por TTL. |
| Impagado | DESCONOCIDO | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; lectura nativa incierta, retener y escalar. | No consulta cartId/orderId/pairToken ni checkoutStartedAt+TTL. |
| Pagado | CREATED | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; preservar reserva y conciliar el estado nativo. | El cron no cruza el estado del pedido con el par. |
| Pagado | CREATED | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; preservar reserva y conciliar el estado nativo. | El cron no cruza el estado del pedido con el par. |
| Pagado | CONFIRMED | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; preservar reserva y conciliar el estado nativo. | El cron no cruza el estado del pedido con el par. |
| Pagado | CONFIRMED | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; preservar reserva y conciliar el estado nativo. | El cron no cruza el estado del pedido con el par. |
| Pagado | CANCELED | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; conciliar pedido pagado con Bookings y escalar divergencia. | El cron no cruza el estado del pedido con el par. |
| Pagado | CANCELED | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; conciliar pedido pagado con Bookings y escalar divergencia. | El cron no cruza el estado del pedido con el par. |
| Pagado | DESCONOCIDO | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; conciliar pedido pagado con Bookings y escalar divergencia. | El cron no cruza el estado del pedido con el par. |
| Pagado | DESCONOCIDO | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; conciliar pedido pagado con Bookings y escalar divergencia. | El cron no cruza el estado del pedido con el par. |
| Desconocido | CREATED | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; resultado de pago desconocido, mantener retención y resolver la incertidumbre. | No hay guard de pago ni reconciliador de abandono. |
| Desconocido | CREATED | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; resultado de pago desconocido, mantener retención y resolver la incertidumbre. | No hay guard de pago ni reconciliador de abandono. |
| Desconocido | CONFIRMED | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; resultado de pago desconocido, mantener retención y resolver la incertidumbre. | No hay guard de pago ni reconciliador de abandono. |
| Desconocido | CONFIRMED | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; resultado de pago desconocido, mantener retención y resolver la incertidumbre. | No hay guard de pago ni reconciliador de abandono. |
| Desconocido | CANCELED | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; resultado de pago desconocido, mantener retención y resolver la incertidumbre. | No hay guard de pago ni reconciliador de abandono. |
| Desconocido | CANCELED | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; resultado de pago desconocido, mantener retención y resolver la incertidumbre. | No hay guard de pago ni reconciliador de abandono. |
| Desconocido | DESCONOCIDO | No vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; resultado de pago desconocido, mantener retención y resolver la incertidumbre. | No hay guard de pago ni reconciliador de abandono. |
| Desconocido | DESCONOCIDO | Vencido | Nada para abandono ordinario; solo procesa una compensación explícita ya encolada. | No cancelar; resultado de pago desconocido, mantener retención y resolver la incertidumbre. | No hay guard de pago ni reconciliador de abandono. |

**Importante sobre las compensaciones explícitas:** `runPendingCompensationsJob()` ejecuta filas `CANCEL_BOOKING` ya encoladas por fallos explícitos previos a devolver el checkout; verifica el estado nativo de la reserva, pero no consulta el pedido. El nuevo reconciliador de abandono NO reutiliza esa ruta. Si se pretendiera ampliar el worker a abandonos, antes habría que añadir una guard autoritativa de pago y resolver la carrera Orders↔Bookings.
**Conclusión:** L1-03 queda cubierto para detección, correlación y escalado manual. La cancelación automática permanece bloqueada intencionadamente: Wix Bookings exige `revision`, `waiveCharges` puede afectar al pedido eCommerce y no existe transacción atómica que cierre la carrera entre pago y cancelación. Las reservas `CREATED` no bloquean disponibilidad según W1, por lo que no se justifica cancelar para liberar capacidad.

## 4. Recurso real protegido por cada lock

| Recurso | Mecanismo actual | Garantía nativa Wix | Hueco real |
|---|---|---|---|
| Slot exacto por servicio/recurso/intervalo | `generateSlotKey(serviceId, resourceId, start, end)` + `SLOT_LOCK` en `CONTROL_OPERATIVO`; adquisición create-only y renovación/reclaim con `bulkPatchItems` condicionado por owner/token/version | Bookings Writer V2 previene dobles reservas por defecto; con `resource` realiza disponibilidad y falla si no está disponible; puede marcar `doubleBooked` en conflicto | El lock no es la autoridad de inventario. La clave incluye prefijo del serviceId y minutos exactos; no bloquea por sí sola solapamientos parciales ni servicios distintos sobre el mismo recurso. Wix debe validar el recurso real. |
| Operación/par F1-F2 | `pairToken` como `_id` de transacción en `CONTROL_OPERATIVO`, hash de payload, estado/lease/versión y `writerIntent` por fase | Bookings tiene multi-service booking nativo, pero el código crea dos single-service bookings independientes | Protege la idempotencia/estado de la saga, no una transacción atómica entre dos Bookings y CMS. |
| Pedido/Cart V2 | `cartId` persistido en metadata F1; order events y payment-status event con claims idempotentes | eCommerce es autoridad del pedido/pago; Bookings sincroniza payment status desde el pedido correspondiente | No hay lock de pedido en `SLOT_LOCK`; no hay conciliación de abandono ordinario por cartId en cron. |
| Confirmación | La saga confirma solo en la ruta no-online; en online crea Cart V2 y retorna antes del bucle de confirmación presencial. Webhooks actualizan proyecciones con claims. | Bookings controla estado nativo y permisos de confirmación | El slot lock no sustituye ownership ni pago; la confirmación debe basarse en estado nativo/pedido y evento autenticado/idempotente. |

**Respuesta:** el lock SLOT_LOCK protege un identificador de slot lógico exacto (serviceId + resourceId + start/end). El lock pairToken protege la ejecución idempotente de la saga. Ninguno bloquea el pedido ni constituye una transacción de confirmación. Wix Bookings aporta la protección primaria de disponibilidad nativa, con conflictos excepcionales detectables por `doubleBooked`.

## 5. Parches de esta rama

### P-A — fail closed en `_getLock()` — ya integrado en main

- El commit base `5f2190d65d2cc0e35701ecc6f2ade87cb2d75a58` ya contiene la eliminación del `.catch(() => null)` y propaga fallos DAL de lectura de locks.
- Main incluye `BCORE-LOCK-07`: inyecta un fallo de lectura del adaptador; verifica que `_unlockSlotKey` devuelve `LOCK_RELEASE_FAILED` con `errorCode=CMS_UNAVAILABLE` y que una segunda adquisición devuelve `DATABASE_ERROR`, sin tratar el lock como ausente.
- Llamadores examinados: `_lockSlotKeyOrFail`, `_unlockSlotKey`, `_renewLock`. No se duplica el parche en esta PR.

### P-B — regresión calendario

- La corrección de producción `_readDate() -> isDateYmd()` ya estaba en `main`; no se duplica.
- Esta rama amplía pruebas para `2026-02-30`, `2026-02-29`, mes 13, mes 00, día 00 y fecha bisiesta válida `2024-02-29`, e incorpora el contrato de fechas en Layer 1.

### P-C — offsets explícitos de Madrid

- La conversión local sin offset ya rechazaba huecos y solapamientos DST en `main`.
- Esta rama valida que un timestamp con offset numérico represente exactamente la misma hora de pared en `Europe/Madrid`. Un offset numérico contradictorio se rechaza; durante el solapamiento otoñal se aceptan los dos offsets que realmente corresponden a Madrid como desambiguación explícita.
- Un sufijo `Z` se conserva como instante UTC absoluto en el helper genérico, necesario para timestamps nativos Wix; no se reinterpreta como hora de pared local. En la frontera pública de reserva, F1 y F2 invocan el helper con `rejectUtcZ: true`, por lo que un cliente no puede enviar `Z` como si fuera hora local Madrid.
- Tests: primavera 2026, otoño 2026, offsets numéricos +01/+02 válidos/contradictorios, Z UTC interno y rechazo Z en entrada de cliente.

### Limpieza de deuda aplicada

- Eliminada la segunda validación de intervalo F1 basada en `Date.parse(f1LocalStart/f1LocalEnd)`. Era redundante y dependía de la zona horaria del runtime; la validación canónica ya convierte ambos extremos con `getUtcDateFromMadridLocal(..., { rejectUtcZ: true })` y compara instantes UTC reales.
- Añadida regresión `BOOKING-DATE-INPUT-03`: exige comparación por `getTime()` de los instantes validados y prohíbe reintroducir `Date.parse` sobre las cadenas locales F1/F2.
- No se retiraron locks, fencing, heartbeat, compensación, idempotencia, doble servicio ni guards de pago/ownership.

### Validación

**CI ejecutado en PR #1303, código commit `56c6f0ee3a3a62ffb39c9d802a532f8dfe7364aa`:** `npm run test:layer1` — 53 suites, 682 PASS, 0 FAIL; `npm run test:layer2` — 33 suites, 419 PASS, 0 FAIL; `npm test` — 153 suites, 1418 PASS, 0 FAIL; tests SKIPPED: 0. `booking.client-date-input.contract.test.mjs`: 2/2 PASS; `mmUtils.money.contract.test.mjs`: 7/7 PASS; `booking.core.concurrency.test.mjs`: 58/58 PASS. `npm run lint`: SUCCESS. Salida literal: [GitHub Actions run 49129895629](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49129895629). El workflow omitió `npm audit` como paso separado; no es un test omitido. CI offline no acredita Wix Runtime ni ejecución de eventos reales. No se han ejecutado efectos externos.

## 6. Ronda de ejecución: reconciliación segura de abandonos

### Código añadido

- `src/backend/crons.js`: `reconcileAbandonedBookingCheckouts`.
- `src/backend/jobs.config`: nuevo job `10 * * * *` (una ejecución por hora, compatible con el mínimo de una hora documentado para Premium legacy).
- `src/backend/tests/loader.mjs`: mock del namespace `@wix/ecom::abandonedCheckouts`.
- `src/backend/tests/crons.abandoned-checkout-reconciliation.test.mjs`: cobertura de expiración, correlación, pago confirmado, pedido desconocido, pareja dual incompleta, idempotencia de alerta y ausencia de writers.
- `src/backend/tests/run-layer1.mjs`: suite añadida al gate Layer 1.
- `scripts/verify-wix-ecom-cart-v2.mjs`: comprueba que la versión instalada de `@wix/ecom` exporta `abandonedCheckouts.queryAbandonedCheckouts`.

### Invariantes del nuevo cron

1. Consulta solo `status=ABANDONED`, pagina con cursor y máximo 100 filas por petición.
2. Lee CitasF2 con consistencia fuerte y límite de 1000; si el conjunto está truncado, falla cerrado.
3. Correlaciona únicamente por `cartId`; no usa email, nombre, importe ni aproximaciones.
4. Aplica TTL de 10 minutos desde `meta.checkoutStartedAt`.
5. Verifica F1/F2, `pairToken`, `linkedF1BookingId`, `orderId`, `paymentStatus` y estado nativo de cada reserva.
6. Solo crea una alerta interna deduplicada. Pago confirmado, pago parcial, estado desconocido, pedido no enlazado, booking no verificable o pareja inconsistente nunca desencadenan cancelación.
7. No ejecuta `cancelBooking`, `waiveCharges`, reembolsos, escrituras CitasF2 ni movimientos de caja.

### Lectura de estado real del sitio (solo lectura)

Sitio: `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado **Draft**, plan mostrado **Premium**, Editor clásico, Velo activo, timezone `Europe/Madrid`.

| Lectura | Resultado |
|---|---:|
| Servicios Bookings | 94 |
| `requireManualApproval=true` | 0 |
| `requireManualApproval=false` | 10 |
| `requireManualApproval` ausente | 84 |
| `onlineBooking.enabled=false` | 1 |
| `payment.options.online=false` | 24 |
| Checkouts `ABANDONED` | 1 |
| Registros CitasF2 leídos | 20 |
| Registros CitasF2 con `meta.cartId` | 0 |
| Correlaciones entre el checkout abandonado y CitasF2 | 0 |

El único checkout abandonado observado tiene fecha de creación `2026-11-25T13:51:13.291Z`; no se ha encontrado un registro CitasF2 con su `cartId`. No se ha abierto ni alterado ese checkout. La consulta CitasF2 devolvió 20 registros: `paymentStatus` = 17 `NOT_PAID`, 2 `PENDING_LEDGER`, 1 `EXEMPT`; `bookingStatus` = 17 `CONFIRMED`, 3 `PENDING`; booking types = 10 `SIMPLE`, 5 `DUAL_F1`, 5 `DUAL_F2`. Ningún registro leído contenía `meta.cartId`, por lo que no se infiere que el checkout corresponda a una reserva.

### Límites pendientes de ejecución real

- El sitio está en **Draft**: los eventos backend Velo no se disparan en Preview/Draft; no se ha publicado ni activado el cron.
- El plan aparece como Premium, pero no se ha podido distinguir Premium nuevo de Premium legacy. El nuevo job es horario; los jobs existentes con 5/15/30 minutos requieren revisión antes de publicar si el plan es legacy.
- Los 84 servicios que omiten `requireManualApproval` necesitan aclaración de Wix o inspección del panel; no se ha supuesto un default.
- La ejecución offline no acredita el comportamiento de `queryAbandonedCheckouts` en Velo Runtime. El gate SDK comprueba el export del paquete, no la autorización efectiva del sitio.
- La cancelación automática no forma parte del cron: la falta de transacción distribuida Orders↔Bookings y el efecto opcional `waiveCharges` mantienen ese paso en revisión manual.