# TPV — contrato único, bloqueos y errores

> **Pruebas QA:** para identidad del cliente, notificaciones, marcado `PRUEBA`, trazabilidad y ciclo X/Z prevalece [QA-TESTING-POLICY](QA-TESTING-POLICY.md). No utilizar identidades de cliente alternativas ni tratar Sandbox como requisito general.

**Vigencia:** 2026-12-15. Estado en [STATE-NOW](STATE-NOW.md); gates en [RELEASE-READINESS](RELEASE-READINESS.md). La guía consultiva está en [AI-ENTRYPOINT](AI-ENTRYPOINT.md).

## Backlog de cierre derivado de auditoría — 2026-12-07

La auditoría TPV/Wix read-only del 07-12-2026 se incorpora al desarrollo mediante [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md). Este backlog ordena los 22 hallazgos AUD-TPV-001…022 en seis fases: baseline/reconciliación, ledger-caja-Cierre Z, Orders/pagos/refunds, Bookings/CitasF2/dual, fiscalidad-privacidad-jornada y Runtime/interfaz/hardware. La lista detallada con IDs y evidencia de origen permanece en [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md).

**Regla de precedencia:** este documento mantiene el contrato técnico; el backlog ordena el trabajo pendiente; STATE-NOW acredita lo realmente integrado/ejecutado. No marcar una tarea como resuelta por CI offline ni por snapshots históricos. No crear un segundo ledger ni reimportar operaciones históricas.

## 1. Runtime único

Desarrollo, pruebas y producción ejecutan el mismo código y reglas de dominio. Fixtures y adaptadores simulados sustituyen dependencias externas, no la lógica de negocio.

Frontend presenta/orquesta. La visibilidad de la página TPV se configura en Wix Editor; no sustituye la autorización backend. Los 26 WebMethods TPV v3 usan `Permissions.Anyone` solo como transporte para admitir USER/MEMBER. Cada ruta aplica `requireTpvStaffCollaboratorAccess()` directamente, mediante `resolveTpvContext()` o desde el core delegado. El guard vincula MEMBER por `memberId` + `contactId` o USER por `associatedWixIdentity.identificationData.wixUserId` de Bookings Staff conectado, y comprueba el rol funcional proyectado desde `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID`. Este mapa de roles sigue siendo configuración local estática: no procede de un rol nativo Wix ni de Bookings. `MapaStaff` no participa en identidad, roles ni permisos. `getTpvIdentityContext()` solo identifica/atribuye; no autoriza. La verificación Runtime de ambos subjectTypes sigue pendiente.

## 2. Bloqueos

No hay interruptores globales de escritura por entorno ni gates fiscales genéricos que impidan probar el dominio.

- **No bloquea unitarias/contratos/integración simulada:** ausencia de serie/configuración fiscal productiva, credenciales reales, terminal, CMS live, AEAT, SharePoint o notificaciones; se inyectan fixtures y dobles.
- **Frontera de autorización:** Wix controla la visibilidad de página, no la autorización del WebMethod. Cada WebMethod TPV usa `Permissions.Anyone` solo como transporte y valida `requireTpvStaffCollaboratorAccess(traceId)` directamente, vía `resolveTpvContext` o desde el core delegado; cierre Z y migraciones exigen además `requireTpvMarianManager(traceId)`. MEMBER se vincula por `memberId` + `contactId`; USER por `wixUserId` de Bookings Staff conectado. `MapaStaff` no participa en permisos; la atribución visible opcional se consulta en Wix Bookings.
- **Wix Editor Preview:** solo el workflow manual autenticado read-only de `QA-TESTING-POLICY.md`; no ejecuta escrituras ni sustituye Runtime. Las escrituras E2E se limitan al runner local en Preview y requieren autorización expresa y las guardas externas descritas en esa política. **Wix CLI Preview está prohibido** y no es fallback.
- **Producción:** configuración legal, permisos, pago verificado y controles de integridad obligatorios.

Un fallo de precondición devuelve error estructurado y recuperable para la operación afectada; no deshabilita módulos ajenos. Norma de oro del asistente: pausa única ante el obstáculo concreto, comunica efecto y alternativa y, tras confirmación del propietario, continúa por la alternativa compatible sin repetir el mismo bloqueo.

