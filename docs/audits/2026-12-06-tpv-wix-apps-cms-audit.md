# Auditoría de integración TPV — Wix Apps y CMS

**Fecha:** 2026-12-06  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD base de la intervención:** `aa2025a8b03397b11913433e9bd2191042cf6b11`  
**Corrección funcional integrada durante la auditoría:** PR #969, merge `891d006340ce90e6a62ac6606a48c9d23022cac0`.  
**Alcance:** TPV personalizada, Wix Apps, contratos CMS, pruebas offline y PRs TPV abiertas. Sin escrituras CMS ni operaciones comerciales.

## 1. Resultado ejecutivo

**Código TPV:** pagos parciales secuenciales y recuperación de auditoría corregidos e integrados mediante PR #969.  
**CI offline de PR #969:** PASS, 118 suites / 1.063 PASS / 0 FAIL; Layer 1 40 suites / 526 PASS / 0 FAIL; Layer 2 18 suites / 291 PASS / 0 FAIL; contratos SDK Wix y ESLint SUCCESS; Secret scanning SUCCESS.  
**Wix Runtime / Preview / Published:** [No comprobado]. El workflow de PR #969 ejecutó solo el contrato estático y omitió Playwright y los pasos Runtime.  
**Release:** NO-GO. La CI offline no acredita persistencia online, stock, pagos reales, impresora ni conciliación E2E.

## 2. Diagnóstico y corrección aplicada

### 2.1 PR #969 — recuperaciones y justificantes

**Causa raíz verificada en diff:** `storeLastSale()` y `normalizeSaleResponse()` estaban anidadas en `renderTicket()`, aunque también se invocaban desde `persistSale()` fuera de ese ámbito. La UI tampoco presentaba una recuperación exclusiva de auditoría cuando el pago y el movimiento ledger ya estaban confirmados. Los parciales confirmados no abrían automáticamente su justificante.

**Parche integrado:**
- Auxiliares de venta, cobro, cancelación y normalización en ámbito compartido.
- Justificante individual tras cada parcial confirmado, con importe del parcial, acumulado y saldo pendiente.
- Recuperación de auditoría sin crear pago ni llamar a `addPayments`.
- Read-back del pedido Wix y comparación de `paymentStatus` con la suma conciliada antes de limpiar `requiresReconciliation`.
- `paymentStatus` derivado del importe realmente conciliado y estado de venta expuesto en la respuesta.
- Eliminación de mensajes de error obsoletos que afirmaban que el pago dividido no estaba soportado.

**Integración:** PR #969 fusionada. Merge commit `891d006340ce90e6a62ac6606a48c9d23022cac0`.

### 2.2 Flujo de cobro

`#htmlTPV.txt → widgetBridge.js → tpvPageController.js → tpvVentas.web.js → tpvNativeCommerce.js → Wix Orders/Order Transactions → MovimientosCaja + TransaccionesTPV → read-back`.

- Se crea un único pedido Wix por venta.
- Cada llamada de cobro registra un parcial y un único medio; sucesivos parciales se añaden al mismo pedido.
- El intent, la referencia externa, el movimiento ledger y la auditoría son específicos de cada parcial.
- `sumConfirmedTpvPayments` solo considera pagos confirmados con movimiento ledger.
- El saldo pendiente se calcula en céntimos; la venta permanece `PENDING_PAYMENT` hasta alcanzar el total.
- Los reintentos conservan el intent y evitan duplicar un pago externo.
- La recuperación audit-only no solicita efectivo ni vuelve a cobrar tarjeta/Bizum.

**Límite importante:** `orderTransactions.addPayments` añade registros de pago al pedido; Wix declara expresamente que no carga ni mueve dinero. Tarjeta/Bizum requieren cobro y confirmación en un terminal/proveedor externo antes del registro offline en Wix.

## 3. Integración de Wix Apps

