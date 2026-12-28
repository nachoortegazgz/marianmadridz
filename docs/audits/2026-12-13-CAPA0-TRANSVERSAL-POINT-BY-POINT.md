# Reconciliación final del lote de serialización pública — 2026-12-28

**Main actual:** `a5f35723aaacf24b821bd3e4a0d2ee691c680eac`; último commit de código `48cf715a411c9bc7c598c5d6ed3d3272951085c3`. PR #1924, #1926, #1927, #1928, #1930, #1933 y #1939 integradas. Backend offline post-merge SUCCESS en main@48cf7: 198 suites, 1.664 pruebas PASS, 0 FAIL; Wix platform guards SUCCESS. PR #1938/#1942 documentales superaron backend y documentación en sus SHA probados.

| Hallazgo | Estado | Evidencia |
|---|---|---|
| B0-02 | **INTEGRADO** | PR #1926; serializador compartido, mensajes públicos estables y filtrado de errores de proveedor en los principales WebMethods. |
| B0-02b | **INTEGRADO** | PR #1928; se elimina el último reenvío detectado de `svcRes.error.message` en la rama de configuración de `reservas.web`. Se mantiene el código de dominio `SERVICE_NOT_FOUND` cuando el catálogo no contiene el servicio. |
| B0-03 | **CERRADO POR ALCANCE** | `Permissions.SiteMember` para el endpoint de miembros; no se amplía a `Anyone` ni a USER collaborators. |
| B0-16 | **RESUELTO EN REPOSITORIO / EDITOR PENDIENTE** | PR #1924 elimina logging de DTO/payload/error crudos en el widget; falta sincronizar a Wix Editor y validar Runtime. |
| B0-17 | **P1 ABIERTO** | TPV saldo Bookings: `events.js` atribuye WIX_PAYMENTS sin leer la composición de pagos; intent no durable entre renders. Seguimiento #1918. |

**Obsolescencia:** no hay `.jsw` activos ni imports de `wix-data` en módulos de aplicación. No se eliminan módulos por antigüedad aparente. `wix-web-module` y `.web.js` son la superficie correcta documentada para Wix Editor clásico; los hooks Velo de `data.js` siguen siendo hooks, no módulos SDK alternativos.

**Deuda de SDK:** el manifiesto está fijado en `@wix/sdk 1.21.17`, `@wix/data 1.0.527`, `@wix/bookings 1.0.1704`, `@wix/ecom 1.0.2539`, `@wix/stores 1.0.997`. El feed npm de Wix consultado el 28-12-2026 publicaba versiones superiores (respectivamente 1.21.20, 1.0.557, 1.0.1893, 1.0.2801 y 1.0.1044). No se cambian paquetes ni lockfile sin una PR de compatibilidad aislada y pruebas completas; no confundir versiones más nuevas con compatibilidad demostrada. Seguimiento: issue #1931 (P2).

**Pendiente de aceptación real:** issue #291 (condición CMS de `removeById`) continúa abierto por falta de prueba Runtime Wix de la carrera read/delete. También permanecen los hallazgos de identidad/roles efectivos, escritores financieros/laborales, claims webhook, concurrencia de caja y conciliación. No se declara Capa 0 completa hasta resolver y verificar estos puntos.

No se ejecutaron escrituras CMS, cambios de permisos/configuración, publicación Wix, pagos reales, automatizaciones, jobs, writers externos ni remisiones AEAT.

---

# Revalidación post-merge — 2026-12-28

**Main:** `a4d4e79ae3bd20e85ade521960a6bdd40294b680`, PR #1926. Post-merge CI: Backend offline quality gates SUCCESS (Layer 1: 819/819; Layer 2: 425/425; total consolidado 1.660/1.660), Wix platform guards SUCCESS y Documentation quality SUCCESS.

| ID | Estado revalidado | Evidencia |
|---|---|---|
| B0-02 | **INTEGRADO / CI PASS** | `responseUtils._toPublicError` serializa los errores públicos con códigos/mensajes estables; filtra códigos y mensajes de proveedor desconocidos; conserva `ActionableError.userMessage`. Consumidores migrados en booking, reservas, seguridad y fichajes. Tests unitarios y contratos de frontera superados en CI. |
| B0-03 | **CERRADO POR ALCANCE** | `ZONA MARIAN` necesita miembros autenticados; `Permissions.SiteMember` se mantiene. No se amplía a `Anyone` ni a colaboradores USER. |
| B0-02b | **INTEGRADO** | PR #1928; se elimina el último reenvío detectado de `svcRes.error.message` en la rama de configuración de `reservas.web`. Se mantiene el código de dominio `SERVICE_NOT_FOUND` cuando el catálogo no contiene el servicio. |

