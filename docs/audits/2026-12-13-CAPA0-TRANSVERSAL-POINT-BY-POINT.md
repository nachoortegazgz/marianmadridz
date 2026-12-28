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
| B0-02 | **ABIERTO** | responseUtils._toPublicError conserva error.message. Sigue pendiente el inventario de códigos y el catálogo de mensajes públicos estables. No sustituir mensajes sin revisar los contratos de UI y los errores de dominio. |
| B0-03 | **CONDICIONAL / SIN CAMBIO** | security.web.js conserva Permissions.SiteMember. Wix define ese permiso para miembros del sitio. No se ha demostrado que el endpoint de ZONA MARIAN deba admitir colaboradores USER; tampoco se debe cambiar a Anyone sin resolver identidad y autorización de backend equivalentes. El guard TPV sigue siendo un flujo separado. |
| B0-04 | **CERRADO EN CÓDIGO** | PR #1904 centraliza isAdmin e isCajero en getStaffCollaboratorAccessContext; security.web.js reutiliza el mismo memberId/contactId para identificar a Marian y elimina las resoluciones duplicadas. Conserva permisos y semántica de roles. CI pre-merge PASS sobre head eb7085bb0a7aa6b972566587642d92094c1c0411: Backend offline y Wix platform guards. El merge commit es 07ebaa75b7a4cdcf17fb1bc2133d50d6f243a662; los checks post-merge deben verificarse por separado. |
| B0-05 | **CERRADO EN CÓDIGO; REDACCIÓN ACOTADA** | audit.js::_normalizeData aplica sanitizeContext(_cloneDeep(data)) antes de persistir. actionableError.test.mjs prueba redacción recursiva de email, teléfono, NIE, CIF, NIF y claves sensibles, incluida persistencia de auditoría. No afirmar redacción universal de cualquier PII o de texto libre no cubierto por patrones. |
| B0-14 | **PARCIALMENTE CERRADO; RUNTIME PENDIENTE** | _persistAuditRecord registra el fallo y propaga AUDIT_PERSISTENCE_FAILED; ya no es correcto el hallazgo histórico de que oculta el error. notifyOperationalAlert usa ID determinista, lectura previa, insert y relectura tras error. Se añaden pruebas offline para fallo de persistencia y entrega concurrente con la misma clave. El mock reproduce IDs duplicados con WDE0023; esto no sustituye una prueba de concurrencia en el CMS real. |
| B0-15 | **ABIERTO / CONDICIONAL** | Claims usan lease de 10 minutos, versión y CAS/fencing al completar o liberar. No hay evidencia Runtime de solapamiento ni prueba exhaustiva de idempotencia de cada efecto de cada handler tras expirar el lease. No ampliar lease ni añadir heartbeat sin revisar límites de ejecución y todos los consumidores. |

### B0-16 — logging de diagnóstico en widget publicado

**Estado: P2 / corrección recomendada.** La inspección estática de `#htmlWidgetCustomService.txt` en `main` encontró registros de objetos completos en consola del navegador: `renderService` registra el objeto de entrada del servicio (línea 422); el handler de `MM_CONTEXT` registra `message.payload` (línea 705); y el handler de `MM_BOOK` registra el objeto `error` (línea 658). También hay logs de errores de transporte que pasan el objeto `error` completo (línea 581).

No se ha demostrado que esos valores contengan datos personales de clientes. El riesgo confirmado es la exposición innecesaria de payloads y detalles internos en consola, y su disponibilidad en herramientas de diagnóstico del navegador.

**Corrección recomendada:** retirar los logs de objetos completos o sustituirlos por campos allowlisted y acotados (tipo de mensaje, código técnico estable, identificador de correlación). No registrar DTO de servicio, payloads, errores crudos ni stack traces en producción. Mantener mensajes funcionales seguros al usuario. Añadir contrato estático para evitar regresiones.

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

### Revisión del grafo de módulos de alta complejidad — 2026-12-28

Mapa estático de imports directos y puntos de entrada (no es un análisis dinámico de llamadas):

