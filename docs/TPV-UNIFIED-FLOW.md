# TPV — contrato único, bloqueos y errores

> **Pruebas QA:** para identidad del cliente, notificaciones, marcado `PRUEBA`, trazabilidad y ciclo X/Z prevalece [QA-TESTING-POLICY](QA-TESTING-POLICY.md). No utilizar identidades de cliente alternativas ni tratar Sandbox como requisito general.

**Vigencia:** 2026-12-06. Estado en [STATE-NOW](STATE-NOW.md); gates en [RELEASE-READINESS](RELEASE-READINESS.md). La guía consultiva está en [AI-ENTRYPOINT](AI-ENTRYPOINT.md).

## 1. Runtime único

Desarrollo, pruebas y producción ejecutan el mismo código y reglas de dominio. Fixtures y adaptadores simulados sustituyen dependencias externas, no la lógica de negocio.

Frontend presenta/orquesta. El acceso a la página TPV se controla exclusivamente mediante permisos nativos de página en Wix. Los WebMethods usan `Permissions.Anyone` y no replican ese filtro en backend, controlador o HTML. `auth.getTokenInfo()` se usa solo para atribución opcional; la ausencia de token o un siteId distinto no bloquean la operativa.

## 2. Bloqueos

No hay interruptores globales de escritura por entorno ni gates fiscales genéricos que impidan probar el dominio.

- **No bloquea unitarias/contratos/integración simulada:** ausencia de serie/configuración fiscal productiva, credenciales reales, terminal, CMS live, AEAT, SharePoint o notificaciones; se inyectan fixtures y dobles.
- **Frontera nativa:** el acceso a la página TPV lo controla exclusivamente la configuración nativa de permisos de página de Wix. Los WebMethods usan `Permissions.Anyone` para no introducir una segunda frontera de acceso. Backend, controlador y widget no filtran por token, tipo de sujeto, siteId, rol o MapaStaff; la identidad se usa solo para atribución.
- **Preview/Runtime:** mismo dominio con fixture aislado y efectos externos interceptados. Persistencia solo mediante writer canónico en ámbito de prueba inequívoco.
- **Producción:** configuración legal, permisos, pago verificado y controles de integridad obligatorios.

Un fallo de precondición devuelve error estructurado y recuperable para la operación afectada; no deshabilita módulos ajenos. Norma de oro del asistente: pausa única ante el obstáculo concreto, comunica efecto y alternativa y, tras confirmación del propietario, continúa por la alternativa compatible sin repetir el mismo bloqueo.

## 3. Datos y persistencia

| Colección | Función |
|---|---|
| `TransaccionesTPV` | Intención comercial; no acredita cobro ni movimiento físico. |
| `MovimientosCaja` | Ledger físico canónico. |
| `ControlOperativo` | Locks, idempotencia técnica y auditoría. |
| `CajaActual` | Proyección de sesión. |
| `HistoricoCierresZ` | Evidencia de cierre inmutable. |

No duplicar ledgers ni saltarse DAL, hooks o writers mediante REST/CMS directo.

Clasificación QA: los registros sintéticos se identifican exclusivamente mediante `PRUEBA-AAAAMMDD-0000XXX`, validado por el helper compartido definido en QA-TESTING-POLICY. La fecha, el entorno y los flags cliente no clasifican registros.\n\nIdentidad transaccional:
- PR #650 exige `transactionId` en el writer fiscal manual.
- PR #667 exige `transactionId` (1–128 caracteres) en `registrarEventoEconomico()`, y lo usa para deduplicación y recuperación de insert incierto. Se eliminaron fallbacks por secuencia y recuperación por `traceId`.
- El resto de writers se clasificará en una matriz por dominio: transactionId, clave de idempotencia propia o no aplicabilidad justificada. No imponer una regla ciega a eventos no económicos.

## 4. Integridad y no-borrado

- `bulkRemove` y `assertBulkRemoveAllowed` deniegan borrado físico.
- `removeById` solo permite retirada lógica CAS para cachés, tokens, locks y rate limits autorizados; no elimina filas.
- Crons retiran lógicamente esos controles efímeros. Idempotencia, flags y evidencia de auditoría se conservan; no se purgan físicamente.
- Intenciones comerciales/proyecciones operativas admiten actualización validada y autorizada.
- Movimientos físicos, ledgers fiscales/contables contabilizados, jornada y cierres son append-only. Rectificar mediante nuevos eventos/registros trazables.
- No modificar ni reclasificar históricos durante QA. No reutilizar la caja singleton ABIERTA.

