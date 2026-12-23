> **RETIRADO / SUPERSEDIDO — 2026-12-22:** no ejecutar instrucciones de este documento que reactiven RawSourceOutbox, dispatch/captura RAW, recovery, parity o flujos PA-RAW. El propietario ordenó eliminar ese circuito. La fuente son las colecciones Wix originales y el exportador directo Wix/Graph está pendiente; SharePoint debe recibir copias fieles sin write-back. Power Automate solo alertas/conciliación. RawSourceOutbox fue eliminada de CMS (DELETE 200; GET 404 WDE0025) tras confirmar 0 filas. Ver STATE-NOW y WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE.

> **Estado y orden de ejecución supersedidos:** este documento conserva el detalle y las decisiones del corte original, pero sus estados de tareas, SHA, PR y prioridades no son actuales. No ejecutar su secuencia sin reconciliarla con [STATE-NOW](STATE-NOW.md) y [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md). La documentación histórica se conserva para no perder el razonamiento ni la evidencia.


> **Reconciliación vigente 2026-12-21:** las referencias históricas a `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` describen latches retirados de main, no gates efectivos actuales. Existen call sites parciales de productores (events, bookingSaga, TPV), pero el writer predeterminado no inyecta el adaptador Outbox requerido por `rawSourceWriterCore.js` y devuelve `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`. El wrapper fuerza `synthetic-qa`; no habilitar Graph ni inferir captura persistida. Consultar [STATE-NOW](STATE-NOW.md) y [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia).

> **ACTUALIZACIÓN 2026-12-17 — CAPA EXTERNA POST-MVP:** la especificación vigente de Power Automate es el catálogo único PA-01..PA-05 de [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md, sección 12](architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md). No crear flujos alternativos ni habilitar writers. El canal permanece post-MVP, read-only y NO-GO hasta completar inventario, permisos, solución exportada y pruebas. Los flujos tenant preexistentes deben inventariarse antes de cualquier retirada.

---

> **RECTIFICACIÓN VIGENTE 2026-12-13:** las referencias de esta versión que describen un sitio QA dedicado y biblioteca `Documents` quedan supersedidas. El único destino SharePoint es `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`. El código actual no contiene constantes hacia el sitio QA externo revocado: usa `SECRETS.GRAPH_SITE_ID` y `SECRETS.GRAPH_DRIVE_ID`, y compara ambos valores con los IDs canónicos antes de solicitar token Graph. Los valores efectivos de Secrets Manager no se han leído y el destino Runtime sigue sin acreditarse. La corrección de código está integrada por PR #1333; falta read-back desde Wix Runtime. El propietario confirmó perfiles SharePoint reconectados/permisos ampliados y consentimiento/app-only previamente verificado; el grant del sitio externo no acredita el sitio canónico. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`.

---

# Plan maestro de despliegue MVP — Marian Madrid

## P0 — CMS Draft maintenance (issue #1403)

**Estado: IMPLEMENTACIÓN INTEGRADA; ACEPTACIÓN WIX RUNTIME PENDIENTE.** PR #1404 y #1405 integran la política Draft, hooks CMS, allowlist de 16 colecciones propias, DAL administrativo y cuatro WebMethods protegidos. Evidencia: [auditoría técnica CMS Draft](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).

- PR #1404 merge: `528582d7e3b3a98a5ddd28353316e2b8088fd615`.
- PR #1405 merge: `820c8e9737609d4242ddc6dff33f0a704cec547a`.
- Backend offline post-merge run `49895146303` SUCCESS; Secret scanning run `49895146480` SUCCESS; Gitleaks full-history y Backend quality SUCCESS.
- En Draft no se exige backup persistente, snapshot CMS recuperable ni campos retroactivos `recordNature/testRunId` para editar/borrar registros existentes. Se permite mantenimiento controlado de colecciones propias.
- No modificar Wix Apps ni abrir `Permissions.Anyone`; no conceder permisos desde frontend.
- En `PRODUCTION_LOCKED` se rechazan todas las excepciones, incluso para `siteOwner`; se mantienen append-only y restricciones fiscales/laborales/contables.
- Runtime Preview, matriz de permisos real por usuario/complemento y prueba de rechazo de producción siguen pendientes.

