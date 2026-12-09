# TPV — contrato único, bloqueos y errores

> **Pruebas QA:** para identidad del cliente, notificaciones, marcado `PRUEBA`, trazabilidad y ciclo X/Z prevalece [QA-TESTING-POLICY](QA-TESTING-POLICY.md). No utilizar identidades de cliente alternativas ni tratar Sandbox como requisito general.

**Vigencia:** 2026-12-06. Estado en [STATE-NOW](STATE-NOW.md); gates en [RELEASE-READINESS](RELEASE-READINESS.md). La guía consultiva está en [AI-ENTRYPOINT](AI-ENTRYPOINT.md).

## Backlog de cierre derivado de auditoría — 2026-12-07

La auditoría TPV/Wix read-only del 07-12-2026 se incorpora al desarrollo mediante [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md). Este backlog ordena los 22 hallazgos AUD-TPV-001…022 en seis fases: baseline/reconciliación, ledger-caja-Cierre Z, Orders/pagos/refunds, Bookings/CitasF2/dual, fiscalidad-privacidad-jornada y Runtime/interfaz/hardware. La lista detallada con IDs y evidencia de origen permanece en [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md).

**Regla de precedencia:** este documento mantiene el contrato técnico; el backlog ordena el trabajo pendiente; STATE-NOW acredita lo realmente integrado/ejecutado. No marcar una tarea como resuelta por CI offline ni por snapshots históricos. No crear un segundo ledger ni reimportar operaciones históricas.

## 1. Runtime único

Desarrollo, pruebas y producción ejecutan el mismo código y reglas de dominio. Fixtures y adaptadores simulados sustituyen dependencias externas, no la lógica de negocio.

Frontend presenta/orquesta. El acceso a la página TPV se controla exclusivamente mediante permisos nativos de página en Wix. Los WebMethods TPV de dominio usan `Permissions.Anyone`; `auth.getTokenInfo()` exige token activo USER/MEMBER para autenticar y atribuir la llamada. No se aplica filtro por rol, staff, siteId o MapaStaff; un siteId distinto no bloquea la operativa.

## 2. Bloqueos

No hay interruptores globales de escritura por entorno ni gates fiscales genéricos que impidan probar el dominio.

- **No bloquea unitarias/contratos/integración simulada:** ausencia de serie/configuración fiscal productiva, credenciales reales, terminal, CMS live, AEAT, SharePoint o notificaciones; se inyectan fixtures y dobles.
- **Frontera nativa:** el acceso y los roles de la página TPV los controla exclusivamente la configuración nativa de Wix. Los WebMethods usan `Permissions.Anyone`; el backend exige un token activo USER/MEMBER para autenticar y atribuir, pero no filtra por staff, rol, siteId o MapaStaff.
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

El normalizador común integrado en `main` es `src/backend/tpv/tpvError.js`. Su contrato se mantiene independiente de la validación Runtime. No existe un endpoint paralelo `obtenerPermisosTPV`: la interfaz consulta directamente los WebMethods de dominio y sus precondiciones operativas.

Contrato público:
- `status`, `data`, `error` y `traceId`.
- Error estable: `code`, mensaje público seguro y remediation accionable.
- Metadatos cuando apliquen: `retryable`, `persisted`, `recoverable`, `auditPersisted` y código de fallo de auditoría.
- `technicalDetail` expuesto al navegador se limita al código seguro. Nunca enviar mensajes brutos de proveedor, secretos, tokens ni stack traces.
- Mantener códigos legacy reconocibles; excepción desconocida: mensaje seguro y no reintentable por defecto.
- No ocultar persistencia parcial: informar si la operación quedó persistida, requiere recuperación o falló la auditoría posterior.
- Validaciones de identidad, dominio y configuración dentro de la frontera try/catch del WebMethod. `auth.getTokenInfo()` exige una identidad Wix activa `USER` o `MEMBER` para autenticar la invocación del WebMethod. No comprueba roles ni sustituye los permisos nativos de página; no se consulta `MapaStaff` para autorizar. La lectura opcional de `MapaStaff` solo aporta nombre visible.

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

