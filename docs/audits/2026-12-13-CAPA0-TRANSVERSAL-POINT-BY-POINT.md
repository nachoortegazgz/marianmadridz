# Auditoría transversal Capa 0 — evaluación de hallazgos

> **Estado vigente posterior a merges — 2026-12-28**
>
> **HEAD main:** `a4d4e79ae3bd20e85ade521960a6bdd40294b680`.
> **CI post-merge exacto:** Backend offline quality gates SUCCESS (Layer 1: 62 suites / 819 tests; Layer 2: 44 suites / 425 tests; suite completa: 197 suites / 1.660 tests; 0 fallos). Wix platform guards SUCCESS y Documentation quality SUCCESS.
> **PR #1924:** logging del widget de servicio saneado en repositorio; no registra DTO, payloads ni errores crudos. La copia manual a Wix Editor y Runtime sigue pendiente.
> **PR #1926:** serialización segura de errores públicos integrada en main; los WebMethods revisados usan mensajes públicos estables y conservan userMessage explícito de ActionableError. Runtime sigue pendiente.
> **B0-03:** cerrado por alcance; ZONA MARIAN mantiene `Permissions.SiteMember`. No se amplía a `Anyone` ni a colaboradores USER sin contrato de identidad y autorización equivalente.
> **B0-17 / issue #1918:** P1 abierto. El settlement de saldo Bookings desde TPV conserva riesgos de tender fiscal e idempotencia entre renders. La API Add Payments está documentada y no aparece como deprecated ni Developer Preview; no se ha verificado Runtime.
>
> Este addendum prevalece sobre las evaluaciones históricas que siguen. La Capa 0 **permanece AMARILLA / NO CERRADA**. CI offline no acredita Wix Runtime, tenant, sincronización Editor, persistencia real ni E2E.

> **Reconciliación posterior con main — 2026-12-14**
>
> La auditoría se redactó sobre el SHA histórico indicado más abajo. Los cambios de código B0-01, B0-06 y B0-10 descritos como corregidos en la rama quedaron incorporados posteriormente en `main`: validación de calendario/hora y clonación con `Object.defineProperty` en `src/public/mmUtils.js`, y propagación tipada `CATALOG_LOOKUP_FAILED` en `src/backend/eventLog.js`. Los tests contractuales correspondientes también existen en `main`. La PR #1292 se cierra como supersedida por integración posterior, no por descarte de sus correcciones. La evidencia de ejecución CI de la rama histórica no se presenta como ejecución del SHA actual de main. Runtime Wix sigue sin comprobarse.


**Fecha:** 2026-12-13  
**Base revisada:** `main` en `440b46f9e5666ca7f6f15db4172e68f74d918113`  
**Rama de corrección:** `fix/capa0-transversal-audit-20261213`  
**Alcance:** revisión estática del código, consumidores y contratos del repositorio. No equivale a Wix Runtime ni a ejecución de tests.

## Resultado ejecutivo

- **Corregidos en esta rama:** B0-01 (fechas de calendario/hora inválidas), B0-06 (clonado seguro de claves especiales) y B0-10 (fallos DAL de catálogo confundidos con ausencia de registro).
- **No se eliminó ninguna API:** las primitivas bulk deshabilitadas son guardas fail-closed documentadas y cubiertas por tests; no son código funcional sobrante.
- **No se cambió seguridad/autorización ni persistencia:** los riesgos que requieren contratos de identidad, catálogo público de errores o política de auditoría se mantienen pendientes de cambio coordinado.
- **No se tocó Wix CMS, reservas, pagos, caja, SharePoint, secretos ni producción.**

## Evaluación individual

