# P0-02 — Autoridad de pedidos, pagos y transacciones Wix

**Fecha:** 2026-12-13  
**Base:** main / fdc291a2d1dbf58b880dd6790ba8b70b03a021ba  
**Sitio:** Marian Madrid Peluquería y Estética  
**Alcance:** solo lectura Wix REST + inspección de código y documentación oficial. Sin mutaciones.

## Resultado

**P0-02 — PASS en resolución de autoridad y mapeo de identificadores.**  
**PENDIENTE de implementación:** conectar los productores de transacciones y pagos a la captura raw y demostrar su entrega real en Runtime. Este PASS no significa que la captura esté activa.

## 1. Decisión SSOT de pedidos

La fuente autoritativa del pedido es la **Wix eCommerce Orders API**, no la colección CMS Stores/Orders.

Evidencia de lectura del sitio:

| Comprobación | Resultado |
|---|---:|
| eCommerce Orders API — Search Orders | 34 pedidos |
| CMS eCommerce/Orders — Count + Query, consistentRead | 34 |
| IDs CMS eCommerce/Orders coincidentes con Orders API | 34/34 |
| CMS Stores/Orders — Count + Query, consistentRead | 1 |
| Grupos devueltos por Order Transactions para los 34 order IDs | 34/34 |

La búsqueda de pedidos devolvió líneas cuyo appId corresponde tanto a Wix Bookings como a Wix Stores. Por tanto, el endpoint eCommerce unificado cubre pedidos de ambos orígenes instalados; no se debe dividir la autoridad en dos colecciones CMS por aplicación.

La colección Stores/Orders está documentada por Wix como una colección de sistema de solo lectura: read ADMIN, create/update/remove no permitidos. Su único registro en este corte no sustituye a eCommerce Orders. La colección CMS eCommerce/Orders coincide por ID con la API en este corte, pero la autoridad de evento sigue siendo la API eCommerce y sus eventos nativos; la colección CMS no sustituye el historial de eventos/revisiones.

**Corrección del inventario P0-01:** allí se consignó eCommerce/Orders = 1. La relectura directa de P0-02 mediante Count Data Items y Query Data Items, ambos con consistentRead, devuelve 34; Search Orders también devuelve 34 y los 34 IDs coinciden. La cifra anterior queda corregida a 34 y no debe reutilizarse como dato actual.

## 2. Decisión SSOT de pagos y transacciones

No hay una única colección CMS de pagos que sea fuente completa. Hay dos fuentes Wix complementarias, con semánticas distintas:

1. **Wix Cashier Transactions List**: historial de transacciones de pago a nivel del sitio, independientemente del PSP. Es una lectura de historial/snapshot, paginable y filtrable; sirve para reconciliación y recuperación, no sustituye al evento original.
2. **Wix eCommerce Order Transactions API**: registros de pagos y refunds asociados a cada pedido eCommerce. Es la fuente para consultar la relación pedido ↔ pagos/refunds, pero Wix documenta expresamente que esta API registra los pagos y reembolsos y no ejecuta el movimiento de dinero.
3. **Wix Cashier Payment Event**: webhook recomendado por Wix para notificar transacciones creadas/actualizadas de todos los PSP. Para los reembolsos, Wix remite a Refund Created y Refund Updated. Una integración específica de Wix Payments por sí sola no cubriría otros proveedores.

Resultado de lectura del sitio:

| Comprobación | Resultado |
|---|---:|
| Cashier Transactions List | 8 transacciones |
| Transacciones con wixAppOrderId | 8 |
| wixAppOrderId únicos | 8 |
| wixAppOrderId enlazados con un eCommerce order ID | 8/8 |
| Order Transactions API — payments | 8 |
| Order Transactions API — refunds | 1 |
| Pedidos con grupo de transacciones | 34/34 |

Distribución agregada Cashier observada: POS Cash 5, Pay in Person 2, Credit/Debit Cards 1; estados APPROVED 7 y REFUND 1. No se han leído ni reproducido datos de comprador, datos de tarjeta, importes ni identificadores individuales.

### Vínculo correcto Cashier → eCommerce

El esquema oficial de Cashier define Transaction.order.id y Transaction.order.description.wixAppOrderId. En la lectura real, order.id no coincide con los IDs de eCommerce; el campo que enlaza los dos dominios es **order.description.wixAppOrderId**. Los 8 valores únicos de ese campo coinciden con 8 pedidos eCommerce.

Regla contractual:
- Conservar Cashier transactionId y Cashier order.id como identificadores propios de Cashier.
- Conservar order.description.wixAppOrderId como referencia externa del pedido Wix eCommerce.
- No reemplazar un ID por el otro ni deducir el vínculo usando número visible de pedido, importe o nombre de cliente.

## 3. Eventos que deben capturarse por separado

| Hecho | Fuente/evento | Estado de código verificado |
|---|---|---|
| Pedido creado/actualizado/cancelado | Wix eCommerce Orders Velo events | Hay exports en events.js |
| Cambio de estado de pago del pedido | wixEcom_onOrderPaymentStatusUpdated | Hay export; es estado del pedido, no transacción individual |
| Pago/refund añadido o pago actualizado en pedido | wixEcom_onOrderTransactionsUpdated (Velo) / Order Transactions Details Updated (app webhook) | El Velo event está documentado; el repositorio tiene una prueba negativa que prohíbe exportarlo actualmente |
| Transacción Cashier creada/actualizada | Wix Cashier Payment Event | No se encontró handler ni suscripción/delivery acreditada |
| Refund Cashier creado/actualizado | Refund Created / Refund Updated | No se encontró handler ni suscripción/delivery acreditada |
| Historial de pagos/refunds por pedido | Order Transactions API | Se usa en lógica de conciliación; no hay captura raw append-only acreditada |
| Historial de transacciones del sitio | Cashier Transactions List | No se encontró consumidor en el repositorio |

