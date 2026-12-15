# Auditoría de alineación: especificaciones TPV frente al código

> **SNAPSHOT HISTÓRICO — no describe el HEAD actual.** El SHA, estado de PR #884 y contrato de acceso reflejan el corte del 2026-12-02. Para acceso TPV prevalecen las reglas vigentes de [PROJECT-CANON](../PROJECT-CANON.md), [TPV-UNIFIED-FLOW](../TPV-UNIFIED-FLOW.md) y [STATE-NOW](../STATE-NOW.md); la implementación en revisión PR #1397 aplica `Permissions.Anyone` como transporte, guard Staff por `wixUserId`/`memberId` y guard gerencial donde corresponde. Conservar este documento como evidencia de la auditoría de aquella fecha.

**Proyecto:** Marian Madrid — TPV personalizada  
**Fecha de corte:** 2026-12-02  
**Rama base revisada:** `main`  
**HEAD de referencia original:** `22beb203c4c024a3d954bfeda7d2ef082a71c7c9`  
**Main reconciliado al actualizar esta auditoría:** `17e83569e78b33df3662b99826758be056ca7369` (PR #884 propone normalización de roles y alineación documental; pendiente de merge).  
**Especificación de referencia:** `ESPECIFICACIÓN TÉCNICA TPV.md` (blob `d681816b66ef617689e224d040cff964bfa14d48`)

## 1. Objetivo y reglas de evidencia

Este documento contrasta los requisitos de la especificación con la implementación que existe en el repositorio. No convierte la presencia de una función, pantalla o test contractual en prueba de funcionamiento real.

Estados:
- **IMPLEMENTADO-CÓDIGO:** existe implementación identificada en el código consultado.
- **PARCIAL:** existe una parte del requisito, pero falta cobertura, persistencia, integración o recuperación.
- **PENDIENTE:** no existe implementación suficiente o la función está explícitamente fuera de alcance.
- **RUNTIME-PENDIENTE:** el código puede existir, pero falta demostrarlo en Wix Preview autenticado y con datos aislados.
- **NO-VERIFICADO:** depende de configuración Wix/CMS/Apps no acreditada en el repositorio.

Evidencia:
- **[Verificado en código]** lectura de archivos de la rama indicada.
- **[CI offline]** solo resultados de workflows CI identificados; no demuestra Runtime.
- **[Runtime]** únicamente se marcará cuando exista ejecución autenticada observada y evidencia de read-back.
- **[No comprobado]** no se dispone de prueba suficiente.

## 2. Cambios posteriores a la especificación que deben prevalecer

La especificación declara alineación con `4aaf317` y `4993c36`; esa declaración no refleja los cambios integrados después. En el corte actual deben incorporarse estas modificaciones:

| Cambio | Estado / alcance |
|---|---|
| PR #874 — autorización de TPV | Integrada en main. `USER` conserva el comportamiento ADMIN histórico; `MEMBER` resuelve identidad mediante `MapaStaff`, vínculo `memberId`, registro único, `resourceId` GUID y rol canónico ADMIN/GESTION/ESTILISTA. La asociación real de personal sigue requiriendo comprobación del CMS/Runtime. |
| PR #875–#877 — sincronización central del widget | Integradas. `callRaw`, `STATE_SYNCHRONIZED_OPERATIONS`, `stateSyncQueue` y `executeSynchronizedCall()` leen `CASHIER_STATE` antes y después de operaciones sincronizadas. Si falla la lectura previa no se envía la escritura; si falla la lectura posterior se devuelve resultado incierto y se conserva la clave idempotente. |
| PR #878 — contratos CMS | Integrada. Defaults tipados de `CajaActual`, validación de locks, `fiscalPeriod` en movimientos y `createdAt`/`subtotalNetoMinor` en transacciones. `operatorResourceId` es opcional para el operador USER ADMIN sin recurso Bookings. |
| PR #880 — read-back SESSION_OPEN | Integrada. Tras apertura se releen sesión, movimiento, auditoría y snapshot canónico; falta cualquiera de ellos y se devuelve `TPV_SESSION_OPEN_READBACK_INCOMPLETE`, `outcomeUnknown` y `requiresReconciliation`. |
| Documentación de autorización | La afirmación histórica de que Bookings DISCONNECTED bloquea por sí solo SESSION_OPEN es incorrecta. USER ADMIN puede operar sin recurso Bookings; MEMBER requiere asociación válida en MapaStaff. |

## 3. Checklist de alineación por dominio

### 3.1 Arquitectura y transporte

- [x] Widget HTML separado del controlador y backend. **IMPLEMENTADO-CÓDIGO**.
- [x] Controlador público enruta mensajes a WebMethods. **IMPLEMENTADO-CÓDIGO**.
- [x] Protocolo con versión, correlación, bridgeId, nonce, límites y timeouts. **IMPLEMENTADO-CÓDIGO**.
- [x] Allowlist de tipos de mensaje y separación de lecturas/escrituras. **IMPLEMENTADO-CÓDIGO**.
- [ ] Verificar el origen real y el handshake en el HTML Component del Preview autenticado. **RUNTIME-PENDIENTE**.
- [ ] Verificar recuperación tras timeout, recarga y pérdida de conexión del iframe. **RUNTIME-PENDIENTE**.

### 3.2 Identidad, autorización y perfiles

- [x] Guard de autorización en backend; la UI no es autoridad. **IMPLEMENTADO-CÓDIGO**.
- [x] Resolver colaboradores Wix USER con comportamiento ADMIN histórico. **IMPLEMENTADO-CÓDIGO**.
- [x] Resolver miembros MEMBER mediante MapaStaff y validar unicidad/rol/resourceId. **IMPLEMENTADO-CÓDIGO**.
- [ ] Confirmar en CMS los registros reales de MapaStaff y la asociación de Marian, Alba y Andrea. **NO-VERIFICADO / RUNTIME-PENDIENTE**.
- [x] Acceso funcional completo e idéntico para los tres roles asignados: `ROL ADMIN` (`ADMIN`), `ROL GESTION` (`GESTION`) y `ROL ESTILISTA` (`ESTILISTA`). **IMPLEMENTADO-CÓDIGO**: `getMyCajeroContext()` acepta los tres valores canónicos; todos los WebMethods TPV revisados usan el contexto común y no aplican una matriz de capacidades por rol.
- [x] No existe perfil `AUDITOR` independiente en el alcance aprobado. Las funciones de consulta, auditoría y exportación TPV también forman parte del acceso común de los tres roles.
- [ ] Verificar en Runtime autenticado que un miembro de cada uno de los tres roles puede ejecutar todas las operaciones TPV. **RUNTIME-PENDIENTE**.
- [x] Rate limiting distribuido GCRA en las cinco escrituras financieras críticas (SESSION_OPEN, SALE_REGISTER, CASH_MOVEMENT, TICKET_Z y REFUND), por operador autenticado, 20 solicitudes/5 segundos. **IMPLEMENTADO-CÓDIGO — PR #882**.
- [x] Rate limiting distribuido GCRA en lecturas, catálogo, consultas, permisos, auditoría y exportaciones TPV, por operador autenticado, 60 solicitudes/5 segundos. **IMPLEMENTADO-CÓDIGO — PR #883**. El presupuesto absorbe las lecturas CASHIER_STATE previas/posteriores de la sincronización central.
- [ ] Verificar configuración de permisos CMS y MFA/sesión Wix. **NO-VERIFICADO**.

### 3.3 Caja y sesión

- [x] Singleton de caja e inicialización protegida por lock. **IMPLEMENTADO-CÓDIGO**.
- [x] Apertura con sesión, movimiento físico y auditoría. **IMPLEMENTADO-CÓDIGO**.
- [x] Read-back de sesión, movimiento, auditoría y proyección canónica tras SESSION_OPEN. **IMPLEMENTADO-CÓDIGO — PR #880**.
- [ ] Ejecutar apertura autenticada en Preview aislado y comprobar cuatro lecturas. **RUNTIME-PENDIENTE**.
- [ ] Probar doble apertura, concurrencia, timeout y fallo parcial en Runtime. **RUNTIME-PENDIENTE**.
- [ ] Persistir histórico independiente de sesiones si es requisito. **PENDIENTE**: CajaActual es proyección singleton.

### 3.4 Ventas y pagos

- [x] Validación de borrador, catálogo nativo y preparación de líneas en backend. **IMPLEMENTADO-CÓDIGO**.
- [x] Persistencia de intención comercial y estado PENDING_PAYMENT/CONFIRMADA. **IMPLEMENTADO-CÓDIGO**.
- [x] Idempotencia y lectura de estado de venta. **IMPLEMENTADO-CÓDIGO**.
- [x] Sincronización de estado de caja antes/después de operaciones sincronizadas del widget. **IMPLEMENTADO-CÓDIGO — PR #875–#877**.
- [ ] Verificar pedido Wix, pago offline, TransaccionesTPV y MovimientosCaja en una venta E2E autenticada. **RUNTIME-PENDIENTE**.
- [ ] Split tender/pago mixto. **PENDIENTE**: contrato V1 lo rechaza explícitamente.
- [ ] Cobro real integrado con tarjeta/Bizum/PSP. **PENDIENTE**: el registro de referencia externa no equivale a ejecutar el cobro.
- [ ] Bonos, tarjetas regalo y otros medios. **PENDIENTE** salvo que se excluyan formalmente del alcance.

### 3.5 Movimientos, Ticket X y Cierre Z

- [x] Entradas, salidas y retiradas de efectivo con ledger. **IMPLEMENTADO-CÓDIGO**.
- [x] Ticket X como lectura no destructiva. **IMPLEMENTADO-CÓDIGO**.
- [x] Cierre Z con conteo, diferencia y bloqueo de pendientes. **IMPLEMENTADO-CÓDIGO**.
- [ ] Histórico persistido e independiente de Ticket X. **PENDIENTE**.
- [ ] Verificar read-back y reconstrucción del cierre Z desde el ledger en Runtime. **RUNTIME-PENDIENTE**.
- [ ] Conciliación de caja persistida y exportación documental de cierre. **PARCIAL/PENDIENTE**.
- [ ] Multi-caja y multi-terminal real. **PENDIENTE**: CajaActual es singleton CAJA_PRINCIPAL; terminalId es etiqueta.

### 3.6 Devoluciones

- [x] Opciones y cálculo de devolución. **IMPLEMENTADO-CÓDIGO**.
- [x] Validación de venta original, estado y límites de devolución. **IMPLEMENTADO-CÓDIGO**.
- [x] Flujo de devolución manual en efectivo y controles de idempotencia/read-back. **IMPLEMENTADO-CÓDIGO**.
- [ ] Ejecutar devolución real de prueba aislada y conciliar pedido, pago, movimiento y auditoría. **RUNTIME-PENDIENTE**.
- [ ] Devolución integrada a PSP/tarjeta/Bizum. **PENDIENTE**.
- [ ] Documento rectificativo y ledger fiscal asociado. **PENDIENTE**.
- [ ] Resolver las tres compensaciones históricas pendientes documentadas en STATE-NOW sin borrarlas ni marcarlas completadas por suposición. **PENDIENTE**.

### 3.7 Fiscalidad, facturación y contabilidad

- [x] Cálculo de base, impuestos y desglose de líneas en preparación de venta. **IMPLEMENTADO-CÓDIGO**.
- [x] Persistencia de importes monetarios en céntimos en campos de contrato. **IMPLEMENTADO-CÓDIGO**.
- [ ] Ledger fiscal alimentado por ventas y devoluciones. **PENDIENTE**.
- [ ] Factura simplificada, factura completa y rectificativa desde TPV. **PENDIENTE**.
- [ ] Integración de Wix Invoices en el flujo de venta. **PENDIENTE**.
- [ ] Conciliación contable persistida y reconstruible. **PENDIENTE**.
- [ ] Integración Veri*Factu y validación normativa. **PENDIENTE**.
- [ ] No considerar Cierre Z como cierre fiscal: el contrato devuelve `fiscalLedgerWritten: false`.

### 3.8 Catálogo, CRM, reservas e inventario

- [x] Catálogo de servicios, staff, clientes y reservas en lectura mediante adaptadores nativos. **IMPLEMENTADO-CÓDIGO**.
- [x] Productos y variantes desde Wix Stores V3. **IMPLEMENTADO-CÓDIGO**.
- [ ] Crear reserva Bookings desde una venta de servicio. **PENDIENTE**: no hay selección de slot/consentimiento en este flujo.
- [ ] Verificar stock antes y después de venta de producto. **PARCIAL/RUNTIME-PENDIENTE**.
- [ ] Conciliar devolución de producto con ajuste de inventario. **PENDIENTE**.

### 3.9 Impresión y hardware

- [x] Vista de impresión local del navegador y reimpresión local limitada. **IMPLEMENTADO-CÓDIGO**.
- [ ] Mensaje/API backend PRINT_RECEIPT. **PENDIENTE**.
- [ ] Impresora térmica integrada, cajón, datáfono y lector de códigos. **PENDIENTE**.
- [ ] Prueba con hardware final en el puesto de caja. **RUNTIME-PENDIENTE**.

### 3.10 Seguridad, recuperación y auditoría

- [x] Backend como autoridad económica y guards de WebMethods. **IMPLEMENTADO-CÓDIGO**.
- [x] Idempotencia, locks, ledger append-only y auditoría de escrituras. **IMPLEMENTADO-CÓDIGO**.
- [x] Apertura con read-back completo. **IMPLEMENTADO-CÓDIGO**.
- [x] Operaciones sincronizadas del widget con refresco previo/posterior. **IMPLEMENTADO-CÓDIGO**.
- [x] Rate limiting GCRA en cinco escritores financieros. **IMPLEMENTADO-CÓDIGO — PR #882**.
- [x] Rate limiting en lecturas, catálogo, consultas, permisos, auditoría y exportaciones TPV. **IMPLEMENTADO-CÓDIGO — PR #883**.
- [ ] CSRF explícito, si la evaluación de amenazas del transporte Wix lo exige. **PENDIENTE DE DISEÑO**; no introducir un token improvisado sin definir origen, amenaza y contrato.
- [ ] Recuperación automática/cola de operaciones inciertas. **PARCIAL**: hay estados de conciliación, pero no queda acreditada una cola de reintentos completa.
- [ ] Probar liberación de locks y recuperación ante fallos reales. **RUNTIME-PENDIENTE**.
- [ ] Confirmar permisos CMS y políticas append-only del sitio. **NO-VERIFICADO**.

## 4. Bloqueos conocidos que no deben ocultarse

1. **Runtime autenticado no ejecutado.** Los tests offline no prueban la operación real en Wix.
2. **Configuración de personal.** Los registros reales de MapaStaff/Bookings requieren comprobación.
3. **Compensaciones históricas.** Permanecen tres operaciones PENDING_RECOVERY; no deben reintentarse, eliminarse ni cerrarse sin reconciliación específica.
4. **Fiscalidad.** No existe ledger fiscal TPV, emisión fiscal ni Veri*Factu.
5. **Pagos.** No existe split tender ni cobro integrado por PSP.
6. **Hardware e impresión térmica.** No están integrados.
7. **Inventario y reservas.** La actualización/conciliación de stock y la creación de reservas desde venta no están cerradas.

## 5. Secuencia de bloques de alineación

Cada bloque se cierra únicamente con cambios revisados, tests ejecutados y evidencia asociada. No se marcará un bloque como cumplido por crear esta lista.

| Orden | Bloque | Criterio de cierre | Estado inicial |
|---|---|---|---|
| 0 | Documentación y matriz de aceptación | Esta auditoría versionada y referencias a cambios posteriores | En curso |
| 1 | Seguridad de operadores | Identidad backend, roles canónicos, acceso funcional común y rate limiting; Runtime autenticado con los tres roles | Código implementado; Runtime pendiente |
| 2 | Caja Runtime | Apertura, movimientos, X/Z y read-back E2E en Preview aislado | Pendiente |
| 3 | Ventas Runtime | Pedido/pago/ledger/read-back/conciliación | Pendiente |
| 4 | Devoluciones Runtime | Devolución y compensación completas, sin estados huérfanos | Pendiente |
| 5 | Inventario y reservas | Integraciones nativas verificadas | Pendiente |
| 6 | Fiscalidad y facturación | Ledger, facturas, rectificativas y Veri*Factu | Pendiente |
| 7 | Hardware y operación | Impresión térmica, periféricos y aceptación en puesto | Pendiente |

## 6. Criterio de release

La TPV solo puede declararse **GO** cuando:
- Los bloques obligatorios para el alcance comercial estén cerrados.
- Todas las operaciones de escritura tengan idempotencia, autorización backend, trazabilidad y recuperación de resultado incierto.
- Ventas, pedidos, pagos, movimientos y devoluciones se concilien sin registros huérfanos.
- El Cierre Z sea reconstruible desde el ledger y los informes coincidan con caja/contabilidad.
- La fiscalidad y facturación aplicables estén implementadas y validadas por normativa vigente.
- Las pruebas E2E autenticadas se ejecuten en entorno aislado con read-back real.
- Hardware y configuración de personal estén aceptados en el puesto de trabajo.

**Estado al corte:** **NO-GO**. Esta auditoría es documental y de código; no acredita Runtime ni autoriza escrituras en el sitio publicado.

## 7. Evidencia CI conocida (no equivale a Runtime)

- PR #880: 36 suites Layer 1 / 470 PASS / 0 FAIL; 17 suites Layer 2 / 277 PASS / 0 FAIL; suite completa 104 suites / 951 PASS / 0 FAIL en el HEAD de PR. ESLint, SDK checks, npm audit, static contract y Gitleaks indicados como SUCCESS.
- Los pasos de Runtime autenticado fueron SKIPPED por ausencia de credenciales de navegador/entorno Preview en aquella ejecución.
- No se ha observado aquí una nueva ejecución CI sobre el SHA squash post-merge ni una ejecución Runtime autenticada.

## 8. Historial

- 2026-12-02: primera auditoría de alineación basada en `main` `22beb203c4c024a3d954bfeda7d2ef082a71c7c9`.
- 2026-12-02: PR #882 integrada (`0b0d40cc2af439a89bca11e086bad2630cad1212`): limitador GCRA distribuido por operador para cinco escrituras financieras.
- 2026-12-02: PR #883 integrada (`57ed08fecb2126783cc1a78d5d8a8de0ec74579f`): limitador GCRA de lectura para estado de caja, ventas, movimientos, Ticket X, catálogo, CRM, reservas, devoluciones, permisos, auditoría, configuración y exportaciones. `TPV_WRITE=20/5s`; `TPV_READ=60/5s`.
- CI PR #883: Layer 1 37 suites / 473 PASS / 0 FAIL; Layer 2 17 / 277 / 0; suite completa 105 / 954 / 0. SDK checks, ESLint, contrato estático TPV y Gitleaks SUCCESS. Runtime autenticado sigue pendiente.


---

## 9. Alineación de acceso TPV por rol — decisión funcional 2026-12-02

**Decisión del propietario del proyecto:** todo miembro con uno de los tres roles asignados tiene acceso a todas las funciones del TPV, sin diferencias de capacidades entre roles.

| Nombre funcional del rol | Valor canónico de `MapaStaff.rolWebsite` / `ROL_WEBSITE` | Acceso TPV |
|---|---|---|
| Nombre funcional | Valores aceptados por el resolver TPV | Evidencia CMS read-only |
|---|---|---|
| `ROL ADMIN` | `ADMIN`, `ROL ADMIN`, `ADMIN ROL` | CMS actual contiene `ADMIN ROL` |
| `ROL GESTION` | `GESTION`, `ROL GESTION`, `GESTION ROL` | No hay miembro STAFF con este rol asignado en la consulta actual |
| `ROL ESTILISTA` | `ESTILISTA`, `ROL ESTILISTA`, `ESTILISTA ROL` | CMS actual contiene `ESTILISTA ROL` |

La consulta read-only a `MapaStaff` devolvió 5 items: 3 registros `STAFF`, 1 `GESTORIA` y 1 `TERCERO`. Los registros STAFF actuales usan `ADMIN ROL` y `ESTILISTA ROL`; el código anterior solo aceptaba `ADMIN`, `GESTION` y `ESTILISTA`, por lo que denegaba los dos valores realmente asignados. Se corrigió `getMyCajeroContext()` con normalización explícita de los tres nombres funcionales y sus variantes históricas de CMS. No se modificó ningún registro CMS.

### Evidencia de código revisada

- `src/backend/internalConfig.js`: `ROL_WEBSITE.ADMIN/GESTION/ESTILISTA` tienen valores `ADMIN/GESTION/ESTILISTA`.
- `src/backend/security.js::getMyCajeroContext`: exige identidad Wix activa `USER` o `MEMBER`; para `MEMBER`, exige exactamente un registro `MapaStaff`, `resourceId` GUID y rol incluido en `TPV_OPERATOR_ROLES`, que contiene los tres roles.
- Los colaboradores Wix `USER` mantienen el tratamiento histórico `ADMIN`; no se les atribuye un rol CMS no demostrado.
- Los WebMethods TPV revisados (`tpvCaja`, `tpvVentas`, `tpvMovimientos`, `tpvCierres`, `tpvRefunds`, `tpvCatalogo`, `tpvPermisos`, `tpvAuditoria`, `tpvExport` y `tpvUtils`) resuelven el operador en backend mediante `resolveTpvContext`, `getMyCajeroContext` o `getTpvOperatorContext`. No se identificó una matriz de capacidades diferenciada por rol en esos puntos de entrada.
- `tpvPermisos.web.js::obtenerPermisosTPV` entrega el mismo conjunto de capacidades a cualquier operador autorizado; los únicos flags variables observados corresponden a banderas globales de notificaciones y hardware, no al rol.

### Checklist de aceptación

- [x] Nombres funcionales confirmados por el propietario del proyecto.
- [x] Leer `MapaStaff` en Wix CMS: 5 items; 3 STAFF; valores observados `ADMIN ROL` y `ESTILISTA ROL`; ningún miembro STAFF con GESTION asignado en la consulta actual.
- [x] Los tres roles funcionales están admitidos por el resolver TPV mediante aliases explícitos; el test cubre variantes actuales e históricas de CMS.
- [x] Los WebMethods TPV revisados comparten el mismo mecanismo de resolución/autorización.
- [x] Las capacidades declaradas por `obtenerPermisosTPV` no se segmentan por rol.
- [x] Test contractual de identidad para `ADMIN`, `GESTION` y `ESTILISTA` en `staff.identity.contract.test.mjs` (GESTION añadido en esta intervención).
- [ ] Tests contractuales de paridad de acceso de los tres roles a cada operación TPV: caja, ventas, movimientos, X/Z, devoluciones, auditoría y exportación.
- [ ] Runtime autenticado con una cuenta real de cada rol y evidencia de read-back.
- [ ] Confirmar que los registros reales de `MapaStaff` tienen exactamente un vínculo por `memberId`, un `resourceId` GUID y uno de los tres valores canónicos.

**Límite:** este cambio alinea la política de autorización. No convierte en disponibles funciones que siguen fuera de alcance o no implementadas (p. ej. cobro integrado PSP, split tender, emisión fiscal/Veri*Factu, impresión térmica o hardware). La disponibilidad real de cada función se mantiene en su fila funcional del checklist.

**Estado:** normalización de roles implementada en la rama y test contractual ampliado; tests/CI no ejecutados. Runtime autenticado y paridad por operación siguen pendientes. CMS se consultó solo en lectura; no se modificaron datos ni se ejecutaron operaciones financieras.


---

## 10. Alineación adicional: Wix Test Mode frente al writer TPV — 2026-12-03

**Configuración comunicada por el propietario:** Wix Test Mode está activo para propietario/colaboradores. Esta condición se registra como dato aportado por el usuario; no se ha consultado Checkout Settings en esta intervención.

### 10.1 Hallazgo determinante

El flujo de venta TPV no utiliza el checkout estándar de Wix ni el Test Purchase Flow. El camino de escritura es:

1. `tpvVentas.web.js::registrarVenta()` crea primero la intención comercial en `TransaccionesTPV`.
2. `tpvNativeOrderPayload.js::buildTpvNativeOrderPayload()` construye un pedido POS con `channelInfo.type = POS`, `externalOrderId` determinista, `status = APPROVED` y `paymentStatus = NOT_PAID`.
3. `tpvNativeCommerce.js::createTpvNativeOrder()` llama a `orders.createOrder()`.
4. `tpvNativeCommerce.js::addTpvNativeOfflinePayment()` llama a `orderTransactions.addPayments()` con `offlinePayment: true` después de la confirmación física/externa del operador.

La documentación oficial Wix indica que Test Mode convierte en test order el pedido generado por el checkout, con `demo=true`; el campo se fija al crear el pedido y no se puede cambiar. Wix indica expresamente que no se puede crear un test order mediante Create Order: intentar enviar `demo=true` falla por permisos. Por tanto, **el Test Mode activo no convierte automáticamente en test orders las ventas generadas por el writer TPV actual**. No debe suponerse que estos pedidos quedan excluidos de analíticas ni que se benefician de las excepciones de eventos de los test orders.

### 10.2 Efectos secundarios contrastados

| Efecto | Evidencia del código TPV | Resultado de alineación |
|---|---|---|
| Cargo de tarjeta real | El writer TPV registra pagos offline; no invoca checkout, startPayment, capture ni una pasarela PSP. | **No hay cargo PSP en este flujo**; no equivale a probar una pasarela real. |
| Pedido de prueba `demo=true` | `orders.createOrder()` recibe pedido manual POS; no se establece `demo`. Wix no permite crear test orders mediante Create Order. | **No se genera pedido test** por activar Test Mode. |
| Email de confirmación Wix | `tpvNativeOrderPayload.js` envía `settings.notifications.sendNotificationToBuyer=false` y `sendNotificationsToBusiness=false`. | **Código solicita suprimir estas notificaciones** para este Create Order. No prueba que otras automatizaciones no envíen emails. |
| Automatizaciones/eventos | Pedido nativo creado vía Orders API; el código TPV no contiene un aislamiento universal de automatizaciones. | **Riesgo externo no aislado**; inventariar triggers y destinos antes de E2E con pedido real. |
| Inventario | `orderApprovalStrategy: DEFAULT`; el writer no hace decremento CMS paralelo. Wix documenta reducción automática de inventario al colocar el pedido o al pagarlo, según estrategia/configuración. | **Delegado a Wix, con efecto potencial real**. Falta read-back de stock y comprobación de la estrategia global efectiva. |
| Contacto cliente | El pedido puede incluir `buyerInfo.contactId`; Wix documenta que los test orders pueden crear/actualizar el contacto. El pedido TPV no es test order. | **Posible efecto real**; usar contacto sintético autorizado para QA. |
| Analíticas | El pedido creado por TPV no tiene `demo=true`. | **No excluir de analíticas por Test Mode**; confirmar tratamiento en dashboard con pedido de QA controlado. |

### 10.3 Corrección de la checklist

- [x] Confirmar que el writer TPV utiliza Create Order + Add Payments offline, no el checkout estándar. **IMPLEMENTADO-CÓDIGO**.
- [x] Confirmar que las notificaciones nativas de comprador y negocio se solicitan desactivadas en Create Order. **IMPLEMENTADO-CÓDIGO**.
- [x] Confirmar que el flujo no puede etiquetar el pedido como `demo=true` mediante Create Order. **RESTRICCIÓN DOCUMENTADA POR WIX**.
- [ ] Verificar el valor efectivo de Checkout Settings Test Mode en Wix. **NO-VERIFICADO EN ESTA INTERVENCIÓN**; se conserva como dato comunicado por el propietario.
- [ ] Verificar la estrategia global de inventario y leer stock antes/después de un pedido TPV controlado. **RUNTIME-PENDIENTE**.
- [ ] Revisar automatizaciones activas y sus triggers de pedido/pago para excluir emails, facturas, fulfillment, notificaciones o integraciones reales durante QA. **NO-VERIFICADO**.
- [ ] Probar pedido TPV con datos sintéticos, confirmar `demo`, estado, emails, eventos y stock, y revertir únicamente efectos reversibles con operaciones nativas trazables. **RUNTIME-PENDIENTE**.

**Decisión de seguridad QA:** Wix Test Mode, por sí solo, no constituye aislamiento suficiente para ejecutar `registrarVenta()` en el sitio publicado. Se puede validar sin cargo PSP, pero el Create Order TPV puede producir un pedido normal, consumir inventario y disparar procesos externos. No ejecutar todavía escrituras de venta en Runtime hasta disponer de productos/contactos de QA y revisar los triggers activos. No introducir un bloqueo general de ventas ni modificar la lógica de negocio: el requisito pendiente es el aislamiento del destino y de los efectos externos.

**Fuentes oficiales Wix:** [Test Orders](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/test-orders) (Test Mode, campo `demo`, limitación de Create Order y efectos de los test orders); [Create Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/create-order) (pedidos POS/manuales, Add Payments, inventario y notificaciones).

**Estado:** análisis de código y documentación oficial completado. No se ejecutó venta, checkout, Add Payments, devolución, automatización ni escritura CMS en Wix.


---

## Addendum de supersesión — decisión del propietario 2026-12-04

Este documento es un snapshot histórico de la revisión del 2026-12-02. Sus conclusiones sobre autorización TPV por roles, `MapaStaff`, tipo `USER/MEMBER`, colaborador, `TPV_OPERATOR_ROLES` o capacidades diferenciadas **quedaron supersedidas** por la decisión expresa del propietario del 2026-12-04 y por la implementación de la rama `fix/tpv-native-wix-admin-access-2026-12-04`.

Contrato vigente:
- Página TPV: visibilidad nativa Wix para cualquier rol asignado; miembros sin rol no ven la entrada.
- WebMethods TPV v3: `Permissions.SiteMember`; sin segunda autorización por rol en código.
- `getMyCajeroContext()`: atribución/rate limit, no autorización.
- `MapaStaff`: directorio/mapeo funcional, no autorización TPV.
- Límite aceptado: Wix no traslada roles de página a WebMethods; cualquier miembro autenticado puede invocar directamente un método si conoce su contrato.

No utilizar las secciones anteriores de este informe como criterio de autorización actual. Ver [STATE-NOW](../STATE-NOW.md), [TPV-UNIFIED-FLOW](../TPV-UNIFIED-FLOW.md) y [TPV backend README](../../src/backend/tpv/README.md).