**Documento rector de ejecución:** consolida el plan MVP-01..MVP-34 recibido el 2026-12-13 con evidencia del repositorio y las últimas auditorías.
**Baseline contrastado:** `main` incluye el merge de PR #1247 en `c8d3516b768bbd1897737811ac18a0f61f17390a`; PR #1245, #1246 y #1247 están fusionadas. PR #1247 superó Backend offline quality gates, Gitleaks y Documentation quality (runs 49099615337, 49099615339 y 49099615394).
**Release actual:** **NO-GO** hasta superar los gates de Runtime, aceptación y publicación de este documento.

Este plan sustituye como cola operativa a las listas históricas duplicadas. Las referencias T-xx y MVP-xx se conservan para trazabilidad. El estado se clasifica como: **HECHO** (evidencia explícita), **PARCIAL** (solo parte del criterio acreditado), **PENDIENTE** (sin evidencia suficiente), **CONDICIONADO** (solo aplica si se confirma la condición). Un merge, test offline, lectura de esquema o estado declarado no equivale a Runtime.

## 1. Alcance y barreras de despliegue

### MVP incluido
- **Capa 0:** integridad de datos, DAL, auditoría, locks, rate limiting, secretos y jobs controlados.
- **Capa 1:** catálogo Bookings sincronizado (último corte 94/94 IDs y duraciones), reservas simples y duales F1 + exposición + F2, checkout ONLINE y recorrido PRESENCIAL, confirmación, cancelación y reprogramación.
- **Capa 2:** apertura de caja, TPV v3, pagos parciales/cancelación, devoluciones en efectivo, Ticket X, Cierre Z con doble recuento y panel ZONA MARIAN.

