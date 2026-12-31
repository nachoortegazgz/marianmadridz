# Auditoría de interfaz TPV, cableado Wix y teclado numérico

**Fecha de lectura del tenant:** 2026-12-31  
**Rama de implementación:** `feat/tpv-numeric-pad-ui-audit`  
**Límite:** inspección estática del HTML/bridge/backend y lecturas Wix de solo lectura. No se ejecutó una venta, cobro, devolución, apertura/cierre de caja, impresión ni escritura CMS.

## 1. Referencia visual y decisión UX

Se ha tomado como referencia el proyecto [Interfaz de usuario para terminal de punto de venta (TPV), Domestika](https://www.domestika.org/es/projects/98659-interfaz-de-usuario-para-terminal-de-punto-de-venta-tpv). Su descripción plantea una retícula modular, controles táctiles grandes y módulos reubicables según la resolución. La implementación adopta esos principios, sin copiar imágenes o recursos protegidos: cabecera grafito, superficies gris claro, módulos delimitados, botones grandes, catálogo en mosaico, jerarquía clara de totales, acento verde para acción primaria y adaptación responsive.

## 2. Inventario de botones y cableado

Inspección de `#htmlTPV.txt`: 56 elementos `<button>`, 33 IDs únicos. Todos los botones con acción tienen listener o delegación por `data-*`, excepto `tabPersonalizada`, que está explícitamente `disabled` y no se presenta como funcional. Los métodos de pago V1 habilitados son únicamente `EFECTIVO`, `TARJETA` y `BIZUM`; `BONO`, `TARJETA_REGALO` y `OTROS` permanecen deshabilitados por falta de contrato de escritura V1.

| Área | Control / intención | Bridge / backend | Estado contractual |
|---|---|---|---|
| Caja | Consultar/actualizar estado | `CASHIER_STATE` → `obtenerEstadoCaja` | Cableado; lectura |
| Caja | Abrir sesión | `SESSION_OPEN` → `abrirSesionCaja` | Cableado; sesión prevista y guard backend |
| Catálogo | Servicios | `CATALOG_SERVICES` → `obtenerServicios` → Bookings Services V2 | Nativo |
| Catálogo | Productos y variantes | `CATALOG_PRODUCTS` / `CATALOG_VARIANTS` → `obtenerProductos` / `obtenerVariantesProducto` → Stores Catalog V3 | Nativo |
| Clientes | Buscar/seleccionar cliente | `CUSTOMERS_SEARCH` → `buscarClientesTPV` → Wix CRM Contacts V5 | Nativo |
| Venta | Validar / registrar / read-back | `SALE_VALIDATE` / `SALE_REGISTER` / `SALE_READBACK` → `tpvVentas.web.js` | Cableado; backend autoritativo |
| Pago | Efectivo, tarjeta, Bizum | `SALE_REGISTER` y `normalizeSalePayments` | V1 admite solo los tres métodos declarados |
| Pago | Importes rápidos | `data-cash` → `paymentAmount` → resumen de pago existente | UI; sin ruta nueva |
| Pago | Añadir pago | `addPayment` → validación del importe y confirmación de efectivo o referencia externa | Cableado |
| Caja | Entradas/salidas | `CASH_MOVEMENT` → `registrarMovimientoCaja` | Cableado; ledger |
| Reservas | Listar y liquidar saldo | `BOOKING_BALANCES_LIST` / `BOOKING_BALANCE_SETTLE` → `tpvReservas.web.js` | Cableado; Bookings + Orders + CMS |
| Devoluciones | Opciones, cálculo y solicitud | `REFUND_OPTIONS` / `REFUND_CALCULATE` / `REFUND` → `tpvRefunds.web.js` | Cableado; permisos de gerente y reconciliación |
| Cierre | Resumen, Ticket X, Cierre Z | `SESSION_SUMMARY` / `TICKET_X` / `TICKET_Z` → `tpvCierres.web.js` | Cableado; Cierre Z es writer único |
| Auditoría | Lista y exportaciones | `AUDIT_LIST`, `CASH_MOVEMENTS_EXPORT`, `AUDIT_EXPORT`, `Z_CLOSURES_EXPORT`, `Z_MONTHLY_EXPORT`, `FISCAL_BOOK_EXPORT` | Cableado; guards de backend |
| Impresión | Último ticket, apertura, X, Z | acciones de impresión del widget sobre datos ya confirmados | UI local; no acredita hardware físico |

El teclado numérico nuevo no añade WebMethod ni escribe CMS. Solo modifica el campo `#paymentAmount` y dispara su evento `input`, por lo que reaprovecha `renderPaymentSummary`, el cálculo de cambio y las validaciones de `addPayment` ya existentes.

## 3. Teclado numérico

- Teclas `0–9`, separador decimal, retroceso y limpiar.
- Admite coma decimal española y conserva el campo editable por teclado físico.
- Limita a dos decimales introducidos desde el panel y evita crecimiento ilimitado.
- Deshabilitado mientras no haya sesión abierta, cotización fiscal/comercial lista, operación ocupada o pago ya preparado.
- El panel se oculta cuando el cobro no está habilitado; no puede saltarse el estado de caja ni el gate de `saveSale`.
- Botones con `type=button`, nombre accesible de grupo, etiquetas para borrar/decimal, foco visible, áreas táctiles de 48–64 px y respeto a `prefers-reduced-motion`.
- No fuerza foco en el input al pulsar una tecla, evitando abrir el teclado virtual del sistema encima del panel.

Prueba contractual añadida en `src/backend/tests/tpv-widget.contract.test.mjs` para presencia, wiring, límites decimales, visibilidad, estado disabled, accesibilidad y estilo táctil.

## 4. Cableado nativo Wix / Wix Apps

| Dominio | API/SDK que usa el backend | Fuente de verdad |
|---|---|---|
| Servicios | `@wix/bookings` → `services.queryServices` | Wix Bookings Services V2 |
| Productos/variantes | `@wix/stores` → `productsV3.queryProducts` / `getProduct` | Wix Stores Catalog V3 e inventario nativo |
| Impuestos | `@wix/ecom` → `taxCalculation.calculateTax`; lectura de configuración fiscal | Motor de impuestos Wix |
| Pedidos/pagos | `@wix/ecom` → `orders.createOrder/getOrder/searchOrders`, `orderTransactions.addPayments/listTransactionsForSingleOrder` | Wix eCommerce Orders y Order Transactions |
| Devoluciones | `orderBilling.getOrderRefundability/calculateRefund/refundPayments` | Wix eCommerce Order Billing, con límites explícitos para devoluciones externas |
| Clientes | `@wix/crm` → `contactsV5.searchContacts/getContact` | Wix CRM Contacts |
| Reservas/saldos | `@wix/bookings` → `extendedBookings.queryExtendedBookings`, `bookings.confirmOrDeclineBooking` | Wix Bookings; `CitasF2` es proyección propia reconciliable |

Tarjeta/Bizum no se capturan desde el TPV: el operador confirma la operación en proveedor externo y el TPV anota el pago offline en Wix Orders. Un registro `OrderTransaction` no equivale a autorización/captura PSP. Hardware permanece deshabilitado.

## 5. Conciliación de catálogos y CMS — lectura real del tenant

Consultas Wix CMS Data Items y APIs nativas efectuadas el 2026-12-31; solo se proyectaron IDs, nombres, indicadores de catálogo y estados, sin datos personales ni escrituras.

| Colección / API | Elementos | Hallazgo |
|---|---:|---|
| Wix Bookings Services V2, `hidden=false` | 70 | 70 servicios nativos visibles |
| CMS `ServiciosCatalogo` | 95 | 94 IDs `serviceId`; 70/70 coinciden con Bookings; 24 IDs CMS no aparecen en el catálogo visible actual y los 24 están marcados `clientHidden=true`; 1 fila carece de `serviceId` y 1 fila es `PRICING_PLAN` |
| Wix Stores Catalog V3 | 24 | 24 productos nativos visibles; todos consumidos desde Catalog V3 por el backend |
| CMS `ComplementosCatalogo` | 71 | 71 `addonId`; 34/34 add-ons actualmente declarados en Bookings coinciden; 37 IDs CMS no aparecen en los grupos/add-on details de los servicios visibles |
| CMS `CitasF2` | 24 | Proyección de reservas; el writer de saldo verifica el estado de Bookings/Orders antes de aceptar un saldo |

Conclusión de catálogo: no faltan IDs nativos de servicio ni add-on en sus colecciones CMS de referencia, pero existen filas CMS adicionales que no están en los catálogos nativos visibles actuales. Los 24 servicios adicionales están marcados `clientHidden=true`; los 37 add-ons no referenciados no deben ofrecerse como artículos activos sin una decisión de catálogo. El TPV usa directamente Bookings y Stores Catalog V3. No se borraron ni se modificaron esos registros.

Recuento adicional de colecciones TPV propias:

| Colección | Items | Interpretación observada |
|---|---:|---|
| `CajaActual` | 0 | No hay singleton/proyección devuelto por la consulta CMS actual |
| `MovimientosCaja` | 1 | Registro `recordNature=qa-evidence`; sin referencias de transacción/sesión expuestas en la proyección consultada |
| `TransaccionesTPV` | 8 | Los 8 registros son `status=simulated`, `sourceType=qa`, `recordNature=qa-evidence`, `requiresReconciliation=false`; las referencias `orderId` son claves QA `TPV-*`, no GUID de Wix Orders |
| `ControlOperativo` | 194 | Repositorio de locks/idempotencia/auditoría; recuento, no se modificaron estados |
| `HistoricoCierresZ` | 0 | No hay cierres históricos devueltos por la consulta actual |

Esto no es una conciliación de ventas reales: el conjunto TPV observado es evidencia QA sintética y no demuestra un ciclo de caja/venta real. La consulta de colecciones es una fotografía del tenant a la hora de la auditoría; no sustituye una reconciliación transaccional de Runtime.

## 6. Colecciones y autoridad de datos

- `TransaccionesTPV`: intención/estado comercial; no acredita por sí sola el cobro.
- `MovimientosCaja`: ledger append-only de movimientos físicos; no se debe reconstruir ni completar desde el HTML.
- `CajaActual`: proyección de sesión; el writer de caja gobierna su integridad y locks.
- `ControlOperativo`: locks, deduplicación, idempotencia y auditoría.
- `CitasF2`: proyección/correlación de reservas; Bookings y Orders conservan la autoridad nativa.
- `ServiciosCatalogo` y `ComplementosCatalogo`: catálogos propios/auxiliares, no sustituyen Bookings ni Stores.
- `HistoricoCierresZ`: evidencia histórica; no es el writer de Cierre Z.

## 7. Límites y siguientes verificaciones

- CI debe pasar sobre el SHA exacto de la PR antes de merge.
- No se ha ejecutado Wix Preview/Runtime autenticado ni lector de pantalla real.
- No se ha ejecutado venta, cobro, devolución, reserva, movimiento, Ticket X/Z ni exportación real.
- Falta una conciliación E2E autorizada entre venta, Wix Order, Order Transactions, `TransaccionesTPV`, `MovimientosCaja`, `CajaActual` y cierre.
- No se han alterado datos de `ServiciosCatalogo`/`ComplementosCatalogo`, ACL, productos, servicios, inventario, pedidos ni reservas.

**Criterio:** la UI y el cableado estático quedan cubiertos contractualmente; la aceptación de operación y conciliación real continúa separada y el release TPV permanece NO-GO hasta completar Runtime/E2E.