## 5. Errores explícitos

El normalizador común integrado en `main` es `src/backend/tpv/tpvError.js`. Su contrato se mantiene independiente de la validación Runtime.

Contrato público:
- `status`, `data`, `error` y `traceId`.
- Error estable: `code`, mensaje público seguro y remediation accionable.
- Metadatos cuando apliquen: `retryable`, `persisted`, `recoverable`, `auditPersisted` y código de fallo de auditoría.
- `technicalDetail` expuesto al navegador se limita al código seguro. Nunca enviar mensajes brutos de proveedor, secretos, tokens ni stack traces.
- Mantener códigos legacy reconocibles; excepción desconocida: mensaje seguro y no reintentable por defecto.
- No ocultar persistencia parcial: informar si la operación quedó persistida, requiere recuperación o falló la auditoría posterior.
- Validaciones de identidad, dominio y configuración dentro de la frontera try/catch del WebMethod. `auth.getTokenInfo()` se valida antes de leer o escribir datos.

El frontend muestra mensaje y remediation, conserva código/`traceId` para soporte y no convierte un error en éxito. No reintentar automáticamente si `retryable=false` o la persistencia es incierta.

## 6. Fiscalidad y fixtures

- `recordTimestamp` UTC lo genera backend; no usar etiquetas genéricas de entorno para clasificar negocio.
- Solo marcadores explícitos de smoke/fixture (p. ej. `SMOKE_TEST`, movement types de simulación, `SIMULATED_ONLY` o la triple marca legacy QA) se excluyen de lecturas fiscales/recibos cuando el contrato lo requiere. Un campo genérico `synthetic` o `sourceType` por sí solo no clasifica un registro.
- No confundir hash interno con hash AEAT. El mapping de alta/anulación, serie/número, fecha, importes, hash previo y campos CMS debe contrastarse con especificación oficial.
- No recalcular ni alterar históricos.

## 7. Venta y medios

El backend vuelve a resolver catálogo, precio e impuestos; el navegador no es autoridad. Intención comercial, pago verificado, movimiento físico y registro fiscal son etapas separadas. Medios no soportados por el contrato V1 se rechazan explícitamente.

