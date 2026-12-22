# Trazabilidad de requisitos, contratos, código y evidencia

> **Corte histórico 2026-12-21; complemento de linaje 2026-12-22:** esta matriz conserva el alcance y las pruebas de la auditoría original (código main SHA `767b736e43161a931ddb619535dbdb2c8bcd4080`). Para el call graph actual de los dominios CMS críticos, consultar [WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE](architecture/WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md) y el contrato Wix–SharePoint. La sección M365/RAW documenta el wiring heredado y su bloqueo, no un transporte vigente. Los estados de CI de esta matriz no se atribuyen al SHA actual de PR #1512.

**Corte de auditoría:** 2026-12-21.  
**Rama auditada:** `docs/reconcile-main-evidence-20261221`.  
**Código funcional inspeccionado en esta reconciliación:** archivos leídos mediante ref `main`, blobs comparados con commit `767b736e43161a931ddb619535dbdb2c8bcd4080`. El snapshot previo `70eaf572...` es histórico. La divergencia entre refs/heads/main y STATE-NOW se documenta y debe resolverse.  
**Propósito:** evitar que un objetivo se considere implementado por existir una guía, un test estático o un componente aislado.

**Leyenda:** `CODE` = verificado por inspección del SHA; `OFFLINE/CI` = test ejecutado en CI; `RUNTIME` = ejecución Wix autenticada; `TENANT` = configuración externa leída; `READ-BACK` = persistencia verificada desde el sistema propietario. La ausencia de evidencia se marca `NOT RUN` o `BLOCKED`, nunca PASS.

## 1. Resultado ejecutivo

| Dominio | Contrato | Implementación localizada | Suites/gates localizados | Evidencia actual | Estado de cierre |
|---|---|---|---|---|---|
| CMS Draft | [Auditoría CMS](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md), [Wix contract](WIX-DEVELOPMENT-CONTRACT.md) | `cmsMaintenance.web.js`, `security.js`, `dataAccess.js`, `dataAccessPolicy.js`, `cmsDraftMaintenancePolicy.js`, `data.js`, `internalConfig.js` | `cmsDraftMaintenancePolicy.contract.test.mjs`, `cmsDraftMaintenanceServerScope.contract.test.mjs`, `cmsMaintenanceDalWeb.contract.test.mjs`, `data.hooks.test.mjs` en Layer 2 | CI offline PASS en SHA `2421594...`; Runtime USER/MEMBER, lifecycle guard y hook scope multi-instancia NOT RUN | **BLOCKED Runtime y discrepancias CRUD** |
| Seguridad transversal | [AI operating contract](AI-OPERATING-CONTRACT.md), [Wix contract](WIX-DEVELOPMENT-CONTRACT.md) | `security.js::getTpvIdentityContext`, `requireTpvStaffCollaboratorAccess`, `requireTpvMarianManager`; WebMethods `Permissions.Anyone` con guards | `tpv.web-modules.contract.test.mjs`, `staff.identity.contract.test.mjs`, `members.sdk.contract.test.mjs`, `tpv.write-rate-limit.contract.test.mjs` | Código y CI offline PASS; pruebas autenticadas de USER/MEMBER y denegación Runtime NOT RUN | **NOT ACCEPTED Runtime** |
| Reservas | [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md), [Wix contract](WIX-DEVELOPMENT-CONTRACT.md) | `reservas.web.js`, `booking/bookingSaga.js`, `events.js`, proyección `CitasF2` | `reservas.web.test.mjs`, `booking.availability.saga.test.mjs`, `qa.simple-booking.writer.offline.test.mjs`, `qa.dual-booking.writer.offline.test.mjs`, `booking.core.concurrency.test.mjs`, `events.native-booking-sync.test.mjs` | CI offline PASS; Booking V2 Runtime, saga completa y read-back de ambas fases NOT RUN | **NOT ACCEPTED Runtime** |
| TPV / caja | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [README TPV](../src/backend/tpv/README.md) | `tpvVentas.web.js`, `tpvCaja.web.js`, `tpvRepository.js`, `tpvCierres.web.js` | `tpv.session-open.readback.contract.test.mjs`, `tpv.physical-ledger.contract.test.mjs`, `tpv.caja-reconciliation.repository.test.mjs`, `tpv.caja-reconciliation.core.test.mjs`, suites Layer 1/2 | CI offline PASS; Preview Sandbox, concurrencia real y read-back Wix Runtime NOT RUN | **NOT ACCEPTED Runtime** |
| M365 / RAW | [RAW event contracts](architecture/RAW-SOURCE-EVENT-CONTRACTS.md), [SharePoint architecture](architecture/SHAREPOINT-REAL-ARCHITECTURE.md) | `events.js`, `rawBookingLifecycle.js`, `rawSourceEcomProducers.js`, `booking/bookingSaga.js`, `tpvVentas.web.js`, `rawSourceWriter.js`, `rawSourceWriterCore.js`, `rawSourceOutbox.js`, `sharePointGraph.js` | `rawBookingLifecycle.capture.test.mjs`, `rawSourceTpvBooking.producers.contract.test.mjs`, `rawSourceCashLabor.producers.contract.test.mjs`, `rawSourceOutbox.test.mjs`, `rawSourceRecovery.e2e.offline.test.mjs`, `sharePointGraph.offline.integration.test.mjs` | CI offline PASS; default writer has no Outbox adapter; no Wix/Graph/SharePoint Runtime read-back | **BLOCKED: no end-to-end writer path** |