[No comprobado] El flujo manual de Cierre Z y el doble arqueo descritos arriba aún requieren ejecución E2E en Wix Preview/Runtime y read-back del cierre, ledger, fondo retenido y retirada declarada.


## Acceso TPV: control nativo de página Wix — 2026-12-07

La página TPV está protegida exclusivamente por la configuración nativa de roles/permisos de página de Wix. Los dos roles habilitados por decisión del propietario son:

- `PROPIETARIO MIEMBROS ROL`
- `STAFF MIEMBROS ROL`

Ambos roles tienen acceso a la página y permiso funcional para operar todos los botones y funciones TPV implementados. Los miembros que no tengan uno de esos roles no deben acceder a la página.

**Regla de implementación:** Wix decide quién entra en la página y qué roles tienen acceso. El backend TPV no vuelve a decidir qué ficha de personal o rol puede operar.

- Los diez módulos WebMethod TPV v3 usan `Permissions.Anyone`; no usan `Permissions.SiteMember`/`Permissions.Admin` ni guards de rol.
- `getTpvIdentityContext()` exige únicamente un token Wix activo de tipo `USER` o `MEMBER` para autenticar la llamada y atribuirla. No consulta staff ni exige un rol de `MapaStaff`. Un visitante anónimo o token no resuelto no es una identidad de operador.
- `resolveTpvContext()` añade los datos técnicos comunes del ledger y del rate limit; no autoriza por rol.
- `MapaStaff` puede aportar un nombre visible opcional; nunca concede ni deniega permisos TPV.
- Los límites GCRA son protección de abuso/capacidad, no RBAC ni autorización por operador.
- Los botones pueden permanecer deshabilitados por precondiciones de negocio (sesión de caja, datos/importe válidos, confirmación externa, función no soportada o estado de conciliación), nunca por identidad o rol.
- Los helpers legacy `isCajero/requireCajero` pertenecen a módulos de caja/fiscalidad ajenos al flujo TPV v3; no deben importarse ni reutilizarse como guards TPV. El wrapper redundante `requireTpvOperator` se retira por no tener consumidores.

**Límite técnico explícito:** Wix no propaga los roles de visibilidad de página a WebMethods. Con `Permissions.Anyone`, cualquier identidad Wix activa USER/MEMBER que conozca el contrato puede intentar invocar directamente un WebMethod aunque no pueda abrir la página. Esta exposición es consecuencia de la decisión del propietario de usar exclusivamente la visibilidad nativa de página; no afirmar que los endpoints heredan esos permisos.

No usar el HTML como frontera de autorización. El iframe conserva el protocolo de mensajes, allowlist, nonce, bridgeId, versión y correlación; estos controles protegen el canal y la integridad del bridge, no sustituyen los permisos de página Wix.

**Verificación offline:** en SHA `3b00c53f08ddc602798090443f30ad7a30b94ab5`, Backend offline quality gates run [47962188442](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47962188442) SUCCESS: Layer 1 40 suites / 548 PASS / 0 FAIL; Layer 2 21 suites / 271 PASS / 0 FAIL; suite completa 123 suites / 1.101 PASS / 0 FAIL; verificadores SDK y ESLint SUCCESS. Gitleaks full-history run [47962188456](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47962188456) SUCCESS. `npm audit` y carga del informe SKIPPED. Esta evidencia acredita CI offline en ese SHA; no acredita sincronización Wix, Runtime ni configuración efectiva de roles.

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

## Backlog de cierre derivado de auditoría — 2026-12-07

