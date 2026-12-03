# Checklist de cierre TPV y registros — Marian Madrid

> Fuente de migración: [bugstpv.md](../bugstpv.md), auditoría de 28-11-2026. Este documento es la lista viva de cierre. No se elimina ningún hallazgo hasta demostrar su resolución en código, CI y, cuando afecte a Wix/CMS/pagos/caja, Runtime Preview.
>
> **Regla de marcado:** `[x]` solo significa que el estado indicado está acreditado en el alcance señalado. Una corrección estática no equivale a Runtime PASS. Los elementos con proveedores no configurados permanecen pendientes y se documentan como tales; no se simulan como operaciones reales.

## Criterio de aceptación global

- [ ] Cero errores silenciosos: todo rechazo técnico devuelve código, mensaje accionable, traceId y estado recuperable.
- [ ] Cero doble escritura/cobro: idempotencia y conciliación probadas con reintentos, timeout y concurrencia.
- [ ] Venta → pago → ledger → Ticket X → Cierre Z → exportación: mismo contrato y mismos importes en todos los módulos.
- [ ] Cada operación fiscal se calcula en céntimos y con clasificación/IVA obtenidos de fuente autorizada.
- [ ] Efectivo: el operador confirma la recepción física; tarjeta/Bizum: confirma el cobro completado en el terminal/app externa y aporta referencia. En los tres casos, el TPV solo marca pagado tras Add Payments offline y readback Wix. Add Payments no ejecuta el cobro.
- [ ] Los permisos se validan en backend; UI solo refleja capabilities efectivas.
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
- [x] Stock gestionado por Wix Orders; sin inventario paralelo del TPV — **código + CI offline indicados en fuente**.
- [x] `CASHIER_STATE` read-only; singleton `CajaActual` inicializado en `SESSION_OPEN` — **código + CI offline indicados en fuente**.
- [x] Runner E2E no cierra sesiones preexistentes y ejecuta movimientos, Ticket X de solo lectura, venta/pedido y Ticket Z — **código + CI offline indicados en fuente**.
- [ ] Ejecutar Wix Editor Preview real y verificar CMS/Orders por read-back.
- [ ] Ejecutar cobro efectivo completo en Runtime, confirmar efectivo físico y conciliar caja.
- [ ] Integrar terminal/proveedor de tarjeta si se requiere automatizar autorización/cobro. El flujo actual de tarjeta/Bizum es manual: `addPayments` solo registra el pago offline y no sustituye al proveedor.
- [ ] Completar Runtime y conciliación de devoluciones: el código admite la ruta de devolución en efectivo con confirmación física; devoluciones de tarjeta/Bizum externas siguen fuera de alcance. Cancelación de pedidos pagados y recibo/factura requieren validación específica.
- [ ] Probar permisos con miembros/cajeros reales; Preview Admin no acredita roles productivos.

## 1. Matriz original de 40 bloqueos

