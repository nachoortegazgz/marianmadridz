# Auditoría TPV — acceso, CMS y estado funcional

**Fecha:** 2026-12-05  
**Base auditada:** `main` en `fc8be55d3d831889ebcf7dfb18d82afa83f0d44a`  
**Rama de corrección:** `fix/tpv-auth-user-member-20261205`  
**Sitio:** Marian Madrid · `188bed94-177c-4bc9-a9f0-35080d874f3e`

## 1. Identidad y permisos

Wix `@wix/essentials` `auth.getTokenInfo()` documenta `subjectType` como `APP | USER | MEMBER | VISITOR | UNKNOWN`, con `subjectId`, `active` y `siteId`.

La TPV necesita aceptar dos identidades distintas:
- `USER`: identidad Wix de usuario/colaborador.
- `MEMBER`: identidad de miembro autenticado del sitio.

Los WebMethods TPV pasan a `Permissions.Anyone` y ejecutan `getMyCajeroContext()` antes de acceder a datos. El guard rechaza por defecto token no activo, identidad distinta de USER/MEMBER, subjectId vacío, siteId vacío o siteId diferente del sitio configurado. No se usa un operador compartido como fallback.

La autorización no consulta `MapaStaff`, `rolWebsite` ni Bookings staff. La visibilidad de la página sigue configurada en Wix. El identificador de auditoría y rate limit incluye el tipo de sujeto: `WIX_USER:<subjectId>` o `WIX_MEMBER:<subjectId>`.

**Límite de seguridad que no debe ocultarse:** `Permissions.Anyone` + `getTokenInfo()` comprueba identidad y sitio, pero Wix no incluye los roles de página en `getTokenInfo()`. Por tanto, un MEMBER autenticado que no vea la página por sus permisos nativos podría intentar invocar directamente un WebMethod. La visibilidad nativa protege la navegación/UI, no constituye por sí sola una autorización backend. La decisión actual sigue la directriz de no aplicar filtros de roles/MapaStaff; antes de habilitar datos comerciales reales debe aceptarse expresamente este límite o autorizar una comprobación backend de la pertenencia al rol/página.

Fuente oficial: https://dev.wix.com/docs/sdk/core-modules/essentials/auth

## 2. Inventario CMS leído en Wix

Consulta REST de solo lectura al sitio. Inventario total: 42 colecciones.

| Colección | Tipo | Revisión | Campos | Registros |
|---|---|---:|---:|---:|
| CajaActual | NATIVE | 24 | 87 | 1 |
| ControlOperativo | NATIVE | 96 | 34 | 119 |
| HistoricoCierresZ | NATIVE | 47 | 66 | 1 |
| LibroAsientosContablesDetalle | NATIVE | 9 | 103 | 3 |
| MapaStaff | NATIVE | 137 | 45 | 5 |
| MovimientosCaja | NATIVE | 118 | 118 | 0 |
| TransaccionesTPV | NATIVE | 8 | 27 | 0 |

Las siete colecciones examinadas declaran permisos CMS ADMIN para insert, update, remove y read. El backend usa la capa DAL con métodos elevados; no se habilita acceso directo desde el iframe.

### Mapeo lógico/físico

Los discriminadores de `TPV_COLLECTIONS` son lógicos, no IDs de colecciones CMS independientes:
- Venta comercial: `TransaccionesTPV`.
- Ledger físico, cobros y movimientos: `MovimientosCaja`.
- Auditoría e idempotencia: `ControlOperativo`.
- Proyección/sesión de caja: `CajaActual`.
- Histórico de cierres Z: `HistoricoCierresZ`.

No crear colecciones duplicadas para `TPV_LOGICAL_PAGOS`, `TPV_LOGICAL_REEMBOLSOS` o `TPV_LOGICAL_AUDITORIA`.

Fuentes oficiales:
- https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-collections/list-data-collections
- https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-collections/get-data-collection
- https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/count-data-items
- https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items

## 3. Estado actual de CajaActual