| App | Integración comprobada en código | Resultado / laguna |
|---|---|---|
| Stores Catalog V3 | `productsV3.getProduct`, catálogo/variantes y lectura de precio/visibilidad/disponibilidad básica. | Lectura conectada. No se encontró una llamada a `inventoryItemsV3.queryInventoryItems` en la preparación de venta. |
| Bookings | Lectura de servicios y proveedores; las líneas de servicio se mapean al catálogo Bookings en el pedido eCommerce. | No equivale a crear/reservar una cita ni a vincular un `bookingId` a la venta TPV. |
| CRM Contacts V5 | `contactsV5.searchContacts` y `contactsV5.getContact`, elevados en backend. | Búsqueda/revalidación de contacto en código; read-back Runtime pendiente. |
| eCommerce Orders | `createOrder`, `getOrder`, `searchOrders`, `cancelOrder` elevados. Recuperación por `externalOrderId`. | Contrato offline y read-back programado en código; E2E Runtime pendiente. |
| eCommerce Order Transactions | `addPayments` y `listTransactionsForSingleOrder` elevados. | Registra pagos offline; no captura fondos. |
| Wix Payments | No hay captura PSP integrada en el flujo TPV inspeccionado. | Tarjeta/Bizum son externos y confirmados manualmente. |
| Gift Cards / bonos | No existe consumo/consulta de saldo integrada en V1. | Medios no habilitados; no aceptar como pago. |
| Invoices V1 | No se encontró writer TPV de `@wix/invoices`. | No hay emisión TPV de factura/factura simplificada demostrada. Un justificante de pago no es una factura. |
| Members | Visibilidad de página por configuración nativa Wix. | WebMethods TPV declaran `Permissions.Anyone`; no existe guard backend de identidad/rol/siteId. Riesgo aceptado expresamente por el propietario; no reintroducir RBAC no solicitado. |

### 3.1 Inventario — punto crítico sin aceptación

`tpvCatalogo.web.js` expone disponibilidad de variante desde `inventoryStatus.inStock` / `preorderEnabled`. `tpvSalePreparation.js` revalida producto/variante y precio, pero no consulta `inventoryItemsV3` ni comprueba cantidad disponible antes de crear el pedido.

`tpvNativeOrderPayload.js` crea el pedido con `status: APPROVED`, `paymentStatus: NOT_PAID` y `orderApprovalStrategy: DEFAULT`. El comportamiento de deducción queda delegado a la configuración de Wix Orders. No se verificó el valor efectivo de `inventoryUpdateTrigger` del sitio ni el read-back de inventario después de una venta POS.

**Consecuencia:** no afirmar que el stock está conciliado. Antes de aceptar inventario se debe leer el ajuste Orders Settings y comprobar una venta POS de producto con read-back de stock. No introducir una colección de stock paralela ni una deducción manual concurrente con la deducción nativa de Wix.

## 4. Persistencia CMS: SSOT y tipos lógicos

| Colección física | Responsabilidad | Regla |
|---|---|---|
| `TransaccionesTPV` | Venta, líneas/importe, pedido Wix, selección de pagos y estado de conciliación. | Registro comercial canónico; idempotencia por venta. |
| `MovimientosCaja` | Ledger físico de eventos TPV, con secuencia, hash previo, hash interno, traceId y transactionId. | Append-only; no editar/borrar para cuadrar. |
| `CajaActual` | Proyección de la sesión y estado operativo. | No es ledger; actualizar bajo lock y reconstruir desde eventos. |
| `ControlOperativo` | Locks, deduplicación y coordinación/recovery. | No usar como sustituto de movimientos comerciales. |
| `HistoricoCierresZ` | Histórico de cierres Z. | Cierre y rectificación trazables. |

**Corrección de nomenclatura:** `TPV_LOGICAL_PAGOS`, `TPV_LOGICAL_REEMBOLSOS`, `TPV_LOGICAL_MOVIMIENTOS_CAJA`, `TPV_LOGICAL_TICKET_X` y `TPV_LOGICAL_TICKET_Z` son discriminadores lógicos. El repositorio los persiste físicamente en `MovimientosCaja`. `TPV_LOGICAL_VENTAS` se materializa en `TransaccionesTPV`; sesiones se representan en `CajaActual`. No crear colecciones CMS físicas separadas para cada discriminador.