El evento Velo onOrderTransactionsUpdated aparece en la documentación de Wix, pero no se considera activo ni apto para producción hasta verificar disponibilidad real y entrega en Runtime. La suite actual events.backend-events.contract.test.mjs contiene una aserción explícita que exige que events.js NO exporte wixEcom_onOrderTransactionsUpdated; no se elimina esa protección en P0-02. El webhook de app Order Transactions Details Updated y los webhooks Cashier requieren demostrar una suscripción real y su receptor/autenticación.

Los handlers estables existentes en events.js son order created, updated, canceled y payment status updated. Su procesamiento operativo/fiscal no equivale a conservar el payload original. La lectura de Order Transactions utilizada por la conciliación de refunds tampoco es un evento original.

## 4. Contrato de captura acordado

- Un evento de pedido es un hecho independiente de un pago, una transacción Cashier o un refund.
- Un pago por pedido es un registro independiente; no consolidar varios pagos en una única fila ni inferir cobro a partir de paymentStatus del pedido.
- Un refund conserva refundId, cada refund transaction, paymentId relacionado, refundStatus, gateway/provider references y las relaciones originales tal como vengan de Wix.
- La captura raw conserva el envelope/evento recibido sin normalizar importes, método, estado, fechas ni relaciones.
- Los resultados de Cashier Transactions List y Order Transactions List by IDs, cuando se usen para recuperación, se etiquetan como SOURCE_SNAPSHOT e incluyen método, momento de consulta, filtros, paginación y límites. No se etiquetan como webhook ni como hecho ocurrido en snapshotAt.
- El capturador raw no llama Add Payments, Update Payment Status, Refund Payments ni ninguna operación que pueda modificar el estado o mover dinero.
- No duplicar el mismo hecho usando a la vez un evento Velo y un webhook de app sin clave de idempotencia basada en el event ID nativo y el tipo de evento original.

## 5. Código y brechas

Inspeccionados:
- src/backend/events.js
- src/backend/refundTransactions.js
- src/backend/eventLog.js
- src/backend/tpv/tpvNativeCommerce.js
- src/backend/tests/events.backend-events.contract.test.mjs
- src/backend/tests/events.payment-fiscal-separation.contract.test.mjs

Hallazgos:
- events.js tiene handlers de pedido y paymentStatus, pero no captura raw append-only.
- La lógica de refund consulta Order Transactions y aplica conciliación; eso es procesamiento derivado, no archivo raw.
- La prueba de contrato bloquea deliberadamente el export Velo onOrderTransactionsUpdated.
- No se encontraron llamadas a /payments/v2/transactions ni handlers Cashier/Refund Created/Updated.
- RawSourceOutbox continúa vacía y no se ha acreditado ningún productor de dominio conectado a writeRawSourceEvent.

## 6. Pruebas ejecutadas

1. Wix Site Context: confirmó Wix Bookings y Wix Stores Catalog V3 instalados.
2. eCommerce Search Orders: 34 pedidos, sin página siguiente.
3. CMS eCommerce/Orders: Count = 34; Query = 34; IDs coincidentes = 34/34.
4. CMS Stores/Orders: Count = 1; Query = 1.
5. Order Transactions List by IDs: 34 grupos para 34 pedidos; 8 pagos y 1 refund.
6. Cashier Transactions List: 8 transacciones; 8 referencias wixAppOrderId únicas; coincidencia eCommerce = 8/8.
7. Inspección estática y búsqueda GitHub: confirmados handlers presentes, ausencia de consumidores Cashier y prueba negativa del evento Velo preview.

Todas las operaciones Wix fueron GET/POST de lectura. No se creó, actualizó ni borró ningún registro. No se escribió en SharePoint, Microsoft Graph ni Power Automate. No se expusieron datos personales, fiscales ni detalles de pago.

## 7. Referencias oficiales Wix

- [Orders API — Search Orders](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/search-orders)
- [Working with Payments, Transactions, and Orders](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/payments/working-with-payments-transactions-and-orders)
- [Order Transactions API](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/introduction)
- [List Transactions For Multiple Orders](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/list-transactions-for-multiple-orders)
- [Cashier Transactions List](https://dev.wix.com/docs/api-reference/business-management/payments/cashier/payments/transaction/transactions-list)
- [Cashier Payment Event](https://dev.wix.com/docs/api-reference/business-management/payments/cashier/cashier-pay/payment-event/introduction)
- [Refund Created](https://dev.wix.com/docs/api-reference/business-management/payments/refunds/refund-created)
- [Refund Updated](https://dev.wix.com/docs/api-reference/business-management/payments/refunds/refund-updated)
- [Wix Stores CMS Collections — Orders](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/wix-app-collections/wix-stores-collections)
- [Velo onOrderTransactionsUpdated](https://dev.wix.com/docs/velo/events-service-plugins/e-commerce/events/on-order-transactions-updated)

## 8. Cierre y siguiente tarea

**P0-02 queda completada y testada en el alcance de autoridad de fuentes, relación de IDs y lectura de transacciones.** No se considera completada la captura raw de pagos ni la suscripción de eventos.

Siguiente tarea: **P0-03 — verificar que ningún exportador transforma, agrega o pierde datos antes de almacenar el raw original.** Después habrá que implementar y probar los productores/event subscriptions ausentes antes de abrir cualquier gate.

Mantener los gates read-only y de producción cerrados.
