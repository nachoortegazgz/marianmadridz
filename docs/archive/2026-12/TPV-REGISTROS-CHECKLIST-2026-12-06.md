> **HISTÓRICO — NO USAR COMO CHECKLIST ACTIVA.** Corte de origen: 2026-12-06. Su contenido contiene snapshots y referencias a Wix Preview que ya no representan el método vigente. La fuente activa es [TPV-UNIFIED-FLOW](../../TPV-UNIFIED-FLOW.md); el estado actual es [STATE-NOW](../../STATE-NOW.md).

# Checklist de cierre TPV y registros — Marian Madrid

> Fuente de migración: [BUGSTPV-HISTORY-2026-11-28.md](BUGSTPV-HISTORY-2026-11-28.md), con relectura Wix/CMS consistente del 06-12-2026. Este documento es la lista viva de cierre. No se elimina ningún hallazgo hasta demostrar su resolución en código, CI y, cuando afecte a Wix/CMS/pagos/caja, Runtime Preview.
>
> **Regla de marcado:** `[x]` solo significa que el estado indicado está acreditado en el alcance señalado. Una corrección estática no equivale a Runtime PASS. Los elementos con proveedores no configurados permanecen pendientes y se documentan como tales; no se simulan como operaciones reales.

## Criterio de aceptación global

- [ ] Cero errores silenciosos: todo rechazo técnico devuelve código, mensaje accionable, traceId y estado recuperable.
- [ ] Cero doble escritura/cobro: idempotencia y conciliación probadas con reintentos, timeout y concurrencia.
- [ ] Venta → pago → ledger → Ticket X → Cierre Z → exportación: mismo contrato y mismos importes en todos los módulos.
- [ ] Cada operación fiscal se calcula en céntimos y con clasificación/IVA obtenidos de fuente autorizada.
- [ ] Efectivo: el operador confirma la recepción física; tarjeta/Bizum: confirma el cobro completado en el terminal/app externa y aporta referencia. En los tres casos, el TPV solo marca pagado tras Add Payments offline y readback Wix. Add Payments no ejecuta el cobro.
- [ ] El acceso a la página TPV lo gobierna la visibilidad nativa de Wix. No duplicar RBAC por `MapaStaff` ni rol en backend; los WebMethods conservan validaciones de sesión, integridad, idempotencia y límites de abuso.
- [ ] Los eventos cerrados y auditoría son append-only; no se editan ni eliminan para corregir estados.
- [ ] Preview E2E ejecutado con evidencias de CMS, Wix Orders y caja; CI offline no sustituye Runtime.
- [ ] Go productivo condicionado a proveedor de tarjeta, devoluciones, facturación y cumplimiento fiscal efectivamente integrados y probados.
- [ ] Documentación legal revisada con fuentes BOE/AEAT vigentes; Veri*Factu permanece separado hasta integración y homologación aplicables.

## 0. Base ya incorporada — integración nativa Wix

Según el encabezado de actualización de `bugstpv.md`, los siguientes elementos se incorporaron en la rama nativa y constan como CI offline PASS en SHA `24a5d851a0725db8713cf426cdc41300e450f2ac`. La integración está incorporada en la línea principal, pero Runtime Preview sigue siendo un gate independiente.

- [x] Pedido nativo Wix Orders: creación, correlación por `channelInfo.externalOrderId`, lectura posterior y verificación de total/estado — **código + CI offline indicados en fuente**.
- [x] Venta TPV persistida antes del pedido Wix, con recuperación por clave idempotente — **código + CI offline indicados en fuente**.
- [x] Efectivo, tarjeta con datáfono externo y Bizum externo se registran como pagos offline mediante `orderTransactions.addPayments`, después de confirmación del operador; sin cobro ni autorización bancaria por Wix — **código + CI offline indicados en PR #864; Runtime pendiente**.
- [x] Ledger `TPV_PAYMENT`, auditoría independiente y read-back `SALE_READBACK` — **código + CI offline indicados en fuente**.
- [x] Stock gestionado por Wix Orders; sin inventario paralelo. Orders Settings `ON_ORDER_PLACED` leído y configurado en Wix; el writer exige esta política y la cancelación solicita reposición según el trigger. **Configuración + read-back live y CI offline; decremento/reposición por pedido siguen Runtime pendientes.**
- [x] `CASHIER_STATE` read-only; singleton `CajaActual` inicializado en `SESSION_OPEN` — **código + CI offline indicados en fuente**.
- [x] Runner E2E no cierra sesiones preexistentes y ejecuta movimientos, Ticket X de solo lectura, venta/pedido y Ticket Z — **código + CI offline indicados en fuente**.
- [ ] Ejecutar Wix Editor Preview real y verificar CMS/Orders por read-back.
- [ ] Ejecutar cobro efectivo completo en Runtime, confirmar efectivo físico y conciliar caja.
- [ ] Integrar terminal/proveedor de tarjeta si se requiere automatizar autorización/cobro. El flujo actual de tarjeta/Bizum es manual: `addPayments` solo registra el pago offline y no sustituye al proveedor.
- [ ] Completar Runtime y conciliación de devoluciones: el código admite la ruta de devolución en efectivo con confirmación física; devoluciones de tarjeta/Bizum externas siguen fuera de alcance. Cancelación de pedidos pagados y recibo/factura requieren validación específica.
- [ ] Probar en Preview la visibilidad nativa de la página TPV: miembro con cualquier rol asignado (acceso) y miembro sin rol (sin acceso). Por decisión del propietario, los WebMethods `Permissions.Anyone` no replican el filtro de página; no exigir un rechazo backend por rol ni añadir un filtro paralelo.

## Estado live Wix/CMS — lectura consistente 06-12-2026

> CMS y Apps consultados en solo lectura. Se actualizó únicamente Wix Orders Settings `inventoryUpdateTrigger` de `ON_ORDER_PAID` a `ON_ORDER_PLACED` y el GET confirmó el valor; `createInvoice=false` se conservó. No se modificaron colecciones, permisos, configuración fiscal ni caja. No se ha ejecutado Preview autenticado ni una venta real.