Contrato de pagos V1 (PR #957; endurecimiento PR #958):
- Una única venta y un único pedido Wix por operación comercial.
- Cada operación de cobro registra un solo parcial y un único medio; los parciales sucesivos se acumulan en la misma venta/pedido mediante `registrarCobroVentaPendiente` y `orderTransactions.addPayments`.
- Cada parcial tiene `paymentIntentId`, referencia de pago Wix, movimiento ledger TPV y evento de auditoría propios. La venta permanece `PENDING_PAYMENT` con `PARTIALLY_PAID` hasta que la suma conciliada alcanza el total; solo entonces pasa a `CONFIRMADA`/`PAID`.
- No se envían varios medios en un único array: ese lote se rechaza con `TPV_PAYMENT_BATCH_UNSUPPORTED`. No equivale a bloquear los parciales secuenciales.
- Efectivo: el operador confirma la recepción física; el exceso sobre el saldo pendiente se devuelve como cambio y solo el importe aplicado se añade al pedido.
- Tarjeta: el cliente paga en datáfono externo; se exige referencia y confirmación de aprobación antes de registrar el parcial offline en Wix.
- Bizum: el cliente completa el pago fuera del TPV; se exige referencia y confirmación antes de registrar el parcial offline en Wix.
- Los tres medios se anotan en Wix mediante `orderTransactions.addPayments` con `offlinePayment: true`, estado/readback nativo y ledger `PAGOS`. La referencia externa y la confirmación del operador se conservan en `TransaccionesTPV` y `PAGOS`.
- **Límite esencial:** Wix `Add Payments` añade un registro de pago al pedido; no ejecuta un cargo, no autoriza la tarjeta ni verifica por sí mismo el datáfono/Bizum. La confirmación externa es una atestación del operador, no una autorización bancaria emitida por Wix. No se almacenan PAN, caducidad ni CVV.
- Las devoluciones TPV de esta fase se limitan a efectivo y requieren confirmación explícita de que el efectivo se ha devuelto físicamente. Devoluciones externas de tarjeta/Bizum quedan pendientes de un flujo específico.
- El arqueo Z se declara por separado para cada medio de pago habilitado; no se compara únicamente un total agregado. El efectivo físico se distingue de tarjeta/Bizum y de cualquier otro medio habilitado. Los pagos parciales secuenciales se permiten sobre la misma venta; no se admite enviar varios medios en un único lote. Gift cards, bonos y otros medios siguen deshabilitados hasta disponer de su contrato completo.

## Cierre Z manual y arqueo declarado

- El cierre Z solo comienza cuando el profesional ejecuta expresamente la acción **Cerrar caja / Cierre Z**. No existe cierre automático por hora, fecha, inactividad, cierre de sesión de usuario ni finalización de la última venta.
- El profesional declara el importe contado de forma desglosada por cada medio de pago habilitado en esa sesión. El sistema compara cada medio individualmente con su importe esperado registrado; no compensa diferencias entre medios mediante un total global.
- Si el primer arqueo presenta cualquier diferencia, el sistema solicita un segundo arqueo completo, volviendo a declarar todos los medios, no solo el que discrepó.
- Si el segundo arqueo sigue presentando diferencias, el cierre se completa usando como valores finales las cantidades declaradas en el segundo conteo. Se conservan el primer conteo, el segundo, las diferencias por medio y la decisión de cierre como evidencia auditable; no se reemplaza el segundo conteo por el esperado del sistema.
- En efectivo, el profesional retira la ganancia/excedente y deja en el cajón el fondo que declara mantener para la siguiente apertura. El cierre registra el efectivo contado, el fondo retenido y el efectivo retirado, además del desglose de tarjeta, Bizum y los demás medios habilitados. Los medios no monetarios no se tratan como efectivo físico.
- El cierre Z finaliza manualmente la sesión y genera su evidencia conforme a los writers/ledgers canónicos e idempotencia. No se inventan importes para cuadrar: una diferencia aceptada tras el segundo conteo queda explícita y trazable.

## 8. Evidencia

CI offline PASS no acredita Preview, Runtime ni producción. Cada aceptación identifica SHA, entorno, flujo y resultado. No declarar E2E sin ejecución real en Wix Runtime.

[No comprobado] El flujo manual de Cierre Z y el doble arqueo descritos arriba aún requieren ejecución E2E en Wix Preview/Runtime y read-back del cierre, ledger, fondo retenido y retirada declarada.


## Acceso TPV — decisión vigente del propietario, 2026-12-06

La página TPV mantiene visibilidad nativa de Wix: cualquier miembro con rol asignado puede ver la entrada; los miembros sin rol no deben verla. La visibilidad de página no se transmite como permiso de WebMethod.

- Los módulos TPV usan `Permissions.Anyone`; el único filtro de acceso a la página es la configuración nativa de Wix.
- `getMyCajeroContext()` y `resolveTpvContext()` solo intentan obtener identidad para atribución. La ausencia de token o una identidad distinta de USER/MEMBER no deniega la operación; se registra como `WIX_UNRESOLVED`.
- El operador se atribuye como `WIX_USER:<subjectId>` o `WIX_MEMBER:<subjectId>` cuando Wix entrega una identidad activa; en caso contrario se usa el fallback compartido `WIX_UNRESOLVED`. Rate limit y auditoría conservan esa atribución sin convertirla en autorización.
- No se consulta `MapaStaff`, `rolWebsite`, roles de miembro ni Bookings staff para autorizar. Los helpers legacy `isCajero/requireCajero` no participan en el flujo TPV v3.
- **Riesgo explícito aceptado por el propietario:** Wix no propaga los permisos de visibilidad de página a WebMethods. Al usar `Permissions.Anyone` sin guard backend, una persona que conozca el contrato puede intentar invocar directamente los WebMethods aunque no vea la página. No describir estos endpoints como protegidos por el filtro de página; la UI queda filtrada por Wix, pero la API no hereda ese permiso.
- No usar el HTML como frontera de autorización. El iframe solo refleja el resultado y conserva allowlist, nonce, bridgeId, versión y correlación.

**Verificación de código en main (PR #954; acceso) y PR #962 (reconciliación):** los diez módulos TPV usan `Permissions.Anyone`; `getMyCajeroContext()` no deniega por token/siteId y `requireTpvOperator()` es compatibilidad no bloqueante. La visibilidad de página por rol debe verificarse en Wix. Los límites de frecuencia GCRA se conservan como protección de abuso, no como RBAC. CI offline y contrato estático pasan; Wix Preview/Runtime autenticado sigue pendiente.

## Nota histórica supersedida — 2026-12-02

La autorización por identidad y `MapaStaff` descrita en este apartado quedó eliminada por la decisión del propietario del 2026-12-04. `MapaStaff` no autoriza el uso del TPV.

Los detalles de aquella política se conservan únicamente como historial y no son reglas operativas del TPV.

## Sincronización automática del estado TPV — 2026-12-02

El HTML Component recibe en MM_CONTEXT el bootstrap de caja, servicios, productos y personal. En la conexión inicial y en cada re-handshake de actualización se aplica el catálogo correspondiente a la pestaña activa, el personal y el estado de caja; si una lectura del bootstrap no está disponible, se solicita de nuevo mediante su WebMethod read-only.

Las operaciones operativas se ejecutan mediante un ciclo único en #htmlTPV.txt:
1. Lectura fresca CASHIER_STATE antes de enviar la operación.
2. Ejecución del WebMethod solicitado, conservando su clave de idempotencia.
3. Nueva lectura CASHIER_STATE después de la respuesta, tanto si termina correctamente como si devuelve error.
4. Actualización de la proyección visual de sesión y controles desde la respuesta del backend.

El ciclo se aplica a apertura, venta, movimientos de caja, devolución, consultas de devolución, Ticket X, Cierre Z, resumen, auditoría y exportaciones. Las consultas de catálogo, búsqueda de clientes y validación de borrador conservan sus lecturas específicas y no disparan consultas de caja innecesarias.

Las operaciones sincronizadas se serializan en el cliente para evitar lecturas/escrituras solapadas sobre la misma vista. Si falla la lectura previa, la operación no se envía. Si falla la lectura posterior a una escritura ya enviada, se devuelve un error de resultado incierto con requiresReconciliation; se conserva la clave idempotente y se indica que no debe repetirse con una clave nueva. No se convierte una respuesta de sincronización fallida en una falsa confirmación.

El mecanismo solo consulta estado y actualiza la interfaz. No ejecuta bootstrap de escritura, no abre caja automáticamente, no crea movimientos ni repite ventas. Las validaciones de dominio e idempotencia permanecen en backend; la visibilidad de página es nativa Wix y no se transmite como permiso a los WebMethods.

**Verificación histórica:** sincronización central y contratos incorporados mediante PR #875; fallback de bootstrap y documentación mediante PR #876. La frase «No hay evidencia de ejecución CI» describía el corte original del 2026-12-02 y ya no es el estado de CI del código TPV: consultar [STATE-NOW](STATE-NOW.md) para el run del HEAD actual. Preview/Runtime autenticado, persistencia CMS y actualización efectiva en navegador siguen pendientes.

## 9. Inicialización de caja y contratos CMS — 2026-12-02

- `initializeTpvCaja(traceId)` es el único inicializador del singleton `CajaActual`. Se ejecuta explícitamente desde `SESSION_OPEN`, bajo `withCajaActualProjectionLock`, con lectura posterior del singleton fijo; no debe ejecutarse desde `CASHIER_STATE` ni mediante inserción REST directa.
- El bootstrap deja la caja `CERRADA`, importes y contadores en cero, estructuras `OBJECT` vacías, arrays vacíos y metadatos de sesión/ticket/fiscalidad sin valor. Incluye todos los campos de negocio de la revisión física actual de `CajaActual`; los campos de sistema los genera Wix.
- `SESSION_OPEN` resuelve el contexto de atribución mediante `resolveTpvContext`, exige `expectedSessionId` procedente de la previsualización y un `openingCash` válido. La resolución de identidad no concede ni deniega acceso. Después inicializa y crea sesión, movimiento físico de apertura y auditoría con locks e idempotencia. La apertura no es una factura ni genera un registro fiscal.
- Los movimientos físicos TPV mantienen `fiscalPeriod` como clave obligatoria `YYYY-MM`, calculada desde `recordTimestamp` en `Europe/Madrid`. No rellenan `numSerieFactura`, `tipoFactura`, `fechaExpedicionFactura` ni `tipoImpositivo` cuando no existe factura. Esos campos quedan opcionales en el esquema físico; el validador del flujo fiscal no TPV continúa exigiéndolos.
- `ControlOperativo` exige siempre `controlType`, `dedupeKey`, `traceId` y `payload` objeto. Los locks TPV además validan estado `ACTIVE|RELEASED`, versión NUMBER no negativa, `expiresAt` DATETIME, identificador de ámbito dentro de `payload`, `sourceType` y `siteId` canónicos y formato de clave determinista.
- Los campos raíz legacy `ownerToken` y `recordNature` no forman parte del contrato de nuevas escrituras cuando la política de datos los excluye. Los registros históricos se conservan; no se migran ni borran automáticamente. La reconciliación del singleton `CajaActual` no lee ni exige `recordNature`: valida identidad del singleton, estado inicial, ausencia de sesión, actividad económica cero y ledgers TPV sin marcador QA; revalida bajo lock y verifica read-back (PR #962).
- Las tres compensaciones `PENDING_RECOVERY` se conservan hasta completar su recuperación y conciliación con los pedidos/devoluciones de origen.

- `TransaccionesTPV` exige `createdAt` y los importes mayoristas en céntimos (`subtotalNetoMinor`, `impuestosTotalMinor`, `totalVentaMinor`). El writer deriva `createdAt` del mismo `recordTimestamp` y convierte cada importe con `toMinorUnits`.
- `operatorResourceId` permanece null por decisión de negocio; no existe selector de profesional. `operatorId` se usa para atribución y rate limit, no para conceder permisos. Los WebMethods usan `Permissions.Anyone` sin guard de identidad/rol; MapaStaff solo aporta nombre visible opcional.


## 10. Wix Test Mode no aísla el writer TPV manual — 2026-12-03

El propietario comunica que Wix Test Mode está activo para propietario/colaboradores. Esta configuración no se ha vuelto a consultar en Checkout Settings durante esta revisión.

El writer TPV actual no ejecuta el checkout estándar: `tpvVentas.web.js::registrarVenta()` persiste la intención, `tpvNativeCommerce.js::createTpvNativeOrder()` crea un pedido POS mediante `orders.createOrder()` y `addTpvNativeOfflinePayment()` registra después un pago offline. El pedido se construye con `channelInfo.type = POS`; no se asigna `demo=true`.

Wix documenta que Test Mode genera pedidos `demo=true` a través del checkout y que `demo` no se puede cambiar después. Create Order no permite crear test orders: intentar asignar `demo=true` falla por permisos. En consecuencia, **no asumir que una venta TPV creada por este writer es un pedido de prueba**, aunque Test Mode esté activo para el usuario.

Efectos y controles:
- No se ejecuta una pasarela ni se captura dinero: el writer registra pagos offline ya recibidos/confirmados fuera de Wix.
- El payload de Create Order solicita `sendNotificationToBuyer=false` y `sendNotificationsToBusiness=false`; esto suprime las notificaciones nativas de comprador/negocio solicitadas por esa operación, pero no garantiza que automatizaciones independientes no envíen mensajes.
- `orderApprovalStrategy: DEFAULT` delega el momento de reducción de inventario a la estrategia Wix. La documentación indica que el stock se reduce al colocar o pagar el pedido, según la configuración efectiva. No hay read-back de stock en el writer TPV.
- El pedido manual POS puede activar eventos y procesos de pedidos; las automatizaciones del sitio no están aisladas por el Test Mode del checkout.
- Los pedidos TPV no deben excluirse de analíticas por inferencia: el código no crea un test order `demo=true`.

**Regla QA:** Test Mode no es un sandbox del writer TPV manual. Antes de ejecutar ventas E2E en el sitio publicado, usar catálogo/contactos de QA, revisar automatizaciones y estrategia de inventario, y disponer de un procedimiento de reversión nativo y trazable. No bloquear el dominio TPV por entorno ni alterar la lógica de producción; aislar solo efectos externos no deseados.

Fuentes oficiales: [Wix Test Orders](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/test-orders) y [Wix Create Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/create-order).
