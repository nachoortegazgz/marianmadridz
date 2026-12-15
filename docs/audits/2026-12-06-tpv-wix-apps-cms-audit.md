# Auditoría de integración TPV — Wix Apps y CMS

> **SNAPSHOT HISTÓRICO — acceso TPV supersedido el 2026-12-13.** La sección 5 conserva el modelo `Permissions.Anyone` de aquel corte y no describe el código actual. La implementación actual en revisión PR #1397 usa `Permissions.Anyone` como transporte y exige `requireTpvStaffCollaboratorAccess()` server-side con vínculo `USER`/`MEMBER` a Bookings Staff; cierre Z y métodos administrativos añaden `requireMarianManager()`. Prevalecen [PROJECT-CANON](../PROJECT-CANON.md), [TPV-UNIFIED-FLOW](../TPV-UNIFIED-FLOW.md) y [STATE-NOW](../STATE-NOW.md). El resto del informe sigue siendo evidencia histórica de la auditoría Wix Apps/CMS realizada en esa fecha.

**Fecha:** 2026-12-06  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Código integrado:** PR #969 `891d006340ce90e6a62ac6606a48c9d23022cac0`; PR #968 `7cc60e04b6b203a5df26364d01c0d2b74aeb6cfb`.  
**Documentación previa:** PR #970 `3d8a73ece5f3a3a09e0cb79b11b836947e2a4772`.  
**Alcance:** TPV personalizada, Wix Apps, CMS, inventario, Orders Settings, cierre Z y pruebas offline. Sin cambios en reservas.

## 1. Veredicto

**Código TPV:** Cierre Z por medios, segundo conteo, motivo de diferencia, fondo heredado, pagos parciales secuenciales y recuperación audit-only integrados.  
**CI offline:** PASS, 118 suites / 1.071 PASS / 0 FAIL. Layer 1: 40 suites / 532 PASS / 0 FAIL. Layer 2: 18 suites / 293 PASS / 0 FAIL. SDK checks, ESLint y secret scanning SUCCESS.  
**Wix live:** Stores, eCommerce, Bookings, Gift Cards, Invoices y Members Area verificados como apps instaladas/enabled. Catálogo e inventario consultados. Orders Settings actualizado a `ON_ORDER_PLACED` y verificado por GET.  
**Runtime:** [No comprobado]. El workflow Wix validó contrato estático, pero omitió Preview/Published E2E y Playwright autenticado.  
**Release:** **NO-GO comercial** hasta pruebas Runtime de venta, pago, inventario, devoluciones, cierre Z, impresión y conciliación.

## 2. Cambios integrados

### 2.1 PR #969 — recuperación de pagos parciales

Causa raíz: auxiliares de persistencia/normalización estaban anidados dentro de `renderTicket()` y se invocaban desde otros ámbitos; además, si pago y ledger estaban confirmados pero fallaba la auditoría, no existía recuperación exclusiva de auditoría, y los parciales no abrían siempre justificante individual.

Parche:
- Auxiliares compartidos en ámbito correcto.
- Justificante individual por parcial, con importe, acumulado y saldo pendiente.
- Read-back del pedido Wix y comparación de estado de pago antes de limpiar conciliación.
- Recuperación audit-only sin volver a llamar a `addPayments`.
- Estado pagado derivado del importe conciliado, no de la respuesta del cliente.

### 2.2 PR #968 — Cierre Z y stock nativo Wix

- Cierre Z con desglose independiente de EFECTIVO, TARJETA, BIZUM, BONO, TARJETA_REGALO y OTROS.
- Primer conteo discrepante: auditoría y sesión bloqueada; exige segundo conteo completo.
- Segundo conteo: declaración definitiva. Si aún discrepa, requiere motivo y cierra conservando diferencias por medio.
- Registra retirada de efectivo, fondo restante, diferencias y estado de conciliación.
- La siguiente sesión hereda el fondo del último Cierre Z nuevo; cierres legacy sin fondo verificable no se usan para inferirlo.
- Recuperación idempotente del movimiento CIERRE y proyección antes de abrir siguiente sesión.
- Evita proyectar dos veces el movimiento APERTURA.
- Política de inventario: el pedido TPV solo se crea si Wix Orders Settings está en `ON_ORDER_PLACED`; la cancelación lee la misma configuración y solicita reposición solo cuando el pedido reservó stock al colocarse.
- Segundo conteo discrepante requiere motivo accionable `TPV_COUNT_DIFFERENCE_REASON_REQUIRED`.