## 3. Datos y persistencia

| Colección | Función |
|---|---|
| `TransaccionesTPV` | Intención comercial; no acredita cobro ni movimiento físico. |
| `MovimientosCaja` | Ledger físico canónico. |
| `ControlOperativo` | Locks, idempotencia técnica y auditoría. |
| `CajaActual` | Proyección de sesión. |
| `HistoricoCierresZ` | Colección heredada; no es el writer canónico del Cierre Z v3. |

No duplicar ledgers ni saltarse DAL, hooks o writers mediante REST/CMS directo.

Clasificación QA: los registros sintéticos se identifican exclusivamente mediante `PRUEBA-AAAAMMDD-0000XXX`, validado por el helper compartido definido en QA-TESTING-POLICY. La fecha, el entorno y los flags cliente no clasifican registros.

Identidad transaccional:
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
- Validaciones de identidad, dominio y configuración dentro de la frontera try/catch del WebMethod. `getTpvIdentityContext()` exige token Wix activo `USER` o `MEMBER` antes de acceder al dominio; `getTpvOperatorContext()` y `resolveTpvContext()` lo invocan como dependencia. La autenticación de `getTpvIdentityContext()` no añade RBAC; `resolveTpvContext()` sí aplica el guard de colaborador descrito en la sección 1. Ninguna de estas rutas consulta `MapaStaff` ni usa `siteId` como criterio de autorización.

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
- Si el pago y el ledger ya están confirmados pero falla la auditoría, la recuperación relee el pedido y reintenta solo la auditoría; no vuelve a llamar a `addPayments` ni solicita otro cobro.
- **Límite esencial:** Wix `Add Payments` añade un registro de pago al pedido; no ejecuta un cargo, no autoriza la tarjeta ni verifica por sí mismo el datáfono/Bizum. La confirmación externa es una atestación del operador, no una autorización bancaria emitida por Wix. No se almacenan PAN, caducidad ni CVV.
- Las devoluciones TPV de esta fase se limitan a efectivo y requieren confirmación explícita de que el efectivo se ha devuelto físicamente. Devoluciones externas de tarjeta/Bizum quedan pendientes de un flujo específico.
- El Cierre Z desglosa EFECTIVO, TARJETA, BIZUM, BONO, TARJETA_REGALO y OTROS por separado. El primer conteo discrepante exige un segundo conteo completo; si el segundo sigue discrepando, requiere motivo y el cierre conserva el segundo conteo declarado como definitivo. Gift cards, bonos y otros medios siguen deshabilitados para cobro V1 hasta disponer de su contrato completo.

## 8. Evidencia

CI offline PASS no acredita Preview, Runtime ni producción. Cada aceptación identifica SHA, entorno, flujo y resultado. No declarar E2E sin ejecución real en Wix Runtime.

[No comprobado] El flujo manual de Cierre Z y el doble arqueo descritos arriba aún requieren ejecución E2E autorizada en Wix Runtime y read-back del cierre, ledger, fondo retenido y retirada declarada. El workflow Wix Editor Preview disponible es read-only y no ejecuta estos cierres.

## Acceso TPV — autorización USER/MEMBER — implementación en revisión 2026-12-15

### Contrato implementado en la rama de revisión

- La página TPV conserva visibilidad nativa Wix con `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`. Esa visibilidad es UX; no autoriza WebMethods.
- Los 26 WebMethods de los 10 módulos TPV v3 usan `Permissions.Anyone` como permiso de transporte para no descartar el subjectType `USER`. Esto no concede acceso: cada ruta ejecuta autorización server-side antes de leer o mutar dominio.
- `getTpvIdentityContext()` valida token activo `USER`/`MEMBER` y produce identidad de atribución. No concede autorización por sí solo.
- `requireTpvStaffCollaboratorAccess()` resuelve el tipo de identidad:
  - `MEMBER`: exige que `members.getCurrentMember()` coincida con el `subjectId` del token; consulta Bookings Staff en fresco por `contactId` y valida `memberId` + `contactId` y conexión `CONNECTED`.
  - `USER`: consulta Bookings Staff en fresco por `associatedWixIdentity.identificationData.wixUserId` y valida conexión `CONNECTED`.