- `MapaStaff`: 5 registros, revisión 137, 45 campos. Permisos CMS `PRIVILEGED` para lectura/escritura/borrado. Registros: 1 `GESTORIA` con `PLACEHOLDER_NO_VERIFICADO`; 1 `TERCERO` de Marian Madrid con identidad marcada `VERIFICADO`; 3 `STAFF` (Marian, Andrea y Alba) con `identityStatus=VERIFICADO`, `memberId`, `staffMemberId` y `resourceId` presentes. Roles guardados: `ADMIN ROL` y `ESTILISTA ROL`; no se usan como filtro backend de TPV.
- No existe colección `DatosFiscales` ni registro `MapaStaff.recordType=CONFIG_SISTEMA` / `_id=CONFIG_SISTEMA_FISCAL`. El registro `TERCERO` no sustituye al singleton emisor: el agregador fiscal falla cerrado y no infiere identidad de emisor desde terceros. La fila `GESTORIA` continúa como placeholder; no copiar sus datos al emisor.
- La identidad `TERCERO` tiene datos identificativos presentes, pero `taxRegime` no está informado. No se han leído ni reproducido NIF, teléfonos, emails o direcciones. La configuración fiscal productiva y Veri*Factu siguen pendientes de validación documental por titular/asesoría.
- Wix eCommerce `taxSettings.taxIncludedInItemPrices=true`. La preparación TPV consulta esa opción y calcula impuestos mediante `taxCalculation.calculateTax` con país `ES` y clasificación fiscal del catálogo; no se ha inferido un tipo de IVA fijo desde esta lectura.
- Wix Orders Settings: `inventoryUpdateTrigger=ON_ORDER_PLACED` verificado por GET tras actualización; `createInvoice=false` conservado. La configuración es global para pedidos eCommerce del sitio.
- Catálogo/inventario Wix live: 24 productos, 30 variantes, 30 inventory items, todos rastreados, una ubicación, cantidades 7–20, sin stock cero/negativo. No se creó pedido; el decremento/restock sigue pendiente de Runtime.
- Apps Wix verificadas como instaladas/enabled: Stores, eCommerce, Bookings, Gift Cards, Invoices, Members Area y Blog (una instancia cada una). Gift Cards e Invoices están instaladas pero no integradas en el flujo de cobro/facturación TPV.
- Payments API: 8 transacciones históricas (5 POS Cash para #10030–#10034, 2 Pay in Person para #10017 y refund #10033, 1 tarjeta Wix Payments para #10001; 7 APPROVED, 1 REFUND). #10001 tiene Order Transaction APPROVED pero `order.paymentStatus=NOT_PAID`; #10032/#10033 son QA sintéticos confirmados; #10017/#10030/#10031/#10034 siguen sin clasificar. No aparecen en ledger TPV propio; no importar ni compensar automáticamente. Seguimiento: [issue #972](https://github.com/nachoortegazgz/marianmadridz/issues/972).
- `CajaActual`: singleton `PRUEBA/OPEN/ONLINE`, sin `sessionId`, apertura inicial 0 €, `openedAt=closedAt`, `conceptOperations` vacío. El código clasifica el estado como legado no verificado y permite iniciar la apertura explícita; `abrirSesionCaja` reconcilia ese singleton exacto bajo lock antes de crear sesión canónica. No se ha ejecutado la mutación ni se debe editar CMS manualmente.
- `TransaccionesTPV=0`, `MovimientosCaja=0`, `HistoricoCierresZ=1` (legacy `SIMULATED`, esquema `TPV-QA-1`, sin `sessionId` ni `cashFund`), `LibroAsientosContablesDetalle=3` (todos `SIMULATED_ONLY`, sin identidad fiscal del emisor). No hay ventas/pagos TPV reales registrados en estos ledgers.
- `ControlOperativo=123`; 0 locks activos; 13 `TPV_TEST_RUN` y 5 `TPV_FUNCTIONAL_TEST`. Hay 3 controles `COMPENSATION/PENDING_RECOVERY` asociados a eventos webhook; no son movimientos TPV y se dejaron intactos. Su reconciliación queda fuera del alcance de este hito.
- Los módulos TPV no integran actualmente un PSP para autorizar/capturar tarjeta o Bizum, ni `@wix/invoices` para facturación TPV. `Add Payments` registra pagos offline ya recibidos; no realiza el cobro. Hardware sigue deshabilitado. Bonos/tarjetas regalo, otros medios, multi-IVA, descuentos/tarifa libre y devoluciones externas continúan pendientes.

## 1. Matriz original de 40 bloqueos

- [x] **TPV-1 — Modo consulta global (`operationalWritesAvailable`)** (Seguridad / Integridad). Writes se habilitan con sesión abierta; en caja cerrada el modo consulta es intencional. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-2 — Cobros deshabilitados (`data-method disabled`)** (Fricción temporal (V1)). Efectivo habilitado; tarjeta con datáfono externo y Bizum externo habilitados como confirmación manual seguida de registro offline Wix. No se afirma integración de proveedor. Bono, tarjeta regalo y otros siguen deshabilitados. Código + CI offline en PR #864; Runtime pendiente.
- [ ] **TPV-3 — Ventas sin pagos (`SALE_REGISTER`) — PARCIAL.** La interfaz permite el cobro posterior (`SALE_COLLECT_PAYMENT`) o cancelar un pedido no pagado (`SALE_CANCEL_PENDING`). El backend bloquea ambas acciones bajo lock y valida correlación/total/moneda/estado nativo. El read-back prioriza el estado de Wix y marca divergencias pagadas/canceladas para conciliación; la UI solo ofrece cancelar si el pedido confirma `NOT_PAID`. Cobro: reintenta pago, ledger y auditorías; cancelación: solo admite pedidos sin selección/pago, cancela/restockea en Wix y persiste `CANCELADA` después de auditar. El cobro usa el importe CMS y Wix `Add Payments` solo registra lo previamente recibido/confirmado fuera del TPV. Runtime y E2E siguen pendientes. **No aceptar como ciclo completo.**
- [x] **TPV-4 — `TPV_PENDING_SALE_PAYMENTS_NOT_ALLOWED`** (Desalineado (Obsoleto)). No aplica según contraste del documento fuente: el supuesto bloqueo no existe en el código auditado; mantener prueba de no regresión.
- [x] **TPV-5 — `medioPago` omitido en `registrarVenta()`** (Desalineado (Obsoleto)). No aplica según contraste del documento fuente: el supuesto bloqueo no existe en el código auditado; mantener prueba de no regresión.
- [x] **TPV-6 — Devoluciones bloqueadas (`case "REFUND"`)**. Ruta de devolución en efectivo implementada: valida pago offline, refundability `OFFLINE`, máximo reembolsable, líneas y readback `SUCCEEDED`; exige confirmación de devolución física. Devoluciones externas de tarjeta/Bizum siguen pendientes. Runtime pendiente.
- [x] **TPV-7 — Botón `#refund` bloqueado**. Botón conectado a `REFUND_OPTIONS` → `REFUND_CALCULATE` → `REFUND`; solo efectivo, requiere confirmación de entrega física y permiso backend `requestRefund`. Devoluciones de tarjeta/Bizum externas siguen bloqueadas. Código + CI offline; Runtime pendiente.
- [ ] **TPV-8 — Tarifa personalizada (`#tabPersonalizada`)** (Fricción temporal (V1)).
- [x] **TPV-9 — Bizum bloqueado**. Bizum externo habilitado con referencia y confirmación explícita del operador; Wix solo registra el pago offline, no procesa ni verifica el cobro bancario. Runtime pendiente.
- [ ] **TPV-10 — Bono bloqueado** (Fricción temporal (V1)).
- [ ] **TPV-11 — Tarjeta regalo bloqueada** (Fricción temporal (V1)).
- [ ] **TPV-12 — Otros medios bloqueados** (Fricción temporal (V1)).
- [ ] **TPV-13 — Pagos parciales secuenciales**. Implementación acumulativa en PR #957 y endurecimiento de reintentos en PR #958: una venta/pedido Wix, un intent y ledger por parcial, saldo pendiente y justificante por pago. Los lotes multimedio en una sola petición se rechazan con `TPV_PAYMENT_BATCH_UNSUPPORTED`; no se rechazan los parciales secuenciales. CI offline PASS en SHA `9cdbf4df0ddc8f370a24304c585951c02ec36b49` (118 suites, 1.063 PASS, 0 FAIL); Runtime Wix pendiente.
- [x] **TPV-14 — Cambio limitado al efectivo** (Seguridad / Integridad). El cambio solo se admite para EFECTIVO; TARJETA y BIZUM no admiten cambio. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-15 — Ticket vacío bloqueado** (Integridad). Se rechazan tickets vacíos antes de persistir. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-16 — Registro sin sesión bloqueado** (Seguridad / Integridad). Los WebMethods de escritura exigen sesión de caja abierta. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-17 — Apertura sin previsualización** (Integridad). La apertura requiere previsualización y confirmación del arqueo inicial. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-18 — Apertura duplicada (`abrirSesionCaja`)** (Seguridad / Integridad). Apertura protegida por lock/idempotencia de sesión. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-19 — Apertura con previsualización obsoleta** (Integridad). Se revalida el estado/versión de caja antes de abrir; un preview obsoleto no escribe. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-20 — Cierre con ventas pendientes** (Integridad). Decisión del propietario (03-12-2026): Ticket Z queda bloqueado mientras haya ventas pendientes; cada venta debe cobrarse o cancelarse y conciliarse antes del cierre. `generarCierreZ()` comprueba el recuento bajo lock y falla cerrado si el recuento no es válido. Prueba offline específica; Runtime Preview pendiente.
- [x] **TPV-21 — Cierre con devoluciones pendientes** (Normativa / Integridad). Una devolución pendiente de conciliación impide cerrar; no se oculta el estado. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-22 — Cierre con diferencias no justificadas** (Normativa / Integridad). Si el segundo conteo sigue discrepando, exige motivo antes de cerrar; el segundo conteo declarado queda como definitivo. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-23 — Producto sin variante válida** (Integridad). Se valida producto y variante nativa Wix antes de crear pedido. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-24 — Servicio sin precio fijo** (Integridad). Los servicios se validan con precio fijo del catálogo. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-25 — Línea sin clasificación fiscal** (Normativa (Fiscal)). La línea debe tener clasificación fiscal válida antes de preparar venta. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-26 — Cálculo fiscal incompleto** (Normativa (Fiscal)). Totales e impuestos se validan y persisten en céntimos enteros. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-27 — Moneda distinta de EUR** (Normativa / Integridad). La moneda operativa se limita a EUR. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [ ] **TPV-28 — Descuentos bloqueados** (Fricción temporal (V1)).
- [x] **TPV-29 — Reintento tras timeout y resultado PENDING conocido (Idempotencia) — CORREGIDO EN CÓDIGO + CI OFFLINE.** `keyedAction()` distingue `PENDING` persistido/conocido de un resultado incierto: libera la clave local cuando `persisted=true` y conserva la clave ante timeout, `outcomeUnknown`, operación aún en curso o persistencia no confirmada. La prueba `tpv-ui.qa-source.test.mjs` cubre ambas ramas. Esto no implementa por sí solo el cobro/cancelación posterior de la intención `PENDING_PAYMENT` (TPV-3). Runtime pendiente.
- [x] **TPV-30 — Operación con clave inválida** (Seguridad / Integridad). Las claves de idempotencia se normalizan/validan; no se acepta una clave inválida. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-31 — Exportaciones paginadas — CÓDIGO + CI OFFLINE.** Las rutas activas `exportarMovimientosCaja` y `exportarAuditoriaTPV` están en `tpvExport.web.js`; usan páginas keyset de hasta 250 filas, cursor vinculado a sesión/ejecución y auditoría idempotente al terminar. El controlador las conecta y el widget recorre todas las páginas antes de crear el CSV; se retiraron las rutas antiguas con lecturas de hasta 10.000 registros. Runtime/Preview y volumen real de CMS siguen pendientes.
- [x] **TPV-32 — Comunicación sin origen (`PARENT_ORIGIN_UNAVAILABLE`) — CORREGIDO EN CÓDIGO + CI OFFLINE.** `resolveParentOrigin()` devuelve `null` si no puede resolver un origen permitido; el HTML rechaza mensajes con origen vacío u opaco y no usa fallback `"*"`. `tpv-widget.contract.test.mjs` verifica el rechazo de origen opaco y no allowlisted. Wix Preview pendiente.
- [x] **TPV-33 — Mensajes de otra ventana (`event.source`)** (Seguridad). El bridge comprueba event.source antes de aceptar mensajes. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [ ] **TPV-34 — Respuestas de otro origen (`event.origin`) — PARCIAL.** El HTML valida `event.source === window.parent` y restringe `event.origin` cuando el navegador lo expone. En el transporte Wix `widgetElement.onMessage`, `widgetBridge.js` documenta que el wrapper no proporciona un `MessageEvent.origin` autenticable y omite esa comprobación. Se mantienen nonce, versión, correlación y autorización backend, pero no es correcto afirmar validación estricta de `event.origin` en todos los transportes.
- [x] **TPV-35 — Protocolo incompatible (`MM_READY`/`MM_CONTEXT`)** (Integridad). Handshake MM_READY/MM_CONTEXT con versión, nonce y allowlist. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-36 — Catálogo sin precio** (Integridad). El catálogo bloquea líneas sin precio válido; el precio procede de catálogo Wix. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-37 — Error de catálogo por `traceId`** (Desalineado (Corregido)). Corregido en la auditoría estática de origen; falta prueba runtime/Preview.
- [ ] **TPV-38 — Auditoría sin trazabilidad — PARCIAL.** `appendSalePaymentAudit()` toma el medio desde los datos de pago/registro y no fija `EFECTIVO`; el flujo de resolución reintenta auditorías de venta, pedido y pago y mantiene la conciliación bloqueada si falla alguna. La UI expone `auditPersisted/auditErrorCode` y separa el error de pago. Sigue faltando una prueba de comportamiento que ejecute EFECTIVO, TARJETA y BIZUM y compruebe cada evento persistido; Runtime pendiente.
- [x] **TPV-39 — Frontera de acceso TPV** (Seguridad). PR #954 supersede el guard de token/siteId de PR #946. Los WebMethods usan `Permissions.Anyone` sin filtro de rol, token, siteId ni `MapaStaff`, conforme a decisión del propietario. La visibilidad de página sigue siendo nativa Wix; la invocación directa de endpoints queda como riesgo conocido y aceptado, no como protección backend. Runtime de página pendiente.
- [x] **TPV-40 — Contexto Wix no autorizado (`onContextReady`)** (Seguridad). El contexto del widget se acepta solo desde el transporte/origen autorizado y con handshake válido. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.

## 2. Bugs críticos de ciclo de venta y caja

- [x] **B1 — `PENDING` conocido e idempotencia — CORREGIDO EN CÓDIGO + CI OFFLINE.** Una intención ya persistida libera la clave local para el siguiente ticket; un resultado incierto conserva la clave y requiere reconciliación/read-back. El ciclo de cobro/cancelación de la intención sigue pendiente en TPV-3.
- [x] **B2 — Cierre Z con ventas pendientes**. Por decisión del propietario (03-12-2026), no se permite cerrar mientras haya ventas pendientes. El writer consulta el resumen bajo lock y rechaza el cierre con `TPV_PENDING_SALES_PREVENT_CLOSE`; no considera cobrado el pedido `NOT_PAID`. El cobro/cancelación y read-back de pedidos pendientes siguen siendo necesarios para liberar el cierre. Código + prueba offline; Runtime pendiente.
- [x] **B3 — `ReferenceError` en `exportarAuditoriaTPV` — CORREGIDO EN CÓDIGO.** El WebMethod usa `getMyCajeroContext()` solo para atribución/rate limit; no depende de `requireAdmin`, roles, token ni siteId. PR #954 retiró el guard de token/siteId; riesgo de invocación directa aceptado por propietario. Runtime pendiente.
- [x] **B4 — B4. Inconsistencia de estados `"CONFIRMED"` vs `"CONFIRMADA"` en ventas**. Unificar enum de estados de venta en repositorio, proyección, exportación y auditoría. Lectores y exportación aceptan el estado canónico `CONFIRMADA` y el legado `CONFIRMED`; el writer persiste importes fiscales en céntimos. Código + CI offline PASS (PR #718); Runtime pendiente.
- [x] **B5 — B5. `registrarVenta` bloquea cualquier venta que incluya productos**. Permitir productos si variante, stock/política y pedido Wix están confirmados; no bloquear por bandera fija. Catálogo Stores valida variante/precio; Wix Orders gestiona la línea/stock con `ON_ORDER_PLACED`, exigido por backend. No existe bloqueo global de PRODUCTO; decremento real pendiente de Runtime. Código + CI offline PASS (PR #718); Runtime pendiente.
- [x] **B6 — B6. El cliente seleccionado en el TPV se descarta al guardar la venta**. Propagar customerIdentityId por widget, controller y registrarVenta; revalidar contacto en servidor. `contactId` llega al WebMethod, se valida con `resolveTpvContact`, entra en el fingerprint y se asocia al pedido Wix; no se duplica PII en el ledger TPV. Código + CI offline PASS (PR #718); Runtime pendiente.
- [x] **B7 — `obtenerPermisosTPV` deshabilita funciones implementadas**. El descriptor devuelve capabilities comunes; no deriva permisos de rol ni usa guard de token/siteId, conforme a PR #954. Los flags variables corresponden a políticas globales de notificaciones/hardware.
- [x] **B8 — B8. Dos flujos incompatibles para cerrar la caja (`SESSION_CLOSE` vs `TICKET_Z`)**. Consolidar SESSION_CLOSE y TICKET_Z en una única transacción de cierre idempotente. Retirado el endpoint duplicado `cerrarSesionCaja`, el mensaje `SESSION_CLOSE` y la capability `closeSession`; Ticket Z es el único cierre físico y crea movimiento CIERRE + proyección CajaActual. Código + CI offline PASS en SHA `6e94e5415f241622b5fcc7584698e2b0358289a6`; Runtime pendiente.
- [x] **B9 — B9. `buildTpvSessionSummary` consulta `VENTA_LINEAS` de forma insegura**. Filtrar líneas por sesión/venta y verificar totales de cierre. El resumen toma `lineas` del snapshot `TransaccionesTPV`, valida `totalMinor` y filtra pagos por `sessionId` raíz/payload; no escanea una colección histórica de líneas. Código + CI offline PASS (PR #718); Runtime pendiente.
- [x] **B10 — B10. `obtenerEstadoCaja` carece de `try/catch`**. Normalizar errores de lectura de caja y devolver error accionable. `obtenerEstadoCaja` ya encapsula lectura de proyección y resumen en try/catch y devuelve error estructurado con traceId. Código + CI offline PASS (PR #718); Runtime pendiente.
- [x] **B11 — B11. Doble clic posible en el modal de Cierre Z**. Bloquear doble envío en UI y backend con idempotencia. El modal usa `modalSubmitting`; el backend sigue protegido por clave idempotente y read-back. Código + CI offline PASS (PR #718); Runtime pendiente.

## 3. Backend transversal y procesos

- [x] **B-BK-01 — B-BK-01 (Crítico) — Colisión de cadenas y esquemas entre `backend/tpv/*` y el núcleo fiscal**. Unificar físicamente contratos/colecciones o aislar ledger TPV del ledger fiscal; demostrar integridad de ambas cadenas. Lectores fiscales excluyen `recordSource=TPV_LEDGER`; la proyección TPV conserva `sequenceCounters` y usa el lock fiscal compartido. La separación es lógica por origen, no por colección física. Código + CI PASS; Runtime pendiente.
- [ ] **B-BK-02 — B-BK-02 (Crítico) — `registerZClosing` y `verifyNightlyZClosing` siempre fallan**. Corregir contrato de cierre público y decidir si cron verifica o cierra con identidad de sistema autorizada. Cron en modo observacional: verifica y alerta, no fabrica identidad. El cierre fiscal público sigue pendiente de `recordDomain` canónico aprobado y validación CMS; no se inventa.
- [x] **B-BK-03 — B-BK-03 (Alto) — `citasManager.web.js` rompe la idempotencia y recuperación parcial de pagos**. Resolver orderId raíz y meta de forma consistente en recuperación de pagos. Los validadores consultan `cita.orderId` raíz y usan `meta.orderId` solo como fallback. Código + CI PASS; Runtime pendiente.
- [x] **B-BK-04 — B-BK-04 (Alto) — `events.js` desincroniza `eventType` al marcar reembolsos como procesados**. Usar el mismo eventType en claim, consulta y marca de evento procesado. Claim y marca usan `ORDER_PAYMENT_STATUS_UPDATED` / `ORDER_UPDATED` también en la rama de reembolso. Código + CI PASS; Runtime pendiente.
- [x] **B-BK-05 — B-BK-05 (Alto) — 3 crons de `crons.js` quedan ciegos tras 50 registros históricos**. Paginar y filtrar pendientes en servidor; no depender de primeros 50 registros históricos. Los tres crons recorren páginas de ControlOperativo ordenadas por `_createdDate`; límite de seguridad explícito y error si se supera. Código + CI PASS; Runtime pendiente.
- [x] **B-BK-06 — B-BK-06 (Medio) — Bug de regex doblemente escapada en `fiscalHashPayload.js`**. Corregir regex de zona horaria y añadir test de offsets Madrid invierno/verano. Regex GMT de Madrid corregida para capturar dígitos reales; contrato offline añadido. Falta prueba Runtime de fechas de invierno/verano.
- [x] **B-BK-07 — B-BK-07 (Bajo — Optimización de cuota CMS) — Doble liberación de *locks* en `bookingSaga.js`**. Liberar locks una sola vez y probar compensación/finally. La compensación detiene heartbeat; la liberación de locks queda centralizada una sola vez en `finally`. Código + CI PASS.
- [x] **B-BK-08 — B-BK-08 (Documentación / Mantenimiento) — Comentario obsoleto contradictorio en `bookingCore.js`**. Actualizar comentario para reflejar el contrato real de BookedSlot. Comentario de `BookedSlot.Location` alineado con el payload V2 (`_id`). Código + CI PASS.

## 4. Páginas Velo y puente con el TPV

- [x] **B-PG-01 — B-PG-01 (Crítico) — `pages/zonamarian.js` llama a endpoints de backend rotos o retirados**. Reemplazar acciones retiradas por Capa 3 y resolver Z; comprobar que no queda llamada a endpoints eliminados. La página Admin usa EXTERNAL_PREPARE/EXTERNAL_EVENTS y el servicio Capa 3; CI offline PASS en PR #722, Runtime pendiente.
- [x] **B-PG-02 — B-PG-02 (Medio) — `pages/calendario-2.js`: `activeBookingMessageId` bloquea reintentos legítimos tras cancelar login**. Liberar el identificador de solicitud tras cancelación de login para permitir reintento legítimo. Al cancelar login se libera el estado de solicitud para permitir reintento; CI offline PASS en PR #722, Runtime pendiente.
- [x] **B-PG-03 — B-PG-03 (Bajo/Medio) — `pages/zonamarian.js`: fallback inseguro de selector `$w(...)`**. Comprobar postMessage antes de usar selector alternativo del widget. El fallback valida `postMessage` y `onMessage` y captura selector inexistente; CI offline PASS en PR #724, Runtime pendiente.
- [x] **B-PG-04 — Compra de plan sin sesión**. La página de servicio exige login de miembro antes de `checkout.startOnlinePurchase`; CI offline PASS en PR #724, Runtime pendiente.
- [x] **B-PG-05 — Timeout excesivo de disponibilidad**. Cada intento se limita a 20 s; los reintentos mantienen el contrato de no reintento ciego para escrituras. CI offline PASS en PR #724, Runtime pendiente.

## 5. Simplificación y retirada de deuda técnica

- [ ] Una sola fuente de verdad para catálogo, variantes, precios y clasificación fiscal; eliminar duplicados que no aporten reglas de negocio.
- [ ] Una sola máquina de estados de venta/pago; retirar flags derivados incompatibles o documentar su necesidad.
- [ ] Una única cadena/contrato de ledger para caja y fiscalidad; no compartir colecciones con esquemas incompatibles.
- [ ] Una sola vía de cierre de sesión/Z, idempotente y transaccional.
- [ ] Retirar endpoints, módulos y pruebas de contratos ya eliminados; buscar referencias huérfanas en todo el repo.
- [ ] Retirar medios de pago no implementados de la UI o integrarlos realmente; nunca presentarlos como disponibles.
- [ ] Eliminar inventario, pagos, clientes o facturas paralelos si Wix nativo ya es el sistema propietario.
- [ ] Mantener solo logs/auditoría con finalidad diferenciada; evitar duplicar eventos sin valor probatorio u operativo.
- [ ] Reducir el handshake al mínimo seguro: origen permitido, source, nonce, versión y correlación; no eliminar controles de frontera.
- [ ] Sustituir bloqueos genéricos de UI por capabilities del backend y mensajes accionables.

## 6. Capa externa y conciliación de registros

- [x] Outbox `RegistroIntegracion` append-only: hash SHA-256, idempotencia, payload sin PII y transiciones mediante nuevos eventos. Código + CI offline PASS en PR #722; Runtime/CMS write aún pendiente.
- [ ] Configurar credenciales M365 exclusivamente en Wix Secrets Manager; nunca en código, CMS abierto ni chat. Los nombres de secretos están implementados; los valores aún no están configurados.
- [ ] Conceder `Sites.Selected` al sitio SharePoint concreto; mínimo privilegio. El flujo app-only está implementado; falta el grant del tenant.
- [x] Implementar carga con nombre determinista, conflicto explícito y read-back de metadatos/contenido. Código + CI offline PASS en PR #722; falta ejecutar contra SharePoint real.
- [x] Verificar checksum del artefacto tras descarga/lectura de SharePoint. Código + CI offline PASS en PR #722; falta read-back real.
- [x] Registrar `PREPARED`, `PENDING`, `DELIVERED`, `VERIFIED` o error mediante eventos append-only. Código + CI offline PASS en PR #722; falta observar transiciones reales.
- [ ] Conciliar cada paquete con cierre Z, movimientos fuente, periodo, checksum y estado de entrega. Manifiesto y agregación implementados; falta conciliación operativa completa con datos reales.
- [x] No declarar entrega ni verificación hasta read-back real de SharePoint. Guard de estado implementado y cubierto por CI; Runtime pendiente.
- [x] Mantener manifiestos de prueba pre-2027 clasificados como sintéticos; no asignar NIF emisor ficticio. Código + CI offline PASS en PR #722.
- [ ] Configurar singleton fiscal del emisor antes de operaciones productivas de 2027+. No existe aún `CONFIG_SISTEMA_FISCAL` en `MapaStaff`; no se inventa el NIF del emisor.

## 7. Puertas de calidad y cierre 100 %

- [ ] Capa 0: suites offline completas en el HEAD exacto que se propone integrar; registrar SHA, suites, tests y resultado.
- [ ] Capa 1: análisis estático, lint, import graph y búsqueda de referencias a endpoints retirados.
- [ ] Capa 2: contratos UI ↔ controller ↔ WebMethods ↔ DAL ↔ CMS.
- [ ] Capa 3: Runtime Preview E2E aislado con usuario Admin y cajero; apertura, venta con efectivo/tarjeta externa/Bizum, reintento, devolución en efectivo, X, Z y exportación. No ejecutar devolución externa de tarjeta/Bizum hasta implementar su flujo.
- [ ] Capa 4: conciliación de registros, SharePoint upload/read-back y recuperación tras timeout.
- [ ] Pruebas de concurrencia: doble clic, doble cajero, reintento de la misma clave, mismo ID con payload distinto y timeout tras escritura.
- [ ] Pruebas negativas: sin sesión, sin permiso, producto/variante inválidos, IVA no resuelto, origen no permitido y proveedor ausente.
- [ ] Confirmar que no se han modificado registros CMS históricos durante las pruebas.
- [ ] Revisión normativa de caja, facturación, conservación y Veri*Factu con fuentes oficiales vigentes.
- [ ] Cierre final firmado: todos los ítems aplicables en [x], excepciones documentadas como no aplicables y evidencia Runtime adjunta. No declarar 100 % por CI offline solamente.

## 8. Registro de evidencias

| Fecha | SHA | Capa | Evidencia | Resultado |
|---|---|---|---|---|
| 2026-11-28 | `266a6f54fc298658fb1748add064422c0e62d9fb` | CI offline TPV | 97 suites / 865 tests; Layer 1: 32 suites / 412; Layer 2: 16 suites / 263; ESLint PASS | PASS en PR #718; Runtime pendiente |
| 2026-11-28 | `6e94e5415f241622b5fcc7584698e2b0358289a6` | CI offline TPV — cierre único Ticket Z | 97 suites / 865 tests; Layer 1: 32 suites / 412; Layer 2: 16 suites / 263; ESLint PASS | PASS en PR #720; Runtime pendiente |
| 2026-11-28 | `9aee1d4868bd8896198f3b6267d47f2e48a021d5` | CI offline Capa 3 + TPV | 96 suites / 866 tests; Layer 1: 32 suites / 415; Layer 2: 15 suites / 260; ESLint PASS | PASS en PR #722; Runtime/SharePoint real pendiente |
| 2026-11-28 | `7ac6139ad4fdaee645dec6c22a78ea690166a50f` | CI offline bookings/events/fiscal/website | 96 suites / 876 tests; Layer 1: 32 suites / 424; Layer 2: 15 suites / 260; ESLint PASS; secret scan PASS | PASS en PR #724; Runtime Preview pendiente |
| 2026-11-28 | — | Wix Preview | No ejecutado según estado conocido | PENDIENTE |
| 2026-11-28 | — | SharePoint read-back | No ejecutado; configuración M365 pendiente | PENDIENTE |

**Fuente detallada:** [bugstpv.md](../bugstpv.md). Si un hallazgo resulta obsoleto tras la auditoría del HEAD, no se borra: se marca como `No aplica` con commit y prueba que lo demuestran.


## 9. Revisión de cumplimiento contra código de rama — 2026-12-03

**Rama revisada:** `docs/tpv-spec-role-alignment-2026-12-02` (snapshot previo al merge).
**PR:** #884, fusionada el 03-12-2026 mediante `9f61463f774ff86822297a4b430ac1ba64dc127b`.
**Head:** `9a9080e108e2ab17a909368939396d956b60c6a6`  
**Main base:** `17e83569e78b33df3662b99826758be056ca7369`.

### Discrepancias verificadas

1. **Venta pendiente con resolución parcial:** `SALE_COLLECT_PAYMENT` registra el pago previamente confirmado con read-back, ledger y auditorías; `SALE_CANCEL_PENDING` cancela pedidos sin pago, restituye stock nativo y persiste el estado comercial tras auditar. Validar ambas rutas en Preview/Runtime; `orderApprovalStrategy: DEFAULT` sigue delegando el efecto de stock a Orders Settings.
2. **Clave idempotente tras PENDING persistido:** `keyedAction()` clasifica cualquier `status=PENDING` como incierto y conserva la clave. Cuando `persistSale()` recibe `persisted=true`, vacía el ticket sin liberar esa clave. La siguiente venta puede reutilizarla con otro fingerprint y provocar `TPV_IDEMPOTENCY_CONFLICT`. El camino de timeout realmente incierto con `SALE_READBACK` es distinto y debe conservar su clave hasta resolver el resultado.
3. **Auditoría del medio de pago incorrecta:** `appendSalePaymentAudit()` fija `paymentMethod: "EFECTIVO"` sin leer el método de `record.paymentSelection[0]`. TARJETA y BIZUM quedan auditados falsamente como efectivo.
4. **Exportación paginada:** corregida en código y contrato offline. `tpvExport.web.js` sirve las exportaciones activas por cursor; controlador y widget están conectados, y los WebMethods antiguos de lectura amplia se retiraron. Falta validar en Preview/Runtime y con el volumen real del CMS.
5. **Fallback de origen wildcard — CORREGIDO EN CÓDIGO + CI OFFLINE.** El hallazgo histórico de `#htmlTPV.txt::resolveParentOrigin()` quedó supersedido: TPV falla cerrado con origen no resuelto. El widget de calendario (`#html1.txt`) también elimina el fallback configurable, exige HTTPS y dominio permitido, y rechaza el envío si no resuelve un target. `widget.handshake.contract.test.mjs`: 4/4 PASS; Wix Preview/Runtime pendiente.
6. **Validación de event.origin condicionada al transporte:** el HTML comprueba `event.source` y valida el origen cuando el evento lo expone. El bridge Wix `widgetElement.onMessage` omite `event.origin` porque su wrapper no lo documenta como campo autenticable. El nonce y la autorización backend siguen siendo controles, pero el punto no es un PASS de validación estricta de origen.
7. **Política de roles (HISTÓRICA, SUPERSEDIDA 2026-12-04):** el merge de #884 normalizó valores de roles para helpers/consumidores legacy. La decisión actual elimina la autorización personalizada por roles en TPV v3; ver Addendum 2026-12-04 al final. No utilizar esta fila como contrato actual de acceso TPV.

### Elementos que sí se confirman en código

- Apertura: previsualización de sesión Madrid, lock/idempotencia y read-back de sesión, movimiento, auditoría y proyección.
- Ventas: validación backend del catálogo/precio/IVA; importes en céntimos; pedido POS correlacionado por `externalOrderId`; pago offline y read-back Wix cuando se confirma un único tender.
- Pagos: solo EFECTIVO, TARJETA externa y BIZUM externo; no hay PSP/cobro desde Wix; no hay split tender; bono, tarjeta regalo y otros medios permanecen deshabilitados.
- Devolución: únicamente efectivo, con cálculo desde Wix, refundability, confirmación física, `refundPayments(externalRefund=true)`, ledger negativo y read-back. Tarjeta/Bizum no tienen devolución integrada.
- Ticket X: snapshot de solo lectura. Ticket Z: persistencia del cierre, movimiento `CIERRE`, actualización de `CajaActual`; permite intenciones pendientes informadas por separado y bloquea devoluciones pendientes/descuadre. No es cierre fiscal (`fiscalLedgerWritten: false`).
- Clasificación fiscal: el resultado de Wix debe devolver `taxGroupId` GUID y desglose verificable antes de persistir la venta. El writer V1 rechaza ventas con más de una tasa de IVA.
- Hardware: `printLast` usa `window.print()`/CSS local; no acredita impresora térmica integrada, cajón, datáfono ni lector.
- Fiscalidad: no hay ledger fiscal, factura TPV, factura rectificativa ni Veri*Factu completo en el flujo de caja.

### Estado de verificación

- **[Verificado en código]** lectura de los módulos y símbolos indicados en la rama #884.
- **[No comprobado]** no se ejecutaron los WebMethods en Wix Preview/Runtime; no se crearon pedidos, pagos, devoluciones ni cierres.
- **[No comprobado]** no se verificó Checkout Settings, Orders Settings, inventario ni automatizaciones del sitio.
- **[No comprobado]** el sitio Wix se encuentra en estado Draft según el contexto de sitio consultado; esto no acredita Preview autenticado.
- **[Histórico, previo al merge]** La auditoría original no encontró ejecuciones asociadas al HEAD `9a9080e108e2ab17a909368939396d956b60c6a6`. La PR está fusionada; consultar sus checks por separado y no inferir aceptación Runtime.

**Veredicto de cumplimiento:** la TPV cumple parcialmente los contratos operativos V1 implementados en código, pero no cumple el criterio global de cierre profesional/productivo. Los defectos 1–4 y las brechas de seguridad/Runtime mantienen **NO-GO**. No marcar el checklist completo hasta corregirlos, ejecutar CI en el HEAD candidato y aportar Runtime E2E con read-back de Wix Orders, pagos, inventario y CMS.


## 10. Ejecución offline por checklist — 2026-12-03

**HEAD verificado:** `bf67baaa2029e3606112bd92cf8d63ced7a25ce7`.  
**Workflow:** [Backend offline quality gates #47011682913](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47011682913).  
**Secret scanning:** [#47011682921](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47011682921).

### Resultado global

- [x] Layer 1: 37 suites, 473 tests PASS, 0 FAIL.
- [x] Layer 2: 17 suites, 277 tests PASS, 0 FAIL.
- [x] Suite offline completa: 105 suites, 954 tests PASS, 0 FAIL.
- [x] Verificación SDK Wix eCommerce Cart: PASS.
- [x] Verificación SDK Wix Order Transactions: PASS.
- [x] Verificación SDK TPV: PASS.
- [x] ESLint: PASS.
- [x] Secret scanning: PASS.

### Cobertura offline TPV localizada

- `tpv.web-modules.contract.test.mjs`: 43/43.
- `tpv.refund-reconciliation.test.mjs`: 10/10.
- `tpv.caja-singleton-bootstrap.regression.test.mjs`: 5/5.
- `tpv-record-nature.test.mjs`: 2/2.
- `tpv.sale-preparation.core.test.mjs`: 10/10.
- `tpv-ui.qa-source.test.mjs`: 9/9.
- `tpv.qa.persistence.policy.test.mjs`: 15/15.
- `tpv-widget.contract.test.mjs`: 21/21.
- `tpv.initializer.schema.contract.test.mjs`: 1/1.
- `tpv.session-open.readback.contract.test.mjs`: 1/1.
- `tpv.write-rate-limit.contract.test.mjs`: 3/3.
- `tpv.transacciones.schema.contract.test.mjs`: 1/1.
- `tpv.native-order-payload.test.mjs`: 6/6.
- `tpv.native-commerce.contract.test.mjs`: 6/6.
- La suite completa añade pruebas TPV de identidad, permisos, movimientos, ledger físico, apertura, cierre Z, conciliación nativa, errores, serialización y contratos de escritura.

### Límites de cobertura que permanecen abiertos

- **TPV-3 / P0:** cobro posterior conectado a la venta existente en código/offline; sigue pendiente cancelación integrada de ventas no pagadas y read-back de inventario. Runtime aún no ejecutado.
- **TPV-31 / P1:** integración y recorrido paginado verificados en código/CI offline. No se ha ejecutado Preview/Runtime ni medido el tiempo con datos reales del CMS.
- **TPV-34 / P1:** el contrato Wix `widgetElement.onMessage` no aporta un `MessageEvent.origin` autenticable. Los tests verifican la política del bridge y el transporte Wix, pero no convierten ese transporte en una validación de origen estricta.
- **TPV-38 / P1:** test contractual de selección dinámica del medio; no existe aún prueba de comportamiento para los tres métodos que verifique el evento de auditoría persistido ni prueba de presentación de `auditPersisted/auditErrorCode`.
- **Acceso TPV nativo (supersede matriz rol × acción):** falta probar en Wix que un miembro con cualquier rol asignado ve y opera la página TPV y que un miembro sin rol no ve la entrada. No exigir un rechazo del WebMethod por rol.

**Interpretación:** PASS significa que las suites offline ejecutadas pasaron en mocks/contratos. No significa que cada requisito tenga un test individual dedicado ni que Wix Runtime, CMS, Orders, pagos, stock o Preview estén verificados. Los puntos anteriores permanecen abiertos y el estado productivo sigue **NO-GO**.


### Matriz de cobertura offline de los 40 puntos

La siguiente matriz evita confundir una suite verde con cobertura completa. **PASS offline** significa que existe una prueba automatizada que cubre el contrato indicado; **PARCIAL** significa que solo se cubre código/contrato o falta el caso negativo/behavioral; **GAP** significa que no existe el flujo completo o la ruta activa no está cubierta.

| Punto | Resultado offline | Evidencia / límite |
|---:|---|---|
| TPV-1 | PASS offline | `tpv.web-modules.contract.test.mjs`: escrituras operativas condicionadas a sesión abierta. |
| TPV-2 | PASS offline | `tpv.sale-preparation.core.test.mjs` y `tpv.native-commerce.contract.test.mjs`: efectivo/tarjeta/Bizum offline confirmados; no prueban PSP. |
| TPV-3 | PARCIAL | `SALE_COLLECT_PAYMENT` y `SALE_CANCEL_PENDING` están conectados a backend/controlador/widget; falta evidencia Runtime de pago, cancelación, read-back y stock/automatizaciones. |
| TPV-4 | PASS offline | Contratos de venta sin pago y estado pendiente; no reintroducir el bloqueo histórico. |
| TPV-5 | PASS offline | Contrato de normalización de pagos; la selección de pago procede de `payments/pagos`, no de un campo paralelo. |
| TPV-6 | PASS offline limitado | `tpv.refund-reconciliation.test.mjs` y adapter Wix cubren compensación de devolución en efectivo; tarjeta/Bizum no están integrados. |
| TPV-7 | PASS offline limitado | Widget/controlador conectan la ruta REFUND; alcance probado y habilitado solo para efectivo. |
| TPV-8 | PASS offline | `tpv.sale-preparation.core.test.mjs` rechaza líneas de tarifa libre sin contrato de catálogo. |
| TPV-9 | PASS offline limitado | Bizum requiere referencia y confirmación externa; Wix registra pago offline, no autoriza el cobro. |
| TPV-10 | PASS offline | `tpv.write-v1-contract.test.mjs` rechaza bono no verificado. |
| TPV-11 | PASS offline | `tpv.write-v1-contract.test.mjs` rechaza tarjeta regalo no verificada. |
| TPV-12 | PASS offline | `tpv.write-v1-contract.test.mjs` rechaza otros medios no soportados. |
| TPV-13 | PENDIENTE CI / Runtime | PR #957 implementa pagos acumulativos por intent; PR #958 añade protección de reintento por importe/intent. Tests unitarios cubren parciales mixtos, saldo, cambio y replay; pendiente CI verde y prueba Wix Preview con un pedido y varios `Add Payments`. |
| TPV-14 | PASS offline | Pruebas de cambio: solo efectivo; importe aplicado exacto en céntimos. |
| TPV-15 | PARCIAL | Existe validación backend `TPV_LINES_REQUIRED`; no se localizó una prueba conductual dedicada que envíe ticket vacío al writer. |
| TPV-16 | PASS offline contractual | La sesión abierta se exige en backend; el acceso a la página lo gobierna la visibilidad nativa de Wix, sin RBAC duplicado por MapaStaff. |
| TPV-17 | PASS offline contractual | Apertura exige `expectedSessionId` y previsualización; suite de apertura/handshake. |
| TPV-18 | PASS offline contractual | Lock/CAS de sesión, singleton y bootstrap explícito cubiertos por pruebas de persistencia y apertura. |
| TPV-19 | PARCIAL | El contrato comprueba `TPV_SESSION_PREVIEW_STALE`; no se ejecuta una carrera real de dos operadores en Wix. |
| TPV-20 | PASS offline | El cierre falla cerrado si el resumen contiene ventas pendientes o un recuento inválido; decisión del propietario 03-12-2026. Runtime pendiente. |
| TPV-21 | PASS offline | `tpv.refund-reconciliation.test.mjs`: devolución pendiente impide Z hasta compensación completa. |
| TPV-22 | PARCIAL | El writer exige motivo de al menos 3 caracteres ante descuadre; falta prueba conductual dedicada del caso sin motivo/con motivo. |
| TPV-23 | PASS offline | Identidad de variante y payload nativo rechazan variantes/identificadores no válidos. |
| TPV-24 | PARCIAL | Preparación normaliza líneas de servicio; falta un caso negativo dedicado de servicio con precio variable/no fijo. |
| TPV-25 | PASS offline | Tax group GUID y clasificación fiscal exigidos en preparación y payload Wix. |
| TPV-26 | PASS offline | Cálculo fiscal: base, impuesto, redondeo, modo de precio y consistencia cubiertos por sale-preparation. |
| TPV-27 | PASS offline | Payload y validación rechazan moneda distinta de EUR. |
| TPV-28 | PASS offline | Descuentos de cliente no autorizados y tarifa personalizada se rechazan. |
| TPV-29 | PASS offline | `tpv-ui.qa-source.test.mjs`: PENDING persistido libera clave; incierto/no persistido conserva clave. |
| TPV-30 | PASS offline | `tpv.qa.persistence.policy.test.mjs` comprueba clave idempotente válida e inválida. |
| TPV-31 | PASS offline | Contrato verifica endpoints paginados, conexión del controlador y recorrido completo de cursores en el widget; Runtime y volumen CMS pendientes. |
| TPV-32 | PASS offline | Widget contract verifica allowlist, `null` sin origen permitido y rechazo de origen opaco; Preview pendiente. |
| TPV-33 | PASS offline contractual | HTML exige `event.source === window.parent`; handshake/bridge y allowlist pasan. |
| TPV-34 | PARCIAL por límite Wix | Tests cubren origen allowlisted/no allowlisted/opaco en el bridge genérico; el wrapper Wix no entrega `MessageEvent.origin` autenticable. |
| TPV-35 | PASS offline | MM_READY/MM_CONTEXT, versión, nonce, correlación y bridge ID cubiertos por widget bridge tests. |
| TPV-36 | PASS offline | Preparación rechaza precio ausente/no positivo y payload exige precio válido. |
| TPV-37 | PARCIAL | Error normalization pasa; no hay prueba dedicada que fuerce fallo de catálogo y compruebe el `traceId` devuelto extremo a extremo. |
| TPV-38 | PARCIAL | Test contractual impide hardcodear EFECTIVO; falta test behavioral de los tres métodos que verifique el evento persistido y la UI de `auditErrorCode`. |
| TPV-39 | RESUELTO EN CÓDIGO + CI — PR #954 | `Permissions.Anyone` sin guard token/siteId/rol/MapaStaff, conforme a decisión del propietario. La visibilidad de página es nativa; invocación directa de WebMethods es riesgo aceptado. Preview de visibilidad pendiente. |
| TPV-40 | PASS offline contractual | Handshake/contexto y denegación explícita pasan; no sustituye prueba de sesión Wix real. |

### Hallazgos cruzados B1–B11: cobertura offline

| Hallazgo | Resultado | Límite |
|---|---|---|
| B1 — PENDING/idempotencia | PASS offline | Clave conocida liberada; ciclo de cobro/cancelación posterior sigue en TPV-3. |
| B2 — Cierre Z con ventas pendientes | PASS offline | Ticket Z queda bloqueado hasta resolver cada pedido pendiente; no clasifica pedidos `NOT_PAID` como cobrados. |
| B3 — Exportación de auditoría / autorización | PASS offline — PR #954 | WebMethod usa `Permissions.Anyone` sin guard token/siteId, contexto de atribución y exportación paginada de TPV-31; Runtime pendiente. Riesgo de invocación directa aceptado. |
| B4 — Estados CONFIRMED/CONFIRMADA | PASS offline | Lectores/resumen y writer usan estados canónicos/compatibles. |
| B5 — Productos bloqueados | PASS offline | Productos/variantes nativos se preparan y se envían a Wix Orders; stock real no comprobado. |
| B6 — Cliente seleccionado | PARCIAL | Contrato de payload/contacto existe; falta prueba end-to-end con contacto real y read-back del pedido. |
| B7 — Capabilities comunes | PASS offline — PR #954 | La UI no aplica gates por rol; WebMethods usan `Permissions.Anyone` sin guard de token/siteId y el descriptor entrega capabilities comunes. Runtime pendiente. |
| B8 — Dos rutas de cierre | PASS offline | Ticket Z es la única ruta de cierre físico, idempotente y con reparación de proyección. |
| B9 — Resumen/VENTA_LINEAS | PASS offline contractual | Resumen deriva de snapshots y filtra por sesión; no consulta la colección histórica insegura. |
| B10 — Errores de estado de caja | PASS offline contractual | Errores normalizados con traceId y metadata accionable. |
| B11 — Doble envío de Z | PARCIAL | Hay guard de UI e idempotencia backend; falta test de interacción concurrente real en Preview. |



## Actualización — conciliación de sesión y devoluciones (2026-12-03)

- [Verificado en código, PR #890 integrada] El cálculo de resumen de sesión está separado de las lecturas del repositorio mediante `calculateTpvSessionSummary()`; `buildTpvSessionSummary()` conserva las consultas canónicas de ventas, pendientes, pagos, devoluciones y movimientos.
- [En revisión, PR #891] Se refuerza la validación de importes en céntimos enteros seguros, signo de pagos/reembolsos, importes de ventas/devoluciones/movimientos, métodos de pago y overflow.
- Regla de devolución: un reembolso confirmado se refleja como un apunte negativo en el medio de pago original y un registro de devolución positivo. El movimiento `DEVOLUCION_EFECTIVO` es evidencia correlacionada y no debe descontarse por segunda vez del efectivo esperado.
- Solo movimientos físicos confirmados `ENTRADA`, `SALIDA` y `RETIRADA` alteran el efectivo esperado. Los movimientos pendientes no participan.
- Las ventas pendientes se muestran separadas y bloquean Ticket Z. Los reembolsos pendientes/no conciliados también bloquean el cierre por el control `getPendingTpvRefunds()` de `tpvCierres.web.js`.
- [No comprobado] Las pruebas de función pura no acreditan el formato real de los registros devueltos por Wix CMS, la coherencia de las cinco lecturas ni el cierre Z en Runtime. Ejecutar E2E con fixture sintético, `testRunId`, identidad, before/after y read-back.
- [No ejecutado] No se ha hecho aún un cierre Z Runtime ni se han creado movimientos en el sitio Wix como parte de esta actualización.

Detalle: [Contrato de conciliación de sesión TPV](audits/2026-12-03-tpv-session-reconciliation-contract.md).

## Gate de escrituras Runtime E2E — 2026-12-03

- [PR #896 pendiente] Se sustituye el gate obsoleto `data_isolation_confirmed=YES` por `qa_site_confirmed=YES` y `external_effects_guarded=YES`, manteniendo `confirm_writes=YES`.
- La clasificación funcional QA no se infiere del almacén CMS. El runner declara `OWNER_DESIGNATED_QA_SITE` y `cmsDataPlane=UNVERIFIED_BY_RUNNER`.
- Las escrituras E2E siguen requiriendo autenticación, URL, storage state, fixture, SHA, identidad/rol, `testRunId`, `traceId` y read-back.
- No ejecutar un flujo que pueda disparar cargos reales, remisiones AEAT, firma fiscal productiva o hardware. Las notificaciones solo pueden dirigirse al cliente QA autorizado, después de auditar trigger y destinatario efectivo; los demás destinos deben neutralizarse. Las ocho automatizaciones `PREINSTALLED` activas de #520 requieren revisión individual.
- [No ejecutado] No se ha despachado `workflow_dispatch` ni se ha completado un E2E autenticado por esta intervención.

## Addendum 2026-12-06 — acceso nativo confirmado

PR #954 supersede el guard token/siteId que se había añadido en PR #946:
- Los WebMethods TPV v3 usan `Permissions.Anyone` y no aplican guard de token, subjectType, subjectId, siteId, rol ni `MapaStaff`.
- La visibilidad de la página TPV sigue gobernada por permisos nativos de Wix.
- `auth.getTokenInfo()` se usa solo para atribución opcional.
- La visibilidad de página no protege la invocación directa de WebMethods. El propietario acepta expresamente este límite; no reintroducir RBAC ni filtros paralelos no solicitados.

## Addendum — auditoría de main y bugs abiertos de release (2026-12-04)

El informe de auditoría aportado registra main en cf5af4b, con PR #912–#926 integradas desde c796a9d, y npm test local de 114 suites / 1.017 PASS / 0 FAIL. Es evidencia offline aportada, no prueba de Wix Runtime. #907/#908 quedaron reconciliadas por #909 al retirar expectativas de corte UTC-2027 obsoletas.

### Pendientes transversales que afectan al cierre TPV/MVP

- [ ] **#416 P0:** reconciliar compensaciones PENDING_RECOVERY y singleton CajaActual antes de writers económicos/fiscales. Reconstruir cada origen, verificar ledger original, idempotencia, locks y read-back. No cerrar caja ni descartar registros a ciegas.
- [ ] **#927 P0 — reembolso:** el fallo bookingLineAmounts is not defined se reportó para el HEAD intermedio b09882e. En el HEAD revisado de esta rama processCompletedEcommerceRefund declara bookingLineAmounts = {} [Verificado en código]; aún debe verificarse que los call-sites entregan el mapa por Booking y que los tests cubren refund exitoso y MANUAL_REVIEW_REQUIRED. No fusionar hasta CI verde.
- [ ] **#211 P1:** ejecutar E2E autenticado Bookings/Payments/agentes, incluyendo replays, webhooks, inventario, ledger y notificaciones con efectos externos controlados.
- [ ] **#164 P1:** validar en Wix Preview/navegador MessageEvent.source, allowlist y iframe hermano. El código de main ya contiene el rechazo de source distinto de window.parent; pendiente Runtime, no reintroducir wildcard.
- [ ] **Marcador QA P1:** verificar artefacto final, sustitución efectiva de la fecha y consumo por readers/export/reportes; los writers con helper no acreditan el ciclo completo.
- [ ] **PII P1:** verificar redacción del documento fuente y versión de entrega, sin copiar datos personales a logs, issues ni fixtures.

El release permanece NO-GO hasta resolver #416, CI final de #927 y pruebas Runtime de reservas/TPV; el gate fiscal #209 permanece independiente y obligatorio antes de facturación productiva/Veri*Factu.


## Addendum vigente — 2026-12-04 post-merge

- [x] PR #927 integrada en main: `fa4d457c384e8f617865badce6260cf911c4cd7d`.
- [x] `bookingLineAmounts = {}` declarado en `processCompletedEcommerceRefund`; defecto histórico corregido.
- [x] CI offline post-merge: 116 suites / 1.028 PASS / 0 FAIL; Layer 1 40/504; Layer 2 18/292.
- [ ] Runtime autenticado omitido en el workflow de PR; no marcar PASS.
- [ ] #416: 3 compensaciones PENDING_RECOVERY, 2 CitasF2 PENDING_LEDGER y CajaActual LEGACY_UNVERIFIED (OPEN/ONLINE sin sessionId/runtime metadata).
- [ ] #209: MapaStaff.recordType=CONFIG_SISTEMA: 0 filas; ID singleton esperado CONFIG_SISTEMA_FISCAL; esquema SIF incompleto.
- [ ] #211: Bookings/Payments E2E pendiente.
- [ ] #164: source/origin corregidos en código; navegador/Wix Preview pendiente.
- [ ] Wix Automations: 8 activas; 7 bloqueadas para cambio de estado y 1 modificable. No disparar triggers de miembros/suscripciones sin control de destinatario.
- [ ] SharePoint: conector autenticado; ubicación documental del proyecto no encontrada en búsqueda inicial.


## Addendum vigente — 2026-12-06: Cierre Z, inventario Wix y CI

### Integraciones y correcciones fusionadas
- [x] PR #969: recuperación audit-only de pagos ya registrados, read-back Wix y justificante individual por parcial.
- [x] PR #968: conteo Z de seis medios; segundo conteo completo; motivo obligatorio si persiste discrepancia; segundo conteo definitivo; retirada de efectivo y fondo heredado; recuperación idempotente de CIERRE/proyección; evita doble proyección APERTURA.
- [x] Wix Orders Settings: `inventoryUpdateTrigger=ON_ORDER_PLACED` configurado y releído el 06-12-2026 04:42:12.828 UTC; `createInvoice=false` conservado.
- [x] Backend: creación de pedido bloqueada si Wix no mantiene `ON_ORDER_PLACED`; cancelación consulta el trigger y usa `restockAllItems` solo cuando el pedido reservó stock al colocarse.
- [x] Sin inventario paralelo CMS.

### Evidencia Wix live
- [x] 24 productos, 30 variantes, 30 inventory items; 30/30 con seguimiento de stock; una ubicación; cantidades observadas 7–20; cero items agotados.
- [x] Apps instaladas/enabled: Stores, eCommerce, Bookings, Gift Cards, Invoices, Members Area y Blog (una instancia cada una).
- [x] CMS: TransaccionesTPV 0; MovimientosCaja 0; CajaActual 1 legacy OPEN/ONLINE/PRUEBA sin sessionId; ControlOperativo 123, 0 locks activos; HistoricoCierresZ 1 legacy SIMULATED sin sessionId/fondo.
- [x] Tres controles COMPENSATION/PENDING_RECOVERY identificados y no modificados; fuera del ledger TPV.

### CI offline PR #968
- [x] 118 suites / 1.071 PASS / 0 FAIL.
- [x] Layer 1: 40 suites / 532 PASS / 0 FAIL.
- [x] Layer 2: 18 suites / 293 PASS / 0 FAIL.
- [x] Wix eCommerce cart/transactions SDK, TPV SDK, ESLint y secret scanning SUCCESS.
- [x] PR #968 fusionada en `7cc60e04b6b203a5df26364d01c0d2b74aeb6cfb`.

### Pendientes Runtime y de producto
- [ ] Preview autenticado: apertura y reconciliación del singleton CajaActual legacy. La apertura de 300 EUR está autorizada previamente en issue #416, pero no se ejecutó; `SESSION_OPEN` reconcilia y abre en una sola operación.
- [ ] Venta de producto: comprobar reserva real de stock al crear pedido y reposición tras cancelación.
- [ ] Venta con dos pagos parciales: read-back de pedido, dos pagos Wix, ledger, justificantes y saldo.
- [ ] Cierre Z completo y fondo heredado en apertura siguiente.
- [ ] Devoluciones tarjeta/Bizum; proveedor de cobro externo; integración Gift Cards (balance/redemption/void/refund); bonos propios.
- [ ] Facturación TPV/Veri*Factu, impresión física y conciliación fiscal.
- [ ] Runtime no ejecutado; mantener NO-GO comercial.

