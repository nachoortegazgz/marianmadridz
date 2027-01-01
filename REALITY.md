# REALITY — observación consolidada

**Corte:** 2026-12-31 · **Fuente canónica:** [docs/STATE-NOW.md](docs/STATE-NOW.md).

## GitHub verificado
- Base funcional `main`: `91c199e07ec04331a8c47c0fa699a2551ee4b661`; PR #2351 documental fusionada en `3bb1e4c602715e966c6f12269ef83ed304b2b8ef`. PR funcionales #2337, #2338, #2339, #2341, #2342, #2343, #2344, #2348, #2349 y #2350 integradas.
- PR #2339, #2343, #2348, #2349 y #2350: CI Backend/Wix guards PR y post-merge SUCCESS. PR #2344: Backend/Documentation PR y post-merge SUCCESS. PR #2351: Backend/Documentation PR y post-merge SUCCESS.
- PR #2337/#2338/#2341/#2342 también integradas; ramas duplicadas #2340/#2345–#2347 cerradas sin merge.
- RELEASE: **NO-GO**.

## Límites de la observación
Se revalidaron GitHub, Wix REST/CMS read-only y código. No se ejecutaron Wix Runtime, cobros, reservas, refunds, escritura CMS, Graph upload ni remisiones AEAT. Las lecturas live no acreditan conciliación financiera externa.

## Invariantes de código reconsultadas
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`.
- `AEAT_ENVIRONMENT_CONFIG.DEFAULT_ENVIRONMENT="TEST_EXTERNAL"`, `ALLOWED_ENVIRONMENTS=["TEST_EXTERNAL"]`, `PRODUCTION_APPROVED=false`.
- El writer general SharePoint no tiene latch global; `syncSharePointRegistryJob()` delega directamente en `runSharePointSync()`. Runtime/Graph upload/read-back no probado.
- `EXECUTION_TRACES_SYNC_ENABLED=false`; `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- `PROTOCOL_VERSION=1`; pagos TPV V1: EFECTIVO/TARJETA/BIZUM.
- Acceso CMS propio centralizado en `src/backend/dataAccess.js` con `@wix/data` y `auth.elevate`.

## Wix live — solo lectura
- Stores: 24 productos, todos 21% (23 heredan Productos; uno tiene asignación explícita). Bookings: 94 servicios, 70 visibles/24 ocultos; grupo predeterminado Servicios 21%.
- ControlOperativo=199: 5 COMPENSATION COMPLETED, 2 WEBHOOK_CLAIM FAILED_RETRYABLE, 21 ALERT sin expiresAt (20 OPEN, 1 RESOLVED).
- CitasF2=25; 19 bookings nativos CANCELED/PAID no tienen proyección. CajaActual=1 singleton OPEN con cash/expected/counted=300 EUR, difference=0 y posIntegrationStatus=PENDING_RECONCILIATION; MovimientosCaja=1 QA sintético y TransaccionesTPV=14 QA simuladas.
- Issue #523 reabierta P0 por 19 cancelaciones pagadas sin proyección/ledger. No se realizaron escrituras.
- Members/FullData=13 y Members/PublicData=9 con read=ANYONE; `custom_alergias-med` defaultPrivacy PRIVATE, email custom PUBLIC; perfiles visibles a miembros autenticados (9 PUBLIC/4 PRIVATE). Issue #2254 P0 para prueba Runtime; no se leyeron valores.
- Rol de Members Area propietario: el conector no expone el GUID; no se inventa ni se cambia el contrato.

## AEAT Render
Blueprint `exs-dcr6ng3l550s73ead2rg` creado en Nacho's workspace, `autoSync=false`, `existingResources=create_new`; plan `need_payment_info` en DB/API/worker y `resources=[]`. No se desplegaron recursos, no se cargaron certificados ni se invocó AEAT.

---

## Snapshot histórico — evidencia anterior

# REALITY — observación vigente

**Corte original:** 2026-12-30 · **Fuente de estado:** [docs/STATE-NOW.md](docs/STATE-NOW.md).  

