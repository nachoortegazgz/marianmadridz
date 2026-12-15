# Alineación histórica de la checklist TPV — 40 puntos

> **SNAPSHOT HISTÓRICO — supersedido parcialmente el 2026-12-04.** Esta revisión se hizo sobre la rama y el modelo de roles del 03-12. Para acceso TPV vigente prevalecen `docs/STATE-NOW.md`, `docs/TPV-UNIFIED-FLOW.md` y `docs/TPV-REGISTROS-CHECKLIST.md`: los WebMethods TPV v3 admiten USER/MEMBER en transporte y validan en backend su asociación Bookings Staff; cierre Z/migraciones exigen guard gerencial. La matriz histórica rol × acción ya no es criterio de aceptación.

**Fecha:** 2026-12-03  
**Rama revisada:** `docs/tpv-spec-role-alignment-2026-12-02`  
**Main de referencia:** `17e83569e78b33df3662b99826758be056ca7369`  
**Fuente histórica:** `bugstpv.md` — su tabla original se conserva como histórico y no debe usarse como estado vigente.  
**Código contrastado:** `#htmlTPV.txt`, `src/public/tpvPageController.js`, `src/public/widgetBridge.js`, `src/backend/security.js`, `src/backend/tpv/*`.

## Criterio de estado

- **ALINEADO-CÓDIGO:** requisito cubierto por código identificado; Runtime pendiente cuando se indica.
- **PARCIAL:** implementación incompleta, dependiente de configuración o con discrepancia entre capas.
- **BUG:** contradicción demostrable entre dos partes del flujo.
- **OBSOLETO:** el hallazgo histórico ya no describe el código actual.
- **NO IMPLEMENTADO:** el requisito sigue fuera del alcance V1.

Ninguna fila se considera probada en Wix Runtime por el mero hecho de estar implementada.

## Checklist individual