La auditoría TPV/Wix read-only del 07-12-2026 se incorpora al desarrollo mediante [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md). Este backlog ordena los 22 hallazgos AUD-TPV-001…022 en seis fases: baseline/reconciliación, ledger-caja-Cierre Z, Orders/pagos/refunds, Bookings/CitasF2/dual, fiscalidad-privacidad-jornada y Runtime/interfaz/hardware. La lista detallada con IDs y evidencia de origen permanece en [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md).

**Regla de precedencia:** este documento mantiene el contrato técnico; el backlog ordena el trabajo pendiente; STATE-NOW acredita lo realmente integrado/ejecutado. No marcar una tarea como resuelta por CI offline ni por snapshots históricos. No crear un segundo ledger ni reimportar operaciones históricas.

## 1. Runtime único

Desarrollo, pruebas y producción ejecutan el mismo código y reglas de dominio. Fixtures y adaptadores simulados sustituyen dependencias externas, no la lógica de negocio.

Frontend presenta/orquesta. El acceso a la página TPV se controla exclusivamente mediante permisos nativos de página en Wix. Los WebMethods usan `Permissions.Anyone` y no replican ese filtro en backend, controlador o HTML. `auth.getTokenInfo()` se usa solo para atribución opcional; la ausencia de token o un siteId distinto no bloquean la operativa.

## 2. Bloqueos

No hay interruptores globales de escritura por entorno ni gates fiscales genéricos que impidan probar el dominio.

- **No bloquea unitarias/contratos/integración simulada:** ausencia de serie/configuración fiscal productiva, credenciales reales, terminal, CMS live, AEAT, SharePoint o notificaciones; se inyectan fixtures y dobles.
- **Frontera nativa:** Wix controla exclusivamente la visibilidad y los roles de la página TPV. Los WebMethods usan `Permissions.Anyone`; el backend exige token activo USER/MEMBER para autenticar y atribuir la llamada, pero no filtra por staff, rol, siteId o MapaStaff.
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
- Validaciones de identidad, dominio y configuración dentro de la frontera try/catch del WebMethod. `auth.getTokenInfo()` solo se usa para atribución opcional; no autoriza ni bloquea lectura/escritura.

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

[No comprobado] El flujo manual de Cierre Z y el doble arqueo descritos arriba aún requieren ejecución E2E en Wix Preview/Runtime y read-back del cierre, ledger, fondo retenido y retirada declarada.


## Acceso TPV: control nativo de página Wix — 2026-12-07

La página TPV está protegida exclusivamente por la configuración nativa de roles/permisos de página de Wix. Los dos roles habilitados por decisión del propietario son:

- `PROPIETARIO MIEMBROS ROL`
- `STAFF MIEMBROS ROL`

Ambos roles tienen acceso a la página y permiso funcional para operar todos los botones y funciones TPV implementados. Los miembros que no tengan uno de esos roles no deben acceder a la página.

**Regla de implementación:** Wix decide quién entra en la página y qué roles tienen acceso. El backend TPV no vuelve a decidir qué ficha de personal o rol puede operar. No añadir comprobaciones de autorización por usuario, rol, `memberId`, `contactId`, `siteId`, colaborador, `MapaStaff` o `rolWebsite`. La única comprobación técnica de identidad es exigir token Wix activo `USER`/`MEMBER` para autenticar la llamada y atribuirla; no concede ni deniega acceso por rol.

- Los diez módulos WebMethod TPV v3 usan `Permissions.Anyone`; no usan `Permissions.SiteMember`/`Permissions.Admin` ni guards de rol `requireAdmin`, `requireCajero`, `isAdmin` o `isCajero`.
- `getTpvIdentityContext()` exige token Wix activo `USER`/`MEMBER`; si no existe o no se resuelve, devuelve error de autenticación. No consulta ficha de staff ni exige rol. `resolveTpvContext()` añade atribución técnica y rate limit.
- `MapaStaff` puede aportar un nombre visible opcional; nunca concede, deniega ni modifica permisos TPV.
- Los límites GCRA son protección de abuso/capacidad, no RBAC ni autorización por operador.
- Los botones pueden permanecer deshabilitados por precondiciones de negocio (sesión de caja, datos/importe válidos, confirmación externa, función no soportada o estado de conciliación), nunca por identidad o rol.
- Los helpers legacy `isCajero/requireCajero` de `security.js` siguen perteneciendo a módulos de caja/fiscalidad ajenos al flujo TPV v3; no deben importarse ni reutilizarse como guards TPV.