- `staff.js` normaliza `wixUserId` únicamente si `associatedWixIdentity.connection.status === CONNECTED`. El resolver exige coincidencia única; duplicidad falla cerrada. Cada autorización USER ejecuta una consulta Bookings fresca filtrada por `associatedWixIdentity.identificationData.wixUserId` y `serviceProvider: {$exists:true}`; MEMBER consulta en fresco por `contactId` con el mismo filtro y valida `memberId` localmente. Ambos incluyen personal no prestador y no usan el directorio cacheado para autorizar.
- Los roles funcionales siguen procediendo de `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID`. Cierre Z y migraciones administrativas añaden `requireTpvMarianManager()` y exigen `ADMIN`.
- `MapaStaff`, email, nombre, rol o ID enviados por navegador no conceden autorización. El HTML no contiene decisiones de acceso.

### Verificación y límites

- [Verificado en código] Los 26 WebMethods de los 10 módulos TPV tienen transporte `Permissions.Anyone`; 25 incluyen el guard Staff/contexto en el propio wrapper y `registrarVenta` delega en `registrarVentaCore`, que aplica el guard antes del writer económico.
- [Verificado en código] Los métodos de cierre Z y migraciones conservan guard adicional de gerencia.
- [CI SUCCESS, SHA `4d8cddac66aba18e3898414b6d242769bf23e2cd`] Layer 1: 55 suites, 719 pass, 0 fail; Layer 2: 47 suites, 514 pass, 0 fail. Incluye USER/MEMBER, rechazo Visitor/no Staff, mapping ambiguo, manager-only y contratos de los 26 WebMethods.
- [No comprobado] Wix Editor Preview/Runtime con sesiones reales USER/MEMBER, cambios/revocaciones de asociación Bookings, CMS, pagos y producción. Los mocks offline no acreditan el comportamiento real del token ni del API.

- Los WebMethods TPV de `main` usan `Permissions.SiteMember` en transporte y `requireStaffCollaboratorAccess()` en backend; cierre Z y migraciones añaden `requireMarianManager()`. Un token `USER` puede ser identificado/atribuido por `getTpvIdentityContext()`, pero no supera el transporte `SiteMember`. La propuesta para admitir colaboradores USER mediante asociación Bookings Staff está aislada en PR #1397 (Draft, no mergeable; Runtime pendiente) y no describe el comportamiento integrado.
- `MapaStaff` no sustituye la autorización de colaborador; cualquier atribución opcional se aplica después del guard.
- Los límites GCRA son protección de abuso/capacidad, no RBAC.
- Los botones solo se deshabilitan por precondiciones de negocio; nunca por una segunda evaluación de rol o staff.
- `isCajero/requireCajero` se conservan únicamente para consumidores legacy identificados en `security.web.js`; no importarlos como guards TPV v3.
- La implementación fiscal legacy de `cajas.web.js` está retirada. `registerManualTransaction()` y `registerBookingPayment()` permanecen solo como interfaces de compatibilidad fail-closed (`LEGACY_FISCAL_WRITES_DISABLED`); no firman, generan QR ni escriben `MovimientosCaja`. `citasManager.confirmPayment()` ya no invoca `registerBookingPayment()`: verifica Wix Orders, delega la reconciliación de la proyección `CitasF2` en `events.js::reconcilePendingCitasPaymentProjectionInternal` y persiste `PAYMENT_CONFIRMED` tras confirmar estado PAID. Esta ruta no crea movimiento fiscal; ledger ausente permanece en `PENDING_RECOVERY`/`MANUAL_REVIEW_REQUIRED`. `crons.js` no invoca el tombstone. `updateCajaActualFromMovement()`, la cola de compensaciones y el verificador histórico permanecen activos.

### Documentación oficial Wix