**Límite probatorio:** los checks ejecutados son estáticos/offline y CI de repositorio. No prueban Wix Runtime, permisos efectivos, colecciones del tenant, hooks, persistencia, lectura posterior ni E2E publicado. No hay autorización implícita para publicar, modificar configuración/permisos, ejecutar pagos, notificaciones, automatizaciones, writers externos o AEAT.

**Deuda no cerrada:** quedan las demás áreas Capa 0 (integración transversal de identidad/autorización, políticas CMS y consumidores, concurrencia/idempotencia, trazabilidad, contratos de dominio nativo Wix, validación Runtime/tenant/E2E y alineación de paquetes SDK). Esta revalidación no declara Capa 0 completa.

---

# Auditoría transversal Capa 0 — evaluación de hallazgos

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
| B0-02 | `responseUtils.errorResponse` / `_toPublicError` propagan `error.message`. | **Riesgo confirmado; exposición efectiva no demostrada.** `_toPublicError` se usa en reservas, exportación y agregación fiscal. El texto puede proceder de Wix/proveedor. No existe aún catálogo completo de mensajes públicos que permita sustituir mensajes sin romper contratos. | **Sin cambio funcional.** Pendiente de inventario de códigos y definición de mensajes públicos estables. Impacto potencial de corregir sin catálogo: pérdida de mensajes de validación y diagnósticos accionables en UI. |
| B0-03 | `security.web.js` declara `Permissions.SiteMember`. | **Restricción real del transporte Wix.** La documentación oficial define SiteMember como acceso solo a miembros del sitio. El método además resuelve identidad mediante `members.getCurrentMember()`; no existe evidencia de que los colaboradores USER de Wix puedan satisfacer este flujo de miembro. | **Sin cambio de permisos.** Cambiar a Anyone sin implementar resolución autenticada USER/MEMBER abriría la superficie sin identidad equivalente. Requiere diseñar y probar resolución USER separada; no confundir con el guard TPV que ya usa `auth.getTokenInfo()`. |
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

No declarar Capa 0 completa. Los cambios de fechas y clonado son correcciones acotadas; quedan pendientes los riesgos de exposición de errores, redacción de auditoría, autorización USER/MEMBER de la zona Marian, consultas redundantes, error de catálogo, deduplicación de alertas y solapamiento de webhooks.


## Revalidación transversal — 2026-12-28

**Baseline de código:** PR #1904 integrada en main mediante merge commit
07ebaa75b7a4cdcf17fb1bc2133d50d6f243a662. La revisión es estática y contractual; no equivale a Wix Runtime ni a tenant E2E.

| ID | Estado revalidado | Evidencia actual y límite |
|---|---|---|
| B0-02 | **IMPLEMENTADO EN MAIN / RUNTIME PENDIENTE** | PR #1926 y #1928 integran serialización pública estable en las fronteras WebMethod revisadas y eliminan el último reenvío detectado de `svcRes.error.message`. CI post-merge SUCCESS. |
| B0-03 | **CERRADO POR ALCANCE** | `ZONA MARIAN` mantiene `Permissions.SiteMember`; no se amplía a `Anyone` ni a colaboradores USER sin requisito y autorización server-side equivalentes. |
| B0-04 | **CERRADO EN CÓDIGO** | PR #1904 centraliza isAdmin e isCajero en getStaffCollaboratorAccessContext; security.web.js reutiliza el mismo memberId/contactId para identificar a Marian y elimina las resoluciones duplicadas. Conserva permisos y semántica de roles. CI pre-merge PASS sobre head eb7085bb0a7aa6b972566587642d92094c1c0411: Backend offline y Wix platform guards. El merge commit es 07ebaa75b7a4cdcf17fb1bc2133d50d6f243a662; los checks post-merge deben verificarse por separado. |
| B0-05 | **CERRADO EN CÓDIGO; REDACCIÓN ACOTADA** | audit.js::_normalizeData aplica sanitizeContext(_cloneDeep(data)) antes de persistir. actionableError.test.mjs prueba redacción recursiva de email, teléfono, NIE, CIF, NIF y claves sensibles, incluida persistencia de auditoría. No afirmar redacción universal de cualquier PII o de texto libre no cubierto por patrones. |
| B0-14 | **PARCIALMENTE CERRADO; RUNTIME PENDIENTE** | _persistAuditRecord registra el fallo y propaga AUDIT_PERSISTENCE_FAILED; ya no es correcto el hallazgo histórico de que oculta el error. notifyOperationalAlert usa ID determinista, lectura previa, insert y relectura tras error. Se añaden pruebas offline para fallo de persistencia y entrega concurrente con la misma clave. El mock reproduce IDs duplicados con WDE0023; esto no sustituye una prueba de concurrencia en el CMS real. |
| B0-15 | **ABIERTO / CONDICIONAL** | Claims usan lease de 10 minutos, versión y CAS/fencing al completar o liberar. No hay evidencia Runtime de solapamiento ni prueba exhaustiva de idempotencia de cada efecto de cada handler tras expirar el lease. No ampliar lease ni añadir heartbeat sin revisar límites de ejecución y todos los consumidores. |