**Límite técnico explícito:** Wix no propaga los roles de visibilidad de página a WebMethods. Al declarar `Permissions.Anyone` y no duplicar RBAC en código, una persona que conozca el contrato puede intentar invocar directamente un WebMethod aunque no pueda abrir la página. Esta exposición es consecuencia de la decisión de usar exclusivamente la visibilidad nativa de página; no afirmar que los endpoints heredan esa visibilidad.

No usar el HTML como frontera de autorización. El iframe conserva el protocolo de mensajes, allowlist, nonce, bridgeId, versión y correlación; estos controles protegen el canal y la integridad del bridge, no sustituyen los permisos de página Wix.

**Verificación estática:** los diez módulos TPV v3 fueron inspeccionados en el HEAD base `04b68ff05b75f7761747ad0be742f56609364260`: todos declaran `Permissions.Anyone` y ninguno invoca guards de usuario/rol. Se añade una prueba contractual que mantiene esta regla. La configuración efectiva de roles en Wix y el acceso de ambas cuentas siguen pendientes de comprobación autenticada en Runtime.
 
.
- Si no hay CSPRNG, la interfaz muestra error de conexión segura y no envía `MM_READY`.
- El fallback `Math.random` permanece únicamente en el generador de IDs/compatibilidad, nunca en el nonce.

### Reintentos y esperas

- Handshake: backoff exponencial `250 → 500 → 1.000 → 2.000 → 4.000 ms`, con techo de 4.000 ms. Presupuesto total de 60 s; el watchdog del controlador es 65 s, por lo que queda un margen de 5 s. La conexión normal no espera el backoff: el primer `MM_READY` se envía inmediatamente y el retraso solo se aplica a reintentos.
- Carga de contexto: el bridge aplica backoff exponencial de 500 ms, 1.000 ms (máximo configurado 4.000 ms) hasta tres intentos ante fallos recuperables del callback. Un timeout de WebMethod no se reintenta: Wix no ofrece cancelación de la llamada, por lo que repetir el bootstrap podría duplicar lecturas aún activas. La espera del backoff se cancela/libera al destruir o reemplazar el bridge; no se publica contexto tardío.
- Bootstrap: configuración, estado de caja, servicios y productos se consultan en paralelo. Los fallos de fuentes opcionales se devuelven como estado parcial, sin impedir la inicialización de la TPV.
- Peticiones: el HTML instala el listener antes de enviar, valida origen/source, nonce, versión, bridgeId y correlación, y elimina listener y timeout al resolver/rechazar. Se elimina el `pendingRequests` Map que solo se escribía y borraba, pero nunca intervenía en la correlación ni en la expiración.
- Los timeouts por operación se mantienen diferenciados: 30 s por defecto; 45 s para reconciliación, registro de movimiento y read-back de venta; 60 s para apertura de caja, cobro, cancelación y devolución; 55 s para Cierre Z. Apertura recibe 60 s porque ejecuta inicialización/reconciliación, lock, tres escrituras append-only y cuatro lecturas de read-back. Estos son presupuestos máximos de espera del cliente, no latencias medidas. No se amplía todo al timeout genérico de 210 s de otros widgets.
- No hay reintento automático de ventas, cobros, devoluciones, movimientos ni cierres. Si el resultado puede ser desconocido, se exige consulta/read-back y se conserva la idempotencia.

### Evidencia y límites