## 3. Integración Wix Apps

La API Get Installed Apps devolvió 109 instancias. Los siguientes appDefId se encontraron una vez cada uno y con `enabled=true`:

| App | Instalación | Integración TPV |
|---|---|---|
| Wix Stores | Instalada/enabled | Catálogo V3 y variantes; stock nativo Wix Orders. |
| Wix eCommerce | Instalada/enabled | Orders y Order Transactions. |
| Wix Bookings | Instalada/enabled | Catálogo de servicios/proveedores; una venta de servicio TPV no crea reserva ni bookingId. |
| Wix Gift Cards | Instalada/enabled | No integrada como tender TPV; saldo/redemption/void/refund/idempotencia y auditoría pendientes. |
| Wix Invoices | Instalada/enabled | No hay writer TPV; no se ha probado creación de factura ni compatibilidad fiscal española. |
| Wix Members Area | Instalada/enabled | Permisos nativos de página; no son guard backend de WebMethods. |
| Wix Blog | Instalada/enabled | No participa en TPV. |

### 3.1 Orders y pagos

- `orders.createOrder/getOrder/searchOrders/cancelOrder` elevados en backend.
- Un pedido Wix por venta; pagos parciales secuenciales se añaden al mismo pedido.
- `orderTransactions.addPayments` registra el pago offline y su estado en el pedido; no captura ni transfiere dinero.
- Efectivo se confirma físicamente; tarjeta/Bizum requieren confirmación externa del terminal/proveedor y referencia.
- La devolución V1 solo admite efectivo con confirmación física. Tarjeta/Bizum requieren proceso externo; Gift Cards no se habilita sin void/refund.
- Wix Payments no se verificó como proveedor activo ni existe captura de tarjeta presente en la TPV.

### 3.2 Historial de pagos Wix — conciliación parcial y bloqueos

Payments Transactions List devolvió 8 registros históricos entre 2026-03-23 y 2026-11-23:
- 5 `POS Cash` (`posCash`), sin `providerTransactionId`.
- 2 `Pay in Person` (`inPerson`): uno corresponde a pedido #10017 y otro al refund de #10033.
- 1 `Credit/Debit Cards` (`creditCard`), provider `com.wix.wixpay.us`, correspondiente al pedido web #10001.
- Estados agregados: 7 `APPROVED`, 1 `REFUND`. Tres de ocho tienen `providerTransactionId`; cinco no.
- El campo `transaction.order.id` no es utilizable directamente como ID de eCommerce Orders: GET Orders con ese valor devolvió 404. La correlación fiable se hizo por Search Orders, fecha/canal y Order Transactions.

| Pedido Wix | Canal | Método/estado Wix | CMS TPV | Clasificación |
|---|---|---|---|---|
| #10001 | WEB | Wix Payments tarjeta APPROVED; Order Transaction APPROVED, pero `order.paymentStatus=NOT_PAID` | Sin registro | **Discrepancia** de estado pedido/pago; no corregir automáticamente. |
| #10017 | POS | Pay in Person APPROVED; pedido PAID | Sin registro | Origen/uso pendiente de clasificación. |
| #10030 | POS | POS Cash; pedido PAID | Sin registro | No clasificado por propietario. |
| #10031 | POS | POS Cash; pedido PAID | Sin registro | No clasificado por propietario. |
| #10032 | POS | POS Cash; pedido PAID | Sin registro | QA sintético confirmado por propietario; compensación fiscal pendiente. |
| #10033 | POS | POS Cash y refund Pay in Person; pedido FULLY_REFUNDED | Sin registro | QA sintético confirmado por propietario; pago/refund con compensaciones pendientes. |
| #10034 | POS | POS Cash; pedido PAID | Sin registro | No clasificado por propietario. |

Los pedidos #10030–#10034 siguen siendo `demo=false` y `imported=false`; esto no prueba liquidación real ni elimina la declaración del propietario de que #10032/#10033 son QA. #10017 y #10030/#10031/#10034 no deben etiquetarse como reales o sintéticos sin evidencia del propietario/PSP.

