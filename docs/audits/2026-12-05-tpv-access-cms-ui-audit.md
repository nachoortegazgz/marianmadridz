# Auditoría TPV — acceso, CMS y estado funcional

> **SNAPSHOT HISTÓRICO — acceso TPV supersedido el 2026-12-13.** Las secciones de autorización reflejan PR #954 y el contrato `Permissions.Anyone` vigente en ese corte. No describen el código actual. La implementación actual en revisión PR #1397 usa `Permissions.Anyone` como transporte y exige `requireTpvStaffCollaboratorAccess()` server-side con vínculo `USER`/`MEMBER` a Bookings Staff; cierre Z y métodos administrativos añaden `requireMarianManager()`. Prevalecen [PROJECT-CANON](../PROJECT-CANON.md), [TPV-UNIFIED-FLOW](../TPV-UNIFIED-FLOW.md) y [STATE-NOW](../STATE-NOW.md).

**Fecha:** 2026-12-05  
**Base auditada:** `main` en `fc8be55d3d831889ebcf7dfb18d82afa83f0d44a`  
**Cambio fusionado:** PR [#954](https://github.com/nachoortegazgz/marianmadridz/pull/954), commit `d494caff37e6722e605d54dbf0440d045146d3a8`.  
**Sitio:** Marian Madrid · `188bed94-177c-4bc9-a9f0-35080d874f3e`

## 1. Acceso TPV y atribución

La visibilidad de la página TPV se configura exclusivamente en los permisos nativos de página de Wix. El código de la TPV no debe duplicar ese filtro en backend, controlador ni HTML.

- Los WebMethods TPV declaran `Permissions.Anyone`.
- `security.js::getMyCajeroContext()` consulta `auth.getTokenInfo()` de forma opcional para atribución. No rechaza tokens inactivos, visitantes, identidades desconocidas ni siteId distintos.
- Si existe identidad Wix activa USER/MEMBER, se atribuye `WIX_USER:<subjectId>` o `WIX_MEMBER:<subjectId>`. Si no puede resolverse, se usa `WIX_UNRESOLVED`.
- `MapaStaff` solo aporta nombre visible opcional a miembros. No concede ni deniega acceso, no asigna recursos y no determina permisos.
- `requireTpvOperator()` se conserva como export de compatibilidad no bloqueante.
- Los límites GCRA de frecuencia se conservan como protección de abuso y no representan permisos de usuario.

**Riesgo explícito:** Wix no transmite permisos de visibilidad de página a WebMethods. Con `Permissions.Anyone` y sin guard backend, los endpoints pueden invocarse directamente por quien conozca sus contratos, incluso si no puede ver la página. Esta exposición es la consecuencia técnica de la decisión del propietario de que el filtro de acceso lo controle exclusivamente Wix en la página. No se debe afirmar que la API hereda el filtro nativo.

Fuente oficial de token attribution: https://dev.wix.com/docs/sdk/core-modules/essentials/auth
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

## 6. Cambios fusionados en main (PR #954)

- WebMethods TPV: mantienen `Permissions.Anyone`; se elimina la validación backend de token activo, tipo de sujeto y siteId.
- Identidad de operador: atribución USER/MEMBER cuando Wix la facilita; fallback `WIX_UNRESOLVED` sin denegación.
- `MapaStaff`: nombre visible opcional, nunca permiso ni selector de acceso.
- Descriptor de permisos: declara acceso/operación comunes y fuente de visibilidad nativa Wix; no es una frontera de seguridad backend.
- Controlador: se elimina el campo de respuesta que afirmaba una frontera de autorización por token.
- HTML: se eliminan estilos y mensajes de denegación de acceso y la lógica de errores permanentes de autorización; se conservan los bloqueos de dominio (sesión de caja, catálogo, importes, fiscalidad, locks e idempotencia).
- Límites GCRA permanecen para proteger la capacidad de servicio; no son RBAC.

## 7. Verificación

**[Verificado en código]** Cambios fusionados en `main` mediante PR #954 (commit `d494caff`).  
**[Ejecutado en CI]** Backend quality gates post-merge SUCCESS: 118 suites / 1.059 PASS / 0 FAIL; Layer 1, Layer 2, contratos SDK y ESLint SUCCESS. Secret scanning SUCCESS. Workflow Wix TPV en PR: contrato estático sin credenciales SUCCESS.  
**[No comprobado]** Wix Preview/Runtime autenticado, colaborador USER, miembro MEMBER, operación de apertura, ciclo de venta/cobro, cierre X/Z y hardware.

No declarar aceptación Runtime ni TPV terminada hasta completar esos casos.


## Addendum de supersedencia de identidad — 2026-12-08

Este documento conserva la auditoría histórica del 05-12. Sus afirmaciones sobre `auth.getTokenInfo()` opcional y ausencia de rechazo de visitantes dejaron de describir el código posterior: el `main` observado el 08-12 exige un token activo `USER`/`MEMBER` y además contiene un filtro de staff/rol para `MEMBER`. Ese segundo filtro contradice la decisión del propietario de que Wix nativo sea la única frontera de rol/página. La rama de limpieza separada propone eliminar el filtro de staff/rol, conservar únicamente la comprobación de token activo para atribución y retirar el wrapper sin consumidores `requireTpvOperator`. Consultar [STATE-NOW](../STATE-NOW.md) para el estado de `main` y la rama de limpieza.
