# TPV v3 — mapa técnico vigente

**Ámbito:** TPV personalizada de Marian Madrid en Wix Classic + Velo.  
**Estado de código:** Cierre Z por medios, segundo conteo, fondo heredado, pagos parciales secuenciales y recuperación de auditoría integrados.  
**Release:** **NO-GO** hasta completar Preview/Runtime E2E, read-back de CMS/Orders, conciliación y validación fiscal.

**Auditoría focalizada 2026-12-22:** [TPV y criterios de E2E seguro](../../../docs/audits/2026-12-22-tpv-e2e-safe-audit.md). Distingue CI, código, tenant y Runtime; documenta el bloqueo P0 de roles, concurrencia y las condiciones para simulacros seguros.

## 1. Integraciones fusionadas

- PR [#969](https://github.com/nachoortegazgz/marianmadridz/pull/969): recuperación de auditoría y justificantes de pagos parciales. Merge `891d006340ce90e6a62ac6606a48c9d23022cac0`.
- PR [#970](https://github.com/nachoortegazgz/marianmadridz/pull/970): documentación de integración Wix/CMS. Merge `3d8a73ece5f3a3a09e0cb79b11b836947e2a4772`.
- PR [#968](https://github.com/nachoortegazgz/marianmadridz/pull/968): Cierre Z por seis medios, segundo conteo, motivo de diferencia y fondo heredado; política de inventario Wix y cancelación con reposición condicional. Merge `7cc60e04b6b203a5df26364d01c0d2b74aeb6cfb`.

## 2. Frontera de acceso — autorización backend por roles Wix

- La visibilidad de la página TPV se configura en Wix con los roles nativos `STAFF MIEMBROS ROL` y `ROL MIEMBROS PROPIETARIO`. Esa visibilidad no se propaga a WebMethods y no se considera autorización.
- Los WebMethods TPV v3 usan `Permissions.Anyone` únicamente como transporte para aceptar identidades `USER` y `MEMBER`; cada operación sigue protegida por `requireTpvStaffCollaboratorAccess(traceId)`, directamente o mediante `resolveTpvContext(traceId)`.
- Para `MEMBER`, el backend valida que el `subjectId` del token activo coincide con el miembro actual y consulta `currentMember.getRoles()` en `wix-members-backend`. STAFF se reconoce exclusivamente por el ID Wix exacto `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`; el título visible `STAFF MIEMBROS ROL` es descriptivo y no se usa como criterio de autorización. PROPIETARIO se valida por su rol autorizado; el rol de sistema Wix `Admin` se admite como propietario/administrador. No se aceptan roles enviados por el navegador ni datos de `MapaStaff`.
- Para `USER` (propietario/colaborador Wix), se conserva la identidad conectada de Bookings Staff y el allowlist de `ROL_WEBSITE.ADMIN/GESTION/ESTILISTA`. No se elimina esta vinculación para colaboradores.
- Las operaciones manager-only, incluidos cierre Z y migraciones administrativas, exigen además `requireTpvMarianManager(traceId)`: propietario Wix o colaborador con rol de administración. El rol STAFF no obtiene privilegios de gerente.
- Wix Security Best Practices documenta el control server-side mediante `wix-members-backend.currentMember.getRoles()` para roles personalizados; `@wix/members` V2 no ofrece equivalente backend documentado. Se limita el uso de este módulo oficial a la lectura de roles, sin usar datos de frontend ni `suppressAuth` genérico. El resto del TPV sigue con SDK V2 y DAL central.
- El acceso de MEMBER/USER queda **implementado en código y cubierto offline**; la autorización efectiva debe validarse con identidades reales controladas en Wix Runtime antes de certificarla.

## 2.1 Separación de escritores de caja — deuda abierta

- Las ventas presenciales TPV v3 escriben sus eventos operativos en `TransaccionesTPV`, `MovimientosCaja` y `ControlOperativo`; el Ticket Z v3 se persiste en `MovimientosCaja`.
- La implementación fiscal legacy de `cajas.web.js` está retirada. Se eliminaron `registerManualTransaction()`, `registerBookingPayment()` y `getMovimientoByBooking()` al no tener consumidores operativos en `src/`, `src/public/`, `src/pages/` ni `#html*.txt`. `citasManager.web.js::confirmPayment` valida el pedido Wix y delega la reparación de `CitasF2` en `events.js::reconcilePendingCitasPaymentProjectionInternal`; esa reconciliación no crea movimientos fiscales ni equivale a `RECORDED` sin un movimiento existente verificado. `crons.js` no invoca las APIs retiradas ni simula una sesión humana; las recuperaciones fiscales incompletas se derivan al procesador canónico con payload validado o a revisión manual.
- `HistoricoCierresZ` y sus writers fiscales legacy se conservan por sus contratos/históricos. No son el writer del Ticket Z v3, que se registra en `MovimientosCaja` con el contrato TPV v3.
- La deuda es la coexistencia de dos contratos/writers sobre la misma colección física de movimientos. No migrarlos hasta definir el evento de pago online sin sesión física abierta, idempotencia por `bookingId`/`orderId`, equivalencia fiscal, lock adecuado, recuperación y read-back.

- **Writer AEAT TPV:** el hook post-venta existe, pero `AEAT_TPV_FISCAL_WRITES_ENABLED=false` bloquea ledger/outbox antes de leer CMS o asignar serie. No hay emisión/QR/remisión productiva desde este flujo hasta aprobar los gates AEAT.

## 3. Flujo de interfaz y backend

`#htmlTPV.txt → widgetBridge.js → tpvPageController.js → tpvVentas.web.js / tpvCaja.web.js / tpvCierres.web.js → tpvRepository.js → CMS + Wix eCommerce`.

- `#htmlTPV.txt`: interfaz TPV y pagos parciales.
- `#htmlAdmin.txt`: estado de caja y Cierre Z.
- `src/public/widgetBridge.js`: transporte, correlación, protocolo, nonce y allowlist de origen.
- `src/public/tpvPageController.js`: normalización de mensajes y enrutamiento.
- `src/backend/tpv/*.web.js`: operaciones de dominio.
- `tpvRepository.js`: persistencia, ledger, locks, idempotencia, proyección y read-back.
- `tpvNativeCommerce.js`: Wix eCommerce Orders, Order Transactions, Orders Settings y devoluciones.
- `tpvSalePreparation.js` / `tpvNativeOrderPayload.js`: catálogo, preparación, impuestos y pedido nativo.

## 4. Contratos operativos vigentes

- Una sola lógica de dominio para QA y producción; fixtures/adaptadores sustituyen únicamente dependencias externas.
- Importes en céntimos enteros; idempotencia, locks con liberación/reconciliación, errores estructurados con `traceId` y read-back.
- Ledger físico append-only; rectificaciones mediante eventos compensatorios trazables.
- Medios V1 habilitados: `EFECTIVO`, `TARJETA`, `BIZUM`.
- **Pagos parciales secuenciales:** una venta y un pedido Wix; un parcial y un medio por petición; los sucesivos parciales se añaden al mismo pedido, con intent/ledger/auditoría propios. El lote de varios medios en una sola petición se rechaza. La UI presenta total, pagado y pendiente y abre un justificante individual tras cada parcial confirmado.
- `orderTransactions.addPayments` registra un pago offline en Wix; no mueve dinero ni captura tarjeta/Bizum. Efectivo requiere recepción física; tarjeta/Bizum requieren confirmación externa del terminal/proveedor y referencia.
- La recuperación audit-only de una venta ya cobrada no añade pagos ni repite el cobro: relee el pedido y reintenta solo la auditoría pendiente.
- Devolución V1: efectivo, con confirmación de entrega física y read-back. Devoluciones de tarjeta/Bizum no se procesan automáticamente.
- `BONO`, `TARJETA_REGALO` y `OTROS` se cuentan en Cierre Z, pero no están habilitados como medios de cobro V1. Wix Gift Cards está instalado; no se activa hasta integrar balance, redemption, void/refund, idempotencia y auditoría.
- Ticket X es control parcial. Cierre Z es el único cierre físico; exige el desglose de seis medios. Si el primer conteo discrepa, bloquea la sesión y exige segundo conteo completo. Si el segundo sigue discrepando, exige motivo y cierra con el segundo conteo declarado, conservando las diferencias por medio.
- El fondo restante del último Cierre Z se hereda en la siguiente apertura. Los cierres históricos antiguos sin fondo verificable no se usan para inferirlo.

## 5. Wix Apps e inventario

| App/API | Integración y límite |
|---|---|
| Wix Stores Catalog V3 | Lectura de productos, variantes, precio, visibilidad y disponibilidad. |
| Wix eCommerce Orders | Crear, consultar, buscar por `externalOrderId`, cancelar y verificar pedido. |
| Order Transactions | Añadir pagos offline y leer transacciones; no captura fondos. |
| Orders Settings | **`inventoryUpdateTrigger=ON_ORDER_PLACED`** verificado en Wix. El writer TPV exige esta política antes de crear pedido. |
| Cancel Order | Lee Orders Settings y usa `restockAllItems=true` solo con `ON_ORDER_PLACED`; con `ON_ORDER_PAID` no repone stock no descontado. |
| Wix Bookings | Servicios/proveedores para líneas de pedido. La venta TPV de servicio no crea ni vincula por sí sola una reserva `bookingId`. |
| Wix CRM Contacts V5 | Búsqueda y revalidación backend del contacto seleccionado; asociación al pedido. |
| Wix Payments | ADR-004 lo establece como proveedor de pago online. Hay 1 pago histórico de tarjeta aprobado vía `com.wix.wixpay.us`; la TPV personalizada no invoca Payments ni captura tarjeta presente. Datáfono/Bizum siguen externos. |
| Wix Gift Cards | App instalada, pero redemption/void y conciliación TPV no integrados. Medio deshabilitado. |
| Wix Invoices API | App instalada, sin writer TPV. El justificante de pago no equivale por sí mismo a factura; no hay emisión fiscal TPV integrada. |
| Wix Members Area | Página gobernada por permisos nativos; no autoriza WebMethods. |

### Inventario Wix live — 2026-12-06

- 24 productos, 30 variantes y 30 inventory items; 30/30 con seguimiento de cantidad.
- Una ubicación de inventario; cantidades observadas entre 7 y 20; cero items sin stock o con cantidad no positiva.
- La consulta no tenía páginas siguientes.
- No existe inventario paralelo CMS de la TPV. La deducción y reposición son responsabilidad de Wix Orders/Stores.
- **Límite:** no se creó un pedido de prueba; el decremento real por `ON_ORDER_PLACED` y la reposición real tras cancelar siguen [No comprobado] en Runtime.

### Orders Settings live

- `inventoryUpdateTrigger: ON_ORDER_PLACED`, actualizado y releído el 2026-12-06 a las 04:42:12.828 UTC.
- `createInvoice: false`, preservado.
- Wix devolvió además `autoGenerateInvoiceOnPaidOrder: true` como campo adicional; la API vigente documenta `createInvoice`. No inferir emisión fiscal ni modificar este campo no documentado.

## 6. Colecciones CMS — SSOT

| Colección física | Responsabilidad |
|---|---|
| `TransaccionesTPV` | Venta, líneas/importe, pedido Wix, selección de pagos y estado de conciliación. |
| `MovimientosCaja` | Ledger físico append-only: pagos, reembolsos, movimientos, Ticket X y Ticket Z. Secuencia y hash interno. |
| `CajaActual` | Singleton/proyección de sesión; no es ledger. |
| `ControlOperativo` | Locks, idempotencia, auditoría y recuperación. |
| `HistoricoCierresZ` | Colección heredada; no es el writer canónico del Cierre Z v3. |

Los valores `TPV_LOGICAL_*` son discriminadores lógicos, no colecciones CMS independientes. `TPV_LOGICAL_PAGOS`, `TPV_LOGICAL_REEMBOLSOS`, `TPV_LOGICAL_MOVIMIENTOS_CAJA`, `TPV_LOGICAL_TICKET_X` y `TPV_LOGICAL_TICKET_Z` se persisten en `MovimientosCaja`; ventas en `TransaccionesTPV`; sesiones en `CajaActual`; auditoría en `ControlOperativo`. No crear colecciones paralelas para estos discriminadores.

## 7. Snapshot live CMS — solo lectura

- `TransaccionesTPV=0`; `MovimientosCaja=0`.
- `CajaActual=1`: singleton legado `OPEN/ONLINE/PRUEBA`, sin `sessionId`, efectivo esperado 0 y `conceptOperations` vacío. No es sesión TPV v3. `abrirSesionCaja()` ejecuta la reconciliación bajo lock dentro de `SESSION_OPEN` y después abre la sesión; no hay una operación separada que reconcilie dejando la caja cerrada. La apertura de 300 EUR fue autorizada previamente en issue #416, pero no se ejecutó en esta auditoría.
- `ControlOperativo=123`: 0 locks activos; 13 `TPV_TEST_RUN` y 5 `TPV_FUNCTIONAL_TEST`. Se mantienen 3 `COMPENSATION/PENDING_RECOVERY`: pago #10032, pago #10033 y refund #10033; no se modificaron.
- `HistoricoCierresZ=1`: colección legacy presente en el último snapshot, registro `SIMULATED`, esquema `TPV-QA-1`, fecha 2026-11-23, sin `sessionId` ni fondo verificable. El writer TPV v3 no la usa; Ticket Z v3 se guarda en `MovimientosCaja`.
- Payments API devuelve 8 transacciones históricas (5 POS Cash, 2 Pay in Person y 1 Credit/Debit Cards vía `com.wix.wixpay.us`; 7 APPROVED y 1 REFUND). Se correlacionan con pedidos #10001, #10017 y #10030–#10034 mediante Search Orders/Order Transactions; el `transaction.order.id` no sirve directamente como ID de Orders (GET devuelve 404). #10001 tiene pago Wix Payments/Order Transaction APPROVED pero `order.paymentStatus=NOT_PAID`; #10017 está PAID pero sin clasificación del propietario; #10030–#10034 son POS, dos QA sintéticos confirmados (#10032/#10033) y tres sin clasificar (#10030/#10031/#10034). Los cinco POS Cash no tienen `providerTransactionId`. Ninguno pertenece al ledger de la TPV personalizada. No importar ni compensar automáticamente; seguimiento en [issue #972](https://github.com/nachoortegazgz/marianmadridz/issues/972).
- No se han creado pedidos, pagos, movimientos, cierres ni sesiones TPV en esta auditoría.

## 8. Verificación y límites

- PR #968: CI offline **118 suites / 1.071 PASS / 0 FAIL**; Layer 1 **40 suites / 532 PASS / 0 FAIL**; Layer 2 **18 suites / 293 PASS / 0 FAIL**.
- SDK Wix eCommerce cart/transactions y TPV: SUCCESS; ESLint: SUCCESS; secret scanning: SUCCESS.
- Wix workflow PR: contrato estático SUCCESS; Preview/Published E2E, Playwright autenticado y Wix CLI Runtime se omitieron.
- Runtime sigue [No comprobado]. No marcar GO comercial sin venta de producto/servicio, pagos parciales, read-back de pedido/transacciones/ledger, reposición stock, devolución, Cierre Z y apertura siguiente en Preview autenticado.
- La auditoría detallada y sus fuentes se encuentran en [2026-12-06 TPV Wix Apps/CMS audit](../../../docs/audits/2026-12-06-tpv-wix-apps-cms-audit.md).

## 9. Fuentes oficiales Wix

- [Catalog V3 — Query Inventory Items](https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/inventory-items-v3/query-inventory-items)
- [Orders Settings — Get](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/settings/orders-settings/get-orders-settings)
- [Orders Settings — Update](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/settings/orders-settings/update-orders-settings)
- [Orders — Cancel Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/cancel-order)
- [Order Transactions](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions)
- [Payments Transactions List](https://dev.wix.com/docs/api-reference/business-management/payments/cashier/payments/transaction/transactions-list)
- [ADR-004 — Wix Payments como proveedor online](../../../docs/archive/2026-11/adr/ADR-004-payment-provider-wix-payments.md)
- [Auditoría POS nativo 2026-11-23](../../../docs/archive/2026-11/qa/TPV-WIX-NATIVE-RECONCILIATION-AUDIT-2026-11-23.md)
- [Issue #972 — clasificación de pagos históricos](https://github.com/nachoortegazgz/marianmadridz/issues/972)
- [Wix Apps — Get Installed Apps](https://dev.wix.com/docs/api-reference/business-management/app-installation/app-installation/get-installed-apps)
- [Wix eCommerce Gift Cards](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/payments/gift-cards/gift-cards/introduction)
- [Wix Invoices / Orders Settings](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/settings/orders-settings/introduction)