| Nº | Requisito histórico | Código vigente y correspondencia | Estado / acción pendiente |
|---:|---|---|---|
| 1 | Modo consulta global `operationalWritesAvailable` | `tpvCaja.web.js::obtenerEstadoCaja()` deriva el flag del estado real de sesión; `#htmlTPV.txt::updateControlAvailability()` combina estado, autorización y capabilities. No es un interruptor global de entorno. | **ALINEADO-CÓDIGO**. Validar en Preview los cuatro estados: sin sesión, abierta, cerrada y acceso de solo lectura. |
| 2 | Cobros deshabilitados | `#htmlTPV.txt` permite EFECTIVO, TARJETA y BIZUM cuando `canPreparePayment`; `tpvValidation.js` y `tpvWriteV1Contract.js` validan el medio. Tarjeta/Bizum son pagos externos confirmados por operador y anotados offline en Wix. | **ALINEADO-CÓDIGO CON LÍMITE**. No existe cobro PSP. La etiqueta de interfaz debe seguir dejando claro que el TPV no cobra con el datáfono ni Bizum. |
| 3 | Ventas sin pagos | `registrarVenta()` crea intención comercial y pedido Wix `NOT_PAID`; `SALE_COLLECT_PAYMENT` registra el pago ya confirmado y concilia pago/ledger/auditorías. `SALE_CANCEL_PENDING` solo cancela pedidos sin pago ni selección persistida, valida correlación/importe/estado, restituye stock nativo y guarda `CANCELADA` tras auditoría. | **PARCIAL**. Las rutas están conectadas y protegidas por lock/idempotencia; falta Wix Runtime E2E y verificación real de Orders/stock/automatizaciones. |
| 4 | `TPV_PENDING_SALE_PAYMENTS_NOT_ALLOWED` | No forma parte del contrato vigente. La venta sin pagos se representa como intención pendiente y el código devuelve estado `PENDING`. | **OBSOLETO**. No reintroducir el bloqueo antiguo. |
| 5 | `medioPago` omitido en `registrarVenta()` | El widget envía `payments` y `contactId`; `tpvPageController.js` normaliza `payments` a `pagos`; `registrarVenta()` recibe `pagos` y deriva `medioPago` de la selección única. | **OBSOLETO / CONTRATO VIGENTE**. No existe un campo independiente `medioPago` como fuente de verdad. |
| 6 | Devoluciones no implementadas | `tpvPageController.js` enruta `REFUND_OPTIONS`, `REFUND_CALCULATE`, `REFUND`; `tpvRefunds.web.js` valida venta/pago original, sesión, cantidades, importe, confirmación de efectivo, lock e idempotencia. | **PARCIAL**. Implementado solo para ventas pagadas en EFECTIVO; no hay reembolso PSP de tarjeta/Bizum ni rectificación fiscal. Runtime pendiente. |
| 7 | Botón `#refund` bloqueado permanentemente | `PERMANENTLY_DISABLED` es un Set vacío; el botón usa capability `requestRefund`, sesión abierta y autorización backend. | **OBSOLETO**. El botón ya no está bloqueado permanentemente; las devoluciones no monetarias siguen sin soportarse. |
| 8 | Tarifa personalizada | `#tabPersonalizada` aparece `disabled`; el backend rechaza descuentos y líneas con precio libre no configurado. | **NO IMPLEMENTADO V1**. Mantener bloqueado hasta definir tarifa autorizada, impuestos y trazabilidad. |
| 9 | Bizum bloqueado | UI incluye BIZUM; backend exige referencia externa y confirmación explícita; Wix recibe anotación `offlinePayment`. | **OBSOLETO** como bloqueo de interfaz. **LÍMITE:** no se procesa ni verifica Bizum desde Wix. |
| 10 | Bono bloqueado | Botón BONO permanece disabled; el backend no verifica saldo/consumo de bono. | **NO IMPLEMENTADO**. No habilitar hasta disponer de consulta de saldo y ledger de consumo/reversión. |
| 11 | Tarjeta regalo bloqueada | Botón TARJETA_REGALO permanece disabled; no hay consulta/redención integrada en el writer TPV. | **NO IMPLEMENTADO**. No habilitar hasta integrar Gift Cards y read-back. |
| 12 | Otros medios bloqueados | Botón OTROS permanece disabled; `tpvWriteV1Contract.js` limita medios a EFECTIVO/TARJETA/BIZUM. | **ALINEADO-CÓDIGO** con el alcance V1. |
| 13 | Pago dividido no soportado | UI permite una sola selección; controlador rechaza más de un pago; `tpvValidation.js` y `tpvWriteV1Contract.js` rechazan split tender. | **NO IMPLEMENTADO V1**. PAG-05 exige contrato atómico, conciliación por tramo y reversión. |
| 14 | Cambio limitado al efectivo | `tpvValidation.js::normalizePayments()` rechaza cambio en medios distintos de EFECTIVO; controlador valida también importes y cambio. | **ALINEADO-CÓDIGO**. Runtime pendiente con efectivo y cambio. |
| 15 | Ticket vacío bloqueado | `persistSale()` valida `state.items.length`; controlador exige líneas; `validateSaleDraft()` y preparación backend vuelven a validar. | **ALINEADO-CÓDIGO**. |
| 16 | Registro sin sesión | UI exige sesión abierta; `registrarVenta()`, movimientos y devoluciones validan sesión y sesión activa en backend. | **ALINEADO-CÓDIGO**. |
| 17 | Apertura sin previsualización | `abrirSesionCaja()` exige `expectedSessionId` y fecha de sesión calculada en Europe/Madrid. | **ALINEADO-CÓDIGO**. |
| 18 | Apertura duplicada | `abrirSesionCaja()` usa lock, idempotencia, consulta de sesión abierta y comprobación de Ticket Z del día. | **ALINEADO-CÓDIGO**. Runtime de concurrencia pendiente. |
| 19 | Previsualización obsoleta | UI vuelve a consultar `CASHIER_STATE` antes de abrir y compara sesión/operador; backend vuelve a calcular `expectedSessionId`. | **ALINEADO-CÓDIGO**. |
| 20 | Cierre Z con ventas pendientes | `buildTpvSessionSummary()` cuenta ventas pendientes; `generarCierreZ()` ahora llama `assertNoPendingTpvSales()` bajo lock antes de persistir un Z nuevo. La comprobación queda después de la lectura de un Z existente para preservar replay/reparación. | **DECISIÓN DEL PROPIETARIO (03-12-2026):** bloquear Z hasta cobrar o cancelar cada pendiente. Código con prueba offline; Runtime pendiente. |
| 21 | Cierre Z con devoluciones pendientes | `generarCierreZ()` consulta `getPendingTpvRefunds()` y rechaza con `TPV_PENDING_REFUNDS_PREVENT_CLOSE`. | **ALINEADO-CÓDIGO**. |
| 22 | Diferencia de efectivo sin motivo | `generarCierreZ()` exige motivo de al menos 3 caracteres cuando diferencia no es cero. | **ALINEADO-CÓDIGO**. |
| 23 | Producto sin variante válida | Preparación/catálogo resuelven variantes; controlador valida GUID y solo admite variante para PRODUCTO. | **PARCIAL**. Falta demostrar con catálogo real que todo producto con variantes obliga a seleccionar una, y que el ID se corresponde con la variante nativa. |
| 24 | Servicio sin precio fijo | `tpvSalePreparation.js` resuelve servicios nativos y rechaza precio no fijo/no disponible mediante códigos de catálogo. | **ALINEADO-CÓDIGO**. Runtime pendiente con Bookings real. |
| 25 | Línea sin clasificación fiscal | `buildTpvTaxCalculationLines()` permite que el catálogo no aporte `taxGroupId` inicialmente, pero `mapTpvTaxCalculation()` exige que Wix devuelva `detail.taxGroupId` GUID válido y lo incorpora a la línea preparada; `tpvNativeOrderPayload.js` vuelve a exigirlo antes de crear el pedido. | **ALINEADO-CÓDIGO**. La clasificación fiscal queda verificada antes de persistir la venta; Runtime pendiente para comprobar respuestas reales de Wix. |
| 26 | Cálculo fiscal incompleto | `tpvSalePreparation.js` usa `taxSettings.getTaxSettings()` y `taxCalculation.calculateTax()`; `tpvSalePreparationCore.js::mapTpvTaxCalculation()` verifica moneda, líneas, bases, impuestos y redondeos. | **ALINEADO-CÓDIGO** con Wix como motor de cálculo. Runtime y configuración fiscal real pendientes. |
| 27 | Moneda distinta de EUR | `tpvValidation.js`, `tpvSalePreparationCore.js` y payload nativo validan EUR. | **ALINEADO-CÓDIGO**. |
| 28 | Descuentos bloqueados | `tpvValidation.js` y `tpvSalePreparationCore.js` rechazan descuento distinto de cero; tarifa personalizada está deshabilitada. | **NO IMPLEMENTADO V1**. Es una fricción deliberada, no un bug de cobro. |
| 29 | Reintento/clave tras timeout o PENDING | `keyedAction()` conserva clave ante `PENDING`; `persistSale()` acepta venta persistida pendiente, muestra aviso y limpia el carrito, pero no elimina `tpv_key_SALE` en ese camino. La siguiente venta nueva reutiliza la misma clave con otro fingerprint. | **BUG CONFIRMADO**. Puede provocar `TPV_IDEMPOTENCY_CONFLICT` en la siguiente venta después de registrar correctamente una venta pendiente sin pago. La clave debe conservarse para reintento de la misma venta, pero liberarse cuando el resultado pendiente ya se ha leído y presentado como venta registrada; o asociarse al fingerprint y bloquear una nueva venta hasta reconciliar. No borrar la clave de un resultado realmente incierto. |
| 30 | Clave idempotente inválida | UI genera UUID v4; controlador valida UUID v4 con `saleUuidV4Key()`; backend vuelve a validar. | **ALINEADO-CÓDIGO**. |
| 31 | Exportación truncada | UI cancela CSV si `truncated === true`. `exportarMovimientosCaja()` y `exportarAuditoriaTPV()` consultan colecciones hasta `maxRecords: 10000`; `queryTpvRecords()` falla al superar el límite y el export devuelve error, no CSV parcial. La ruta conectada es `CASH_MOVEMENTS_EXPORT`; `tpvExport.web.js` no está conectada a este controlador. | **PARCIAL**. No se observa truncamiento silencioso, pero el export hace lecturas amplias y falla por límite; falta consulta paginada/filtrada por sesión en la ruta realmente conectada. |
| 32 | Origen no disponible / allowlist | `#htmlTPV.txt` declara `PARENT_ORIGIN_ALLOWLIST` y sufijos Wix; `postToParent()` resuelve destino y falla si no puede resolverlo. | **ALINEADO-CÓDIGO CON RUNTIME PENDIENTE**. Probar dominios reales de Preview/publicado y cambios de subdominio. No ampliar a `*` como solución. |
| 33 | Mensajes de otra ventana (`event.source`) | `#htmlTPV.txt::isParentMessageAllowed()` exige `event.source === window.parent`; valida además tipo, IDs, versión y nonce. | **ALINEADO-CÓDIGO**. |
| 34 | Respuestas de otro origen (`event.origin`) | HTML rechaza orígenes HTTP no confiables; acepta origen opaco `null` solo si `event.source` es exactamente `window.parent`. En el transporte Wix `widgetElement.onMessage`, `widgetBridge.js` omite `event.origin` porque el wrapper documentado de Wix no lo expone como autenticador. | **PARCIAL / ADAPTACIÓN DEL TRANSPORTE WIX**. No afirmar validación estricta de event.origin en el wrapper Wix. Confirmar en Preview autenticado el comportamiento del iframe, nonce y allowlist. |
| 35 | Protocolo incompatible | `widgetBridge.js` usa protocolo 1; HTML valida `component=htmlTPV`, versión, bridgeId, messageId/requestId y nonce del MM_CONTEXT. | **ALINEADO-CÓDIGO**. Runtime pendiente. |
| 36 | Catálogo sin precio | Preparación exige precio positivo y actual; moneda EUR; la cotización falla si Wix no devuelve datos fiscales suficientes. | **ALINEADO-CÓDIGO**. |
| 37 | Error de `traceId` en catálogo | Los WebMethods de `tpvCatalogo.web.js` crean `traceId` al inicio de cada operación. | **OBSOLETO**. |
| 38 | Auditoría/exportación | `exportarAuditoriaTPV()` usa `resolveTpvContext()`; ya no llama a `requireCajero`. La resolución de cobro reintenta auditorías de venta, pedido y pago antes de quitar `requiresReconciliation`; la UI expone `auditPersisted/auditErrorCode` y separa `paymentErrorCode`. | **PARCIAL**. Falta prueba de comportamiento por cada medio de pago y Runtime; no marcar conciliada una operación si falla una auditoría. |
| 39 | Operación sin permiso | Los WebMethods TPV revisados resuelven contexto y rol en backend; `obtenerPermisosTPV()` declara capabilities true para los tres roles admitidos. | **ALINEADO-CÓDIGO**. Runtime con una cuenta real de cada rol y matriz rol × operación pendiente. |
| 40 | Contexto Wix no autorizado | `tpvPageController.js` inicializa el bridge y obtiene estado/permisos/catálogo; los WebMethods vuelven a autorizar. HTML no concede permisos por sí mismo. | **ALINEADO-CÓDIGO**. Verificar handshake, sesión, USER/MEMBER y denegaciones en Preview. |