| ID | Hallazgo original | Resultado tras revisar flujo y dependencias | Acción e impacto |
|---|---|---|---|
| B0-01 | `mmUtils._normalizeLocalIsoStr` acepta fechas que JavaScript normaliza; `_readDate` devuelve directamente cualquier cadena con forma YYYY-MM-DD. | **Bug confirmado.** `2026-02-31` puede superar la comprobación regex y convertirse en fecha distinta; el fast path de `_readDate` omite `isDateYmd`. | **Corregido.** Validación explícita de día calendario y límites hora/minuto/segundo; `_readDate` devuelve null para YMD imposible. Impacto: fechas inválidas dejan de entrar en reservas/caja y validaciones compartidas; fechas válidas mantienen su representación. Añadido test de contrato. |
| B0-02 | `responseUtils.errorResponse` / `_toPublicError` propagaban `error.message` en el baseline original. | **Corregido en main para las fronteras WebMethod revisadas (PR #1926).** `_toPublicError` usa mensajes públicos estables, filtra códigos Wix/proveedor y conserva solo `userMessage` explícito de `ActionableError`. | **Implementado y CI post-merge SUCCESS.** Runtime/tenant sigue pendiente; no se afirma cobertura de cada consumidor interno ni de mensajes de logs backend. |
| B0-03 | `security.web.js` declara `Permissions.SiteMember`. | **Cerrado por alcance.** El endpoint ZONA MARIAN requiere miembros del sitio con roles de miembro; no hay requisito confirmado de admitir colaboradores USER. | **Se mantiene `Permissions.SiteMember`.** No se cambia a `Anyone` ni se amplía identidad sin contrato y pruebas equivalentes de servidor. |
| B0-04 | Resolución de colaborador/admin/cajero en paralelo y nueva lectura para Marian. | **Ineficiencia confirmada.** `isStaffCollaborator`, `isAdmin` e `isCajero` vuelven a obtener identidad y staff por separado; después Marian se consulta aparte. | **Pendiente de refactor.** Impacto esperado: menos llamadas a Members/Bookings y menor latencia; riesgo: cambiar resolución de rol o tratamiento de fallos. Se debe crear una función de contexto único y mantener exactamente las mismas reglas. |
| B0-05 | `audit._normalizeData` clona datos sin redacción PII central. | **Riesgo confirmado en el límite de persistencia.** `_buildControlOperativoRecord` guarda `data` sin filtrar; alertas sí usan resumen. No se afirma que haya datos personales concretos almacenados. | **Pendiente de política de minimización.** Debe definirse qué campos de auditoría son necesarios y aplicar redacción recursiva antes de persistir, con pruebas sobre eventos operativos y fiscales. Impacto: reduce exposición de PII; puede retirar contexto que hoy consumen operadores. |
| B0-06 | `_cloneDeep` copiaba claves de objeto mediante asignación directa (`result[key] = ...`), lo que activa el setter especial de `__proto__`. | **Hardening confirmado en el mecanismo de copia.** La contaminación de `Object.prototype` global no está demostrada. El test de esta rama exige que `__proto__`, `constructor` y `prototype` se conserven como propiedades propias. | **Corregido en código, no mediante omisión.** `Object.defineProperty()` crea cada clave como propiedad de datos propia y evita invocar el setter de `__proto__`; el prototipo del clon permanece `Object.prototype`. Consumidor directo localizado por búsqueda: `src/backend/audit.js::_normalizeData()` (usa `_cloneDeep` para copiar `data` antes de persistir). Omitir claves perdería silenciosamente campos del payload de auditoría; preservarlas como propiedades propias mantiene fidelidad sin mutar el prototipo. |
| B0-07 | `events._getEmisorFiscal` mantiene NIF en caché de módulo sin TTL. | **Riesgo condicional, no bug probado.** El caché se rellena solo después de leer y validar el secreto; test contractual existente lo protege. No hay evidencia oficial sobre duración de instancias de módulo Wix ni requisito de rotación inmediata del NIF. | **Sin cambio.** TTL arbitrario podría añadir lecturas y no garantizar invalidación en todos los workers. Requiere política explícita de rotación/ventana de consistencia. |
| B0-08 | `_hashKey` no es criptográfico. | **Hallazgo de clasificación, no defecto universal.** Se usa para claves deterministas de reserva, cachés e identificadores derivados de email/IP. No debe usarse como hash de integridad, autenticación ni secreto. La sustitución por SHA-256 cambia IDs persistidos y contratos de idempotencia. | **Sin cambio.** Mantenerlo solo como hash determinista no criptográfico; documentar/renombrar y migrar IDs solo con plan de compatibilidad. Verificar por separado el uso en huellas de credenciales; el test localizado solo construye un fixture DISPLAY_TOKEN. |
| B0-09 | Logger podría no redactar PII de mensajes/stacks. | **Hallazgo parcialmente obsoleto.** El código actual sanitiza texto libre (tokens, credenciales, URLs con secretos y emails), claves PII recursivas y stack; existe test contractual de mensajes/URL/stack/contexto. No se encontró prueba de que los valores de teléfono/NIF en texto libre queden todos cubiertos. | **No se elimina la protección existente.** Ampliar patrones de texto libre requiere tests de falsos positivos y revisión de mensajes fiscales. Riesgo residual: teléfono/NIF embebido en texto libre. |
| B0-10 | `eventLog._getServicioCatalogo` convierte cualquier fallo DAL en null. | **Defecto confirmado.** Un error de lectura CMS se presentaba como “Catálogo no encontrado” y permitía continuar hacia la validación con datos alternativos de entrada. | **Corregido.** Un ID ausente/no válido conserva null; un fallo del proveedor genera `CATALOG_LOOKUP_FAILED`, registra `traceId` y se propaga. Impacto: fail-closed ante fallo CMS; evita tratar indisponibilidad como ausencia de catálogo y puede detener registros económicos que antes continuaban con tipo impositivo aportado por el caller. Test contractual añadido. |
| B0-11 | Operaciones elevadas DAL y políticas repartidas. | **No se ha demostrado bypass.** `bulkPatchItems` usa política allowlist; las operaciones generales tienen guards y políticas por tipo/colección. Requiere revisión de todos los callers y hooks, no solo del módulo DAL. | **Sin cambio.** No ampliar ni simplificar allowlists. Impacto potencial alto sobre caja/ledger si se cambia sin matriz de writers. |
| B0-12 | `_readPositiveAmount` convierte inválidos a cero. | **Contrato ambiguo; bypass no reproducido.** En el flujo de `citasManager.web.js` inspeccionado, la validación posterior exige importe positivo y compara contra el pedido. | **No cambiar helper compartido.** Clasificar consumidores por dominio antes de cambiarlo; el uso actual puede ser un sentinel deliberado. Impacto de cambio indiscriminado: rotura de consumidores que esperan 0 como “ausente”. |
| B0-13 | IDs/roles estáticos de staff en `internalConfig.js`. | **Diseño vigente respaldado por documentos actuales.** La autorización se resuelve contrastando identidad Bookings conectada y el mapa canónico de roles; el repositorio documenta que estos IDs coinciden con recursos reales verificados. No se debe inferir rol desde campos históricos de MapaStaff. | **Sin cambio.** Migrar a resolución dinámica exige validar cobertura Staff Members API v1/v2 y mantener roles/capacidades. Impacto de quitar IDs ahora: pérdida de atribución/roles, no una mejora segura. |
| B0-14 | Alertas/auditoría: concurrencia y reintentos. | **Riesgo no cerrado.** `notifyOperationalAlert` usa ID determinista, lectura previa, insert y relectura tras error; existe patrón de deduplicación, pero no es una operación atómica demostrada. `_persistAuditRecord` registra fallo en logger y no lo propaga. | **Pendiente de prueba de carrera y contrato de criticidad.** No sustituir por CAS sin revisar consumidores, porque la alerta usa ControlOperativo y política propia. Impacto: evitar alertas duplicadas y distinguir persistencia fallida de éxito aparente. |
| B0-15 | Webhook claim puede expirar mientras sigue ejecutándose el handler. | **Riesgo condicional.** El claim tiene lease, versionado y CAS/fencing al completar/liberar; una ejecución antigua no puede completar el claim de una versión nueva. No se ha demostrado que todos los efectos del handler sean idempotentes frente a ejecución solapada tras expirar el lease. | **Sin cambio.** Requiere revisar cada handler envuelto por `runWithWebhookEventClaim`, duración máxima y side effects. Añadir heartbeat o lease mayor sin evidencia no garantiza exclusión. |

## Dependencias y documentación oficial consultada

- Wix Web Modules: `Permissions.SiteMember` permite llamadas solo a miembros del sitio; `Permissions.Anyone` permite cualquier visitante y exige controles de backend cuando corresponda. <https://dev.wix.com/docs/velo/apis/wix-web-module/web-method>
- Wix CMS Bulk Patch: `SET_FIELD` y `INCREMENT_FIELD` son modificaciones parciales; incrementos/decrementos son atómicos en servidor. <https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/bulk-insert-data-items>
- Wix Secrets Manager: el valor del secreto se recupera en backend; cambiar o eliminar secretos puede romper consumidores. <https://dev.wix.com/docs/velo/apis/wix-secrets-backend-v2/secrets/get-secret-value>

## Verificación

- **[Verificado en código]** Base GitHub `main` y consumidores localizados mediante búsqueda del repositorio.
- **[Verificado en código]** Se añadieron tests de contrato para fecha imposible, límites horarios, claves de prototipo y propagación de fallos del proveedor de catálogo.
- **[No comprobado]** No se ejecutó `npm test`, lint ni Wix Preview en esta sesión.
- **[No comprobado]** No se realizaron operaciones CMS, pagos, reservas ni efectos externos.
- **[No comprobado]** No hay certificación Runtime Wix para esta rama.

## Criterio de cierre

Este criterio pertenece a la evaluación histórica del 13-12-2026. La revalidación posterior cierra B0-02 en las fronteras WebMethod revisadas y B0-03 por alcance. Siguen abiertos B0-14/B0-15 en Runtime, B0-17 (#1918), deriva de SDK y sincronización/validación Wix Runtime.


## Revalidación transversal — 2026-12-28

**Baseline de código:** PR #1904 integrada en main mediante merge commit
07ebaa75b7a4cdcf17fb1bc2133d50d6f243a662. La revisión es estática y contractual; no equivale a Wix Runtime ni a tenant E2E.

| ID | Estado revalidado | Evidencia actual y límite |
|---|---|---|
| B0-02 | **CERRADO EN MAIN / RUNTIME PENDIENTE** | PR #1926 integra el serializador público en bookingCore, citasManager, security.web, horario.web y reservas.web; exportService.web y fiscalAggregator.web ya lo utilizaban. Tests unitarios/contractuales y CI post-merge SUCCESS en main@a4d4e79. |
| B0-03 | **CERRADO POR ALCANCE** | ZONA MARIAN mantiene `Permissions.SiteMember`; no se abre a `Anyone` ni a colaboradores USER sin requisito y autorización server-side equivalentes. |
| B0-04 | **CERRADO EN CÓDIGO** | PR #1904 centraliza isAdmin e isCajero en getStaffCollaboratorAccessContext; security.web.js reutiliza el mismo memberId/contactId para identificar a Marian y elimina las resoluciones duplicadas. Conserva permisos y semántica de roles. CI pre-merge PASS sobre head eb7085bb0a7aa6b972566587642d92094c1c0411: Backend offline y Wix platform guards. El merge commit es 07ebaa75b7a4cdcf17fb1bc2133d50d6f243a662; los checks post-merge deben verificarse por separado. |
| B0-05 | **CERRADO EN CÓDIGO; REDACCIÓN ACOTADA** | audit.js::_normalizeData aplica sanitizeContext(_cloneDeep(data)) antes de persistir. actionableError.test.mjs prueba redacción recursiva de email, teléfono, NIE, CIF, NIF y claves sensibles, incluida persistencia de auditoría. No afirmar redacción universal de cualquier PII o de texto libre no cubierto por patrones. |
| B0-14 | **PARCIALMENTE CERRADO; RUNTIME PENDIENTE** | _persistAuditRecord registra el fallo y propaga AUDIT_PERSISTENCE_FAILED; ya no es correcto el hallazgo histórico de que oculta el error. notifyOperationalAlert usa ID determinista, lectura previa, insert y relectura tras error. Se añaden pruebas offline para fallo de persistencia y entrega concurrente con la misma clave. El mock reproduce IDs duplicados con WDE0023; esto no sustituye una prueba de concurrencia en el CMS real. |
| B0-15 | **ABIERTO / CONDICIONAL** | Claims usan lease de 10 minutos, versión y CAS/fencing al completar o liberar. No hay evidencia Runtime de solapamiento ni prueba exhaustiva de idempotencia de cada efecto de cada handler tras expirar el lease. No ampliar lease ni añadir heartbeat sin revisar límites de ejecución y todos los consumidores. |

### B0-16 — logging de diagnóstico en widget publicado

**Corregido en repositorio (PR #1924).**

**Estado: RESUELTO EN CÓDIGO / SINCRONIZACIÓN EDITOR Y RUNTIME PENDIENTES.** `#htmlWidgetCustomService.txt` ya no registra el DTO de servicio, `message.payload`, objetos `error` ni el origen del mensaje no confiable. Los diagnósticos restantes usan códigos técnicos acotados y campos allowlisted. Se añade contrato estático de no-regresión. Backend offline quality gates y Wix platform guards: SUCCESS sobre el SHA de PR; CI post-merge también SUCCESS en main@a4d4e79.

**Pendiente:** copiar manualmente el snapshot actualizado a Wix Editor clásico, verificar que el componente coincide con el repositorio y ejecutar smoke Runtime autorizado. GitHub no sincroniza este HTML con el Editor ni demuestra el contenido del sitio publicado.

### B0-17 — settlement de saldo Bookings desde TPV: medio de pago y writer fiscal

**Estado: P1 / bloqueante de aceptación del flujo; código no modificado.** Revisión estática de `main@4d8de67b7483e2fc858d7e3203963a29bb04ec22` y contraste con documentación oficial Wix.

**Cadena observada:**
1. `tpvReservas.web.js::registrarCobroSaldoReservaTPV` exige staff, sesión abierta, lock de sesión, confirmación de efectivo o pago externo y `paymentIntentId`; crea intent idempotente, añade el pago nativo al pedido y persiste `TPV_COLLECTIONS.PAGOS` con `paymentMethod`, importe, referencia y `saleId=bookingId`.
2. `tpvNativeCommerce.js::addTpvNativeOfflinePayment` escribe `regularPaymentDetails.offlinePayment=true` y `paymentMethodName` para EFECTIVO/TARJETA/BIZUM; después espera el estado nativo del pedido. Wix documenta que `addPayments` no cobra, añade registros de pago y recalcula `paymentStatus` asíncronamente.
3. Wix documenta que `addPayments` dispara `Order Transactions Updated`; el evento Velo `onOrderPaymentStatusUpdated` se dispara cuando cambia el estado de pago del pedido.
4. En `events.js::_handleWixEcom_onOrderPaymentStatusUpdated`, la rama PAID construye el payload para `registrarEventoEconomico` con `paymentMethod: LEDGER_PAYMENT_METHOD_ONLINE`; esa constante equivale a `PAYMENT_METHOD.WIX_PAYMENTS`. La rama no consulta los pagos aprobados del pedido para determinar el tender real.
5. Por tanto, si el pedido WEB original pasa de PARTIALLY_PAID a PAID tras el cobro de saldo offline desde TPV, el writer puede registrar el importe total como WIX_PAYMENTS aunque el último pago (o parte del total) fuera EFECTIVO/TARJETA/BIZUM. La capa TPV registra además su movimiento operacional separado. El efecto exacto sobre los registros del tenant aún requiere Runtime autorizado.

**Riesgo confirmado en código:** clasificación fija del medio fiscal/contable sin leer la composición de pagos. **Condición de disparo sustentada por Wix:** el estado se recalcula asíncronamente y el evento de cambio de paymentStatus se dispara al cambiar ese estado. No se ha ejecutado una transacción en el tenant.

**Estado de plataforma verificado:** el código importa `orderTransactions` desde `@wix/ecom`. La documentación REST/SDK de esa superficie no etiqueta `orderTransactions.addPayments` como Developer Preview ni deprecated; el API spec devuelve `deprecated=false`. La API Velo homónima de `wix-ecom-backend` sí es Developer Preview, pero no es la importación usada por este repositorio. Se retira la afirmación anterior de Developer Preview para el SDK utilizado. Wix documenta que la operación no cobra fondos, solo añade registros y recalcula `paymentStatus` asíncronamente. El código actual no transmite una clave nativa de idempotencia para el pago offline y se apoya en el intent CMS y el timestamp; esa recuperación debe hacerse durable y probarse en Runtime.

**Riesgo de idempotencia entre sesiones de UI:** `#htmlTPV.txt::renderBookingBalances` genera `paymentIntentId` al crear cada botón (`settle.dataset.paymentIntentId = bookingBalanceIntentId()`). Un retry sobre el mismo DOM conserva la clave, pero un refresh de lista o recarga genera otra. El backend usa el ID para la clave del intent y su timestamp para reconocer el pago nativo; `addTpvNativeOfflinePayment` no envía un `externalTransactionId` estable a Wix. Si el primer AddPayments se aplicó pero su read-back/estado quedó incierto y la UI se reconstruye, la clave de recuperación original se pierde. Con lecturas temporalmente retrasadas, puede no reconocerse el pago previo y existir riesgo de segundo AddPayments. No se ha reproducido en Runtime.

**Corrección requerida (issue #1918):**
- Definir cómo representar un pedido con pagos online y offline, incluidos pagos parciales y mixtos, sin inventar el enum MIXTO.
- Leer y conciliar los pagos aprobados nativos y sus importes/medios antes de generar cualquier movimiento fiscal/contable.
- Si el writer actual no admite desglose multi-medio, conservar el estado operativo PAID de CitasF2 y enrutar el estado fiscal a MANUAL_REVIEW_REQUIRED/recuperación segura; no atribuirlo a WIX_PAYMENTS por defecto.
- Persistir una clave de intento estable por booking+sesión/operación hasta alcanzar resultado terminal; o usar identificador externo nativo estable si Wix confirma soporte y unicidad.
- Garantizar que un retry no duplique el pago Wix, el ledger TPV ni el movimiento fiscal; validar persistencia y read-back de cada etapa.
- Añadir pruebas offline de depósito online + saldo TPV offline (parcial, final y mixto), incluida recarga/refresh entre write y read-back.

**Grafo estático de los módulos de mayor tamaño (consumidores directos detectados en código; excluye docs y tests):**

| Módulo | Caracteres / líneas | Consumidores directos detectados |
|---|---:|---|
| `events.js` | 174.562 / 3.984 | `crons.js`, `bookingSaga.js`, `citasManager.web.js` y probe QA `webhookClaimConcurrencyProbe.web.js` |
| `reservas.web.js` | 131.589 / 2.959 | `citasManager.web.js`, `bookingSaga.js`, páginas Calendario de reservas 2, Página de servicio 2 y Confirmación de reserva |
| `crons.js` | 130.431 / 3.098 | Invocado por las 17 definiciones de `jobs.config`; no se ha localizado importador de código de producción |
| `bookingSaga.js` | 115.888 / 2.727 | `citasManager.web.js` |
| `tpvRepository.js` | 107.125 / 2.412 | `tpvAuditoria.web.js`, `tpvAdminMigrations.web.js`, `tpvExport.web.js`, `tpvCierresCore.js`, `tpvCaja.web.js`, `tpvRefunds.web.js`, `tpvCierres.web.js`, `tpvVentas.web.js`, `tpvMovimientos.web.js` |
| `bookingCore.js` | 104.553 / 2.696 | `events.js`, `crons.js`, `bookingSaga.js`, `citasManager.web.js` |

El mapa muestra consumidores concentrados y dependencias de alto impacto, pero no prueba por sí solo acoplamiento defectuoso. No se recomienda extracción masiva: primero separar contratos de lectura/escritura y tests de cada flujo, y extraer solo límites cohesivos con consumidores y ciclo de vida claros.

**Decisión de auditoría:** no cerrar Capa 0 ni aceptar el nuevo settlement TPV como operativo hasta resolver #1918 y obtener evidencia Runtime. Los tests contractuales actuales validan presencia/orden de llamadas, no la conciliación real del método fiscal ni el comportamiento de Wix tras `addPayments`.

### Revalidación de frontera CMS y APIs Wix

- Búsqueda actual del código: las operaciones items.get/query/insert/update/remove/bulkPatch aparecen implementadas en src/backend/dataAccess.js; no se localizaron consumidores activos que ejecuten CRUD CMS directo fuera del DAL. src/backend/data.js conserva los hooks Velo requeridos por el sitio; no se sustituyen por un supuesto módulo SDK inexistente.
- La búsqueda de suppressAuth en código activo no encontró llamadas ejecutables; las coincidencias encontradas son comentarios, documentación o pruebas.
- Las llamadas auth.elevate permanecen en la frontera CMS y en adaptadores de dominios nativos Wix. No se deben eliminar en bloque: cada elevación debe justificarse por API, identidad y operación concreta.
- No se encontraron archivos activos .jsw. Los Web Modules usan .web.js y wix-web-module, conforme a la documentación Velo para Wix Editor.
- Wix GetSiteContext confirma que Marian Madrid está Published, es Wix Editor clásico y tiene Velo habilitado. Esto no prueba que el código de main esté sincronizado ni que los cambios estén activos en Runtime.

### Versiones SDK — deriva detectada, no actualizada

El repositorio mantiene versiones exactas en package.json y package-lock.json. En el corte de esta auditoría, ejemplos de versiones declaradas son @wix/sdk 1.21.17, @wix/data 1.0.527, @wix/bookings 1.0.1704, @wix/ecom 1.0.2539, @wix/members 1.0.519 y @wix/stores 1.0.997. La documentación oficial consultada y npm publicaban versiones posteriores (por ejemplo @wix/sdk 1.21.20, @wix/data 1.0.557, @wix/bookings 1.0.1752, @wix/ecom 1.0.2794, @wix/members 1.0.541 y @wix/stores 1.0.1031). La diferencia no demuestra incompatibilidad, pero sí requiere una revisión de actualización controlada por paquete, changelog, lockfile, SDK guards y Runtime. No se actualizaron porque el entorno de ejecución local no pudo acceder al registro npm para regenerar el lockfile de forma verificable.

Fuentes de proveedor:
- https://dev.wix.com/docs/sdk
- https://dev.wix.com/docs/sdk/data-items-sdk/data/items/setup
- https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules
- https://www.npmjs.com/package/@wix/sdk
- https://www.npmjs.com/package/@wix/data

### Criterio de cierre vigente

La Capa 0 **permanece AMARILLA / NO CERRADA**. B0-02 está corregido en las fronteras WebMethod revisadas y B0-03 cerrado por alcance; B0-16 está corregido en el repositorio, pero falta sincronización manual al Wix Editor y Runtime. Siguen abiertos B0-14/B0-15 en Runtime, B0-17 (#1918), revisión controlada de versiones SDK y pruebas Wix Runtime/tenant/E2E autorizadas. Ningún check offline acredita permisos efectivos, hooks, persistencia ni comportamiento de APIs nativas en el sitio publicado.


## Revalidación de errores públicos y permisos Web Module — 2026-12-28

**Código base actual:** main@a4d4e79ae3bd20e85ade521960a6bdd40294b680. PR #1926 integrada; Backend offline, Documentation quality y Wix platform guards SUCCESS. B0-02 queda cerrado en las fronteras WebMethod revisadas; Wix Runtime/tenant sigue pendiente.

| ID | Estado | Evidencia y criterio |
|---|---|---|
| B0-02 | **IMPLEMENTADO EN MAIN / RUNTIME PENDIENTE** | PR #1926 incorpora serialización pública segura en los WebMethods revisados y tests para ActionableError, códigos Wix/proveedor, fallback y contratos. CI post-merge SUCCESS en main@a4d4e79. |
| B0-03 | **CERRADO POR ALCANCE** | El endpoint ZONA MARIAN requiere miembros del sitio con roles de miembro, no colaboradores USER. Se mantiene Permissions.SiteMember. La documentación oficial Velo distingue SiteMember (miembros autenticados) de Admin (propietario y colaboradores). No se abre el endpoint a Anyone ni se amplía identidad. |

La auditoría de mensajes públicos se centra en envelopes de WebMethods. Los detalles técnicos pueden seguir apareciendo en logs backend sujetos a la política de logging; no deben copiarse a respuestas públicas. Los helpers internos eventLog/accountingLedger conservan errores de dominio para consumidores backend y no son WebMethods públicos directos; cada frontera pública debe serializar antes de devolverlos al navegador.

### Alineación Wix Editor clásico

La documentación oficial vigente para Wix Editor clásico muestra que los módulos backend públicos se declaran en archivos .web.js usando webMethod y Permissions importados de wix-web-module. Por tanto, wix-web-module no se clasifica como API legacy para este sitio. Los archivos .jsw sí están deprecated y no se encontraron .jsw activos. El paquete @wix/web-methods de la documentación del JavaScript SDK es otra superficie de Web Methods y no sustituye automáticamente a los Velo Web Modules del Editor clásico.

Fuente oficial:
- https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules
- https://dev.wix.com/docs/sdk/core-modules/web-methods/introduction

