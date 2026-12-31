# REALITY — observación consolidada

**Corte GitHub:** 2026-12-31 · **Fuente canónica:** [docs/STATE-NOW.md](docs/STATE-NOW.md).

## GitHub verificado en este corte
- Último HEAD documental: `bdccc78335c834b34be36af6ce34c3b37b2526e5`.
- Último baseline funcional: `265cd1e4ce4f9c35f7296a79b23c0dd064b98fb1` (PR #2300).
- PR abiertas al corte: 0; issues abiertas: 32.
- CI del SHA exacto: Backend [52899144786](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52899144786) y Wix platform guards [52899144714](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52899144714): SUCCESS.
- PR #2300, #2304 y #2306 integradas; PR #2303 cerrada por fallo de su test; #2305 cerrada por snapshot obsoleto.
- RELEASE: **NO-GO**.

## Límites de la observación
En este corte solo se revalidó GitHub y el código del repositorio. No se consultó Wix Runtime/tenant ni Microsoft 365. Por tanto, las secciones históricas inferiores conservan su fecha y no describen una lectura live posterior. RELEASE sigue NO-GO.

## Invariantes de código reconsultadas
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`; `ALLOWED_ENVIRONMENTS=["TEST_EXTERNAL"]`.
- La sincronización SharePoint general no tiene gate global; el cron horario invoca el runner incremental.
- `EXECUTION_TRACES_SYNC_ENABLED=false` permanece como gate independiente.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- El acceso CMS propio se centraliza en `src/backend/dataAccess.js` con `@wix/data` y `auth.elevate`.

---

## Snapshot histórico — evidencia anterior

# REALITY — observación vigente

**Corte original:** 2026-12-30 · **Fuente de estado:** [docs/STATE-NOW.md](docs/STATE-NOW.md).  

## Addendum 2026-12-31 — SharePoint
- HEAD de GitHub `main` observado: `ffda9332c7af3f5d16a7a41f9f055100e1a919f0`.
- Escritura delegada manual de una anotación sintética en la carpeta canónica `QA_Annotations/2026/12`: PASS; fetch posterior y SHA-256 coincidentes. Archivo `PRUEBA-20261231-SP-ANNOT-001.json`, item `01KPIOMP3A253T7X77NVH23EEUTSZQBTNJ`.
- ACL delegada: Marian Madrid y Admin Marian Madrid=`write`; Integrantes=`read`; Propietarios=`owner`; Contable Chester=`read`. La carpeta `Ejecuciones/2026/12` también existe y presenta los mismos permisos delegados.
- No se modificaron ACL, grants, secretos ni configuración. `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false` siguen cerrados; writer app-only Wix/Runtime no probado. Véase [auditoría de anotación](docs/audits/2026-12-31-sharepoint-delegated-annotation-readback.md).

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