## Hallazgos cruzados B1–B11 del mismo documento histórico

| Hallazgo | Estado actual |
|---|---|
| B1 — PENDING de venta rompe el widget | **Parcialmente corregido**: el widget resuelve PENDING como envelope, mantiene el registro y vacía carrito. La retención de `tpv_key_SALE` deja el bug #29 para la siguiente venta. |
| B2 — cierre Z con ventas pendientes | **Política decidida y aplicada en código**: Z bloquea si hay ventas pendientes. La recuperación de cobro/cancelación y read-back sigue pendiente. |
| B3 — `requireCajero` no importado en export auditoría | **Corregido en código**: ahora usa `resolveTpvContext`. |
| B4 — estados CONFIRMED/CONFIRMADA | **Corregido/compatibilizado**: `getCommittedTpvSales()` reconoce ambos; el writer TPV usa `CONFIRMADA`. |
| B5 — productos bloqueados por inventario | **Obsoleto**: no hay bloqueo incondicional de productos; la gestión se delega a Wix Orders. Stock requiere read-back y configuración efectiva. |
| B6 — cliente seleccionado descartado | **Corregido en código**: HTML envía `contactId`; controlador lo reenvía; backend lo revalida mediante `resolveTpvContact()`. |
| B7 — capabilities de Z/export deshabilitadas | **Corregido en código**: `issueTicketZ` y `exportAudit` están true para operador autorizado. |
| B8 — cierre Z y cierre de sesión separados | **Corregido en código**: `generarCierreZ()` persiste Ticket Z, llama a `persistTpvSessionClose()`, crea movimiento `CIERRE` si falta y actualiza `CajaActual`. Read-back Runtime pendiente. |
| B9 — consulta VENTA_LINEAS insegura | **Obsoleto**: `buildTpvSessionSummary()` consume ventas comprometidas/pendientes, pagos, devoluciones y movimientos por sesión; no consulta VENTA_LINEAS. |
| B10 — obtenerEstadoCaja sin try/catch | **Corregido en código**: captura errores y devuelve `errorResult()` normalizado con traceId. |
| B11 — doble clic en confirmación Z | **Corregido en UI**: `openModal()` deshabilita el botón Confirmar durante la promesa; además existe idempotencia backend. |