Lectura real del singleton:
- ID: `SINGLE_ITEM_ID`.
- `recordNature=PRUEBA`.
- `singletonKey=CAJA_PRINCIPAL`.
- `cashRegisterStatus=OPEN`.
- `snapshotSource=ONLINE`.
- `openingCashAmount=0`, `cashAmount=0`, `expectedCash=0`.
- `openedAt` y `closedAt` contienen la misma fecha.
- Sin `sessionId` canónico.

Ledger TPV comercial y físico: cero registros en `TransaccionesTPV` y `MovimientosCaja`. `HistoricoCierresZ` contiene un cierre antiguo con `closingStatus=SIMULATED` y `recordDomain=TPV_CUSTOM_QA`; se conserva.

La elegibilidad del singleton legacy se incorpora en esta rama mediante `isLegacyPruebaCajaActualReconciliable()`, que exige ID/clave exactos, PRUEBA/OPEN/ONLINE y ausencia de sesión. El writer revalida el scope y los ledgers bajo lock antes de reconciliar. El runner Preview añade `session-open` aislado: exige importe inicial explícito, verifica read-back de sesión/caja y termina antes de movimientos o ventas. No editar el singleton manualmente ni borrar el cierre histórico. PR #942 contiene la propuesta anterior equivalente y permanece abierto/no integrado.

## 4. Integración nativa Wix

- Catálogo: Wix Stores Catalog V3 y Wix Bookings.
- Directorio: Wix Contacts, Bookings Staff Members y extended bookings.
- Pedidos: `@wix/ecom` `orders.createOrder/getOrder/searchOrders/cancelOrder`.
- Registro de pagos: `orderTransactions.addPayments/listTransactionsForSingleOrder`.
- Devoluciones: `orderBilling.getOrderRefundability/calculateRefund/refundPayments`.

**Límite esencial:** Wix `orderTransactions.addPayments` registra movimientos de pago en el pedido; no captura ni transfiere dinero. El estado `paymentStatus` se recalcula de forma asíncrona. Efectivo, tarjeta externa y Bizum deben haberse recibido/confirmado fuera de Wix antes de registrar su evidencia.

Fuente oficial: https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/add-payments?apiView=SDK

## 5. Funciones pendientes identificadas

- Split tender/ventas con varios medios: bloqueado explícitamente por `TPV_WRITE_V1_SPLIT_TENDER_UNSUPPORTED`; la interfaz actual admite un único medio por venta. No presentar ventas mixtas como terminadas.
- Bono y tarjeta regalo: no habilitados; falta validar saldo/operación con sus sistemas nativos.
- Varias tasas IVA en una misma venta: contrato de escritura V1 bloquea más de un tipo impositivo.
- Hardware físico: `TPV_RUNTIME_POLICY.HARDWARE_ENABLED=false`.
- Cobros externos: registro offline condicionado a confirmación externa; no hay captura desde el TPV.

## 6. Cambios en rama

- WebMethods TPV: `Permissions.SiteMember` → `Permissions.Anyone`, siempre precedidos por el guard activo USER/MEMBER y siteId.
- Identidad de operador: prefijo USER/MEMBER, sin fallback compartido.
- Descriptor de permisos: devuelve capacidades solo tras autenticar.
- Controlador: actualiza la frontera de autorización informada al widget.
- `#htmlTPV.txt`: tema visual premium responsive, contraste, estados, foco accesible, modales y reducción de movimiento; sin alterar IDs ni contratos de mensajes.
- `tpvCajaReconciliationCore.js` + `tpvRepository.js`: habilitan el candidato legacy exacto sin relajar el writer.
- Workflow Preview + runner: `session-open` con efectivo inicial explícito y read-back canónico, separado del E2E completo.

## 7. Verificación

**[Verificado en código]** Cambios versionados en la rama indicada.  
**[Verificado en Wix CMS]** Inventario, esquemas, permisos, recuentos y lectura del singleton.  
**[No comprobado]** CI de la rama, Wix Preview autenticado, colaborador USER, miembro MEMBER, operación de apertura, ciclo de venta/cobro, cierre X/Z y hardware.

No declarar aceptación Runtime ni TPV terminada hasta completar esos casos.