- [x] **TPV-1 — Modo consulta global (`operationalWritesAvailable`)** (Seguridad / Integridad). Writes se habilitan con sesión abierta; en caja cerrada el modo consulta es intencional. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-2 — Cobros deshabilitados (`data-method disabled`)** (Fricción temporal (V1)). Efectivo habilitado; tarjeta con datáfono externo y Bizum externo habilitados como confirmación manual seguida de registro offline Wix. No se afirma integración de proveedor. Bono, tarjeta regalo y otros siguen deshabilitados. Código + CI offline en PR #864; Runtime pendiente.
- [ ] **TPV-3 — Ventas sin pagos (`SALE_REGISTER`) — PARCIAL.** La intención se persiste como `PENDING_PAYMENT` y se crea pedido Wix `APPROVED/NOT_PAID`; la UI vacía el ticket tras `persisted=true`. Pero no existe WebMethod/mensaje para ejecutar después `COLLECT_PAYMENT`, pese a que `salePendingEnvelope()` anuncia `solution: COLLECT_PAYMENT`; tampoco hay un flujo conectado que cancele el pedido no pagado y libere stock. `cancelTpvNativeOrder()` existe, pero no tiene llamadores en el código TPV. `orderApprovalStrategy: DEFAULT` delega el momento de la reducción de inventario a la configuración Wix. **No aceptar como ciclo de venta completo.** Runtime pendiente.
- [x] **TPV-4 — `TPV_PENDING_SALE_PAYMENTS_NOT_ALLOWED`** (Desalineado (Obsoleto)). No aplica según contraste del documento fuente: el supuesto bloqueo no existe en el código auditado; mantener prueba de no regresión.
- [x] **TPV-5 — `medioPago` omitido en `registrarVenta()`** (Desalineado (Obsoleto)). No aplica según contraste del documento fuente: el supuesto bloqueo no existe en el código auditado; mantener prueba de no regresión.
- [x] **TPV-6 — Devoluciones bloqueadas (`case "REFUND"`)**. Ruta de devolución en efectivo implementada: valida pago offline, refundability `OFFLINE`, máximo reembolsable, líneas y readback `SUCCEEDED`; exige confirmación de devolución física. Devoluciones externas de tarjeta/Bizum siguen pendientes. Runtime pendiente.
- [x] **TPV-7 — Botón `#refund` bloqueado**. Botón conectado a `REFUND_OPTIONS` → `REFUND_CALCULATE` → `REFUND`; solo efectivo, requiere confirmación de entrega física y permiso backend `requestRefund`. Devoluciones de tarjeta/Bizum externas siguen bloqueadas. Código + CI offline; Runtime pendiente.
- [ ] **TPV-8 — Tarifa personalizada (`#tabPersonalizada`)** (Fricción temporal (V1)).
- [x] **TPV-9 — Bizum bloqueado**. Bizum externo habilitado con referencia y confirmación explícita del operador; Wix solo registra el pago offline, no procesa ni verifica el cobro bancario. Runtime pendiente.
- [ ] **TPV-10 — Bono bloqueado** (Fricción temporal (V1)).
- [ ] **TPV-11 — Tarjeta regalo bloqueada** (Fricción temporal (V1)).
- [ ] **TPV-12 — Otros medios bloqueados** (Fricción temporal (V1)).
- [x] **TPV-13 — Pago dividido bloqueado** (decisión V1). Un único medio de pago por venta; validado en widget, controlador y backend. El backend rechaza arrays con más de un pago mediante `TPV_SPLIT_TENDER_UNSUPPORTED`.
- [x] **TPV-14 — Cambio limitado al efectivo** (Seguridad / Integridad). El cambio se calcula solo para EFECTIVO; los demás medios no están habilitados. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-15 — Ticket vacío bloqueado** (Integridad). Se rechazan tickets vacíos antes de persistir. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-16 — Registro sin sesión bloqueado** (Seguridad / Integridad). Los WebMethods de escritura exigen sesión de caja abierta. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-17 — Apertura sin previsualización** (Integridad). La apertura requiere previsualización y confirmación del arqueo inicial. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-18 — Apertura duplicada (`abrirSesionCaja`)** (Seguridad / Integridad). Apertura protegida por lock/idempotencia de sesión. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-19 — Apertura con previsualización obsoleta** (Integridad). Se revalida el estado/versión de caja antes de abrir; un preview obsoleto no escribe. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-20 — Cierre con ventas pendientes** (Normativa / Integridad). Ventas no cobradas quedan como pendientes informadas en Z; no bloquean el cierre físico de efectivo. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-21 — Cierre con devoluciones pendientes** (Normativa / Integridad). Una devolución pendiente de conciliación impide cerrar; no se oculta el estado. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-22 — Cierre con diferencias no justificadas** (Normativa / Integridad). Diferencia de arqueo exige motivo antes de cerrar. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-23 — Producto sin variante válida** (Integridad). Se valida producto y variante nativa Wix antes de crear pedido. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-24 — Servicio sin precio fijo** (Integridad). Los servicios se validan con precio fijo del catálogo. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-25 — Línea sin clasificación fiscal** (Normativa (Fiscal)). La línea debe tener clasificación fiscal válida antes de preparar venta. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-26 — Cálculo fiscal incompleto** (Normativa (Fiscal)). Totales e impuestos se validan y persisten en céntimos enteros. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-27 — Moneda distinta de EUR** (Normativa / Integridad). La moneda operativa se limita a EUR. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [ ] **TPV-28 — Descuentos bloqueados** (Fricción temporal (V1)).
- [ ] **TPV-29 — Reintento tras timeout y resultado PENDING conocido (Idempotencia) — PARCIAL.** El camino de timeout incierto conserva la clave y ejecuta `SALE_READBACK`, correcto. Sin embargo, `keyedAction()` también trata cualquier respuesta `status=PENDING` como incierta aunque `data.persisted=true`; `persistSale()` vacía el carrito y no libera `tpv_key_SALE`. La siguiente venta nueva reutiliza la clave y choca con `TPV_IDEMPOTENCY_CONFLICT`. Falta distinguir `PENDING` persistido/conocido de resultado incierto y definir su ciclo de cobro/cancelación.
- [x] **TPV-30 — Operación con clave inválida** (Seguridad / Integridad). Las claves de idempotencia se normalizan/validan; no se acepta una clave inválida. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [ ] **TPV-31 — Exportación truncada — PARCIAL.** Existe `tpvExport.web.js::exportarMovimientos()` con paginación por `offset`/`nextCursor`, pero `tpvPageController.js` importa `exportarMovimientosCaja` y `exportarAuditoriaTPV` desde `tpvMovimientos.web.js`. Las rutas activas consultan varias colecciones completas con `maxRecords: 10000`; pueden fallar al superar el límite y no usan el endpoint paginado. La UI no debe declarar exportación paginada hasta conectar y probar la ruta real.
- [ ] **TPV-32 — Comunicación sin origen (`PARENT_ORIGIN_UNAVAILABLE`) — PARCIAL.** `#htmlTPV.txt::resolveParentOrigin()` devuelve `"*"` cuando no resuelve un origen permitido. Es un fallback wildcard acotado al `window.parent`, pero contradice el criterio literal de rechazo sin origen. Debe validarse su necesidad en Preview y decidirse una política de origen opaco sin afirmar que no existe wildcard.
- [x] **TPV-33 — Mensajes de otra ventana (`event.source`)** (Seguridad). El bridge comprueba event.source antes de aceptar mensajes. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [ ] **TPV-34 — Respuestas de otro origen (`event.origin`) — PARCIAL.** El HTML valida `event.source === window.parent` y restringe `event.origin` cuando el navegador lo expone. En el transporte Wix `widgetElement.onMessage`, `widgetBridge.js` documenta que el wrapper no proporciona un `MessageEvent.origin` autenticable y omite esa comprobación. Se mantienen nonce, versión, correlación y autorización backend, pero no es correcto afirmar validación estricta de `event.origin` en todos los transportes.
- [x] **TPV-35 — Protocolo incompatible (`MM_READY`/`MM_CONTEXT`)** (Integridad). Handshake MM_READY/MM_CONTEXT con versión, nonce y allowlist. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-36 — Catálogo sin precio** (Integridad). El catálogo bloquea líneas sin precio válido; el precio procede de catálogo Wix. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-37 — Error de catálogo por `traceId`** (Desalineado (Corregido)). Corregido en la auditoría estática de origen; falta prueba runtime/Preview.
- [ ] **TPV-38 — Auditoría sin trazabilidad — PARCIAL.** Las operaciones registran `traceId` y el export usa `resolveTpvContext()`; según la política aprobada, los tres roles TPV autorizados reciben las mismas capabilities, no solo ADMIN. Hay un defecto de integridad: `tpvVentas.web.js::appendSalePaymentAudit()` escribe `paymentMethod: "EFECTIVO"` aunque el pago confirmado sea TARJETA o BIZUM. Además, la UI presenta el resultado como pendiente genérico sin exponer claramente `auditPersisted/auditErrorCode`. Corregir y añadir prueba para los tres medios.
- [x] **TPV-39 — Operación sin permiso** (Seguridad). Los WebMethods validan rol/permisos en backend antes de acceder al repositorio. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.
- [x] **TPV-40 — Contexto Wix no autorizado (`onContextReady`)** (Seguridad). El contexto del widget se acepta solo desde el transporte/origen autorizado y con handshake válido. Código verificado y CI offline PASS en PR #718/#720/#722; Runtime Preview pendiente.