## Efecto del modo test Wix sobre las pruebas TPV

El modo test de Wix comunicado por el propietario **no aísla el writer TPV manual**. El flujo actual usa `orders.createOrder()` para pedido POS y `orderTransactions.addPayments()` para registrar pagos offline; no usa el checkout que genera `demo=true`. Wix documenta que Create Order no permite crear test orders y que el campo `demo` no se puede cambiar después. Por tanto, pedidos TPV manuales no deben considerarse pedidos de prueba, aunque el Test Mode esté activo.

Además:
- El payload solicita `sendNotificationToBuyer=false` y `sendNotificationsToBusiness=false`; esto no garantiza que automatizaciones independientes estén aisladas.
- `orderApprovalStrategy: DEFAULT` delega el efecto sobre stock a la configuración Wix; el inventario puede reducirse al colocar o pagar el pedido.
- Los pedidos creados por TPV no deben excluirse de analíticas por inferencia.
- Antes de ejecutar una venta E2E en el sitio publicado, aislar catálogo/contacto de QA, revisar automatizaciones y estrategia de stock, y definir reversión trazable.

Fuentes oficiales: [Wix Test Orders](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/test-orders) y [Wix Create Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/create-order).

## Prioridad de corrección derivada de la alineación

1. **P0 — Bug #29:** corregir el ciclo de vida de `tpv_key_SALE` para una venta pendiente registrada correctamente, sin romper recuperación de resultados inciertos.
2. **P1 — Auditoría #38:** hacer visible y accionable el fallo de auditoría en el widget; no presentar el caso como simple venta pendiente de cobro.
3. **P1 — Exportaciones #31:** conectar consulta filtrada/paginada al WebMethod realmente usado por el controlador y evitar full scans.
4. **P1 — Política #20:** decisión tomada: bloquear Z con ventas pendientes. Implementar y validar la recuperación de cobro/cancelación y el read-back.
5. **Runtime:** probar identidad, apertura, venta pendiente, venta con pago offline, devolución en efectivo, movimientos, X, Z, auditoría y exportación con datos de QA y read-back CMS/Orders. Wix Test Mode no basta como sandbox de este writer.