Las tres filas `COMPENSATION/PENDING_RECOVERY` actuales siguen asociadas a #10032/#10033:
- #10033 refund: `ORIGINAL_ORDER_LEDGER_MISSING`.
- #10033 pago: writer fiscal deshabilitado / `BOOKINGS_ONLY`.
- #10032 pago: `UNSUPPORTED_ORDER_COMPOSITION` / `MANUAL`.

**Conclusión:** Wix Payments está aceptado como proveedor online por ADR-004 y ha procesado al menos un pago histórico. No existe captura Wix Payments en la TPV personalizada; el cobro de tarjeta presente sigue externo. Los pedidos nativos y pagos históricos no están en `TransaccionesTPV` ni `MovimientosCaja`; no importarlos, reembolsarlos ni compensarlos automáticamente. La clasificación de #10017/#10030/#10031/#10034 y la discrepancia #10001 se siguen en [issue #972](https://github.com/nachoortegazgz/marianmadridz/issues/972).

### 3.3 Inventario — cambio real de configuración

Estado anterior leído: `inventoryUpdateTrigger=ON_ORDER_PAID`. Con pagos parciales, el stock no se descontaba hasta que el pedido quedaba pagado; una venta pendiente podía dejar producto disponible para otra venta.

Corrección aplicada:
1. Se actualizó Wix Orders Settings a `ON_ORDER_PLACED`.
2. GET posterior confirmó `inventoryUpdateTrigger=ON_ORDER_PLACED`, `createInvoice=false`, `updatedDate=2026-12-06T04:42:12.828Z`.
3. `tpvNativeCommerce.js` lee Orders Settings antes de crear pedido y rechaza venta si no está `ON_ORDER_PLACED`.
4. La cancelación lee la misma configuración y usa `restockAllItems=true` solo con `ON_ORDER_PLACED`; con `ON_ORDER_PAID` no repone stock no descontado.
5. No se creó inventario paralelo CMS ni se realizaron ajustes manuales de existencias.

**Alcance de la configuración:** Orders Settings es global para los pedidos eCommerce del sitio, no exclusivo de la TPV. El cambio preservó `createInvoice=false`.

**Inventario live consultado:** 24 productos, 30 variantes, 30 inventory items, todos con seguimiento de cantidad, una ubicación, cantidades 7–20, cero unidades agotadas/cantidad no positiva y sin páginas siguientes.

**Límite Runtime:** no se creó pedido de prueba. La reserva real al crear pedido y la reposición tras cancelación siguen [No comprobado] mediante una venta/cancelación en Preview autenticado.

### 3.4 Facturación y Gift Cards

- Wix Gift Cards está instalado, pero no se habilita como medio TPV porque el flujo de redemption, void/refund, reintentos inciertos, conciliación y auditoría no está implementado de extremo a extremo. `TARJETA_REGALO` y `BONO` solo se cuentan en Cierre Z.
- Wix Invoices está instalado, pero no hay writer TPV de `@wix/invoices`. Orders Settings mantiene `createInvoice=false`. No se ha probado creación de facturas ni su encaje fiscal español; el justificante TPV no se presenta como factura ni sustituye un flujo fiscal validado.
- El response de Orders Settings devolvió además `autoGenerateInvoiceOnPaidOrder=true` como campo adicional; el esquema vigente documenta `createInvoice`. No se infiere ni modifica el campo adicional.

## 4. CMS — contraste con datos reales

La ausencia de ventas en el ledger propio no equivale a ausencia de historial en Wix: los ocho registros Payments se correlacionaron mediante Search Orders/Order Transactions con los pedidos #10001, #10017 y #10030–#10034. Ninguno está en el ledger TPV personalizado.

Consultas CMS read-only con `consistentRead=true`:

| Colección | Estado live | Interpretación |
|---|---|---|
| `TransaccionesTPV` | 0 | No hay ventas TPV registradas. |
| `MovimientosCaja` | 0 | No hay ledger físico TPV. |
| `CajaActual` | 1 singleton | Legacy `OPEN/ONLINE/PRUEBA`, sin sessionId, cashAmount 0; no es sesión TPV v3. |
| `ControlOperativo` | 123 | 0 locks activos; 13 TPV_TEST_RUN y 5 TPV_FUNCTIONAL_TEST. |
| `HistoricoCierresZ` | 1 | Registro legacy SIMULATED, `TPV-QA-1`, 2026-11-23, sin sessionId ni cashFund. |