## Addendum 2026-12-31 — SharePoint
- HEAD de GitHub `main` observado: `ffda9332c7af3f5d16a7a41f9f055100e1a919f0`.
- Escritura delegada manual de una anotación sintética en la carpeta canónica `QA_Annotations/2026/12`: PASS; fetch posterior y SHA-256 coincidentes. Archivo `PRUEBA-20261231-SP-ANNOT-001.json`, item `01KPIOMP3A253T7X77NVH23EEUTSZQBTNJ`.
- ACL delegada: Marian Madrid y Admin Marian Madrid=`write`; Integrantes=`read`; Propietarios=`owner`; Contable Chester=`read`. La carpeta `Ejecuciones/2026/12` también existe y presenta los mismos permisos delegados.
- En ese corte histórico no se modificaron ACL, grants ni secretos; el estado del writer general quedó posteriormente supersedido por la autorización del propietario de 2027-01-01. `EXECUTION_TRACES_SYNC_ENABLED=false` continúa cerrado; writer app-only Wix/Runtime no probado. Véase [auditoría de anotación](docs/audits/2026-12-31-sharepoint-delegated-annotation-readback.md).

El resto del cuerpo conserva el snapshot original del 2026-12-30; sus valores no son estado vivo. Para el estado posterior prevalece el addendum anterior y la revalidación más reciente.

## GitHub
- Repositorio: `nachoortegazgz/marianmadridz`.
- `main` observado: `9ff3fcb9d1caf7a0255fbaffa9349b3ab46beb8f`, tras merge de PR #2252.
- PR abiertas: 0 en la consulta posterior al merge.
- Checks de PR #2252: Backend y Documentation quality SUCCESS.
- CI post-merge del SHA `9ff3fcb9`: Backend y Documentation quality IN_PROGRESS en la última consulta.
- Branch protection: `main.protected=false`; issue #210 abierta.

## Wix
- GetSiteContext: Draft; Wix Editor clásico; Velo activo; moneda EUR; zona Europe/Madrid.
- Automations V2: 14 ACTIVE (10 PREINSTALLED y 4 APPLICATION). Dos tareas programadas delegan a Agent Maker. Sus instrucciones completas e historial de ejecución no se obtuvieron por API; issue #520 P0 abierta.
- No se ejecutó ni modificó ninguna automatización en la revalidación.
- `?rc=test-site` comparte CMS LIVE con Published; no es sandbox de datos.
- E2E de reservas más reciente: `BOOKING_QA_WRONG_SERVICE` antes de enviar la reserva; no hubo booking ni escrituras. La sincronización del SHA GitHub con Wix Editor no está acreditada.

## Wix CMS — lecturas previas del 2026-12-29
- `TransaccionesTPV`: 8 registros leídos; clasificación observada `qa-evidence`, estado `simulated`.
- `MovimientosCaja`: 1 registro leído; `qa-evidence`, origen `qa`, entorno `synthetic`, `projectionStatus=not-projected`, AEAT `aislado-no-enviado`.
- `CajaActual`: 0 registros; `HistoricoCierresZ`: 0; `LibroAsientosContablesDetalle`: 0; `RegistrosHorariosStaff`: 0.
- `ControlOperativo`: 169 registros. Dos alertas abiertas registradas: nightly Z closing y SharePoint sync privacy review.
- Colección `QAE2ESimulaciones`: inexistente (WDE0025). No recrear: writer/colección están retirados en el contrato actual.
- Estas lecturas son snapshots de solo lectura; no autorizan escrituras ni inicialización de caja.

## SharePoint / Microsoft 365
- Biblioteca canónica: `MarianMadrid_RegistroFiscal`, sitio `MarianMadridCumplimiento`.
- El runner SharePoint general está habilitado en código y el cron horario invoca la sincronización incremental; no hay aceptación E2E del writer app-only desplegado. `EXECUTION_TRACES_SYNC_ENABLED=false` mantiene cerrado el dominio de trazas.
- El conector delegado está autorizado únicamente para anotaciones sintéticas en `08_Auditoria_y_Trazabilidad`. La anotación `PRUEBA-20261229-7MARIAN-DELEGATED-WRITER.json` fue creada y leída de vuelta; no se verificó hash independiente de read-back.
- No se modificaron ACL, automatizaciones, permisos ni datos de negocio en este corte.

## Fiscal
- AEAT/Veri*Factu aislado: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, producción no aprobada, entorno fiscal `TEST_EXTERNAL`.
- No se ejecutaron comunicaciones ni escrituras AEAT.

## Límites de esta observación
- No demuestra sincronización/publicación Wix, Runtime autenticado, checkout, permisos efectivos de roles, conciliación TPV, Graph app-only upload, retención ni ejecución/ausencia de ejecuciones históricas de automatizaciones.