## Evidencia y límites de esta revisión

- **[Verificado en código]** lectura de los archivos y símbolos citados en la rama indicada.
- **[No comprobado]** no se ejecutó Wix Preview ni Runtime autenticado; no se crearon pedidos, pagos, devoluciones, movimientos o cierres.
- **[No comprobado]** no se verificó en Checkout Settings el modo test; se registra como configuración comunicada por el propietario.
- **[No comprobado]** no se consultó inventario actual ni automatizaciones activas.
- CI no se ha vuelto a ejecutar para los commits documentales de esta revisión. La ausencia de ejecuciones asociadas al HEAD documental no equivale a fallo de CI.

**Estado global:** la checklist histórica está mayoritariamente obsoleta como diagnóstico de bugs. El bug más claro pendiente en esta pasada es la retención de `tpv_key_SALE` tras una venta pendiente ya registrada; además quedan mejoras de visibilidad de auditoría, rendimiento de exportaciones y decisión operativa sobre Cierre Z con pedidos no pagados. La clasificación fiscal sí se valida antes de persistir mediante el resultado de Wix. La TPV sigue **NO-GO** hasta cerrar los puntos pendientes y ejecutar Runtime aislado.


---

## Addendum de cumplimiento contra checklist viva — 2026-12-03

La checklist canónica de cierre es `docs/TPV-REGISTROS-CHECKLIST.md`; esta matriz de 40 puntos es un índice de correspondencia con el histórico `bugstpv.md`, no sustituye la checklist viva.

