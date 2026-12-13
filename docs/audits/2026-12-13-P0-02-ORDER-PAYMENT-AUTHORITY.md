# P0-02 — Autoridad de pedidos, pagos y devoluciones Wix

**Fecha:** 2026-12-13  
**Base:** `main` al iniciar la rama  
**Ámbito:** decisión de fuentes autoritativas y contratos de adquisición; sin cambios Runtime ni escrituras.

## Dictamen

**P0-02 queda completada en el alcance de decisión documental y contraste de contratos oficiales.** La captura efectiva de webhooks, la obtención de fixtures auténticos y el wiring RAW siguen pendientes.

1. **Pedidos:** el canal canónico del proyecto es Wix eCommerce Orders y sus eventos eCommerce. La colección CMS `Stores/Orders` no se considera SSOT alternativo ni se fusiona con `eCommerce/Orders`. Se conserva como legado/snapshot hasta que una comparación read-only de IDs y productores pruebe si contiene registros históricos útiles. No escribir en ella ni borrarla.
2. **Pagos:** pedido, estado de pago y transacción son hechos distintos. Para eventos de pago transversales a PSP, la recomendación oficial Wix es Wix Cashier Payment Event. El webhook eCommerce `payment_status_updated` se conserva como evento distinto de estado del pedido, no como prueba de transacción individual.
3. **Transacciones:** la Order Transactions API devuelve pagos y reembolsos asociados al pedido. Una lectura de esa API es un snapshot de consulta, no el evento original. Capturar además `order-transactions-details-updated` cuando la suscripción esté disponible y verificada.
4. **Devoluciones:** conservar el evento original de refund y cada transición; el webhook `order-transactions-refund-completed` indica el resultado terminal del conjunto de transacciones de refund. No inferir refund desde cancelación de pedido, reserva o movimiento de caja.
5. **No transformación:** cada payload fuente se archiva íntegro en el punto de recepción antes de normalizadores, conciliación, ledgers o proyecciones. Los GET posteriores se guardan como snapshots separados, etiquetados con método, fecha, paginación y límites.

## Evidencia del sitio Wix

El inventario live previo de CMS identificó `eCommerce/Orders` como fuente operativa actual (34 registros en el corte más reciente) y `Stores/Orders` con 1 registro, clasificado como legado. Esos recuentos son snapshots de consulta, no una prueba de entrega de eventos.

El inventario estático encontró handlers Velo eCommerce en `src/backend/events.js`:
- `wixEcom_onOrderCreated`
- `wixEcom_onOrderUpdated`
- `wixEcom_onOrderCanceled`
- `wixEcom_onOrderPaymentStatusUpdated`

Los handlers actuales procesan eventos para lógica de negocio/proyecciones; no hay wiring acreditado desde ellos hacia `writeRawSourceEvent`. La existencia de los handlers no acredita que estén registrados, desplegados ni que archiven el payload original.

No se identificó una colección CMS de transacciones/refunds independiente. `TransaccionesTPV`, `MovimientosCaja`, `CitasF2`, `LibroAsientosContablesDetalle` y los ledgers fiscales no sustituyen el registro nativo de pago/refund.

## Contrato de captura por fuente

| Fuente | Tipo de hecho | Captura RAW requerida | Evidencia no equivalente |
|---|---|---|---|
| eCommerce Order Created / Updated / Canceled | Evento de pedido | Cada evento Velo íntegro, con metadata nativa, ID del evento, ID de pedido, hora de evento y secuencia si está disponible | Fila final de `eCommerce/Orders`; fila `Stores/Orders`; proyección contable |
| eCommerce Payment Status Updated | Cambio de estado del pedido | Payload completo del evento como hecho independiente | Payment, captura o liquidación individual |
| Wix Cashier Payment Event | Evento de pago transversal a PSP | Payload íntegro recibido en webhook REST, conservando el JWT/claims verificados de acuerdo con la política de seguridad y el cuerpo decodificado sin tokens secretos | Estado `paymentStatus` del pedido |
| Order Transactions API | Snapshot de pagos/refunds por pedido | Respuesta íntegra por consulta, etiquetada `snapshot`, con orderId, método, fecha, paginación y respuesta completa | Evento de pago/refund |
| Order Transactions Details Updated | Evento de transacciones | Evento íntegro, con orderId y referencias de pagos/refunds actualizados | GET posterior del estado final |
| Order Transactions Refund Completed | Evento terminal de refund | Evento íntegro, conservando estado final SUCCEEDED/FAILED y detalles de refund | Pedido cancelado o movimiento de caja |
| Wix Refund Created / Refund Updated | Evento de refund | Cada evento de refund y revisión original, sin colapsar transiciones | Refund reconstruido desde un snapshot de transacciones |

### Identidades y claves