## 5. Cierre Z — PR #968 no integrada

PR #968 añade conteo por seis medios, segundo conteo completo obligatorio tras discrepancia, cierre definitivo con declaración del segundo conteo, retirada de efectivo y herencia del fondo.

**Estado verificado:** PR abierta, mergeable, pero Backend offline quality gates FAILURE en run `47603403842`. El log informa 118 suites / 1.067 PASS / 4 FAIL / 3 failedSuites. Layer 1 y Layer 2 finalizaron correctamente; falló la suite completa en contratos `tpv.native-reconciliation` y `tpv.open-cash` (además de la suite fallida adicional reportada por el resumen). No fusionar hasta actualizar las expectativas de contrato que correspondan, corregir cualquier defecto real y obtener una nueva ejecución completa en verde.

La ejecución Wix del PR #968 no constituye aceptación Runtime: en PR solo ejecuta el contrato estático sin credenciales. No se ejecutaron escrituras CMS.

## 6. Verificación y métricas

### PR #969 — antes del merge

- Backend offline quality gates run `47602717082`: SUCCESS.
- Log literal: `TOTAL: suites=118 pass=1063 fail=0 failedSuites=0`.
- Layer 1: `suites=40 pass=526 fail=0`.
- Layer 2: `suites=18 pass=291 fail=0`.
- Contratos SDK: Wix eCommerce cart/transactions y TPV SDK checks SUCCESS.
- ESLint SUCCESS.
- Secret scanning run `47602717091`: SUCCESS.
- Wix TPV workflow run `47602717085`: SUCCESS, contrato estático; Preview/Runtime omitidos.

### PR #968 — no fusionada

- Backend offline quality gates run `47603403842`: FAILURE.
- Resumen literal: `TOTAL: suites=118 pass=1067 fail=4 failedSuites=3`.
- No atribuir PASS a la PR.

### Acciones no ejecutadas

No se han creado pedidos, pagos, cierres, compensaciones, movimientos CMS, ni se ha publicado o desplegado el sitio durante esta auditoría.

## 7. Gates pendientes de aceptación Runtime

1. Confirmar que el HTML Component `#htmlTPV` guardado en Wix coincide con el `#htmlTPV.txt` del SHA desplegado.
2. En Preview autenticado, ejecutar una venta de servicio y otra de producto; verificar un único pedido por venta, impuestos, contacto y read-back.
3. Ejecutar dos pagos parciales con medios distintos; comprobar un único pedido, dos transacciones Wix, dos eventos ledger, dos justificantes y saldo exacto.
4. Forzar recuperación audit-only en fixture controlado: verificar que no llama a `addPayments` y no solicita un segundo cobro.
5. Leer Orders Settings; confirmar `inventoryUpdateTrigger` y verificar el decremento/stock de un producto POS.
6. Verificar devolución de efectivo, movimiento inverso y read-back; no extrapolarlo a reembolsos tarjeta/Bizum.
7. Verificar Cierre Z y apertura siguiente solo después de integrar y probar PR #968.
8. Read-back de `TransaccionesTPV`, `MovimientosCaja`, `CajaActual`, `ControlOperativo` y `HistoricoCierresZ`; confirmar secuencias, locks liberados y ausencia de huérfanos.

## 8. Fuentes oficiales Wix

- [Wix Stores Catalog V3 — Inventory Items](https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/inventory-items-v3/query-inventory-items)
- [Wix Orders — Create Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/create-order)
- [Wix Order Transactions — Add Payments](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions)
- [Wix Orders Settings](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders-settings/get-orders-settings)
- [Wix Catalog V3 — Online Store Product Purchase Flow](https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/online-store-product-purchase-flow)