| Módulo | Consumidores / entrada verificados | Lectura de riesgo |
|---|---|---|
| `events.js` (~174,6 KB) | Entrada Velo de eventos; importado por `crons.js`, `bookingSaga.js` y `citasManager.web.js`. | No es importado desde páginas. Comparte lógica de webhooks, proyección de CitasF2 y recuperación con módulos de reservas; alta concentración de efectos. |
| `crons.js` (~130,4 KB) | Entrada programada desde `src/backend/jobs.config`; importa `events.js` y helpers de `bookingCore.js`. | Es un punto de ejecución autónoma con numerosos jobs. No refactorizar ni cambiar programación sin inventario por job, idempotencia y autorización. |
| `reservas.web.js` (~132 KB según inventario de la auditoría) | Importado por `src/pages/Pagina de servicio 2`, `src/pages/ConfirmacionReserva` y `citasManager.web.js`. | Web Module de frontera frontend/backend; conservar la API pública y no permitir imports frontend de helpers internos. |
| `bookingSaga.js` (~115,9 KB) | Consumido por `citasManager.web.js`; importa `events.js` y `bookingCore.js`. | El acoplamiento con eventos y core de reservas aconseja extraer solo límites puros, no dividir por tamaño. |
| `bookingCore.js` (~104,6 KB) | Consumido por `events.js`, `crons.js`, `bookingSaga.js` y `citasManager.web.js`. | Fan-in alto: cualquier cambio de persistencia, estado o locks puede afectar reservas, webhooks y jobs. |
| `tpvRepository.js` (~107,1 KB) | Consumido por 10 módulos TPV: `tpvExport`, `tpvAuditoria`, `tpvMovimientos`, `tpvCaja`, `tpvAdminMigrations`, `tpvCierresCore`, `tpvRefunds`, `tpvCierres`, `tpvVentas` y `tpvReservas`. | Repositorio compartido del ledger, locks y proyecciones. No extraer escrituras sin preservar secuencia/hash, idempotencia, lock físico y read-back. |

**Conclusión del grafo:** el tamaño es una señal de mantenibilidad, no evidencia autónoma de defecto. El acoplamiento más sensible está en `events.js` ↔ `bookingCore.js` ↔ `bookingSaga.js`/`crons.js`, y en el fan-in de `tpvRepository.js`. No se recomienda una refactorización masiva. Si se aborda, empezar por helpers puros sin efectos, con pruebas contractuales y un único consumidor por extracción.

### Revisión del diff TPV — commit `7183d0f` y flujo saldo reserva → pedido → ledger

El commit `7183d0f00f4c54448e633d0eb0989c18cb54986c` añadió al widget `#htmlTPV` el panel de saldos pendientes, los tipos de mensaje `BOOKING_BALANCES_LIST`/`BOOKING_BALANCE_SETTLE`, y el controlador `src/public/tpvPageController.js`; el test `tpv.booking-balance.controller.contract.test.mjs` valida el cableado. La implementación backend se encuentra en `src/backend/tpv/tpvReservas.web.js` y usa `tpvNativeCommerce.js` y `tpvRepository.js`.

**Controles verificados en código:**

1. La lectura consulta `CitasF2` en estado `PARTIALLY_PAID`, excluye F2, relee el pedido Wix original y contrasta orderId, bookingId, appId Bookings, estado APPROVED, moneda y pagos aprobados. Solo expone saldo verificable; las inconsistencias quedan como `REQUIRES_RECONCILIATION`.
2. La liquidación vuelve a resolver el colaborador Staff/Propietario y aplica rate limit en backend; exige sesión de caja abierta, la revalida dentro de `withTpvSessionLock`, valida UUID de intención, medio, importe y confirmación explícita de efectivo o pago externo.
3. No crea pedido POS. Añade el pago offline al pedido Wix original, con fecha derivada de la intención y comprobación de pagos previos, importe acumulado y estado de pedido; `tpvNativeCommerce.js` relee el pago y el estado del pedido.
4. `insertTpvEvent(TPV_COLLECTIONS.PAGOS, ...)` escribe en el ledger físico `MovimientosCaja` con secuencia/hash e idempotencia, y ejecuta la proyección de caja. Después se registra el evento de resultado en `ControlOperativo`.
5. F2 se rechaza como no liquidable. Los pagos externos exigen referencia y confirmación; los importes se convierten a céntimos y no pueden superar el saldo disponible.