## 2. Bugs críticos de ciclo de venta y caja

- [ ] **B1 — B1. `registrarVenta` devuelve `PENDING` y atasca la clave idempotente — PARCIAL.** La UI conserva el resultado y vacía el ticket solo tras `persisted=true`; el timeout incierto exige `SALE_READBACK`. Pero un `PENDING` ya persistido también conserva `tpv_key_SALE`; la siguiente venta puede reutilizarla con otro fingerprint y fallar `TPV_IDEMPOTENCY_CONFLICT`. No borrar la clave de resultados inciertos: distinguirlos de PENDING conocido y resolver el ciclo de cobro/cancelación.
- [x] **B2 — B2. Toda venta registrada bloquea permanentemente el Cierre Z**. Permitir Cierre Z solo cuando todas las ventas estén en estado terminal y conciliado; habilitar transición de pago real/offline con evidencia. El Cierre Z separa ventas pendientes no cobradas y cierra la caja física solo tras conciliar los cobros; el resumen conserva el pendiente. Código + CI offline PASS (PR #718); Runtime pendiente.
- [x] **B3 — B3. `ReferenceError` en `exportarAuditoriaTPV` — CORREGIDO EN CÓDIGO.** El WebMethod usa `resolveTpvContext()` y rate limit `TPV_READ`; ya no depende de `requireAdmin`. La exportación está disponible para los tres roles TPV autorizados conforme a la política común. Runtime pendiente.
- [x] **B4 — B4. Inconsistencia de estados `"CONFIRMED"` vs `"CONFIRMADA"` en ventas**. Unificar enum de estados de venta en repositorio, proyección, exportación y auditoría. Lectores y exportación aceptan el estado canónico `CONFIRMADA` y el legado `CONFIRMED`; el writer persiste importes fiscales en céntimos. Código + CI offline PASS (PR #718); Runtime pendiente.
- [x] **B5 — B5. `registrarVenta` bloquea cualquier venta que incluya productos**. Permitir productos si variante, stock/política y pedido Wix están confirmados; no bloquear por bandera fija. Catálogo Stores valida variante/precio y Wix Orders gestiona la línea/stock; no existe bloqueo global de PRODUCTO. Código + CI offline PASS (PR #718); Runtime pendiente.
- [x] **B6 — B6. El cliente seleccionado en el TPV se descarta al guardar la venta**. Propagar customerIdentityId por widget, controller y registrarVenta; revalidar contacto en servidor. `contactId` llega al WebMethod, se valida con `resolveTpvContact`, entra en el fingerprint y se asocia al pedido Wix; no se duplica PII en el ledger TPV. Código + CI offline PASS (PR #718); Runtime pendiente.
- [x] **B7 — B7. `obtenerPermisosTPV` deshabilita funciones que el backend ya implementa**. Capabilities derivadas de rol/permisos reales. `issueTicketZ`, exportación y ruta de devolución en efectivo disponibles según rol; devolución externa de tarjeta/Bizum e impresión física siguen pendientes de integración/validación. Código + CI offline; Runtime pendiente.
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

**Rama revisada:** `docs/tpv-spec-role-alignment-2026-12-02`  
**PR:** #884, abierta y no fusionada.  
**Head:** `9a9080e108e2ab17a909368939396d956b60c6a6`  
**Main base:** `17e83569e78b33df3662b99826758be056ca7369`.

### Discrepancias verificadas

1. **Venta pendiente sin ciclo de resolución:** `registrarVenta()` crea un pedido Wix `APPROVED/NOT_PAID` y la intención `PENDING_PAYMENT`. La respuesta propone `COLLECT_PAYMENT`, pero no hay mensaje/WebMethod para cobrar esa intención después. `cancelTpvNativeOrder()` está definido pero no tiene llamadores en el flujo TPV. La configuración `orderApprovalStrategy: DEFAULT` delega el momento del efecto sobre stock a Orders Settings. Falta cerrar el ciclo de pago/cancelación y read-back de inventario.
2. **Clave idempotente tras PENDING persistido:** `keyedAction()` clasifica cualquier `status=PENDING` como incierto y conserva la clave. Cuando `persistSale()` recibe `persisted=true`, vacía el ticket sin liberar esa clave. La siguiente venta puede reutilizarla con otro fingerprint y provocar `TPV_IDEMPOTENCY_CONFLICT`. El camino de timeout realmente incierto con `SALE_READBACK` es distinto y debe conservar su clave hasta resolver el resultado.
3. **Auditoría del medio de pago incorrecta:** `appendSalePaymentAudit()` fija `paymentMethod: "EFECTIVO"` sin leer el método de `record.paymentSelection[0]`. TARJETA y BIZUM quedan auditados falsamente como efectivo.
4. **Exportación activa sin paginación:** el controlador importa las exportaciones de `tpvMovimientos.web.js`; estas consultan lotes completos hasta 10.000 registros. `tpvExport.web.js::exportarMovimientos()` tiene paginación, pero no está conectada al controlador TPV. La exportación de auditoría también recorre colecciones completas.
5. **Fallback de origen wildcard:** `#htmlTPV.txt::resolveParentOrigin()` retorna `"*"` si no puede resolver un origen permitido. El comentario lo limita al browsing context padre; aun así, no se puede afirmar que la ausencia de origen permitido se rechace sin fallback wildcard.
6. **Validación de event.origin condicionada al transporte:** el HTML comprueba `event.source` y valida el origen cuando el evento lo expone. El bridge Wix `widgetElement.onMessage` omite `event.origin` porque su wrapper no lo documenta como campo autenticable. El nonce y la autorización backend siguen siendo controles, pero el punto no es un PASS de validación estricta de origen.
7. **Política de roles:** `getMyCajeroContext()` normaliza en esta rama las variantes ADMIN/GESTION/ESTILISTA. `obtenerPermisosTPV()` da capabilities comunes a cualquier operador autorizado; no es correcto documentar exportación de auditoría ADMIN-only. La PR #884 no está fusionada ni tiene CI asociada a su HEAD.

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
- **[No comprobado]** GitHub Actions no devuelve ejecuciones asociadas al HEAD `9a9080e108e2ab17a909368939396d956b60c6a6` para eventos push ni pull_request.

**Veredicto de cumplimiento:** la TPV cumple parcialmente los contratos operativos V1 implementados en código, pero no cumple el criterio global de cierre profesional/productivo. Los defectos 1–4 y las brechas de seguridad/Runtime mantienen **NO-GO**. No marcar el checklist completo hasta corregirlos, ejecutar CI en el HEAD candidato y aportar Runtime E2E con read-back de Wix Orders, pagos, inventario y CMS.