### B0-16 — logging de diagnóstico en widget publicado

**Estado: RESUELTO EN CÓDIGO / SINCRONIZACIÓN EDITOR Y RUNTIME PENDIENTES (PR #1924).** `#htmlWidgetCustomService.txt` ya no registra DTO de servicio, `message.payload`, objetos `error` ni origen de mensajes no confiables. Los diagnósticos restantes usan códigos técnicos acotados y campos allowlisted. Se añadió contrato estático de no-regresión. Backend offline quality gates y Wix platform guards SUCCESS en la PR.

**Pendiente:** copiar manualmente el snapshot actualizado a Wix Editor clásico, verificar coincidencia Editor/repositorio y ejecutar smoke Runtime autorizado. GitHub no sincroniza este HTML con el Editor ni demuestra el contenido del sitio publicado.

### B0-17 — settlement de saldo Bookings desde TPV: medio de pago y writer fiscal

**Estado: P1 / bloqueante de aceptación del flujo; código no modificado.** Revisión estática del flujo en `main@48cf715a411c9bc7c598c5d6ed3d3272951085c3` y contraste con documentación oficial Wix.

**Cadena observada:**
1. `tpvReservas.web.js::registrarCobroSaldoReservaTPV` exige staff, sesión abierta, lock de sesión, confirmación de efectivo o pago externo y `paymentIntentId`; crea intent idempotente, añade el pago nativo al pedido y persiste `TPV_COLLECTIONS.PAGOS` con `paymentMethod`, importe, referencia y `saleId=bookingId`.
2. `tpvNativeCommerce.js::addTpvNativeOfflinePayment` escribe `regularPaymentDetails.offlinePayment=true` y `paymentMethodName` para EFECTIVO/TARJETA/BIZUM; después espera el estado nativo del pedido. Wix documenta que `addPayments` no cobra, añade registros de pago y recalcula `paymentStatus` asíncronamente.
3. Wix documenta que `addPayments` dispara `Order Transactions Updated`; el evento Velo `onOrderPaymentStatusUpdated` se dispara cuando cambia el estado de pago del pedido.
4. En `events.js::_handleWixEcom_onOrderPaymentStatusUpdated`, la rama PAID construye el payload para `registrarEventoEconomico` con `paymentMethod: LEDGER_PAYMENT_METHOD_ONLINE`; esa constante equivale a `PAYMENT_METHOD.WIX_PAYMENTS`. La rama no consulta los pagos aprobados del pedido para determinar el tender real.
5. Por tanto, si el pedido WEB original pasa de PARTIALLY_PAID a PAID tras el cobro de saldo offline desde TPV, el writer puede registrar el importe total como WIX_PAYMENTS aunque el último pago (o parte del total) fuera EFECTIVO/TARJETA/BIZUM. La capa TPV registra además su movimiento operacional separado. El efecto exacto sobre los registros del tenant aún requiere Runtime autorizado.

**Riesgo confirmado en código:** clasificación fija del medio fiscal/contable sin leer la composición de pagos. **Condición de disparo sustentada por Wix:** el estado se recalcula asíncronamente y el evento de cambio de paymentStatus se dispara al cambiar ese estado. No se ha ejecutado una transacción en el tenant.

**Estado de plataforma verificado:** el código importa `orderTransactions` desde `@wix/ecom`. La documentación REST/SDK de esa superficie no etiqueta `orderTransactions.addPayments` como Developer Preview ni deprecated; el API spec devuelve `deprecated=false`. La API Velo homónima de `wix-ecom-backend` sí es Developer Preview, pero no es la importación usada por este repositorio. Wix documenta que la operación no cobra fondos, solo añade registros y recalcula `paymentStatus` asíncronamente. El código actual no transmite un identificador nativo estable de idempotencia para el pago offline y se apoya en el intent CMS y el timestamp.

**Riesgo de idempotencia entre sesiones de UI:** `#htmlTPV.txt::renderBookingBalances` genera `paymentIntentId` al crear cada botón. Un retry sobre el mismo DOM conserva la clave, pero un refresh de lista o recarga genera otra. El backend usa el ID para la clave del intent y el timestamp para reconocer el pago nativo; `addTpvNativeOfflinePayment` no envía un identificador externo nativo estable. Si el primer AddPayments se aplicó pero su read-back/estado quedó incierto y la UI se reconstruye, se pierde la clave de recuperación original. Con lecturas retrasadas, existe riesgo de que no se reconozca el pago previo y se intente un segundo AddPayments. No se ha reproducido en Runtime.

**Corrección requerida (issue #1918):**
- Definir cómo representar un pedido con pagos online y offline, incluidos pagos parciales y mixtos, sin inventar el enum MIXTO.
- Leer `orderTransactions.listTransactionsForSingleOrder` y conciliar pagos aprobados e importes por método antes de generar cualquier movimiento fiscal/contable. Wix recomienda sumar cada pago por su medio, usando `userDefinedName` y después `siteLanguageName`.
- Si el writer actual no admite desglose multi-medio, conservar el estado operativo PAID de CitasF2 y enrutar el estado fiscal a MANUAL_REVIEW_REQUIRED/recuperación segura; no atribuirlo a WIX_PAYMENTS por defecto.
- Persistir una clave de intento estable por booking+sesión/operación hasta alcanzar resultado terminal; o usar identificador externo nativo estable si Wix confirma soporte y unicidad.
- Garantizar que un retry no duplique el pago Wix, el ledger TPV ni el movimiento fiscal; validar persistencia y read-back de cada etapa.
- Añadir pruebas offline de depósito online + saldo TPV offline (parcial, final y mixto), incluida recarga/refresh entre write y read-back.

**Fuentes oficiales Wix para B0-17:** [Add Payments REST/SDK](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/add-payments), [Order Transactions y desglose por medio](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/introduction?apiView=SDK), [List Transactions For Single Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/list-transactions-for-single-order?apiView=SDK), [onOrderPaymentStatusUpdated](https://dev.wix.com/docs/velo/events-service-plugins/e-commerce/events/on-order-payment-status-updated), [API Velo homónima wix-ecom-backend (Developer Preview; no usada por este código)](https://dev.wix.com/docs/velo/apis/wix-ecom-backend/order-transactions/add-payments).

**Grafo estático de los módulos de mayor tamaño (consumidores directos detectados en código; excluye docs y tests):**

| Módulo | Caracteres / líneas | Consumidores directos detectados |
|---|---:|---|
| `events.js` | 174.562 / 3.984 | `crons.js`, `bookingSaga.js`, `citasManager.web.js` y probe QA `webhookClaimConcurrencyProbe.web.js` |
| `reservas.web.js` | 131.589 / 2.959 | `citasManager.web.js`, `bookingSaga.js`, páginas Calendario de reservas 2, Página de servicio 2 y Confirmación de reserva |
| `crons.js` | 131.591 / 3.129 | Invocado por las 17 definiciones de `jobs.config`; no se ha localizado importador de código de producción |
| `bookingSaga.js` | 116.227 / 2.734 | `citasManager.web.js` |
| `tpvRepository.js` | 107.155 / 2.412 | `tpvAuditoria.web.js`, `tpvAdminMigrations.web.js`, `tpvExport.web.js`, `tpvCierresCore.js`, `tpvCaja.web.js`, `tpvRefunds.web.js`, `tpvCierres.web.js`, `tpvVentas.web.js`, `tpvMovimientos.web.js` |
| `bookingCore.js` | 105.420 / 2.714 | `events.js`, `crons.js`, `bookingSaga.js`, `citasManager.web.js` |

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

La Capa 0 **permanece AMARILLA / NO CERRADA**. B0-02/B0-02b están corregidos en las fronteras WebMethod revisadas; B0-03 está cerrado por alcance; B0-16 está corregido en el repositorio, con sincronización Wix Editor pendiente. Siguen abiertos issue #261 (ACL CMS Runtime), issue #290/B0-15 (P0 claims webhook y replay Runtime), issue #291 (P1 removeById condicional), B0-14 (persistencia/concurrencia), B0-17 (#1918), SDK drift (#1931) y pruebas Wix Runtime/tenant/E2E autorizadas. Ningún check offline acredita permisos efectivos, hooks, persistencia ni comportamiento de APIs nativas en el sitio publicado.


## Revalidación de errores públicos y permisos Web Module — 2026-12-28

**Código base vigente:** main@a5f35723aaacf24b821bd3e4a0d2ee691c680eac; último commit de código 48cf715a411c9bc7c598c5d6ed3d3272951085c3. PR #1924/#1926/#1927/#1928/#1930/#1933/#1939 integradas; Backend offline y Wix platform guards SUCCESS en main@48cf7.

| ID | Estado | Evidencia y criterio |
|---|---|---|
| B0-02 | **IMPLEMENTACIÓN PENDIENTE DE CI/MERGE** | responseUtils incorpora un serializador común que conserva el userMessage explícito de ActionableError, usa mensajes públicos estables por código, filtra códigos Wix WDE/WD/WIX y recurre a mensaje genérico para errores no reconocidos. Se migra el manejo público de bookingCore, citasManager, security.web, horario.web y reservas.web; exportService.web y fiscalAggregator.web ya usaban _toPublicError. Se añaden tests de proveedor, ActionableError, fallback y contratos de consumidores. |
| B0-03 | **CERRADO POR ALCANCE** | El endpoint ZONA MARIAN requiere miembros del sitio con roles de miembro, no colaboradores USER. Se mantiene Permissions.SiteMember. La documentación oficial Velo distingue SiteMember (miembros autenticados) de Admin (propietario y colaboradores). No se abre el endpoint a Anyone ni se amplía identidad. |

La auditoría de mensajes públicos se centra en envelopes de WebMethods. Los detalles técnicos pueden seguir apareciendo en logs backend sujetos a la política de logging; no deben copiarse a respuestas públicas. Los helpers internos eventLog/accountingLedger conservan errores de dominio para consumidores backend y no son WebMethods públicos directos; cada frontera pública debe serializar antes de devolverlos al navegador.

### Alineación Wix Editor clásico

La documentación oficial vigente para Wix Editor clásico muestra que los módulos backend públicos se declaran en archivos .web.js usando webMethod y Permissions importados de wix-web-module. Por tanto, wix-web-module no se clasifica como API legacy para este sitio. Los archivos .jsw sí están deprecated y no se encontraron .jsw activos. El paquete @wix/web-methods de la documentación del JavaScript SDK es otra superficie de Web Methods y no sustituye automáticamente a los Velo Web Modules del Editor clásico.

Fuente oficial:
- https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules
- https://dev.wix.com/docs/sdk/core-modules/web-methods/introduction

## Hallazgo adicional — security.web error serialization (2026-12-28)

`security.web.js` llamaba a `_toPublicError` en su manejador de errores sin importarlo desde `backend/responseUtils`. El fallo solo aparecía en la ruta de excepción; la ruta de éxito no lo detectaba. PR #1951 (merge commit `033d0b53f2cd7df38655a592f96019ba04f52a0f`) integra el import y una aserción contractual para evitar regresión. CI pre/post-merge SUCCESS. La autorización/roles no se modifican. Runtime Wix sigue pendiente.

## CMS removeById — revisión estática 2026-12-28

La implementación anterior ya hacía lectura STRONG y patch condicional, y verificaba `updatedItemIds`; sin embargo, no hacía lectura STRONG posterior y el test actual no simulaba una mutación de tipo entre lectura y patch. PR #1955 añade allowlist previa, lectura posterior, test de carrera, test de read-back divergente y rechazo de expiración nula. La condición CMS real y la persistencia siguen sin validarse en Wix Runtime; issue #291 permanece abierto.