**CI histórico:** PR #1498 Documentation quality y Backend offline quality SUCCESS en `242159430447cff4bb6d4c5c847b04bc7ef759d4`. No acredita el HEAD actual ni la PR #1512. Consultar checks de #1512 y su SHA final; CI no demuestra Runtime, aislamiento Wix, ACL tenant, entrega externa ni aceptación legal.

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
| RawSourceOutbox | Allowlist + read strong | DRAFT_SCOPE | DRAFT_SCOPE | DRAFT_SCOPE |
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
- USER se vincula mediante `wixUserId`; MEMBER se compara con el miembro actual y la vinculación Bookings Staff/member/contact.
- `requireTpvStaffCollaboratorAccess` exige staff conectado y rol incluido en allowlist; `requireTpvMarianManager` exige rol ADMIN.
- Los WebMethods TPV y CMS usan `Permissions.Anyone` como frontera de transporte y guardas específicas en servidor. El cliente no decide permisos.
- Rate limit se ejecuta en backend. La identidad válida no implica por sí sola autorización TPV.

### 3.2 Riesgos pendientes

- Verificar las identidades reales en Wix Editor Preview y sitio publicado: USER administrativo, MEMBER colaborador navegando el sitio, MEMBER cliente y visitante anónimo.
- Probar que una identidad sin staff conectado, staff deshabilitado, rol no permitido o vínculo inconsistente es denegada.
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

## 6. M365 RAW — hallazgo de wiring y bloqueo de persistencia

> **Supersedido como arquitectura objetivo el 2026-12-22:** esta sección conserva evidencia del wiring RAW/outbox heredado. No usarla como contrato del transporte futuro. La arquitectura vigente es [Wix→SharePoint](architecture/WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md); la retirada del legacy es prerequisito antes de implementar el nuevo writer.

### 6.1 Productores que sí tienen call sites

- `events.js` captura pedidos, cambios de estado de pago, lifecycle Bookings y snapshots de refunds mediante productores RAW; los eventos nativos y sus proyecciones siguen siendo distintos.
- `booking/bookingSaga.js` llama `dispatchRawSourceBestEffort` tras una saga completada; el evento propio de saga no sustituye al evento nativo de Bookings.
- `tpvVentas.web.js` llama al dispatcher tras venta confirmada y completamente pagada.
- Los contratos offline `rawSourceTpvBooking.producers.contract.test.mjs`, `rawSourceCashLabor.producers.contract.test.mjs`, `rawSourceEcom.producers.contract.test.mjs` y `rawBookingLifecycle.capture.test.mjs` cubren wiring/DTOs de productores.
- La afirmación histórica de “ausencia total de productores conectados” en auditorías previas queda supersedida por estos call sites y tests.

### 6.2 Bloqueo concreto del writer por defecto

