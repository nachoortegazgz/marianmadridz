## Reconciliación vigente F1-T5 y merges — 2026-12-22

# Reconciliación vigente — 2026-12-23 (main tras merge PR #1637)

- TPV MEMBER: guard backend por roles Wix exactos; MEMBER STAFF/PROPIETARIO ya no requiere mapping Bookings Staff. USER colaborador mantiene identidad Bookings Staff. Runtime autenticado pendiente.
- CMS QA: anotaciones sintéticas role-authorized en `QAE2ESimulaciones`; permisos CMS no se abren al público; writer permite solo insert en esa colección.
- SharePoint: rawPayload eliminado de worker Graph; dominios de negocio emiten solo metadatos opacos. Dominio QA manual owner-only con allowlist y ruta separada. General sync y cron cerrados.
- Reservas duales: reprogramación individual de F1/F2 rechazada; dual requiere exactamente dos fases y recurso común. Wix Runtime y bloqueo de acciones nativas individuales pendientes.
- PR #1637 MERGED en main (squash SHA `2a90e642b62fb6ff51247cd896934d6d24792b7e`). La auditoría detallada está en [2026-12-23-TPV-ROLES-QA-ANNOTATIONS-DUAL-INTEGRITY](audits/2026-12-23-TPV-ROLES-QA-ANNOTATIONS-DUAL-INTEGRITY.md). CI final SUCCESS: Layer 1 758 PASS, Layer 2 397 PASS, suite offline 1.525 PASS, P0/SDKs/ESLint SUCCESS. Runtime E2E sigue pendiente.

---


- GitHub main HEAD: 73bfc8e40bc0edd669974ab1a0aeb1d7aec695a3.
- PR #1600 documental: MERGED en d8282f6ffc4a4a540ad2c07a3a0c05666d5474ab. Documentation quality 51105627701 y Backend offline 51105627593: SUCCESS.
- PR #1601 Test Site read-only: MERGED en 73bfc8e40bc0edd669974ab1a0aeb1d7aec695a3. Backend offline 51106238976 y Wix platform guards 51106238930: SUCCESS.
- CI post-merge del HEAD actual: Backend offline 51106692232 y Wix platform guards 51106691340 estaban QUEUED en el último sondeo. No confundir CI de PR con CI post-merge.
- PR abiertas: 0 en el corte consultado.
- F1-T5 está implementada en código para ocho dominios, pero Runtime Wix/Graph, upload/read-back y conciliación E2E siguen NOT RUN. SHAREPOINT_SYNC_CONFIG.ENABLED=false; mantenerlo cerrado.
- PR #1601 separa el Test Site marcado ?rc=test-site del Wix Editor External Preview y fuerza read-only en Test Site; los gates de PR pasaron. No implica validación Runtime ni escritura E2E.

---


## Rectificación de arquitectura y estado de retirada — 2026-12-22

El objetivo ya no es completar ni conectar un flujo RAW/Outbox. El propietario confirma que se elimina RawSourceOutbox y todo su grafo de captura/recovery. La fuente son las colecciones Wix personalizadas originales; SharePoint conserva copias derivadas mediante mapping aprobado y sin mutar el origen.

- Wix CMS: DELETE RawSourceOutbox HTTP 200; GET posterior HTTP 404 WDE0025. Recuento previo al borrado: totalCount=0; ausencia verificada.
- PR #1584 integrada en main (merge SHA 27d3caf68f48d573fcf0e44f3162aeb931566ea4): elimina productores laterales, writer/dispatcher/outbox/recovery, endpoints, panel, cron, allowlist y validación de la colección; preserva persistencia de dominio y el C3 separado.
- Contrato offline y CI de PR: PASS (Backend quality gates, platform-guards y Markdown local links). Checks post-merge del merge SHA: queued en la última lectura; Wix Runtime no sincronizado.
- Exportación general de colecciones fuente a SharePoint, mapping campo a campo, control de revisiones y read-back: todavía no implementados ni certificados.
- Power Automate: únicamente alertas y conciliación; no writer ni extractor de Wix.
- Release NO-GO; no se han realizado escrituras Wix/SharePoint ni publicación.