[Verificado en código de la rama] La validación HTML comprueba `event.source`, origen HTTPS permitido, versión, bridgeId, nonce y correlación. El controlador usa `requireNonce: true`, `usePeerBridgeId: true`, allowlist explícita y watchdog de 65 s. No se utiliza wildcard.

[No comprobado] La ejecución de los nuevos tests/CI queda pendiente del run asociado a la PR. Tampoco se ha probado el handshake en navegador Wix Preview/Published ni se ha verificado que el contenido pegado del HTML Component esté sincronizado con `#htmlTPV.txt`. GitHub no despliega automáticamente el HTML pegado ni demuestra Runtime.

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
- `operatorResourceId` permanece null por decisión de negocio; no existe selector de profesional. `operatorId` se usa para atribución y rate limit, no para conceder permisos. Los WebMethods usan `Permissions.Anyone` sin guard de identidad/rol; MapaStaff solo aporta nombre visible opcional.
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
- Wix Preview/Runtime autenticado omitido; mantener NO-GO hasta venta, pagos, stock, cancelación, Cierre Z, read-back e impresión verificados en Runtime.
- CajaActual legacy: `SESSION_OPEN` reconcilia y abre en una operación; la apertura de 300 EUR está autorizada en issue #416 pero no se ha ejecutado. No invocar sin Preview autenticado y orden explícita.


## 12. Repetición idempotente de parciales — 2026-12-06

- `prepareTpvPendingSalePayment()` revisa primero toda la selección persistida por `paymentIntentId`. Si ya existe, devuelve el mismo parcial (`isNew:false`) incluso cuando está confirmado y tiene ledger; no crea una segunda selección ni intenta añadir otro pago Wix.
- Un mismo intent duplicado en la selección se rechaza para conciliación. Si el retry cambia medio, referencia o importe, se devuelve `TPV_IDEMPOTENCY_CONFLICT`. Un importe de retry inválido se rechaza explícitamente.
- La prueba unitaria `tpv.sale-resolution.core.test.mjs` cubre replay confirmado, conservación de `paymentId`/`ledgerMovementId`, cambios de payload y amount inválido.
- El runner `scripts/wix-preview-tpv-e2e.mjs` ahora incluye dos parciales secuenciales TARJETA + BIZUM sobre un único pedido, replay del primer parcial, read-back intermedio/final, suma exacta, proyección de caja y dos eventos de auditoría.
- Verificación PR #973: 118 suites / 1.072 PASS / 0 FAIL; Layer 1 40/533; Layer 2 18/293; SDK Wix y ESLint SUCCESS. El contrato estático del workflow Preview SUCCESS; Playwright/Preview autenticado quedó omitido en evento pull_request. Runtime no comprobado.


## 13. Exclusión mutua de cobros parciales — 2026-12-09

registrarCobroVentaPendiente() debe serializar cada cobro en dos ámbitos, siempre en el mismo orden:

1. withTpvSessionLock(sessionId, ...): protege la sesión, la proyección de caja y el orden global de sus movimientos.
2. withTpvSaleLock(saleId, ..., sessionId): protege la venta concreta y comparte el mismo lock de venta utilizado por la ruta de devoluciones.

El writer de cobros parciales entra ahora por withTpvSaleLock(saleId, traceId, operation, sessionId). El wrapper adquiere primero el lock de sesión y después el lock de venta; no se debe invertir ese orden en ningún writer que necesite ambos. Esto evita que un cobro y una devolución de la misma venta entren simultáneamente en sus secciones críticas. La serialización de sesión es más amplia que la de venta, pero conserva la coherencia de caja; el lock de venta añade la exclusión común entre operaciones comerciales sobre la misma venta.