**Hallazgo B0-17 — idempotencia de la intención no sobrevive al refresco del widget (P1).** En `#htmlTPV.txt`, `renderBookingBalances()` genera `bookingBalanceIntentId()` al crear cada botón (`settle.dataset.paymentIntentId`, alrededor de la línea 1892). El valor no se guarda en `sessionStorage`/`localStorage`; un refresco o reconstrucción del panel crea otra UUID. El backend deduplica por `paymentIntentId` mediante `appendTpvAudit`, pero no busca una intención previa sin resultado para el mismo `orderId` antes de aceptar otra UUID. Dentro de la misma vista el botón conserva la clave si falla la llamada; después de refrescar puede iniciarse una segunda intención mientras aún queda saldo. El límite de saldo evita superar el total, pero no evita un segundo parcial no deseado.

**Corrección mínima recomendada:** persistir una clave por `sessionId + bookingId` hasta que el backend devuelva pago y ledger verificados; adicionalmente, bloquear en servidor una intención nueva para el mismo pedido si existe otra intención sin evento `TPV_BOOKING_BALANCE_RESULT`. La recuperación debe reutilizar la misma clave, importe y medio. No liberar la clave por timeout, `WRITE_UNKNOWN`, `READBACK_PENDING` o resultado incierto.

**Hallazgo B0-18 — falta el cierre de proyección `CitasF2` tras liquidación TPV (P1).** `tpvReservas.web.js` registra pago nativo y ledger, pero no actualiza la proyección `CitasF2`. Si el pedido pasa a `PAID`, el endpoint devuelve/expone `PAID_AWAITING_SYNC` y la interfaz bloquea correctamente otro cobro. Sin embargo, el handler `wixEcom_onOrderPaymentStatusUpdated` deriva los pedidos cuyo canal no es `WEB` a `_routeNonWebOrderToManualReview`; esa ruta crea alerta y marca el evento, pero no sincroniza el estado de pago de `CitasF2`. La búsqueda del literal `PAID_AWAITING_SYNC` solo encontró el widget, `tpvReservas.web.js` y contratos de test; no hay consumidor ni reconciliador dedicado en `crons.js`.

**Impacto:** un pedido nativo completamente pagado puede dejar `CitasF2` en `PARTIALLY_PAID` y permanecer indefinidamente en conciliación manual. La UI evita un segundo cobro cuando detecta `PAID_AWAITING_SYNC`, pero el circuito carece de una acción técnica acreditada que cierre la proyección.

**Resolución necesaria:** definir y ejecutar una reconciliación de solo lectura contra el pedido Wix original, seguida de actualización idempotente/monótona de la proyección F1 en `CitasF2` (F2 debe seguir `EXEMPT`), con read-back y alerta si falla. La ruta debe permanecer separada de cualquier escritura fiscal/AEAT. No añadir jobs ni activar automatizaciones sin autorización específica; primero implementar el contrato y pruebas offline, después validar el flujo autenticado en Runtime.

### Evidencia y límites de la revalidación

- `main` después de PR #1914: `4d8de67b7483e2fc858d7e3203963a29bb04ec22`.
- Backend offline quality gates SUCCESS sobre ese SHA: run `52264327498`; Layer 1: 62 suites / 818 PASS; Layer 2: 44 suites / 425 PASS; suite completa: 196 suites / 1.653 PASS; ESLint SUCCESS.
- Documentation quality SUCCESS sobre el mismo SHA: run `52264327641`.
- Wix platform guards SUCCESS sobre el SHA de código `4e2a034867fa90416ef20b6cc758ebf5624c7129` (run `52263344832`); PR #1914 solo añadió documentación, no cambió código de aplicación.
- No se ejecutó Wix Runtime/tenant/E2E, ni se escribió en CMS LIVE, ni se creó pago. Los tests del flujo TPV saldo son contractuales/offline; no demuestran el comportamiento del proveedor ni concurrencia real.

### Criterio de cierre vigente

La Capa 0 **no se declara completa**. La frontera CMS y el contexto de identidad común tienen una base consolidada; quedan pendientes B0-02, la decisión de alcance B0-03, la validación real de B0-14/B0-15, la actualización controlada de paquetes SDK y las pruebas Wix Runtime/tenant/E2E autorizadas. Ningún check offline acredita por sí solo permisos efectivos, hooks, persistencia o comportamiento de las APIs nativas en el sitio publicado.