# Trazabilidad de requisitos, contratos, código y evidencia

**Corte de auditoría:** 2026-12-21.  
**Rama auditada:** `docs/reconcile-main-evidence-20261221`.  
**Código funcional de referencia:** `main` en `70eaf572a201e3e935a381328b3a8003cb0c1db1` (la PR #1498 contiene cambios documentales; los archivos funcionales inspeccionados conservan su contenido de esa base).  
**Propósito:** evitar que un objetivo se considere implementado por existir una guía, un test estático o un componente aislado.

**Leyenda:** `CODE` = verificado por inspección del SHA; `OFFLINE/CI` = test ejecutado en CI; `RUNTIME` = ejecución Wix autenticada; `TENANT` = configuración externa leída; `READ-BACK` = persistencia verificada desde el sistema propietario. La ausencia de evidencia se marca `NOT RUN` o `BLOCKED`, nunca PASS.

## 1. Resultado ejecutivo

| Dominio | Contrato | Implementación localizada | Suites/gates localizados | Evidencia actual | Estado de cierre |
|---|---|---|---|---|---|
| CMS Draft | [Auditoría CMS](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md), [Wix contract](WIX-DEVELOPMENT-CONTRACT.md) | `cmsMaintenance.web.js`, `security.js`, `dataAccess.js`, `dataAccessPolicy.js`, `cmsDraftMaintenancePolicy.js`, `data.js`, `internalConfig.js` | `cmsDraftMaintenancePolicy.contract.test.mjs`, `cmsDraftMaintenanceServerScope.contract.test.mjs`, `cmsMaintenanceDalWeb.contract.test.mjs`, `data.hooks.test.mjs` en Layer 2 | CI offline PASS en SHA `2421594...`; Runtime USER/MEMBER, lifecycle guard y hook scope multi-instancia NOT RUN | **BLOCKED Runtime y discrepancias CRUD** |
| Seguridad transversal | [AI operating contract](AI-OPERATING-CONTRACT.md), [Wix contract](WIX-DEVELOPMENT-CONTRACT.md), issue [#1616](https://github.com/nachoortegazgz/marianmadridz/issues/1616) | `security.js::getTpvIdentityContext`, `requireTpvStaffCollaboratorAccess`, `requireTpvMarianManager`; WebMethods `Permissions.Anyone` con guards | `tpv.web-modules.contract.test.mjs`, `staff.identity.contract.test.mjs`, `members.sdk.contract.test.mjs`, `tpv.write-rate-limit.contract.test.mjs` | Código y CI offline PASS; guard actual usa Bookings Staff + `ROL_WEBSITE.*`, no verifica `ROL MIEMBROS STAFF/PROPIETARIO`; SDK V2 backend sin método de roles documentado; Runtime USER/MEMBER NOT RUN | **P0 ARCHITECTURE BLOCKED; NOT ACCEPTED** |
| Reservas | [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md), [Wix contract](WIX-DEVELOPMENT-CONTRACT.md) | `reservas.web.js`, `booking/bookingSaga.js`, `events.js`, proyección `CitasF2` | `reservas.web.test.mjs`, `booking.availability.saga.test.mjs`, `qa.simple-booking.writer.offline.test.mjs`, `qa.dual-booking.writer.offline.test.mjs`, `booking.core.concurrency.test.mjs`, `events.native-booking-sync.test.mjs` | CI offline PASS; Booking V2 Runtime, saga completa y read-back de ambas fases NOT RUN | **NOT ACCEPTED Runtime** |
| TPV / caja | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [README TPV](../src/backend/tpv/README.md) | `tpvVentas.web.js`, `tpvCaja.web.js`, `tpvRepository.js`, `tpvCierres.web.js` | `tpv.session-open.readback.contract.test.mjs`, `tpv.physical-ledger.contract.test.mjs`, `tpv.caja-reconciliation.repository.test.mjs`, `tpv.caja-reconciliation.core.test.mjs`, suites Layer 1/2 | CI offline PASS; Preview Sandbox, concurrencia real y read-back Wix Runtime NOT RUN | **NOT ACCEPTED Runtime** |
| M365 / SharePoint | [Arquitectura Wix→M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) | Colecciones Wix fuente; exportador Wix/Graph objetivo; RegistroIntegracion solo manifiestos C3/técnicos | legacyRawPipelineRetired.contract.test.mjs, sharePointGraph.contract.test.mjs, suites Layer 2 | CMS RawSourceOutbox eliminada y ausencia verificada; retirada de código integrada en main; exportador general/read-back no ejecutados | **CMS Y CÓDIGO RETIRADOS; EXPORTACIÓN GENERAL PENDIENTE** |

**CI:** PR #1498 Documentation quality and Backend offline quality gates both SUCCESS on `242159430447cff4bb6d4c5c847b04bc7ef759d4`. This proves only the checks executed by those workflows. It does not prove Runtime, Wix Sandbox/Live isolation, tenant ACL, external delivery or legal acceptance.

## 2. CMS Draft — contrato real y discrepancias

### 2.1 Cadena de llamada observada

```text
Frontend CMS maintenance client
  -> cmsMaintenance.web.js (4 WebMethods, Permissions.Anyone)
  -> authorizeDraftMaintenance()
       -> requireTpvStaffCollaboratorAccess()
       -> requireTpvMarianManager()
       -> getTpvIdentityContext() [auth.getTokenInfo(): USER | MEMBER]
       -> enforceTpvRateLimit()
  -> adminDraftRead/Insert/Update/RemoveItem() in dataAccess.js
  -> @wix/data elevated items/query
  -> data.js collection hooks
  -> consistent read-back for mutations
```

El permiso de transporte `Permissions.Anyone` permite que cualquier visitante invoque el proxy; no otorga acceso a los datos porque la autorización de negocio se vuelve a ejecutar en servidor. No cambiarlo por `SiteMember` como atajo: el contrato oficial distingue la identidad del usuario Wix en contexto administrativo y la identidad Member en navegación del sitio. El comportamiento efectivo de los colaboradores debe probarse en Runtime.

### 2.2 Hechos verificados en código

- `CMS_DRAFT_OWN_COLLECTIONS` contiene una allowlist explícita de 16 colecciones propias; no incluye colecciones Wix Apps.
- El modo se calcula en `cmsDraftMaintenancePolicy.js::getCmsMaintenanceMode`: requiere `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED === false` y `CMS_DRAFT_MAINTENANCE_ENABLED === true`.
- **No consulta el estado de publicación Wix.** El comentario de configuración exige apagar el flag antes de publicar, pero el código no demuestra que el sitio siga Draft. El flag no es un detector del ciclo de vida del sitio.
- UPDATE y REMOVE requieren `expectedUpdatedDate` y comparación exacta de `_updatedDate`; las mutaciones usan lecturas fuertes y read-back fuerte.
- REMOVE protege los dos IDs/keys del singleton de caja, eventos/claims webhook, claves de deduplicación, claims de ledger y locks activos.
- La política de mantenimiento autoriza READ/INSERT/UPDATE/REMOVE para cualquier colección allowlisted. No aplica por sí misma la lista append-only de `dataAccessPolicy.js`.
- El DAL importa `items` desde `@wix/data` y eleva `items.insert/update/remove` mediante `auth.elevate`. Las llamadas observadas no pasan `suppressHooks`; la documentación oficial del SDK confirma que `items.remove()` dispara `beforeRemove/afterRemove` y el contrato Data Hooks cubre operaciones de SDK. No extrapolar `WixDataOptions.suppressHooks` de Velo al SDK sin schema que lo respalde.
- El hook `authorizeCmsDraftHook` usa un `Map` de módulo en memoria con TTL de 10 segundos y consumo de un solo uso. La suite contractual prueba consumo/revocación dentro del proceso, no concurrencia entre workers o instancias Wix.
- `data.js` devuelve anticipadamente desde varios hooks cuando la autorización Draft es aceptada. En esos casos se omiten las validaciones de esquema/append-only posteriores del hook. Es un bypass limitado al modo configurado, pero necesita una política explícita y un gate de publicación real.
- Existen excepciones a CRUD uniforme: `CitasF2_beforeRemove` bloquea eliminación; `MapaStaff_beforeRemove` bloquea eliminación; `CajaActual` protege el singleton; `TransaccionesTPV` tiene restricciones de eliminación; `ControlOperativo` solo permite retirar tipos elegibles y bloquea locks/eventos protegidos.
- Por tanto, la descripción “CRUD para las 16 colecciones” no es exacta: el contrato es allowlist de mantenimiento individual, pero REMOVE está bloqueado por varios hooks y UPDATE conserva validaciones para algunas colecciones; otras rutas Draft sí permiten saltarse validaciones/append-only.

### 2.4 Matriz real de operación por colección

La lectura siguiente combina `CMS_DRAFT_OWN_COLLECTIONS` en `internalConfig.js`, guards de `dataAccessPolicy.js`, métodos `adminDraft*` en `dataAccess.js` y hooks físicos de `data.js`. `DRAFT_SCOPE` significa que el hook retorna al recibir el scope temporal; no implica que el sitio esté efectivamente Draft ni que el registro sea sintético.

| Colección propia | READ | INSERT | UPDATE | REMOVE |
|---|---|---|---|---|
| AeatFiscalLedger | Allowlist + read strong | DRAFT_SCOPE (omite validación) | DRAFT_SCOPE (omite append-only) | DRAFT_SCOPE (omite append-only) |
| AeatFiscalOutbox | Allowlist + read strong | DRAFT_SCOPE (omite validación) | DRAFT_SCOPE (omite transición) | DRAFT_SCOPE (omite append-only) |
| CajaActual | Allowlist + read strong | Validación singleton/esquema | Validación de singleton/contadores | DRAFT_SCOPE para no singleton; singleton siempre bloqueado |
| CitasF2 | Allowlist + read strong | Validación de proyección | Validación de proyección | Siempre bloqueado por `_blockCitasF2Remove` |
| ComplementosCatalogo | Allowlist + read strong | DRAFT_SCOPE | DRAFT_SCOPE | DRAFT_SCOPE |
| ConfigRegistroJornada | Allowlist + read strong | DRAFT_SCOPE | DRAFT_SCOPE | DRAFT_SCOPE |
| ControlOperativo | Allowlist + read strong | Validación de discriminador/campos | Validación; WEBHOOK_EVENT y TPV_AUDIT_EVENT append-only | Siempre bloqueado por hook |
| HistoricoCierresZ | Allowlist + read strong | DRAFT_SCOPE (omite validación) | DRAFT_SCOPE (omite append-only) | DRAFT_SCOPE (omite append-only) |
| LibroAsientosContablesDetalle | Allowlist + read strong | DRAFT_SCOPE (omite validación) | DRAFT_SCOPE (omite append-only) | DRAFT_SCOPE (omite append-only) |
| MapaStaff | Allowlist + read strong | Validación de identidad/config | Validación de identidad/config | Siempre bloqueado por hook |
| MovimientosCaja | Allowlist + read strong | DRAFT_SCOPE (omite validación) | DRAFT_SCOPE (omite append-only) | DRAFT_SCOPE (omite append-only) |
| RawSourceOutbox | Retirada integrada en main (PR #1584) | N/A | N/A | N/A |
| RegistroIntegracion | Allowlist + read strong | DRAFT_SCOPE | DRAFT_SCOPE | DRAFT_SCOPE |
| RegistrosHorariosStaff | Allowlist + read strong | DRAFT_SCOPE (omite validación) | DRAFT_SCOPE (omite append-only) | DRAFT_SCOPE (omite append-only) |
| ServiciosCatalogo | Allowlist + read strong | DRAFT_SCOPE | DRAFT_SCOPE | DRAFT_SCOPE |
| TransaccionesTPV | Allowlist + read strong | Validación de transacción | Inmutabilidad y transiciones de estado/pago | Siempre bloqueado por append-only |

**Implicación:** no prometer mantenimiento CRUD genérico. El panel debe mostrar operaciones habilitadas por colección, y los tests deben cubrir la combinación WebMethod → DAL → hook. Para poder limpiar registros de CitasF2, ControlOperativo, MapaStaff o TransaccionesTPV se necesita una política específica revisada; no eliminar ni eludir sus hooks desde un atajo genérico.

### 2.3 Pendientes de seguridad/aceptación

| ID | Hallazgo | Evidencia necesaria para cerrar |
|---|---|---|
| CMS-01 | El flag Draft no está ligado al estado real Draft/Published del sitio | Guard de publicación verificable y prueba negativa tras publicación; mantener flag apagado como gate adicional |
| CMS-02 | El scope de hook es un `Map` local de instancia | Prueba Wix Runtime que cubra la llamada elevada y su hook; concurrencia paralela, expiración, error y aislamiento entre invocaciones |
| CMS-03 | CRUD no es uniforme en 16 colecciones: CitasF2, MapaStaff, ControlOperativo y TransaccionesTPV bloquean REMOVE; varios UPDATE conservan validaciones | Matriz por colección/operación con hook, policy, excepción y test; no prometer REMOVE donde el hook lo bloquea |
| CMS-04 | El mantenimiento Draft puede saltarse validaciones y append-only en colecciones protegidas | Decisión explícita del propietario sobre datos QA; demostrar aislamiento Sandbox y prohibición efectiva en Published/Live |
| CMS-05 | Runtime de identidades USER/MEMBER no ejecutado | Casos autenticados por cada identidad autorizada, identidad no vinculada, rol no permitido y visitante anónimo; read-back |
| CMS-06 | Inventario y permisos físicos citados en auditoría son fechados | Nueva lectura Wix de colecciones, ownerAppId, permisos y sandbox/live antes de afirmar inventario actual |

**No modificar ahora el bypass ni la allowlist sin cerrar CMS-01..CMS-04:** una corrección precipitada podría reintroducir el bloqueo de pruebas que el propietario ordenó resolver o debilitar la protección de registros reales.

## 3. Seguridad transversal

### 3.1 Contrato observado

- `getTpvIdentityContext` utiliza `auth.getTokenInfo()`, exige `active === true`, `subjectType` USER o MEMBER y `subjectId` presente.
- MEMBER se compara con el miembro actual y consulta roles Wix backend; solo `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO` son aceptados. No necesita mapping Bookings Staff. Las respuestas CMS QA se proyectan con allowlist para no exponer columnas heredadas.
- USER colaborador se vincula mediante `wixUserId` a Bookings Staff y `ROL_WEBSITE`; USER con rol sistema Wix `Admin` se autoriza como gerente.
- `requireTpvStaffCollaboratorAccess` acepta estos dos caminos; `requireTpvMarianManager` exige propietario/Admin.
- Los WebMethods TPV y CMS usan `Permissions.Anyone` como frontera de transporte y guardas específicas en servidor. El cliente no decide permisos.
- Rate limit se ejecuta en backend. La identidad válida no implica por sí sola autorización TPV.

### 3.2 Riesgos pendientes

- Verificar en Wix Runtime publicado: MEMBER STAFF, MEMBER PROPIETARIO, MEMBER sin rol, USER Bookings Staff permitido, USER sistema Admin, USER sin vínculo/rol y visitante.
- Probar que MEMBER sin rol, USER sin Bookings Staff/Admin, staff deshabilitado, rol no permitido y vínculo inconsistente son denegados; STAFF no puede ejecutar cierre Z ni migraciones.
- Inspeccionar permisos efectivos de colección por entorno. Los permisos CMS declarados no sustituyen los guards backend, y `auth.elevate` debe permanecer acotado a las llamadas necesarias.
- No declarar seguridad Runtime por tests que solo inspeccionan fuentes o sustituyen `auth.getTokenInfo` con mocks.

## 4. Reservas — trazabilidad

- Disponibilidad pública y slots: `src/backend/reservas.web.js`; SDK `@wix/bookings` para availability, services, addOns y extendedBookings.
- Escritura/orquestación: `src/backend/booking/bookingSaga.js`; usa writer Bookings elevado, locks de slot, validación de respuesta, compensación y proyección.
- Eventos nativos/proyección: `src/backend/events.js`; claims idempotentes y sincronización de `CitasF2`.
- Las pruebas Layer 1 incluyen disponibilidad/saga, simple/dual offline, concurrencia, cancelación y reconciliación de proyección.
- **Pendiente:** ejecución Wix Runtime de simple/dual, fallo entre fases, timeout incierto, reprogramación concurrente, compensación y read-back de ambos bookings y `CitasF2`. No afirmar atomicidad entre Bookings y CMS: el contrato es saga/compensación/reconciliación.
- El contrato de cancelación de `CitasF2` y su hook de borrado son distintos: no eliminar proyecciones como forma de cancelar una reserva nativa.

## 5. TPV / caja — trazabilidad

- Ventas y pagos registrados: `src/backend/tpv/tpvVentas.web.js`.
- Apertura y estado de caja: `src/backend/tpv/tpvCaja.web.js`.
- Persistencia, locks, idempotencia y proyecciones: `src/backend/tpv/tpvRepository.js`.
- Cierre Z: `src/backend/tpv/tpvCierres.web.js`.
- La apertura verifica read-back de sesión, movimiento, auditoría y proyección; las operaciones utilizan claves idempotentes y locks en repositorio.
- Layer 1/2 incluye contratos de WebMethods, rate limit, apertura/read-back, ledger físico y reconciliación.
- **Límite contractual:** los medios TARJETA/BIZUM anotados por el operador no equivalen a captura PSP. No presentar el TPV como pasarela de pago conectada.
- **Pendiente:** Preview Sandbox autenticado; confirmar que las escrituras quedan en Sandbox y Live no cambia; concurrencia real de apertura/venta/cierre; read-back correlacionado de pedido eCommerce, pagos, ledger, auditoría y Cierre Z.

<a id="6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia"></a>

## 6. M365 / SharePoint — origen nativo y retirada del circuito paralelo

### 6.1 Autoridad y flujo objetivo

- La fuente autoritativa son las colecciones Wix personalizadas que ya persisten cada hecho: TransaccionesTPV, MovimientosCaja, CajaActual, HistoricoCierresZ, LibroAsientosContablesDetalle, RegistrosHorariosStaff, además de las colecciones nativas de Bookings/eCommerce bajo autoridad de sus Apps.
- No se crea ni utiliza RawSourceOutbox, un dispatcher RAW, una copia intermedia de payloads ni un segundo ledger.
- El flujo objetivo es lectura de la colección original por Wix backend, mapping de campos explícito/versionado, copia a SharePoint por Microsoft Graph y read-back/hash. La exportación no escribe ni normaliza el registro de origen.
- RegistroIntegracion conserva únicamente manifiestos/estados técnicos del flujo C3 aprobado; no es una colección espejo de hechos de negocio ni debe contener una segunda copia indiscriminada de payloads.
- Power Automate se limita a alertas y conciliación de manifiestos; no extrae registros Wix, no escribe archivos/libros ni sustituye al writer Wix/Graph.

### 6.2 Retirada de código integrada en main (PR #1584)

La rama remove-rawsource-outbox-pipeline-20261222:
- Retira módulos rawSource* de captura/Outbox, rawBookingLifecycle, RawSourceOutbox y su política CMS. Conserva rawSharePointRouting.js intacto como resolver puro de rutas, sin I/O ni autorización de escritura.
- Elimina sidecars en events.js, booking/bookingSaga.js y horario.web.js; las operaciones de negocio siguen persistiendo en sus colecciones originales.
- Elimina recoverRawSourceOutboxJob, sus imports, endpoints HTTP, WebMethods de métricas/recovery/parity y acciones del panel.
- Retira el transporte RAW de sharePointGraph.js, conservando el transporte C3 independiente.
- Añade legacyRawPipelineRetired.contract.test.mjs para impedir regresiones y verificar persistencia nativa; restaura rawSharePointRouting.test.mjs como contrato independiente de rutas.

### 6.3 CMS y evidencia externa

- Wix Draft pre-borrado: Get Data Collection HTTP 200 (NATIVE, revisión 19, 35 campos); Count HTTP 200 (totalCount=0).
- DELETE collection HTTP 200; GET posterior HTTP 404 WDE0025. CMS Outbox eliminada y ausencia verificada.
- No se insertaron ni modificaron registros Wix/SharePoint; no se alteraron ACL, secretos ni jobs del tenant.

### 6.4 Estado de integración

| Capa | Estado | Evidencia |
|---|---|---|
| Colecciones Wix fuente | Autoridad confirmada por arquitectura | Código de writers de dominio y contratos existentes |
| Sidecars RAW/Outbox | Retirada integrada en main | PR #1584; contrato offline y CI PR/post-merge SUCCESS; resolver de rutas preservado |
| RawSourceOutbox CMS | Eliminada; ausencia verificada | DELETE 200 + GET 404 WDE0025; Count previo 0 |
| Motor incremental/preflight Wix→Graph | Código integrado parcial; Runtime/E2E NO RUN | PR #1597; ocho dominios, `_updatedDate`, paginación, lock y cursor CAS; dry-run con Graph GET/hash sin upload ni avance de cursor. Mapping legal, activación controlada y aceptación Runtime, upload/read-back y conciliación siguen pendientes |
| C3 Graph fiscal/documental | Separado y conservado | exportCore.js, integrationOutbox.js, sharePointGraph.js |
| Power Automate | Alertas/conciliación únicamente | Diseño; tenant live no revalidado |



## 7. Pruebas y evidencia

### CI verificado

- PR #1498, HEAD `242159430447cff4bb6d4c5c847b04bc7ef759d4`.
- Documentation quality: SUCCESS.
- Backend offline quality gates: SUCCESS.
- El backend workflow ejecutó Layer 1, Layer 2, suite offline, ESLint y verificaciones SDK según el job del workflow. Los pasos omitidos no se convierten en PASS.
- No se ejecutó Wix Preview/Runtime ni read-back externo.

### Suites contractuales localizadas

Los nombres se obtuvieron de `src/backend/tests/run-layer1.mjs` y `run-layer2.mjs`; la inclusión en la suite y el PASS del workflow no equivalen a una ejecución Runtime.

## 8. Decisiones y siguientes cambios seguros

1. Mantener el sitio y las integraciones en estado NO-GO hasta acreditar las pruebas Runtime/tenant.
2. CMS: crear matriz explícita de CRUD por colección y cerrar guard de ciclo de vida publicado antes de habilitar mantenimiento destructivo.
3. CMS: probar el puente de hook en Runtime; si falla o no garantiza aislamiento, sustituirlo por una autorización server-side soportada y verificable, no por una bandera global o un Map asumido.
4. RAW: inyectar un adaptador Outbox únicamente después de definir un flujo capture-only aislado, el gate de entorno y autorización del hook. Mantener transporte Graph apagado durante esa fase.
5. M365: completar ACL/identidad Graph, endpoint GET-only, ejecución Power Automate y conciliación con evidencia.
6. Reservas/TPV: ejecutar únicamente los runbooks autenticados de Preview/Sandbox y obtener read-back correlacionado; no usar Live para simular QA.

**Conclusión:** la documentación y los tests offline proporcionan una base útil, pero CMS Draft, identidades, reservas, TPV y M365 no están aceptados en Runtime. Release comercial permanece **NO-GO**.


### Wix F1/F2 policy read-back — 2026-12-23

- 24 pares F1→F2 identificados desde `ServiciosCatalogo` y contrastados con Bookings V2.
- Política `bac104b4-3723-4217-a2ef-e6a9d3fe500e` asignada a 48/48 servicios; native reschedule disabled; cancellation 24h conservada.
- F2 24/24 hidden y onlineBooking disabled; F1 24/24 online enabled.
- Custom reschedule aplica 24h y disponibilidad exacta antes de `ignoreReschedulePolicy:true`; no usa skipAvailabilityValidation.
- Runtime Writer V2 create F2, dual reschedule y paired cancellation pendientes; no se ha ejecutado E2E.

- F2 public discovery: `getServiceBySlugOrId` ya rechaza servicios ocultos; `resolveServiceId` ahora hace lookup y devuelve `SERVICE_NOT_AVAILABLE` para F2 ocultos, incluso con GUID conocido. La saga backend conserva `linkedPhases` interno.