En `ControlOperativo` existen 3 controles `COMPENSATION/PENDING_RECOVERY`: pago #10032, pago #10033 y refund #10033. No son movimientos TPV; se dejaron intactos.

### 4.1 CajaActual legacy

El singleton tiene `cashRegisterStatus=OPEN`, `snapshotSource=ONLINE`, `recordNature=PRUEBA`, sin `sessionId`, `openedAt=closedAt=2026-12-04T00:11:34.665Z`, importes de caja a cero y `conceptOperations` legado. No se modificó manualmente. `abrirSesionCaja()` ejecuta la reconciliación del singleton bajo lock como parte de `SESSION_OPEN` y continúa abriendo la sesión; no existe una operación separada de reconciliación que deje la caja cerrada. La apertura de 300 EUR fue autorizada previamente en issue #416, pero no se ejecutó en esta auditoría.

### 4.2 Colecciones físicas y discriminadores lógicos

- `TransaccionesTPV`: ventas.
- `MovimientosCaja`: pagos, reembolsos, movimientos, Ticket X y Ticket Z; ledger append-only.
- `CajaActual`: sesión/proyección.
- `ControlOperativo`: auditoría, locks, idempotencia y recuperación.
- `HistoricoCierresZ`: legacy; el Cierre Z v3 se escribe como `TPV_TICKET_Z` dentro de `MovimientosCaja`.

Los `TPV_LOGICAL_*` son discriminadores lógicos, no colecciones CMS. No crear colecciones PAGOS/VENTAS/SESIONES paralelas.

## 5. Acceso y seguridad

- La página TPV queda gobernada por visibilidad nativa Wix.
- Los WebMethods usan `Permissions.Anyone` sin guard de token/rol/siteId, según decisión explícita del propietario.
- Riesgo conocido: la visibilidad de página no impide invocación directa de los endpoints. No presentar esto como seguridad backend ni reintroducir RBAC no solicitado.
- Bridge HTML mantiene nonce, correlación, source parent y allowlist; Runtime del wrapper Wix sigue pendiente.

## 6. CI y verificación

PR #968, head `f2ac70a0baddd534b63ee840f8855973e78f2a08`:

- Backend offline quality gates run [47609403130](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47609403130): SUCCESS.
- Layer 1: `40 suites / 532 PASS / 0 FAIL`.
- Layer 2: `18 suites / 293 PASS / 0 FAIL`.
- Suite completa: `TOTAL: suites=118 pass=1071 fail=0 failedSuites=0`.
- Wix eCommerce cart/transactions SDK, TPV SDK y ESLint: SUCCESS.
- Secret scanning run [47609403132](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47609403132): SUCCESS.
- Wix TPV workflow run [47609403125](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47609403125): contrato estático SUCCESS; Playwright, Preview, Published y CLI API-key Runtime omitidos.

## 7. Acciones no ejecutadas

No se crearon pedidos, pagos, devoluciones, sesiones, movimientos, cierres Z, ni ajustes de stock. Los ocho pagos históricos y sus pedidos se consultaron, pero no se modificaron ni se importaron. #10001 conserva discrepancia `paymentStatus=NOT_PAID` frente a pago APPROVED; #10030/#10031/#10034 no están clasificados. No se hizo read-back de una venta porque no se creó ninguna. La única mutación live fue Orders Settings `inventoryUpdateTrigger`; el GET posterior confirmó el valor y que `createInvoice=false` se conservó.

## 8. Gates pendientes de aceptación Runtime

1. Confirmar que el HTML Component `#htmlTPV` publicado coincide con el SHA desplegado.
2. Abrir la caja en Preview autenticado; verificar reconciliación del singleton `CajaActual` legado y read-back.
3. Venta de servicio y producto: pedido único, impuestos, contacto, stock y read-back.
4. Dos pagos parciales con medios distintos: un pedido, dos pagos Wix, dos eventos ledger, dos justificantes y saldo exacto.
5. Cancelación de pedido sin pagos: Wix repone stock bajo `ON_ORDER_PLACED`; verificar read-back de pedido e inventario.
6. Recuperación audit-only: no llamar a `addPayments` ni repetir cobro.
7. Devolución de efectivo y read-back; no extrapolar a tarjeta/Bizum/Gift Cards.
8. Primer conteo Z discrepante → segundo conteo completo → motivo si persiste diferencia → cierre → apertura con fondo heredado.
9. Read-back de `TransaccionesTPV`, `MovimientosCaja`, `CajaActual`, `ControlOperativo`; confirmar secuencias, locks liberados y ausencia de huérfanos.
10. Resolver issue #972: clasificar #10017/#10030/#10031/#10034 y reconciliar la discrepancia #10001 sin modificar pagos ni crear ledger por inferencia.

