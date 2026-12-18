# Auditoría de PR, limpieza y verificación — 2026-12-19

## Estado de integración

- PR #1487 — **MERGED** por squash. Merge commit: `0a469c2536d4d539370270655ed81c168d6e0b29`.
  - Cambio: el worker AEAT inicializa el esquema PostgreSQL del gateway antes de evaluar el switch de transporte.
  - Con `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, permanece inactivo: no reclama trabajos, no inicializa TLS y no hace solicitudes externas; espera 30 segundos entre comprobaciones.
  - Verificación del HEAD `ca42ce5ea4b98efa3ca0567f5df09dcc0bc20cf8`: Backend offline quality gates SUCCESS (run `50408681321`), AEAT XML validator and gateway tests SUCCESS (run `50408681267`), Secret scanning SUCCESS (run `50408681299`).
  - Alcance limitado a `services/aeat_gateway/worker.py` y su prueba. No modifica Wix CMS, Bookings, agenda, pagos, publicación ni datos.
- PR #1482 — **OPEN / NO MERGE**. Backend offline quality gates y Secret scanning SUCCESS (runs `50396663697`, `50396663774`). El propio PR declara pendiente Wix Runtime E2E autenticado, guardas de efectos compartidos, discrepancia de esquema QA en `TransaccionesTPV` y aceptación del propietario.
- PR #1484 — **OPEN / NO MERGE**. Backend offline quality gates y Secret scanning SUCCESS (runs `50394035918`, `50394035902`). El propio PR declara pendiente Runtime E2E y aceptación. El bridge ID/nonce aleatorio criptográfico no demuestra por sí mismo el origen web autenticado: el wrapper Wix no expone `event.origin` en el contrato documentado.
- No hay otros PR abiertos en el inventario consultado de este repositorio en esta revisión.

## Limpieza de código revisada

- No se eliminó código funcional adicional en esta iteración: no se encontró evidencia suficiente para declarar huérfano el módulo `tpvAdminMigrations.web.js`; es una vía de mantenimiento administrativo explícita, aunque no tenga call site frontend localizado.
- Se inspeccionó `src/backend/dataAccessPolicy.js`. Las restricciones de modificación/borrado de `MovimientosCaja`, `LibroAsientosContablesDetalle`, `RegistrosHorariosStaff`, `HistoricoCierresZ`, `RegistroIntegracion`, `RawSourceOutbox` y `AeatFiscalLedger` siguen siendo parte de la política de persistencia. También hay hooks CMS independientes en `src/backend/data.js`. No se retiraron: son ledgers/eventos de auditoría y no se ha demostrado que sean bloqueos obsoletos de agenda o de colecciones editables.
- Las restricciones de integridad de `TransaccionesTPV`, AEAT, locks y eventos webhook no se consideran equivalentes a una protección de edición de agenda. Quitarlas permitiría alterar o borrar hechos económicos y de auditoría.
- Las retiradas históricas verificadas en main —latches globales `RAW_SOURCE_CAPTURE_MODE`, `EXTERNAL_INTEGRATION_READ_ONLY` y módulo temporal `rawCaptureWindow.web.js`— ya constaban en el estado del proyecto; esta revisión no las vuelve a ejecutar ni afirma un nuevo diff de código.
- No se tocaron `data.js`, permisos, hooks, colecciones CMS, configuración Wix, secretos, automatizaciones, M365, ni se publicó el sitio.

## Estado operativo y siguientes verificaciones

- El merge #1487 no activa comunicaciones AEAT. Los gates `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false` permanecen sin cambios.
- No se ejecutó Wix Runtime E2E ni se abrió la caja. No se hicieron escrituras CMS en esta revisión.
- La limpieza de protecciones CMS solo puede continuar con un inventario exacto de colecciones editables frente a ledgers y con pruebas de hooks/consumidores; no se debe eliminar una protección de ledger por coincidencia de nombre.
- Release permanece **NO-GO**. No publicar ni activar operaciones externas.

## Evidencia

- [PR #1487](https://github.com/nachoortegazgz/marianmadridz/pull/1487)
- [PR #1482](https://github.com/nachoortegazgz/marianmadridz/pull/1482)
- [PR #1484](https://github.com/nachoortegazgz/marianmadridz/pull/1484)
- [Commit de merge #1487](https://github.com/nachoortegazgz/marianmadridz/commit/0a469c2536d4d539370270655ed81c168d6e0b29)