### Barreras que permanecen apagadas
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `AEAT_ENVIRONMENT_CONFIG` en `TEST_EXTERNAL` y `PRODUCTION_APPROVED=false`. No firma/QR/remisión productiva.
- No habilitar writer SharePoint: el writer predeterminado carece de adaptador Outbox y no hay captura persistida demostrada. Resolver ACL, entorno sintético aislado, grant app-only específico del sitio canónico y read-back Wix Runtime antes de integrar transporte. No depender del latch retirado `EXTERNAL_INTEGRATION_READ_ONLY`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false`.
- Power Automate no puede convertirse en escritor duplicado: Wix/Graph es el escritor único de datos/artefactos cuando la integración se autorice; Power Automate queda para alertas y conciliación.
- No ejecutar cargos reales, publicaciones, escrituras de negocio ni mutaciones económicas históricas sin autorización y entorno de prueba validado.

### Excepción TPV
El canon documenta `Permissions.Anyone` en WebMethods TPV v3 bajo token Wix activo USER/MEMBER y aceptación previa del propietario. No se debe añadir RBAC paralelo por iniciativa propia. Antes de liberar, auditar permisos nativos de páginas `/tpv` y `/zona-marian`, confirmar que la excepción sigue aceptada para usuarios SiteMember y documentar el resultado.

## 2. Cola maestra MVP — tareas atómicas

### Fase MVP-1 — inspección técnica previa

| ID | Trabajo consolidado | Estado y evidencia / criterio de cierre |
|---|---|---|
| MVP-01 / T-01 | Revisar todos los handlers de `src/backend/events.js`; identificar contrato Bookings V2 SDK Events frente a V1 Velo Events retirados. | **PARCIAL — inspección estática cerrada**: los ocho exports y wrappers se contrastaron con documentación oficial; prefijos Created/Rescheduled `wixBookings_` y Confirmed/Canceled `wixBookingsV2_` son correctos. No se encontró export V1 que justifique migración. Runtime sigue pendiente porque Wix no ejecuta backend events en Preview. Evidencia: `docs/audits/2026-12-13-WIX-EVENTS-CONTRACT-REVALIDATION.md`. |
| MVP-02 / T-02 | Migrar la confirmación operativa de pagos de reservas fuera de `registerBookingPayment()`; conservar `updateCajaActualFromMovement()`, `queueFiscalRecovery()` y el verificador histórico. | **PARCIAL — dependencia legacy retirada del flujo de confirmación**: PR #1400/#1401/#1402 integradas. `citasManager.confirmPayment` verifica Wix Orders, delega la reparación `CitasF2` en `events.js::reconcilePendingCitasPaymentProjectionInternal` y persiste `PAYMENT_CONFIRMED`; no invoca `registerBookingPayment` ni crea movimiento fiscal. `registerBookingPayment` y `registerManualTransaction` siguen como tombstones fail-closed. La reconciliación operativa PAID no equivale a ledger fiscal `RECORDED`: el movimiento debe existir/verificarse o quedar `PENDING_RECOVERY`/`MANUAL_REVIEW_REQUIRED`; falta completar y validar la ruta fiscal canónica de pagos online con payload completo, idempotencia `ORDER-{orderId}` y Runtime. `crons.js` no invoca el tombstone. `runPendingCompensationsJob` aún debe excluir de forma segura las 3 compensaciones QA sin `QA_SYNTHETIC_DISPOSITION` antes de publicar; no reintentar ni fabricar movimientos. Evidencia: `docs/audits/2026-12-16-CONFIRM-PAYMENT-CANONICAL-RECONCILIATION.md` y `docs/STATE-NOW.md`. |
| MVP-03 / T-03 | Revisar los 17 jobs declarados en `src/backend/jobs.config`, EOF de `internalConfig.js`, escrituras, alertas y dependencias. | **PARCIAL**: inventario actual de 17 jobs (`src/backend/jobs.config`) y clasificación estática; falta verificar comportamiento Runtime/aislamiento y reconciliar efectos de cada job. |
| MVP-04 / T-04/T-05 | Completar lectura de tramos no revisados de `bookingSaga.js`, `reservas.web.js`, `citasManager.web.js`, `bookingCore.js`, página Calendario; TPV web/repository/controller, HTML y runner E2E. | **PENDIENTE** como paquete de inspección final. Registrar por archivo los callers, efectos y pruebas requeridas; no repetir diagnósticos ya cerrados. |
| MVP-05 / T-06 | Inventariar mocks de `src/backend/tests/` (d–z), límites y comportamiento Wix simulado/no simulado. | **PENDIENTE**. Resultado: matriz mock → API/efecto → cobertura real faltante. |

### Fase MVP-2 — correcciones obligatorias de código y CI

#### Capa 0 — datos, seguridad, locks y CI

| ID | Trabajo consolidado | Estado y criterio |
|---|---|---|
| MVP-06 / T-14 | Verificar hooks de inmutabilidad `AeatFiscalLedger_beforeUpdate` y `beforeRemove`; confirmar entidad de auditoría real. | **PARCIAL / REVALIDADO EN CÓDIGO**: `data.js` implementa ambos hooks para `AeatFiscalLedger`; `LogsAuditoria` no es una colección activa y no debe recibir hooks ficticios. Falta prueba de hooks en Wix CMS/Runtime y read-back de configuración desplegada. |
| MVP-07 / T-16 | Alinear `audit.js::logAudit` con el esquema real de auditoría. | **HALLAZGO ORIGINAL NO VIGENTE**: la implementación actual persiste auditoría general en `ControlOperativo`; no usa `LogsAuditoria`. El tratamiento general es best-effort por decisión documentada; alertas críticas tienen ruta propia. No crear ni migrar a una colección inexistente. |
| MVP-08 / T-17 | `consistentRead:true` en claims; migrar re-claim de lease y robo de lock a CAS condicional por versión/token mediante `bulkPatchItems`. | **PENDIENTE**; probar expiración concurrente y un único ganador. |
| MVP-09 / T-19 | Prefiltro acotado en memoria en `security.js` antes de `ControlOperativo` para mitigar cuota Wix Data WDE0014 en endpoints públicos. | **PENDIENTE**; medir ráfagas y no sustituir el rate limiter durable. |
| MVP-10 / T-21 | Revalidar caché de staff y consistencia de origen. | **HALLAZGO ORIGINAL NO VIGENTE PARA `staff.js`**: el módulo usa LRU en memoria y Bookings Staff Members / Contacts API; no lee `ControlOperativo`. No añadir `consistentRead` sin localizar el `staffCache` persistido real. La invalidación local existe mediante `invalidateStaffCache()`. |
| MVP-11 / T-44 | Corregir deadline en todas las ramas `continue` de `_acquireAccountingLedgerLock`; migrar `_markEntryClaim` a CAS. | **PENDIENTE**; prueba de timeout finito y carrera concurrente. |
| MVP-12 / T-43 | Revisar `aeatGatewayBridge.web.js`: comprobar import/callers reales y restringir los cuatro WebMethods a Admin + `requireAdmin` si permanecen expuestos. | **FIX EN RAMA**: import correcto; cuatro WebMethods cambian a `Permissions.Admin` + `requireAdmin`, con test contractual. CI y Wix Runtime pendientes. El actor interno `system` del cron no cambia. |
| MVP-13 / T-13/T-12 | Alinear Node 24, guardas de URL Preview y reglas ESLint. | **PARCIAL**: ajuste Node 24 integrado mediante PR #1247 con CI SUCCESS. No reactivar `@wix/cli/no-invalid-backend-import` mientras el plugin falle antes de analizar imports; mantener guardas propias y comprobar guard de URLs en CI. T-12 no se generaliza sin consumidores. |

#### Capa 1 — reservas y UI

| ID | Trabajo consolidado | Estado y criterio |
|---|---|---|
| MVP-14 / T-23 | Migrar handlers V1 solo si MVP-01 demuestra uso real de V1; idempotencia mediante `webhookEventClaims.js`. | **CONDICIONADO**: auditoría previa no encontró evidencia de handlers V1; confirmar SDK y no migrar por suposición. |
| MVP-15 / T-24/T-25 | Resolver identidad de miembro antes de rate limit en `confirmPayment`; CAS en `bookingCore._writeTransaction`; lock en `rescheduleDualBookings`. | **PARCIAL**: CAS versionado integrado por PR [#1258](https://github.com/nachoortegazgz/marianmadridz/pull/1258). PR [#1259](https://github.com/nachoortegazgz/marianmadridz/pull/1259) resuelve `sessionMemberId` antes del rate limit de `confirmPayment` y usa bucket por miembro; CI offline/SDK/ESLint/Documentation/Gitleaks SUCCESS. `rescheduleDualBookings` implementa locks originales/destino en orden canónico, heartbeat y liberación token/versión; `CM-DRJ-04` cubre el contrato de lock y fencing. Pendiente: prueba de concurrencia real y Runtime. `Permissions.SiteMember` se mantiene; el acceso USER colaborador no se habilita sin mapeo oficial de identidad. Evidencias: `docs/audits/2026-12-13-BOOKING-TRANSACTION-CAS.md` y `docs/audits/2026-12-13-CONFIRM-PAYMENT-IDENTITY-RATE-LIMIT.md`. |
| MVP-16 / T-27/T-28 | Recuperar confirmación online sin contexto lightbox mediante query + WebMethod autenticado; reemplazar `innerHTML` de dual info por DOM/textContent. | **PARCIAL**: DOM seguro integrado por PR #1261; fallback de query `bookingId/displayToken` integrado por PR #1271 y reutiliza `getConfirmedBookingForDisplay`, que verifica ownership de miembro en servidor o consume displayToken de un solo uso. Pendiente validar URL de retorno real y checkout en Wix Runtime. |
| MVP-17 / T-29/T-30/T-31/T-33 | Guardia anti-notificación QA, interceptar web-module en E2E readonly, limpieza post-test, caso ONLINE y rechazo de `dateYmd` discrepante. | **PARCIAL — correcciones en rama**: `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED` permanece false; confirmación presencial fuerza `participantNotification.notifyParticipants=false` y `sendSmsReminder=false`; el test simple cubre Cart V2 ONLINE sin confirmación manual; `bookingCore` y `bookingUtils._buildPairFingerprint` rechazan `dateYmd` discrepante respecto a `slotStart`/`f1Start`; `_fetchLiveRevision` ya no usa revisión CMS obsoleta si falla el read-back Wix. El runner read-only aborta POST nativo y bloquea `MM_BOOK` antes del handler Velo, con contador en reporte. Se cierran contextos y se elimina storage state privado; reservas sintéticas sandbox-write se retienen para inspección manual (sin cancelación automática). Runtime y routing nativo Wix siguen sin certificar. Evidencia: `docs/audits/2026-12-13-BOOKING-ONLINE-NOTIFICATION-DATE.md`. El runner read-only aborta POST nativo y bloquea `MM_BOOK` antes del handler Velo, con contador en reporte. Se cierran contextos y se elimina storage state privado; reservas sintéticas sandbox-write se retienen para inspección manual (sin cancelación automática). Runtime y routing nativo Wix siguen sin certificar. Evidencia: `docs/audits/2026-12-13-BOOKING-ONLINE-NOTIFICATION-DATE.md`. |

#### Capa 2 — TPV, caja y Cierre Z

| ID | Trabajo consolidado | Estado y criterio |
|---|---|---|
| MVP-18 / T-35 | Migrar el consumidor de `registerBookingPayment()` a la escritura fiscal canónica preservando `ORDER-{orderId}` e idempotencia. | **BLOQUEADOR P0 — writer legacy retirado; migración funcional pendiente**: `registerManualTransaction` conserva `Permissions.SiteMember` + guard Staff y devuelve `LEGACY_FISCAL_WRITES_DISABLED`; `registerBookingPayment` devuelve el mismo error estructurado sin efectos económicos. Ya no existe signer/QR legacy en `cajas.web.js`. `citasManager.confirmPayment` todavía depende del tombstone y falla de forma explícita antes de proyectar el pago. No reactivar el writer antiguo; migrar con payload fiscal completo, idempotencia, recuperación y pruebas Runtime. No se encontró caller interno en páginas/HTML del repositorio fuera del propio WebMethod y sus tests; posibles consumidores en HTML del Editor Wix no están inventariados, por eso se conserva el tombstone. |
| MVP-19 / T-36 | Reconciliar `WIX_REFUND_STARTING` consultando `listTpvNativeOrderRefunds(sale.orderId)` antes de dejar devolución bloqueada. | **PENDIENTE**; tests de reintento, devolución completada externamente y cierre Z. |
| MVP-20 / T-38/T-39 | Corregir protocolo `reply(type_RES,result,message)` y mapeo `mapTpvCashierState` (openingCash/openedBy/closedBy/ticketCount). | **PARCIAL — corrección en rama**: `reply()` correlaciona con el objeto `message`; `openingCash` toma el valor de sesión abierta y `ticketCount` por medio procede de `paymentCountByMethod` calculado desde pagos. `openedBy` usa la identidad del DTO/proyección. `closedBy` sigue sin fuente en el DTO y no se inventa. Tests offline añadidos; runtime y read-back visual pendientes. |
| MVP-21 / T-40 | Sustituir prompts/confirmaciones de Cierre Z por modal accesible de doble recuento. | **PENDIENTE**; teclado, lector, accesibilidad y confirmación de dos recuentos. |
| MVP-22 / T-41/T-42/T-53 | Desacoplar `paymentIntentId` de `saleId`; extender lock en operaciones largas; cerrar sesión ante fallo E2E; regresiones. | **PENDIENTE**; no liberar con lock expirado ni sesión residual. |

### Fase MVP-3 — Wix Dashboard, Editor, CMS y gobernanza

| ID | Trabajo consolidado | Estado y evidencia / criterio |
|---|---|---|
| MVP-23 / T-07/T-08 | Resolver estado Draft/HTTP 404 del sitio/dominio y plan de publicación controlada; documentar SHA Velo y política Test Site. | **PENDIENTE**: causa del Draft/404 y publicación no acreditadas. No publicar como atajo de diagnóstico. |
| MVP-24 / T-09 | Verificar SHA Velo sincronizado y `uiVersion` 15941 frente a `wix.config.json`. | **PENDIENTE**; requiere read-back desde Wix Editor, no basta GitHub. |
| MVP-25 / T-10/T-11/T-34 | Auditar permisos de páginas /tpv y /zona-marian, roles staff/propietario, colaboradores y páginas legacy; confirmar excepción TPV. | **PARCIAL**: PR #1247 corrige referencias de página en código, pero no acredita configuración Editor. Mantener Bookings nativo y no borrar páginas por heurística. |
| MVP-26 / T-15/T-18 | Reconciliar permisos y esquema CMS por colección/operación/identidad; verificar índices reales. | **PARCIAL, con corrección al plan original**: Data Permissions API live 2026-12-15 devuelve `PRIVILEGED` en itemRead/Insert/Update/Remove para MovimientosCaja, LibroAsientosContablesDetalle, HistoricoCierresZ, RegistrosHorariosStaff, CajaActual, ControlOperativo, CitasF2, MapaStaff, AeatFiscalLedger y AeatFiscalOutbox; specialPermissions=0. `PaquetesGestoria` no existe. `ConfigRegistroJornada` es CMS_EDITOR pero no es ledger de fichajes. Falta probar en Runtime que los escritores backend elevados siguen insertando. `LogsAuditoria` no existe en el sitio inspeccionado. `RawSourceOutbox` sí existe: revisión 19, 35 campos, cero registros y permisos de elementos PRIVILEGED en lectura/inserción/actualización/borrado (read-back documentado en `docs/audits/2026-12-13-CURRENT-GATE-CONSOLIDATION.md`). No afirmar que índices completos estén verificados. No elevar todo a ADMIN ni afirmar que los índices completos están verificados. Reconciliar vocabulario de colección vs Data Permissions API y obtener matriz efectiva. |
| MVP-27 / T-20 | Confirmar plan Wix para crons */15 y */30; inventariar Automations, webhooks y notificaciones nativas; aislar QA con plan de reanudación. | **PARCIAL**: `jobs.config` declara 17 scheduled jobs. Wix Automations devuelve 161 registros, 10 ACTIVE PREINSTALLED (7 con cambio de estado bloqueado y 3 sin esos bloqueos), 151 INACTIVE. El sitio está DRAFT. Plan contratado, clasificación completa de acciones y aislamiento Runtime siguen pendientes. |
| MVP-28 | Verificar antes de publicar las tres barreras: AEAT false, SharePoint read-only true, clocking writes false/adjustments false. | **PENDIENTE DE READ-BACK FINAL** por SHA/entorno. No basta el valor histórico en documentación. |

### Fase MVP-4 — Wix Runtime / Test Site

| ID | Trabajo consolidado | Estado y criterio |
|---|---|---|
| MVP-29 / T-22/T-26/T-28/T-40/T-54 | Prueba controlada de Secrets Manager, node:crypto, event.origin en iframes y compatibilidad real backend. | **PENDIENTE**; registrar salida real por componente, sin secretos/PII. |
| MVP-30 / T-29/T-31 | Ejecutar smoke Runtime, E2E readonly y E2E reservas simple/dual, ONLINE, cancelación y reprogramación. | **PENDIENTE / BLOQUEANTE**; pairToken, gap, add-ons, idempotencia, concurrencia, compensación, pagos aprobado/rechazado/abandono/reintento, read-back y notificaciones aisladas. |
| MVP-31 / T-41/T-42/T-54 | E2E TPV autenticado QA: apertura, venta, pago parcial, timestamp transacción, reembolso, Ticket X y Cierre Z doble recuento. Reconciliar históricos #10032/#10033/#972. | **PENDIENTE / BLOQUEANTE**; no alterar/cerrar registros económicos históricos sin reconciliación y autorización. Probar primero en datos sintéticos aislados. |

### Fase MVP-5 — gate de salida y despliegue

| ID | Trabajo consolidado | Estado y criterio |
|---|---|---|
| MVP-32 / T-52 contención | Verificar que `FLUJO CIERRE Z DIARIO` y `FLUJO REGISTRO CONTA` siguen Off; inventariar flujos PA-01..05 y evitar escritores duplicados. | **PARCIAL**: STATE-NOW indica los dos flujos desactivados por decisión de arquitectura; falta read-back actual y auditoría de acciones. |
| MVP-33 | Validar hardware, resolución, navegación TPV/ZONA MARIAN y notificaciones nativas en dispositivo real. | **PENDIENTE**. |
| MVP-34 | CI completo verde en SHA final main, sincronización SHA en Wix Editor, publicación controlada y aceptación expresa del propietario. | **PENDIENTE / GATE FINAL**. No publicar antes de MVP-01..33 aplicables y evidencia de seguridad. |

## 3. Post-MVP — no bloquea la primera salida MVP

Estos trabajos se conservan en backlog separado y no deben mezclarse con los gates de reservas/TPV. Tampoco se habilitan automáticamente por desplegar el MVP.

| ID | Trabajo | Estado consolidado |
|---|---|---|
| B6-01 / T-47 | Aprobar/provisionar colección CMS `RawSourceOutbox` en el sitio Wix destino. | **PARCIAL**: `RawSourceOutbox` existe según lectura histórica (revisión 19, 35 campos, cero registros; no revalidado en este corte). Hay call sites parciales de productores, pero `rawSourceWriter.js` no inyecta el adaptador `createRawSourceOutboxAdapter`; el core devuelve `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`. No hay persistencia Runtime demostrada. No reutilizar `RegistroIntegracion` ni `AeatFiscalOutbox`. |
| B6-02 / T-49 | Fijar transporte binario RAW al sitio/biblioteca canónica, allowlist, create-only, read-back y SHA-256. | **PARCIAL EN CÓDIGO**: el transporte y el guard de destino canónico existen; no hay writer predeterminado conectado al Outbox ni destino Runtime/read-back probado. Los latches globales de solo lectura fueron retirados; no usarlos como protección. No significa writer habilitado ni E2E. |
| B6-03 / T-48/T-50 | Cursor/recovery O(N), caché token Graph y manejo de `Retry-After`. | **PENDIENTE**: pruebas de paginación, throttling, retry/backoff y concurrencia. |
| B6-04 / T-51 | Preparación física SharePoint QA y E2E Wix→Graph app-only→SharePoint→read-back SHA-256. | **PENDIENTE / BLOQUEADO**: el sitio QA externo, biblioteca Documents y su grant están revocados para este proyecto. El destino canónico está identificado y sus ocho raíces lógicas documentadas; falta verificar subárbol QA/ACL y grant app-only específico del sitio canónico, desplegar y leer `targetMatchesCanonical` desde Wix Runtime y completar E2E con read-back SHA-256. |
| PA-01..PA-05 | Solución `MM_RawSource_Integration`, connection references, autenticación, alertas/conciliación, dead-letter y pruebas. | **PENDIENTE**: diseño existe; configuración/acciones no certificadas. Flujos existentes deben permanecer Off hasta auditoría. |
| M365-SEC | Environment Admin, MFA, Break Glass, Exchange admin, ACL efectiva, auditoría/retención/DLP/protección borrado. | **PENDIENTE**; comprobar identidad y licencia en tenant con read-back nominal. |
| B5-04 / T-45/T-46 | Fiscalidad AEAT/Veri*Factu, multi-IVA/céntimos, XSD, firma, hash, QR y PRs fiscales. | **DIFERIDO**; mantener TEST_EXTERNAL aislado y producción deshabilitada. Requiere revisión fiscal especializada y autorización. |
| T-32 | Jornada laboral RD 8/2019, hash previo, secuencia y lock. | **DIFERIDO**; escrituras y ajustes apagados. |
| T-37 | Devoluciones TPV en pagos mixtos/no efectivo. | **DIFERIDO** salvo cambio expreso de alcance MVP. |
| Inventario / contabilidad | Escritor de inventario y proyecciones/documentos contables. | **DIFERIDO** hasta contrato aprobado; no crear colecciones ni writers por símbolos huérfanos. |

## 4. Secuencia de ejecución y dependencias

1. **Cerrar MVP-1** (MVP-01..05): inspección completa de callers, eventos, jobs y mocks; evita parches a ciegas.
2. **Resolver seguridad/integridad Capa 0** (MVP-06..13), sin reactivar reglas Wix CLI defectuosas ni cambiar permisos por inferencia.
3. **Cerrar reservas** (MVP-14..17), integrar y validar la corrección transaccional de PR #1247, después ejecutar Runtime simple/dual y checkout.
4. **Cerrar TPV/caja** (MVP-18..22), preservando compensaciones y contratos de pagos legacy; no tocar históricos económicos.
5. **Gobernanza Wix** (MVP-23..28): publicación, SHA Velo, permisos de páginas/CMS, crons y barreras con evidencia del entorno exacto.
6. **Runtime** (MVP-29..31): solo en entorno sintético aislado, con limpieza y notificaciones protegidas.
7. **Aceptación** (MVP-32..34): verificar flujos Off, hardware, CI SHA final, sincronización y aprobación.

## 5. Criterios de cierre

Cada tarea requiere evidencia apropiada y referencia al SHA/entorno:
- **Código:** diff revisado y tests de regresión.
- **CI:** Layer 1, Layer 2, suite completa, SDK verifiers, ESLint, secret scanning y auditoría de dependencias cuando el workflow la ejecute.
- **Wix config/CMS:** read-back desde Editor/API con identidad, colección, operación y permiso efectivos.
- **Runtime:** fecha, SHA Velo, entorno, caso, resultado, IDs sintéticos y trazas anonimizadas.
- **Datos/finanzas:** reconciliación de origen/destino y aprobación antes de mutar.
- No cerrar tarea por documentación, mock, test unitario, merge, HTTP smoke o lectura de esquema aislados.

## 6. Bloqueos de salida vigentes

1. Correcciones de PR #1247 integradas con Backend, Gitleaks y Documentation SUCCESS. Los tests offline no sustituyen Runtime ni cierran el resto de MVP-15.
2. Reservas F1/F2 y checkout sin Runtime E2E.
3. TPV/caja sin Runtime E2E.
4. Wix Dashboard/Editor: Draft/404, SHA Velo, páginas y permisos pendientes de read-back.
5. CMS y barreras requieren reconciliación final por entorno.
6. Flujos/automatizaciones y notificaciones no tienen certificación de aislamiento.

**Veredicto:** NO-GO hasta cerrar gates MVP aplicables. SharePoint/Power Automate RAW no bloquea la primera salida MVP según el alcance aprobado aquí; permanece Post-MVP y read-only.

## 7. Historial de reconciliación
- PR #1245 fusionada: transporte binario RAW fijado a QA; writer sigue apagado.
- PR #1246 fusionada: checklist BUG-001..016 incorporada.
- PR #1247 fusionada en `c8d3516b768bbd1897737811ac18a0f61f17390a`; Backend, Gitleaks y Documentation SUCCESS. Runtime sigue pendiente.
- Evidencia más reciente de SharePoint QA: `docs/STATE-NOW.md` y `docs/operations/SHAREPOINT-RAW-QA-PROVISIONING.md`.