## 9. Fuentes oficiales Wix

- [Get Installed Apps](https://dev.wix.com/docs/api-reference/business-management/app-installation/app-installation/get-installed-apps)
- [Wix Apps Created by Wix — app IDs](https://dev.wix.com/docs/api-reference/articles/work-with-wix-apis/platform/about-apps-created-by-wix)
- [Catalog V3 — Query Inventory Items](https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/inventory-items-v3/query-inventory-items)
- [Orders Settings — Get](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/settings/orders-settings/get-orders-settings)
- [Orders Settings — Update](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/settings/orders-settings/update-orders-settings)
- [Cancel Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/cancel-order)
- [Order Transactions](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions)
- [Gift Cards API](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/payments/gift-cards/gift-cards/introduction)
- [Orders Settings — Invoice behavior](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/settings/orders-settings/introduction)
- [Payments Transactions List](https://dev.wix.com/docs/api-reference/business-management/payments/cashier/payments/transaction/transactions-list)
- [ADR-004 — Wix Payments como proveedor online](../archive/2026-11/adr/ADR-004-payment-provider-wix-payments.md)
- [Auditoría POS nativo 2026-11-23](../archive/2026-11/qa/TPV-WIX-NATIVE-RECONCILIATION-AUDIT-2026-11-23.md)
- [Issue #972 — clasificación de pagos históricos](https://github.com/nachoortegazgz/marianmadridz/issues/972)
- [Get Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/get-order)


## 10. Addendum — replay de pagos parciales y smoke ampliado (2026-12-06)

PR #973 (`108594350a3f4a2a6c7b088b54caae5ac4828e10`) detectó y corrigió un caso de idempotencia no cubierto: si el mismo `paymentIntentId` se repetía después de que el parcial estuviera confirmado, el core solo buscaba intents no confirmados y podía tratar el replay como un nuevo parcial. La corrección busca primero el identificador en toda la selección persistida y devuelve el pago original como replay. También rechaza más de una aparición del mismo intent, importes de retry inválidos y cambios de medio/referencia/importe.

**Pruebas offline ejecutadas en GitHub Actions:**
- Backend quality gates run [47612578195](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47612578195): SUCCESS.
- Layer 1: `LAYER 1 TOTAL: suites=40 pass=533 fail=0 failedSuites=0`.
- Layer 2: `LAYER 2 TOTAL: suites=18 pass=293 fail=0 failedSuites=0`.
- Suite completa: `TOTAL: suites=118 pass=1072 fail=0 failedSuites=0`.
- Wix eCommerce cart/transactions SDK, Wix TPV SDK y ESLint: SUCCESS.
- Secret scanning run [47612578162](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47612578162): SUCCESS.
- Workflow TPV Runtime run [47612578171](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47612578171): contrato estático del runner SUCCESS; autenticación, Playwright y secuencia Preview/Published omitidos por tratarse de evento pull_request.

**Smoke Runtime ampliado, todavía no ejecutado:** crea intención pendiente, registra parcial TARJETA, relee pedido/saldo, repite el mismo intent y exige un único pago/ledger, completa saldo con BIZUM en el mismo pedido, comprueba dos pagos y dos auditorías, proyección por medios y continúa con efectivo, tarjeta/Bizum completos, Ticket X y Ticket Z. No declarar Runtime PASS hasta ejecutar workflow_dispatch en Preview autenticado con las guardas externas confirmadas.

**Veredicto:** la regresión de replay está corregida y CI offline PASS. No se crearon pedidos, pagos, sesiones ni movimientos Wix/CMS en esta intervención. Runtime real y efectos de inventario/automatizaciones siguen sin comprobarse.
