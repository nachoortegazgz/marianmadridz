> **SUPERSEDIDO — 2026-12-24:** esta auditoría describe la implementación Draft histórica, eliminada en la rama `refactor/remove-cms-draft-maintenance-gates`. No representa el código vigente. El CMS usa los hooks y el DAL ordinarios; el aislamiento AEAT permanece.

# Auditoría técnica — mantenimiento CMS Draft, permisos y flujos verificados

**Fecha de corte:** 2026-12-16 · **Repositorio:** `nachoortegazgz/marianmadridz` · **Release:** **NO-GO**.

## 1. Resultado ejecutivo

PR #1404 y #1405 integraron mantenimiento administrativo CMS Draft en backend. La política no habilita CRUD general ni modifica permisos de Wix Apps. La autorización se mantiene en servidor y queda cerrada en `PRODUCTION_LOCKED`.

| Evidencia | Resultado |
|---|---|
| PR #1404 merge | `528582d7e3b3a98a5ddd28353316e2b8088fd615` |
| PR #1405 merge / main de la verificación | `820c8e9737609d4242ddc6dff33f0a704cec547a` |
| Backend offline PR #1405 | Run `49894803495` SUCCESS |
| Secret scanning PR #1405 | Run `49894803563` SUCCESS |
| Backend offline post-merge | Run `49895146303` SUCCESS |
| Secret scanning post-merge | Run `49895146480` SUCCESS |
| Gitleaks full-history / Backend quality | SUCCESS post-merge |
| Documentation quality PR #1405 | No se disparó: no hubo cambios Markdown |

La checklist documental anterior se actualizó en commit `2c16d05ad12950788480e0613f1eac2196959c9b`; Secret scanning run `49895994635` SUCCESS. No se atribuye SUCCESS a otros checks documentales sin evidencia.

## 2. Sitio y permisos CMS observados

Sitio QA Wix: `188bed94-177c-4bc9-a9f0-35080d874f3e`; Editor clásico, Velo habilitado, estado Draft en la consulta documentada. Inventario read-only: 45 colecciones, 16 propias `NATIVE` y 29 Wix Apps.

Allowlist propia: `AeatFiscalLedger`, `AeatFiscalOutbox`, `CajaActual`, `CitasF2`, `ComplementosCatalogo`, `ConfigRegistroJornada`, `ControlOperativo`, `HistoricoCierresZ`, `LibroAsientosContablesDetalle`, `MapaStaff`, `MovimientosCaja`, `RawSourceOutbox`, `RegistroIntegracion`, `RegistrosHorariosStaff`, `ServiciosCatalogo`, `TransaccionesTPV`.

Permisos observados:
- `ComplementosCatalogo`, `ConfigRegistroJornada`, `ServiciosCatalogo`: `CMS_EDITOR`.
- Las otras 13 colecciones propias: `PRIVILEGED`.
- No se observó `ANYONE` en colecciones propias.
- Las 29 colecciones Wix Apps conservan sus permisos nativos; algunos permisos preexistentes eran más amplios. No se modifican ni se incluyen en el CRUD personalizado.

Es una fotografía de permisos consultados, no una matriz por usuario ni certificación de todas las operaciones efectivas.

## 3. Política Draft / producción

`DRAFT_MAINTENANCE` requiere `PRODUCTION_APPROVED === false`, `CMS_DRAFT_MAINTENANCE_ENABLED === true`, colección propia allowlisted y autorización según la vía.

- CMS Editor: hooks exigen `context.userRole === "siteOwner"`.
- WebMethods: `Permissions.SiteMember` como transporte, guards de colaborador y `MarianManager`, contexto TPV y rate limit.
- En `PRODUCTION_LOCKED` se rechazan todas las excepciones, incluso para `siteOwner`.

**Directriz del propietario:** en Draft no se exige colección persistente de backups, snapshots recuperables CMS ni campos retroactivos `recordNature`/`testRunId` para editar o borrar registros existentes durante desarrollo y limpieza prelaunch. Se mantienen trazas ligeras sin PII. No utilizar `RegistroIntegracion` ni `ControlOperativo` como almacén de snapshots. Los registros nuevos de prueba mantienen la trazabilidad definida por la política QA; no se convierte en requisito retroactivo.