La revisión directa ha confirmado discrepancias adicionales que deben prevalecer sobre estados históricos de [x]:

- **TPV-3 / B1:** la intención `PENDING_PAYMENT` se persiste, pero no existe flujo conectado para cobrarla después. `salePendingEnvelope()` ofrece `COLLECT_PAYMENT`, sin WebMethod/controlador correspondiente. El pedido Wix queda `APPROVED/NOT_PAID`; `cancelTpvNativeOrder()` no tiene llamadores TPV para liberar un pedido abandonado.
- **TPV-29:** se mantiene el hallazgo de la clave local: cualquier `status=PENDING` retiene `tpv_key_SALE`, aunque `persisted=true`; la UI vacía el ticket. El siguiente ticket puede reutilizar la clave y recibir `TPV_IDEMPOTENCY_CONFLICT`. El read-back de timeout incierto sí es una ruta distinta y no debe romperse.
- **Auditoría de pago:** `appendSalePaymentAudit()` fija el método como `EFECTIVO`; los pagos TARJETA/BIZUM quedan clasificados incorrectamente en el evento de auditoría.
- **TPV-31:** el export con paginación `tpvExport.web.js` no es el que consume `tpvPageController.js`; la ruta activa usa exportaciones de `tpvMovimientos.web.js` con consultas amplias limitadas a 10.000.
- **TPV-32:** `resolveParentOrigin()` retorna `"*"` si no puede resolver un origen permitido. No se puede mantener el texto histórico “no existe fallback wildcard”.
- **TPV-34:** el transporte Wix `widgetElement.onMessage` no proporciona `event.origin` autenticable según el contrato documentado usado por el bridge. El HTML valida source/origin donde están disponibles; no hay comprobación estricta de origen en todos los transportes.
- **TPV-38/B3:** export de auditoría ya no usa `requireAdmin`; usa `resolveTpvContext()`. La política vigente de la rama da capabilities comunes a los tres roles. La auditoría de pago, sin embargo, tiene el defecto de método descrito arriba.

Ver detalle, estado actualizado y plan de corrección en `docs/TPV-REGISTROS-CHECKLIST.md`.