- `dispatchRawSourceBestEffort` usa `writeRawSourceEvent` como writer por defecto y llama `writeEvent(input)`.
- `rawSourceWriter.js::writeRawSourceEvent(input, adapters = {})` pasa `adapters` al core sin crear un adaptador Outbox predeterminado.
- `rawSourceWriterCore.js::writeRawSourceEventCore` exige `adapters.outbox.reserveEvent` y, salvo `captureOnly`, `adapters.outbox.markDelivered`. Si falta, devuelve `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`.
- Los productores ordinarios no pasan `deps.dispatchOptions` con adaptador en su ruta por defecto. Por tanto, los call sites existen, pero **el camino predeterminado no reserva el evento en CMS**.
- El wrapper fija `environment: "synthetic-qa"`; no es un writer de producción. No cambiar esa etiqueta ni conectar un transporte productivo por defecto.
- No basta con conectar `createRawSourceOutboxAdapter()`: hay que resolver autorización del hook `RawSourceOutbox`, política de captura, Sandbox/Live, identidad, ACL Graph, modo capture-only y recuperación. No se debe activar SharePoint hasta probar el destino y el read-back.
- `rawSourceOutbox.js` documenta que la semántica real de insert duplicado/read-back debe verificarse en Wix Runtime; los mocks offline no prueban atomicidad de inserción Wix.

### 6.3 Estado de integración

**Reconciliación adicional contra archivos obtenidos desde ref `main` (blobs iguales al commit `767b736e43161a931ddb619535dbdb2c8bcd4080`):** `src/backend/crons.js` importa `createRawSourceOutboxAdapter` y `recoverPendingRawSourceEvents`; `recoverRawSourceOutboxJob` llama al lock/recovery con adaptador. `src/backend/jobs.config` conserva el job `recoverRawSourceOutboxJob` con cron `0 */2 * * *` (cada dos horas). Los productores ordinarios siguen llamando al dispatcher sin pasar adaptador; el writer wrapper fuerza `synthetic-qa` y el core devuelve `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED` cuando falta `outbox.reserveEvent`. Esto acredita configuración de código del job y call sites, no que el sitio publicado lo haya ejecutado ni que haya eventos pendientes. Es deuda heredada a retirar antes del writer nuevo.

> **El contenido de la tabla y los siguientes pasos RAW de esta sección son evidencia histórica del diseño anterior, no un plan de activación.** El estado actual y el gate de retirada se detallan en el contrato Wix→SharePoint y en el addendum de código legacy de este documento.

| Capa | Código | Evidencia |
|---|---|---|
| Productor / DTO | Parcialmente cableado | Código + contratos offline |
| Dispatcher best-effort | Implementado | Código + tests offline |
| Writer default → Outbox | No conectado: falta adaptador por defecto | Inspección de wrapper/core |
| CMS Outbox Runtime | No comprobado | Falta insert/read-back y duplicado concurrente |
| SharePoint Graph | Implementado como transporte | No hay read-back actual de entrega desde este corte |
| Power Automate / conciliación Wix↔M365 | No forma parte del writer; PA solo observación/alertas/conciliación | No se ha configurado PA ni demostrado conciliación completa Wix↔SharePoint |

Conclusión histórica de la auditoría RAW: no activar writer, Graph, Power Automate ni ACL de escritura como parte de aquel lote. El contrato 2026-12-22 sustituye el diseño de reserva local Outbox por Wix/Graph writer objetivo único y exige retirar el legacy antes de implementarlo.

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
4. **Histórico supersedido:** no inyectar adaptador Outbox ni habilitar endpoint GET-only. Retirar dispatcher/outbox/cron heredados en PR de código separada antes de nuevo writer.
5. M365: verificar permisos Graph endpoint-specific, identidad app-only y conciliación de manifests; PA solo observación/alertas.
6. Reservas/TPV: ejecutar únicamente los runbooks autenticados de Preview/Sandbox y obtener read-back correlacionado; no usar Live para simular QA.

**Conclusión:** la documentación y los tests offline proporcionan una base útil, pero CMS Draft, identidades, reservas, TPV y M365 no están aceptados en Runtime. Release comercial permanece **NO-GO**.