## 4. Implementación integrada

### PR #1404 — hooks y política
- Nuevo `src/backend/cmsDraftMaintenancePolicy.js`.
- Allowlist de las 16 colecciones propias.
- Hooks `beforeInsert`, `beforeUpdate`, `beforeRemove` en `src/backend/data.js`.
- Guard `siteOwner` para CMS Editor, separación Draft/producción y trazas sin PII.
- Corrección de respuestas de hooks AEAT para insert/update.

### PR #1405 — DAL y WebMethods
Archivos: `cmsDraftMaintenancePolicy.js`, `cmsMaintenance.web.js`, `data.js`, `dataAccess.js`, `dataAccessPolicy.js`, tests `cmsDraftMaintenanceServerScope.contract.test.mjs`, `cmsMaintenanceDalWeb.contract.test.mjs` y `run-layer2.mjs`, todos bajo `src/backend/`.

WebMethods: `readDraftCmsItems`, `insertDraftCmsItem`, `updateDraftCmsItem`, `removeDraftCmsItem`.

Controles:
- Scope efímero one-shot ligado a colección, operación e ID; caducidad y limpieza en `finally`.
- Strong reads, control de concurrencia mediante `_updatedDate`, read-back insert/update y verificación de borrado.
- Sin `bulkRemove` público; sin abrir `updateItem()`, `removeById()` ni `bulkRemove()` genéricos.
- Guards de servidor, contexto TPV y rate limit.

## 5. Restricciones de datos

- Append-only: `MovimientosCaja`, `LibroAsientosContablesDetalle`, `RegistrosHorariosStaff`, `HistoricoCierresZ`, `RegistroIntegracion`, `RawSourceOutbox`, `AeatFiscalLedger`.
- `AeatFiscalOutbox`: transiciones controladas; borrado prohibido.
- `TransaccionesTPV`: actualización limitada; borrado prohibido.
- `ControlOperativo`: operaciones condicionadas por tipo, CAS, campos allowlisted y ausencia de locks activos; proteger webhook, dedupe, idempotencia y auditoría TPV.
- `CajaActual`, `CitasF2`, `MapaStaff`: validaciones y restricciones específicas; no habilitar borrado general.
- Nunca permisos desde frontend/`postMessage`; nunca `Permissions.Anyone`; nunca CRUD directo de Wix Apps.

## 6. Usuarios y complementos

| Identidad / rol | Evidencia | Límite |
|---|---|---|
| `siteOwner` | Guard implementado en hooks CMS | No prueba login real por cuenta |
| `MarianManager` | Guard implementado en WebMethods | No consta matriz Runtime |
| `SiteMember` | Permiso de transporte en cuatro WebMethods | No sustituye guards |
| Colaborador staff | `requireStaffCollaboratorAccess(traceId)` integrado | Runtime individual no certificado |
| `admin@` | Identidad administrativa mencionada en tareas M365 | No consta prueba nominal por permiso |
| `marian@` | Identidad administrativa mencionada en tareas M365 | No consta prueba nominal por permiso |

Las fuentes oficiales a respetar son Members/identidad Wix, Bookings Staff, eCommerce Orders/Payments, Stores/Catalog y Wix Data para colecciones propias. El inventario CMS no demuestra permisos de Bookings, Members, eCommerce, Payments ni SharePoint. No consta certificación individual de cada complemento con cada cuenta.

### PR #1397 — autorización TPV USER/MEMBER

PR #1397 permanecía abierta en la consulta, HEAD `bc64c5903041c46563d56955568c851dffd9fe59`. El HEAD es merge commit (`Merge branch 'main' into docs/tpv-access-contract-reconciliation-2026-12-15`), causa del fallo del secret scanner por historial no lineal. No se reescribió ni forzó la rama. El scanner reportó una precondición de historial, no una detección confirmada de secreto. No presentar el soporte USER/MEMBER propuesto como integrado en main.

## 7. Invariantes