**Conclusión:** código V1 parcialmente alineado; checklist global y release productivo **NO-GO**. No se ejecutó Wix Runtime ni hay workflow run asociado al HEAD documental más reciente.


---

## Revisión posterior y ejecución offline — 2026-12-03

Esta sección supersede únicamente los diagnósticos de estado de código anteriores que se indican abajo. El histórico se conserva para explicar por qué se corrigieron los contratos.

- **TPV-29 / B1:** corregido en `#htmlTPV.txt::keyedAction()`. Un `PENDING` persistido y conocido libera la clave local; los resultados inciertos/no persistidos mantienen la clave. Test dinámico de UI y contrato backend pasan.
- **TPV-38:** `appendSalePaymentAudit()` ya obtiene el método de pago del registro, sin hardcode de efectivo. El contrato offline comprueba que no se reintroduzca el literal. Sigue faltando una prueba de comportamiento de los tres métodos que verifique el evento persistido y la presentación de errores de auditoría.
- **TPV-32:** eliminado el destino wildcard. `resolveParentOrigin()` devuelve `null` sin origen permitido y los mensajes entrantes de origen vacío/opaco se rechazan. Contrato offline PASS; Preview pendiente.
- **Permisos:** retirados los botones de refresco manual y las gates de capabilities por función en la UI. La autorización se mantiene en backend mediante contexto Wix y rol asignado. Tests de identidad/guards y contratos de widget PASS; falta probar cuentas reales de cada rol en Preview.
- **TPV-3:** sigue abierto el ciclo de vida de una venta `PENDING_PAYMENT`: no existe todavía una acción conectada para cobrarla después ni una cancelación TPV trazable del pedido abandonado con read-back de pedido e inventario.
- **TPV-31:** sigue pendiente conectar el export paginado al controlador/widget activo y verificar el recorrido completo de páginas.
- **TPV-34:** sigue siendo una limitación del transporte Wix `widgetElement.onMessage`, que no expone un `MessageEvent.origin` autenticable. No se declara validación estricta de origen en ese transporte.

### CI offline del HEAD verificado

**Commit:** `bf67baaa2029e3606112bd92cf8d63ced7a25ce7`.

- [Backend offline quality gates #47011682913](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47011682913): **SUCCESS**.
- [Secret scanning #47011682921](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47011682921): **SUCCESS**.
- Layer 1: 37 suites, 473 PASS, 0 FAIL.
- Layer 2: 17 suites, 277 PASS, 0 FAIL.
- Suite offline completa: 105 suites, 954 PASS, 0 FAIL.
- Wix eCommerce Cart SDK verification: PASS.
- Wix Order Transactions SDK verification: PASS.
- Wix TPV SDK verification: PASS.
- ESLint: PASS.

**Límite:** son pruebas offline de contratos y mocks. No acreditan Wix Preview/Runtime ni read-back real de CMS, Wix Orders, pagos, stock o cierres. La TPV permanece **NO-GO productivo** hasta cerrar TPV-3, TPV-31, TPV-34 y TPV-38, y ejecutar Runtime E2E.


## Addendum de supersedencia — decisión del propietario 2026-12-04

La sección histórica de autorización por roles/capacidades diferenciadas queda supersedida para TPV v3. La regla actual es:
- Página TPV visible a cualquier miembro con cualquier rol asignado; oculta a miembros sin rol.
- WebMethods TPV v3 con `Permissions.SiteMember`; sin `requireCajero`, `MapaStaff` ni RBAC por rol para conceder operativa.
- `Permissions.SiteMember` permite invocación directa a cualquier miembro autenticado; Wix no propaga roles de visibilidad de página a WebMethods.
- No ejecutar una matriz de acciones por ADMIN/GESTION/ESTILISTA. Verificar visibilidad nativa con miembro con rol y miembro sin rol.

Los hallazgos operativos no relacionados con acceso conservan valor histórico solo si se vuelven a contrastar contra el HEAD actual. Las cifras CI y el estado NO-GO de este documento no son el estado actual.