- **Pedido:** conservar el ID nativo del pedido y, por separado, el ID del evento. No usar número visible de pedido como clave primaria.
- **Pago/transacción:** conservar todos los IDs nativos que el productor proporcione (payment/transaction/provider reference) sin derivarlos entre sí.
- **Refund:** conservar refund ID, transaction IDs y order ID por separado.
- **Evento REST:** conservar la identidad nativa de evento, secuencia y timestamp cuando estén presentes. Verificar JWT en el receptor; no almacenar el token de autorización como dato de negocio.
- **Evento Velo:** conservar el objeto decodificado que entrega Wix en el handler. No tratarlo como JWT REST.
- No sintetizar revisiones, timestamps ni IDs ausentes. Si Wix no expone una identidad de evento en un canal, documentar una clave técnica de transporte separada de la identidad de origen.

## Documentación oficial Wix contrastada

- [Working with Payments, Transactions, and Orders](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/payments/working-with-payments-transactions-and-orders): diferencia explícitamente Orders frente a Payments/Transactions; recomienda Cashier Payment Event para todos los PSP; explica la consolidación progresiva de pedidos Wix en eCommerce Platform y lista qué servicios aún usan webhooks propios.
- [About the Order Transactions API](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/introduction): la API registra pagos/refunds asociados a pedidos, no ejecuta el movimiento de dinero; añadir/actualizar registros no cobra ni reembolsa fondos; el estado del pedido puede recalcularse asíncronamente.
- [List Transactions For Single Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/list-transactions-for-single-order): GET de transacciones de un pedido; devuelve pagos y refunds.
- [Order Transactions Details Updated](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/order-transactions-details-updated): se dispara cuando se añade pago/refund o se actualiza un pago.
- [Order Transactions Refund Completed](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/order-transactions-refund-completed): evento cuando todas las transacciones de un refund llegan a estado terminal SUCCEEDED o FAILED.
- [About the Payment Event API](https://dev.wix.com/docs/api-reference/business-management/payments/cashier/cashier-pay/payment-event/introduction): el webhook notifica creación/actualización de transacciones y completado de pagos; para refunds remite a Refund Created y Refund Updated.
- [Get Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/get-order): recuperar pedido por ID; para detalles de pagos/refunds remite a Order Transactions API.

## Decisiones de implementación

1. El productor de pedidos es eCommerce Velo; mantener separados los eventos de pedido y de estado de pago.
2. Añadir un receptor REST independiente para Cashier Payment Event cuando se verifique la suscripción real y el contrato de autenticación; no reutilizar handlers Velo como receptor de JWT.
3. Suscribir los eventos de Order Transactions y Refund solo tras verificar qué eventos admite la app y cuál es el endpoint configurado.
4. Capturar el evento original primero; después, si hace falta, consultar Orders/Transactions y guardar cada GET como snapshot independiente.
5. No añadir escrituras a `Stores/Orders`, `TransaccionesTPV`, ledgers fiscales o caja para simular una fuente de pago.
6. No conectar aún los productores a la outbox: antes debe cerrarse la reconciliación física de los 31 campos CMS, la política de identidad/eventKey, el transporte Graph al destino canónico y las pruebas de contrato.

## Gates que permanecen abiertos

| Gate | Estado |
|---|---|
| Autoridad documental eCommerce Orders vs Stores/Orders | **DECIDIDO:** eCommerce Orders es la autoridad para el canal eCommerce; Stores/Orders se conserva como legado no escritor. |
| Diferenciar order status de payment/transaction/refund | **DECIDIDO** con documentación oficial Wix. |
| Suscripción efectiva de Cashier Payment Event | **PENDIENTE**; no se ha verificado configuración de la app/sitio. |
| Suscripción efectiva de Order Transactions / Refund webhooks | **PENDIENTE**. |
| Fixtures auténticos en Wix Preview/Runtime | **PENDIENTE**; no fabricar fixtures. |
| Wiring de handlers hacia RAW outbox | **PENDIENTE**; no hay consumidores actuales. |
| Reconciliar esquema físico CMS de 31 campos con adaptador | **PENDIENTE**. |
| E2E sintético Wix → Graph → SharePoint → read-back SHA-256 | **PENDIENTE**. |

## Seguridad y alcance

- No se ejecutaron cobros, reembolsos, reservas ni operaciones TPV.
- No se modificaron colecciones, eventos, webhooks, secretos, permisos, SharePoint ni Power Automate.
- No se activó writer ni se cambió `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- Esta entrega es una decisión contractual documentada; no certifica que las suscripciones Wix estén activas ni que exista captura Runtime.

**Siguiente tarea:** P0-03 — especificar y revisar el punto de captura RAW de cada productor antes de cualquier normalización, comenzando por Bookings V2 y eCommerce Orders; en paralelo, resolver receptor REST Cashier con verificación de autenticidad.
