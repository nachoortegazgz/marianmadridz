# TPV — contrato único, bloqueos y errores

> **Pruebas QA:** para identidad del cliente, notificaciones, marcado `PRUEBA`, trazabilidad y ciclo X/Z prevalece [QA-TESTING-POLICY](QA-TESTING-POLICY.md). No utilizar identidades de cliente alternativas ni tratar Sandbox como requisito general.

**Vigencia:** 2026-12-04. Estado en [STATE-NOW](STATE-NOW.md); gates en [RELEASE-READINESS](RELEASE-READINESS.md). La guía consultiva está en [AI-ENTRYPOINT](AI-ENTRYPOINT.md).

## 1. Runtime único

Desarrollo, pruebas y producción ejecutan el mismo código y reglas de dominio. Fixtures y adaptadores simulados sustituyen dependencias externas, no la lógica de negocio.

Frontend presenta/orquesta. Wix aplica la autorización nativa de acceso a los WebMethods; backend gestiona atribución operativa, catálogo, importes, impuestos, validación, idempotencia, persistencia y recuperación.

## 2. Bloqueos

No hay interruptores globales de escritura por entorno ni gates fiscales genéricos que impidan probar el dominio.

- **No bloquea unitarias/contratos/integración simulada:** ausencia de serie/configuración fiscal productiva, credenciales reales, terminal, CMS live, AEAT, SharePoint o notificaciones; se inyectan fixtures y dobles.
- **Wix bloquea la invocación:** cuando el caller no es miembro autenticado autorizado por `Permissions.SiteMember`. Una vez invocado el WebMethod, el dominio bloquea solo por sus precondiciones: configuración requerida para esa operación; campos/tipos/importes/secuencia/hash inválidos; catálogo/precio no verificable; falta de lock, idempotencia o concurrencia segura; destino de escritura no aislado.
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
- Validaciones de dominio y configuración dentro de la frontera try/catch del WebMethod. Wix evalúa `Permissions.SiteMember` antes de ejecutar el handler.

El frontend muestra mensaje y remediation, conserva código/`traceId` para soporte y no convierte un error en éxito. No reintentar automáticamente si `retryable=false` o la persistencia es incierta.

## 6. Fiscalidad y fixtures

- `recordTimestamp` UTC lo genera backend; no usar etiquetas genéricas de entorno para clasificar negocio.
- Solo marcadores explícitos de smoke/fixture (p. ej. `SMOKE_TEST`, movement types de simulación, `SIMULATED_ONLY` o la triple marca legacy QA) se excluyen de lecturas fiscales/recibos cuando el contrato lo requiere. Un campo genérico `synthetic` o `sourceType` por sí solo no clasifica un registro.
- No confundir hash interno con hash AEAT. El mapping de alta/anulación, serie/número, fecha, importes, hash previo y campos CMS debe contrastarse con especificación oficial.
- No recalcular ni alterar históricos.

## 7. Venta y medios

El backend vuelve a resolver catálogo, precio e impuestos; el navegador no es autoridad. Intención comercial, pago verificado, movimiento físico y registro fiscal son etapas separadas. Medios no soportados por el contrato V1 se rechazan explícitamente.