- [Identidades Wix](https://dev.wix.com/docs/overview/auth-permissions/identities): un colaborador puede actuar como MEMBER en el sitio y USER en Dashboard/Editor.
- [WebMethods Velo](https://dev.wix.com/docs/velo/apis/wix-web-module/introduction): SiteMember limita a miembros; Anyone permite el transporte y obliga a autorizar en backend.
- [auth.getTokenInfo()](https://dev.wix.com/docs/sdk/core-modules/essentials/auth): identifica el subject, no su rol funcional.
- [Bookings Staff Member Object](https://dev.wix.com/docs/api-reference/business-solutions/bookings/staff-members/staff-members/staff-member-object): `associatedWixIdentity.identificationData` puede contener `memberId` o `wixUserId`, y `connection.status` refleja el estado de conexión.
- [Query Staff Members: Filtering and Sorting](https://dev.wix.com/docs/api-reference/business-solutions/bookings/staff-members/staff-members/query-staff-members): admite filtros sobre `associatedWixIdentity.identificationData.wixUserId` y `serviceProvider`.

## Comunicación HTML TPV ↔ Velo ↔ WebMethods — 2026-12-07

### Secuencia y validación

1. `#htmlTPV` resuelve el origen inmediato del parent desde `ancestorOrigins[0]` y, como alternativa, `document.referrer`. Solo acepta HTTPS del dominio Marian Madrid o de los sufijos Wix explícitamente enumerados. Si no puede resolverlo, falla cerrado; nunca utiliza `targetOrigin="*"`.
2. El iframe crea un `bridgeId` por carga y un nonce de handshake de 256 bits mediante `crypto.getRandomValues(new Uint8Array(32))`. Si el CSPRNG no está disponible o falla, no inicia la conexión. No se usa `Math.random` como fallback del nonce.
3. `MM_READY` incluye versión, bridgeId, messageId y nonce. El controlador recibe mediante el transporte oficial `widget.onMessage`; para este wrapper Wix la identidad del emisor la delimita el propio componente y el contrato documentado expone `event.data`, no un origen autenticable. El HTML valida el origen y `event.source === window.parent` en la dirección inversa.
4. El controlador valida allowlist de tipos, versión, formato del nonce, bridgeId del peer y correlación. Devuelve primero `MM_CONTEXT/PENDING` y después `MM_CONTEXT/SUCCESS|ERROR`, ambos correlacionados con el `messageId` del `MM_READY`.
5. El iframe solo inicia catálogo/estado cuando recibe contexto válido con su bridgeId, versión y nonce exactos. Cada petición de negocio lleva `messageId=requestId`; el controlador devuelve `<TIPO>_RES` con los mismos identificadores y nonce.
6. Las operaciones de escritura siguen el ciclo de lectura de estado previo, operación backend, read-back posterior. Un timeout de escritura se trata como resultado incierto: no se reenvía automáticamente ni se cambia la clave idempotente.

### Hallazgo corregido: longitud del nonce

En el código anterior, `randomToken()` generaba 16 bytes (32 caracteres hexadecimales), tanto con `crypto.randomUUID()` como con `crypto.getRandomValues()`. Sin embargo, `widgetBridge.js` con `requireNonce: true` exigía exactamente 64 caracteres hexadecimales para `MM_READY`. Era una incompatibilidad determinista: el handshake real podía ser rechazado con `WIDGET_NONCE_INVALID`.

Corrección aplicada en esta rama:
- `createSecureNonce()` genera 32 bytes / 256 bits con `crypto.getRandomValues`.
- El nonce se acepta únicamente si cumple `^[a-f0-9]{64}# TPV — contrato único, bloqueos y errores

> **Pruebas QA:** para identidad del cliente, notificaciones, marcado `PRUEBA`, trazabilidad y ciclo X/Z prevalece [QA-TESTING-POLICY](QA-TESTING-POLICY.md). No utilizar identidades de cliente alternativas ni tratar Sandbox como requisito general.

**Vigencia:** 2026-12-06. Estado en [STATE-NOW](STATE-NOW.md); gates en [RELEASE-READINESS](RELEASE-READINESS.md). La guía consultiva está en [AI-ENTRYPOINT](AI-ENTRYPOINT.md).

### Reintentos y esperas

- Handshake: backoff exponencial `250 → 500 → 1.000 → 2.000 → 4.000 ms`, con techo de 4.000 ms. Presupuesto total de 60 s; el watchdog del controlador es 65 s, por lo que queda un margen de 5 s. La conexión normal no espera el backoff: el primer `MM_READY` se envía inmediatamente y el retraso solo se aplica a reintentos.
- Carga de contexto: el bridge aplica backoff exponencial de 500 ms, 1.000 ms (máximo configurado 4.000 ms) hasta tres intentos ante fallos recuperables del callback. Un timeout de WebMethod no se reintenta: Wix no ofrece cancelación de la llamada, por lo que repetir el bootstrap podría duplicar lecturas aún activas. La espera del backoff se cancela/libera al destruir o reemplazar el bridge; no se publica contexto tardío.
- Bootstrap: configuración, estado de caja, servicios y productos se consultan en paralelo. Los fallos de fuentes opcionales se devuelven como estado parcial, sin impedir la inicialización de la TPV.
- Peticiones: el HTML instala el listener antes de enviar, valida origen/source, nonce, versión, bridgeId y correlación, y elimina listener y timeout al resolver/rechazar. Se elimina el `pendingRequests` Map que solo se escribía y borraba, pero nunca intervenía en la correlación ni en la expiración.
- Los timeouts por operación se mantienen diferenciados: 30 s por defecto; 45 s para reconciliación, registro de movimiento y read-back de venta; 60 s para apertura de caja, cobro, cancelación y devolución; 55 s para Cierre Z. Apertura recibe 60 s porque ejecuta inicialización/reconciliación, lock, tres escrituras append-only y cuatro lecturas de read-back. Estos son presupuestos máximos de espera del cliente, no latencias medidas. No se amplía todo al timeout genérico de 210 s de otros widgets.
- No hay reintento automático de ventas, cobros, devoluciones, movimientos ni cierres. Si el resultado puede ser desconocido, se exige consulta/read-back y se conserva la idempotencia.

### Evidencia y límites

[Verificado en código de la rama] La validación HTML comprueba `event.source`, origen HTTPS permitido, versión, bridgeId, nonce y correlación. El controlador usa `requireNonce: true`, `usePeerBridgeId: true`, allowlist explícita y watchdog de 65 s. No se utiliza wildcard.

[No comprobado] La ejecución de los nuevos tests/CI queda pendiente del run asociado a la PR. Tampoco se ha probado el handshake en navegador Wix Editor Preview/Published ni se ha verificado que el contenido pegado del HTML Component esté sincronizado con `#htmlTPV.txt`. GitHub no despliega automáticamente el HTML pegado ni demuestra Runtime.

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
- `SESSION_OPEN` obtiene contexto de atribución mediante `resolveTpvContext` sin usar token/rol/siteId como autorización, exige `expectedSessionId` procedente de la previsualización y un `openingCash` válido. Después inicializa y crea sesión, movimiento físico de apertura y auditoría con locks e idempotencia. La apertura no es una factura ni genera un registro fiscal.
- Los movimientos físicos TPV mantienen `fiscalPeriod` como clave obligatoria `YYYY-MM`, calculada desde `recordTimestamp` en `Europe/Madrid`. No rellenan `numSerieFactura`, `tipoFactura`, `fechaExpedicionFactura` ni `tipoImpositivo` cuando no existe factura. Esos campos quedan opcionales en el esquema físico; el validador del flujo fiscal no TPV continúa exigiéndolos.
- `ControlOperativo` exige siempre `controlType`, `dedupeKey`, `traceId` y `payload` objeto. Los locks TPV además validan estado `ACTIVE|RELEASED`, versión NUMBER no negativa, `expiresAt` DATETIME, identificador de ámbito dentro de `payload`, `sourceType` y `siteId` canónicos y formato de clave determinista.
- Los campos raíz legacy `ownerToken` y `recordNature` no forman parte del contrato de nuevas escrituras cuando la política de datos los excluye. Los registros históricos se conservan; no se migran ni borran automáticamente. La reconciliación del singleton `CajaActual` no lee ni exige `recordNature`: valida identidad del singleton, estado inicial, ausencia de sesión, actividad económica cero y ledgers TPV sin marcador QA; revalida bajo lock y verifica read-back (PR #962).
- Las tres compensaciones `PENDING_RECOVERY` se conservan hasta completar su recuperación y conciliación con los pedidos/devoluciones de origen.

- `TransaccionesTPV` exige `createdAt` y los importes mayoristas en céntimos (`subtotalNetoMinor`, `impuestosTotalMinor`, `totalVentaMinor`). El writer deriva `createdAt` del mismo `recordTimestamp` y convierte cada importe con `toMinorUnits`.
- `operatorResourceId` permanece null por decisión de negocio; no existe selector de profesional. `operatorId` se usa para atribución y rate limit, no para conceder permisos. Los WebMethods TPV v3 usan `Permissions.Anyone` como transporte; cada ruta valida en backend la identidad `USER` o `MEMBER` mediante `requireTpvStaffCollaboratorAccess()` directamente, vía `resolveTpvContext()` o desde el core delegado. Las operaciones gerenciales añaden `requireTpvMarianManager()`. `getTpvIdentityContext()` identifica/atribuye, no autoriza. `MapaStaff` solo aporta nombre visible opcional.
- `TransaccionesTPV.operatorResourceId` y `MovimientosCaja.staffResourceId` son opcionales en CMS: el TPV no debe fabricar un resourceId. `MovimientosCaja` conserva `staffResourceId=null` cuando no existe asignación; los movimientos fiscales no TPV siguen exigiendo su atribución en el hook backend.
- `CajaActual.salesCount` cuenta ventas completadas, no pagos parciales. Cada evento `TPV_PAYMENT` persiste `saleCompleted`; solo el parcial que deja el pedido pagado incrementa el contador, y el ledger idempotente impide duplicarlo.


## 10. Wix Test Mode no aísla el writer TPV manual — 2026-12-03

El propietario comunica que Wix Test Mode está activo para propietario/colaboradores. Esta configuración no se ha vuelto a consultar en Checkout Settings durante esta revisión.

El writer TPV actual no ejecuta el checkout estándar: `tpvVentas.web.js::registrarVenta()` persiste la intención, `tpvNativeCommerce.js::createTpvNativeOrder()` crea un pedido POS mediante `orders.createOrder()` y `addTpvNativeOfflinePayment()` registra después un pago offline. El pedido se construye con `channelInfo.type = POS`; no se asigna `demo=true`.

Wix documenta que Test Mode genera pedidos `demo=true` a través del checkout y que `demo` no se puede cambiar después. Create Order no permite crear test orders: intentar asignar `demo=true` falla por permisos. En consecuencia, **no asumir que una venta TPV creada por este writer es un pedido de prueba**, aunque Test Mode esté activo para el usuario.

Efectos y controles:
- No se ejecuta una pasarela ni se captura dinero: el writer registra pagos offline ya recibidos/confirmados fuera de Wix.
- El payload de Create Order solicita `sendNotificationToBuyer=false` y `sendNotificationsToBusiness=false`; esto suprime las notificaciones nativas de comprador/negocio solicitadas por esa operación, pero no garantiza que automatizaciones independientes no envíen mensajes.
- Orders Settings live está en `inventoryUpdateTrigger=ON_ORDER_PLACED`. `createTpvNativeOrder()` lee la configuración y falla cerrado si el trigger no está activo; `cancelTpvNativeOrder()` vuelve a leerlo y usa `restockAllItems=true` solo cuando el pedido reservó stock al colocarse. No hay inventario paralelo ni ajuste manual del TPV. El decremento/reposición real sigue pendiente de Runtime.
- El pedido manual POS puede activar eventos y procesos de pedidos; las automatizaciones del sitio no están aisladas por el Test Mode del checkout.
- Los pedidos TPV no deben excluirse de analíticas por inferencia: el código no crea un test order `demo=true`.

**Regla QA:** Test Mode no es un sandbox del writer TPV manual. Antes de ejecutar ventas E2E en el sitio publicado, usar catálogo/contactos de QA, revisar automatizaciones y estrategia de inventario, y disponer de un procedimiento de reversión nativo y trazable. No bloquear el dominio TPV por entorno ni alterar la lógica de producción; aislar solo efectos externos no deseados.

Fuentes oficiales: [Wix Test Orders](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/test-orders) y [Wix Create Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/create-order).


## 11. Addendum de integración Wix — 2026-12-06

- PR #968 fusionada: Cierre Z por seis medios, segundo conteo, motivo obligatorio si persiste diferencia, fondo heredado y recuperación idempotente.
- PR #969 fusionada: recuperación audit-only y justificante individual por parcial.
- Wix Orders Settings actualizado y releído: `inventoryUpdateTrigger=ON_ORDER_PLACED`; `createInvoice=false` preservado. El trigger es global para pedidos eCommerce del sitio.
- Inventario live: 24 productos, 30 variantes, 30 inventory items rastreados, una ubicación, sin stock cero/negativo.
- Wix Apps instaladas/enabled: Stores, eCommerce, Bookings, Gift Cards, Invoices, Members Area y Blog.
- CMS live: TransaccionesTPV 0; MovimientosCaja 0; CajaActual 1 legacy OPEN/ONLINE/PRUEBA sin sessionId; ControlOperativo 123 y 0 locks activos; HistoricoCierresZ 1 legacy SIMULATED sin sessionId/fondo.
- Payments API: 8 registros históricos correlacionados con #10001, #10017 y #10030–#10034. #10001 (WEB) tiene pago Wix Payments/Order Transaction APPROVED pero `order.paymentStatus=NOT_PAID`; #10017 (POS) está PAID; #10030–#10034 son POS Cash, con #10032/#10033 QA sintéticos confirmados y #10017/#10030/#10031/#10034 sin clasificar. No aparecen en el ledger TPV personalizado; clasificación/conciliación en [issue #972](https://github.com/nachoortegazgz/marianmadridz/issues/972).
- CI PR #968: 118 suites / 1.071 PASS / 0 FAIL; Layer 1 40/532; Layer 2 18/293; SDK Wix, ESLint y secret scanning SUCCESS.
- Wix Editor Preview/Runtime autenticado omitido; mantener NO-GO hasta venta, pagos, stock, cancelación, Cierre Z, read-back e impresión verificados en Runtime.
- CajaActual legacy: `SESSION_OPEN` reconcilia y abre en una operación; la apertura de 300 EUR está autorizada en issue #416 pero no se ha ejecutado. No invocar sin Preview autenticado y orden explícita.


## 12. Repetición idempotente de parciales — 2026-12-06

- `prepareTpvPendingSalePayment()` revisa primero toda la selección persistida por `paymentIntentId`. Si ya existe, devuelve el mismo parcial (`isNew:false`) incluso cuando está confirmado y tiene ledger; no crea una segunda selección ni intenta añadir otro pago Wix.
- Un mismo intent duplicado en la selección se rechaza para conciliación. Si el retry cambia medio, referencia o importe, se devuelve `TPV_IDEMPOTENCY_CONFLICT`. Un importe de retry inválido se rechaza explícitamente.
- La prueba unitaria `tpv.sale-resolution.core.test.mjs` cubre replay confirmado, conservación de `paymentId`/`ledgerMovementId`, cambios de payload y amount inválido.
- El runner `scripts/wix-preview-tpv-e2e.mjs` ahora incluye dos parciales secuenciales TARJETA + BIZUM sobre un único pedido, replay del primer parcial, read-back intermedio/final, suma exacta, proyección de caja y dos eventos de auditoría.
- Verificación PR #973: 118 suites / 1.072 PASS / 0 FAIL; Layer 1 40/533; Layer 2 18/293; SDK Wix y ESLint SUCCESS. El contrato estático del workflow Preview SUCCESS; Playwright/Preview autenticado quedó omitido en evento pull_request. Runtime no comprobado.


## 13. Exclusión mutua de cobros parciales — 2026-12-11

`registrarCobroVentaPendiente()` adquiere ahora el lock de venta mediante `withTpvSaleLock(saleId, traceId, operation, sessionId)`. El wrapper existente adquiere primero el lock de sesión y después el lock de venta, reutilizando el mismo identificador de lock que las devoluciones. El orden obligatorio es **sesión → venta**; no introducir rutas inversas.

El lock de sesión protege la proyección de caja y el orden de movimientos; el lock de venta evita que cobro parcial y devolución de la misma venta entren simultáneamente en sus secciones críticas. La operación mantiene la intención de conciliación antes de invocar el pago Wix y solo la limpia tras persistir pago, movimiento y auditoría.

**Límite de verificación:** los contratos offline prueban el orden de llamada, CAS/versionado, read-back y liberación en el código. No prueban el aislamiento real de dos peticiones concurrentes en CMS Wix. La carrera cobro/devolución, TTL, caída y recuperación siguen pendientes de Wix Runtime aislado.

## 14. Estado de validación Runtime de pagos y devoluciones

El runner Playwright publicado contiene contratos para parciales TARJETA + BIZUM, replay idempotente y devolución parcial en efectivo por cantidad de línea, enlazada con el `paymentId` Wix original. Los contratos estáticos no significan que el runner se haya ejecutado.

Pendiente de Wix Runtime aislado:
- dos cobros simultáneos sobre la misma venta;
- cobro y devolución concurrentes sobre la misma venta;
- fallo de operación y fallo de liberación, con comprobación de `ACTIVE`, expiración, versión y recuperación;
- Add Payments, ledger y auditoría con read-back del pedido Wix;
- devolución parcial de una línea con un único pago EFECTIVO y correlación con `originalPaymentId`.

No se declara completada la validación Runtime ni se autoriza el GO comercial por esta integración.


## 15. Emisión fiscal desacoplada tras cobro confirmado — 2026-12-11

PR #1063 conecta `saleSuccessEnvelope()` con `appendAeatFiscalRecordForTpvSale()` después de que el cobro, el movimiento de caja y la auditoría estén persistidos y conciliados. Desde 2026-12-12, `AEAT_TPV_FISCAL_WRITES_ENABLED=false` bloquea ese writer antes de leer CMS o escribir el ledger/outbox; la venta comercial puede completarse y el estado AEAT queda diferido hasta cerrar los gates fiscales.

- `fiscalRecipient` opcional se valida, persiste en `TransaccionesTPV` y forma parte del fingerprint idempotente.
- `confirmedAt` se fija al completar el pago; la fecha de expedición se calcula con `Europe/Madrid`.
- F1 con destinatario; F2 sin destinatario hasta 3.000 EUR para peluquería/belleza, conforme al art. 4.2.h del [RD 1619/2012 (BOE)](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696).
- Configuración fiscal, destinatario obligatorio, VAT UE fuera del formato actual, mapping tributario o outbox incompletos generan estado diferido/pending; no revierten la venta.
- El writer permanece en `TEST_EXTERNAL`; no implementa transporte ni remisión a AEAT.

La serie `TEST-YYYY-NNNNN` es técnica de pruebas, no una serie comercial acreditada. No declarar factura legalmente emitida ni cumplimiento SIF a partir del ledger de pruebas.

**Límite:** no se ejecutó Wix Runtime/Wix Editor Preview, CMS read-back ni remisión AEAT. El estado global está en [STATE-NOW](STATE-NOW.md).


## 16. Gate final antes de invocar el writer AEAT — PR #1069

El sobre de éxito valida antes `salePaymentSummary()`: el importe pagado debe coincidir con el total, y pago y ledger deben estar persistidos. Solo después se invoca `appendAeatFiscalRecordForTpvSale()`, y únicamente si `auditPersisted === true`.

Si la auditoría no está persistida, no se crea registro fiscal (`AEAT_TPV_AUDIT_NOT_PERSISTED`). Los errores inesperados se registran con `traceId` y código saneado, sin exponer mensajes internos.

La corrección no cambia el estado económico de la venta ni los hashes de `MovimientosCaja`. CI offline #1069: 139 suites, 1.219 PASS, 0 FAIL. Runtime Wix y remisión AEAT no comprobados.