- `RAW_SOURCE_CAPTURE_MODE = "disabled"`.
- `EXTERNAL_INTEGRATION_READ_ONLY = true`.
- `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` ausente.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`.
- `AEAT_TPV_FISCAL_WRITES_ENABLED = false`.
- `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false`.
- `RELEASE: NO-GO`.
- No modificar `src/backend/aeat*.js` ni `src/backend/services/aeat_validator/` en el alcance CMS.

## 8. Flujos exitosos y límites

| Flujo | Estado |
|---|---|
| Política y hooks CMS Draft | Integrados PR #1404 |
| Scope one-shot y cleanup | Integrados y cubiertos por contratos PR #1405 |
| DAL administrativo individual | Integrado y cubierto por contratos |
| Guards WebMethods | Integrados y contratos estáticos |
| Concurrencia y read-back | Implementados en DAL; Runtime pendiente |
| Backend offline y Secret scanning | SUCCESS en runs citados |
| Wix Preview autenticado | No comprobado |
| Permisos reales por cuenta/complemento | No certificados |
| Rechazo Runtime `PRODUCTION_LOCKED` | Pendiente |
| Reset preproducción | Pendiente |

## 9. Aceptación pendiente

1. Ejecutar las cuatro operaciones en Wix Preview sobre colección propia de prueba, con read-back.
2. Probar identidad autorizada, usuario no colaborador y colaborador sin `MarianManager`.
3. Probar rechazo de Wix Apps y operaciones fuera de allowlist.
4. Probar concurrencia, expiración y consumo único del scope.
5. Probar `PRODUCTION_LOCKED` y rechazo de toda excepción.
6. Certificar por separado permisos Members, Bookings Staff, Orders/Payments y SharePoint con cuentas nominales autorizadas.
7. Guardar evidencia sanitizada con entorno, identidad/rol, operación y resultado.

**Conclusión:** código CMS Draft integrado y CI offline satisfactorio. Runtime, permisos efectivos por usuario/complemento y aceptación de producción siguen pendientes. No publicar ni activar escrituras externas por este informe.


## Addendum de trazabilidad y discrepancias — 2026-12-21

La auditoría de código actualizada está en [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#2-cms-ordinario-y-discrepancias-historicas). La implementación permite mantenimiento individual sobre una allowlist de 16 colecciones propias, pero no garantiza CRUD uniforme: hooks de CitasF2 y MapaStaff bloquean REMOVE; CajaActual protege el singleton; TransaccionesTPV y tipos protegidos de ControlOperativo mantienen restricciones específicas.

El modo `DRAFT_MAINTENANCE` se deriva de `CMS_DRAFT_MAINTENANCE_ENABLED` y `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED`; no consulta el estado de publicación del sitio. El scope de hook es un Map en memoria con TTL de 10 segundos; las suites offline no acreditan su comportamiento entre instancias Wix Runtime. Los hooks de ledger hacen bypass de validación/append-only cuando el scope Draft es aceptado. Esto es una capacidad destructiva de mantenimiento, no evidencia de que los registros afectados sean sintéticos.

**Cierre:** código y CI offline verificados; aceptación Runtime, identidad USER/MEMBER, guard Published fail-closed, concurrencia de hooks y aislamiento Sandbox/Live siguen pendientes. No declarar esta issue completada por el resultado de CI.


### Corrección de matriz de operaciones — 2026-12-21

La auditoría detallada confirma que `CitasF2_beforeRemove`, `MapaStaff_beforeRemove`, `ControlOperativo_beforeRemove` y `TransaccionesTPV_beforeRemove` bloquean REMOVE incondicionalmente; `CajaActual_beforeRemove` protege el singleton. Los hooks UPDATE de CitasF2, MapaStaff, ControlOperativo, TransaccionesTPV y CajaActual siguen aplicando sus validaciones y no tienen bypass Draft. Los hooks de MovimientosCaja, LibroAsientosContablesDetalle, HistoricoCierresZ, RegistrosHorariosStaff, AeatFiscalLedger y AeatFiscalOutbox sí hacen early return con scope Draft aceptado. La matriz exacta queda en [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#2-cms-ordinario-y-discrepancias-historicas).