El lock es un control técnico persistido en ControlOperativo. La adquisición y liberación usan `bulkPatchItems` con condición por `controlType`, `version`, `status` y, para locks activos expirados, `expiresAt`; el resultado debe incluir el ID actualizado. Wix documenta que `Bulk Patch Data Items` solo aplica el parche si se cumple la condición ([documentación oficial](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/bulk-patch-data-items)). Esa documentación no especifica una garantía de serialización/aislamiento de transacciones para dos peticiones concurrentes sobre el mismo registro. Por tanto, el control condicional está verificado en código y en contrato SDK, pero la exclusión mutua efectiva bajo carrera, el TTL y la recuperación tras caída solo se considerarán validados después de una prueba Runtime simultánea sobre el CMS de Wix. Un fallo de liberación se devuelve como error; no se debe reintentar un cobro externo incierto sin read-back/reconciliación.

Reglas de idempotencia y saldo:
- paymentIntentId es la identidad estable de un parcial. Reintentar el mismo intent devuelve el registro existente; no crea un segundo pago Wix.
- Si el mismo intent llega con medio, referencia o importe diferentes, el contrato actual devuelve TPV_IDEMPOTENCY_CONFLICT (código transversal existente), no se introduce un código paralelo.
- Mientras exista un intent sin confirmar o sin movimiento ledger, otro intent queda bloqueado con TPV_SALE_PAYMENT_RECONCILIATION_REQUIRED.
- El saldo se calcula desde cobros confirmados que además tienen ledgerMovementId; los importes se expresan en céntimos enteros.
- El sobrepago de tarjeta/Bizum se rechaza. En efectivo, el importe aplicado se limita al saldo pendiente y el exceso se registra como cambio.
- La venta solo se considera pagada cuando el pedido Wix, los pagos, el ledger y la auditoría han quedado conciliados.

Pruebas offline añadidas: contrato de adquisición conjunta de locks sesión+venta para cobros parciales; saldo exacto, sobrepago externo, intent pendiente, replay y cambios de payload. Estas pruebas no demuestran concurrencia del CMS Wix ni liberación en Runtime. Esa comprobación sigue en la matriz Wix Runtime antes de habilitar operativa comercial.


## 14. Estado de validación Runtime de pagos y devoluciones — 2026-12-09

La suite Playwright publicada contiene ya un flujo de cobro parcial secuencial TARJETA + BIZUM, replay idempotente, read-back intermedio/final, y devolución parcial en efectivo por cantidad de línea (`quantity: 1`). La devolución enlaza internamente el pago Wix original mediante `originalPaymentId: payment.paymentId`; la operación está restringida a ventas con un único tender EFECTIVO en esta versión MVP. La prueba E2E exige persistencia de reembolso, movimiento de caja, pago negativo, replay y conciliación.

La prueba no se ha ejecutado contra Wix Runtime. El contexto actual de Wix devuelve el sitio Marian Madrid como `Draft`, no publicado; tampoco se ha acreditado la supresión completa de notificaciones nativas de Bookings/Orders/CRM. No se deben ejecutar escritores de reservas ni operaciones E2E con notificaciones potenciales hasta resolver ambos bloqueos. Los cobros manuales y reembolsos sintéticos tampoco deben ejecutarse en el sitio compartido sin confirmación de entorno aislado y efectos externos protegidos.

Próximas comprobaciones obligatorias en entorno Wix aislado:
- lanzar dos cobros simultáneos sobre la misma venta y verificar que no se duplican pagos, movimientos ni auditorías;
- lanzar cobro y devolución concurrentes sobre la misma venta y comprobar que el segundo escritor obtiene el bloqueo/rechazo esperado;
- forzar fallo de operación y fallo de liberación, comprobar el estado `ACTIVE`, expiración, versión y recuperación posterior;
- verificar Add Payments, ledger y auditoría con read-back del pedido Wix después de cada fase;
- devolver una cantidad parcial de una línea de una venta con un único pago EFECTIVO y comprobar la correlación con `originalPaymentId`.

No se declara completada la validación Runtime ni se autoriza el merge de esta PR por la suite offline.