Contrato de pagos V1 (PR #864):
- Un único medio de pago por venta. El controlador y los WebMethods backend rechazan split tender con `TPV_SPLIT_TENDER_UNSUPPORTED`.
- Efectivo: el operador confirma la recepción física antes de registrar el pago offline en Wix.
- Tarjeta: el cliente paga en un datáfono externo; el operador introduce una referencia y confirma explícitamente que el terminal muestra el cobro aprobado y completado.
- Bizum: el cliente completa el pago fuera del TPV; el operador registra la referencia y confirma la operación completada.
- Los tres medios se anotan en Wix mediante `orderTransactions.addPayments` con `offlinePayment: true`, estado/readback nativo y ledger `PAGOS`. La referencia externa y la confirmación del operador se conservan en `TransaccionesTPV` y `PAGOS`.
- **Límite esencial:** Wix `Add Payments` añade un registro de pago al pedido; no ejecuta un cargo, no autoriza la tarjeta ni verifica por sí mismo el datáfono/Bizum. La confirmación externa es una atestación del operador, no una autorización bancaria emitida por Wix. No se almacenan PAN, caducidad ni CVV.
- Las devoluciones TPV de esta fase se limitan a efectivo y requieren confirmación explícita de que el efectivo se ha devuelto físicamente. Devoluciones externas de tarjeta/Bizum quedan pendientes de un flujo específico.
- El cierre físico suma solo efectivo; tarjeta y Bizum se desglosan como medios no monetarios. No habilitar split tender, gift cards, bonos ni otros medios sin su contrato completo.

## 8. Evidencia

CI offline PASS no acredita Preview, Runtime ni producción. Cada aceptación identifica SHA, entorno, flujo y resultado. No declarar E2E sin ejecución real en Wix Runtime.


## Autorización de acceso TPV mediante Wix nativo — 2026-12-04

La decisión vigente del propietario elimina la autorización personalizada por roles o identidades de personal. Cada WebMethod de los diez módulos TPV usa `Permissions.SiteMember`, que Wix documenta para miembros autenticados del sitio. `Permissions.SiteMember` cubre cualquier miembro autenticado, no evalúa roles. La página TPV debe usar permisos nativos Wix para mostrar el acceso solo a miembros con cualquier rol asignado. Wix no documenta un permiso de WebMethod que replique automáticamente esa regla de página: una llamada directa al WebMethod desde otro miembro autenticado no queda filtrada por el rol de página.

- El backend TPV no consulta `MapaStaff`, `memberId`, `rolWebsite`, `subjectType` ni el estado de colaborador para conceder o denegar operativa.
- `getMyCajeroContext` y `getTpvOperatorContext` generan únicamente atribución de auditoría/limitación de tasa. Si no se obtiene el subject del token, usan la clave compartida `WIX_SITE_MEMBER`; no bloquean la operación por identidad.
- `MapaStaff` conserva usos de negocio independientes: configuración fiscal, datos de personal y mapeo opcional de recursos. No es una tabla de autorización TPV.
- El HTML no implementa estados DENIED/READ_ONLY ni bloqueos de escritura por rol/capability. Wix aplica el permiso en cada llamada; la UI conserva validaciones de negocio y estado de caja.
- Se mantienen allowlist + nonce del puente, rate limiting, validación de datos, idempotencia, locks, auditoría, conciliación y writers canónicos.

**Verificación de código:** los diez módulos TPV declaran `Permissions.SiteMember`; los contextos de operador ya no leen `MapaStaff` ni validan rol/tipo de sujeto; controlador/widget no aplican una segunda autorización. Deben verificarse por separado el acceso a la página por roles y la invocación de WebMethods en Wix Runtime. Miembros sin rol pueden invocar WebMethods mediante llamada directa si están autenticados; Wix no ofrece un permiso de WebMethod basado en los roles de visibilidad de página.

## Nota histórica supersedida — 2026-12-02

La autorización por identidad y `MapaStaff` descrita en este apartado quedó eliminada por la decisión del propietario del 2026-12-04. `MapaStaff` no autoriza el uso del TPV.

- Identidades `MEMBER`: se admite el acceso cuando existe exactamente un registro `MapaStaff`, su `resourceId` es un GUID válido y `rolWebsite` se normaliza a uno de los tres roles funcionales. Se aceptan `ADMIN`/`ROL ADMIN`/`ADMIN ROL`, `GESTION`/`ROL GESTION`/`GESTION ROL` y `ESTILISTA`/`ROL ESTILISTA`/`ESTILISTA ROL`. La consulta CMS read-only observó `ADMIN ROL` y `ESTILISTA ROL` en los registros STAFF actuales.
- La autorización ya no depende de la lista fija `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID`; el rol se obtiene del registro único de `MapaStaff` asociado al `memberId`.
- Identidades Wix `USER` (colaboradores de sitio) conservan el tratamiento previo como ADMIN. El token consultado solo distingue `USER` de `MEMBER`; no aporta evidencia suficiente para diferenciar OWNER, CO-OWNER y otros colaboradores. Esta distinción no se puede afirmar ni restringir con el contrato actual y queda pendiente de una fuente de roles de sitio verificable.
- Visitantes, identidades inactivas, miembros sin mapeo único, resourceId inválido y roles no autorizados se rechazan.
- Los tres roles autorizados tienen acceso completo e idéntico a todas las funciones TPV implementadas, incluidas ventas, caja, movimientos, Ticket X/Z, devoluciones, auditoría y exportaciones. No hay matriz de capacidades por rol ni perfil `AUDITOR` independiente. Esta política se limita a TPV y no amplía los guards de otros módulos.

**Validación:** tests de contrato offline añadidos/actualizados. La autorización contra identidades Wix reales y el acceso desde Preview/Runtime siguen pendientes; CI offline no acredita el comportamiento en el sitio.

 
## Sincronización automática del estado TPV — 2026-12-02

El HTML Component recibe en MM_CONTEXT el bootstrap de caja, servicios, productos y personal. En la conexión inicial y en cada re-handshake de actualización se aplica el catálogo correspondiente a la pestaña activa, el personal y el estado de caja; si una lectura del bootstrap no está disponible, se solicita de nuevo mediante su WebMethod read-only.

Las operaciones operativas se ejecutan mediante un ciclo único en #htmlTPV.txt:
1. Lectura fresca CASHIER_STATE antes de enviar la operación.
2. Ejecución del WebMethod solicitado, conservando su clave de idempotencia.
3. Nueva lectura CASHIER_STATE después de la respuesta, tanto si termina correctamente como si devuelve error.
4. Actualización de la proyección visual de sesión y controles desde la respuesta del backend.

El ciclo se aplica a apertura, venta, movimientos de caja, devolución, consultas de devolución, Ticket X, Cierre Z, resumen, auditoría y exportaciones. Las consultas de catálogo, búsqueda de clientes y validación de borrador conservan sus lecturas específicas y no disparan consultas de caja innecesarias.

Las operaciones sincronizadas se serializan en el cliente para evitar lecturas/escrituras solapadas sobre la misma vista. Si falla la lectura previa, la operación no se envía. Si falla la lectura posterior a una escritura ya enviada, se devuelve un error de resultado incierto con requiresReconciliation; se conserva la clave idempotente y se indica que no debe repetirse con una clave nueva. No se convierte una respuesta de sincronización fallida en una falsa confirmación.

El mecanismo solo consulta estado y actualiza la interfaz. No ejecuta bootstrap de escritura, no abre caja automáticamente, no crea movimientos ni repite ventas. La autorización y la idempotencia siguen perteneciendo al backend.

**Verificación:** sincronización central y contratos incorporados en main mediante PR #875; fallback de bootstrap y documentación mediante PR #876. No hay evidencia de ejecución CI para estos commits. Preview/Runtime autenticado, persistencia CMS y actualización efectiva en navegador siguen pendientes.

## 9. Inicialización de caja y contratos CMS — 2026-12-02

- `initializeTpvCaja(traceId)` es el único inicializador del singleton `CajaActual`. Se ejecuta explícitamente desde `SESSION_OPEN`, bajo `withCajaActualProjectionLock`, con lectura posterior del singleton fijo; no debe ejecutarse desde `CASHIER_STATE` ni mediante inserción REST directa.
- El bootstrap deja la caja `CERRADA`, importes y contadores en cero, estructuras `OBJECT` vacías, arrays vacíos y metadatos de sesión/ticket/fiscalidad sin valor. Incluye todos los campos de negocio de la revisión física actual de `CajaActual`; los campos de sistema los genera Wix.
- `SESSION_OPEN` valida primero el operador mediante `resolveTpvContext`, exige `expectedSessionId` procedente de la previsualización y un `openingCash` válido. Después inicializa y crea sesión, movimiento físico de apertura y auditoría con locks e idempotencia. La apertura no es una factura ni genera un registro fiscal.
- Los movimientos físicos TPV mantienen `fiscalPeriod` como clave obligatoria `YYYY-MM`, calculada desde `recordTimestamp` en `Europe/Madrid`. No rellenan `numSerieFactura`, `tipoFactura`, `fechaExpedicionFactura` ni `tipoImpositivo` cuando no existe factura. Esos campos quedan opcionales en el esquema físico; el validador del flujo fiscal no TPV continúa exigiéndolos.
- `ControlOperativo` exige siempre `controlType`, `dedupeKey`, `traceId` y `payload` objeto. Los locks TPV además validan estado `ACTIVE|RELEASED`, versión NUMBER no negativa, `expiresAt` DATETIME, identificador de ámbito dentro de `payload`, `sourceType` y `siteId` canónicos y formato de clave determinista.
- Los campos raíz legacy `ownerToken` y `recordNature` siguen rechazados en nuevas escrituras. Los registros históricos que los contienen se conservan; no se migran ni se borran automáticamente.
- Las tres compensaciones `PENDING_RECOVERY` se conservan hasta completar su recuperación y conciliación con los pedidos/devoluciones de origen.

- `TransaccionesTPV` exige `createdAt` y los importes mayoristas en céntimos (`subtotalNetoMinor`, `impuestosTotalMinor`, `totalVentaMinor`). El writer deriva `createdAt` del mismo `recordTimestamp` y convierte cada importe con `toMinorUnits`.
- `operatorResourceId` puede ser null cuando no hay profesional Bookings asociado. `operatorId` se usa para atribución y rate limit, no para conceder permisos. El acceso lo gobierna `Permissions.SiteMember` nativo Wix.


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
