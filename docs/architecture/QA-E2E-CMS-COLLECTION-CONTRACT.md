# Contrato de colección CMS para anotaciones E2E sintéticas

**Estado:** colección provisionada en Wix CMS LIVE el 2026-12-22; writer backend integrado en `main` por PR #1614; validación Runtime create/read-back/cleanup pendiente.  
**Destino:** colección NATIVE `QAE2ESimulaciones` del Site ID Marian Madrid.  
**Propósito:** evidencia técnica sintética; no es una colección de negocio ni una proyección de reservas.

## 1. Separación de dominios

La colección es independiente de `CitasF2`, `ControlOperativo`, `RegistroIntegracion`, TPV, caja, pedidos, pagos y ledgers fiscales. No sustituye los webhooks ni los registros operativos canónicos.

## 2. Esquema provisionado

| Campo | Tipo | Regla |
|---|---|---|
| `testRunId` | TEXT | UUID por ejecución. |
| `qaMarker` | TEXT | `QA-AAAAMMDD-XXXXXXX`; validado con `qaRecordMarker.js`. |
| `scenarioId` | TEXT | Código de escenario sin PII. |
| `status` | TEXT | `STARTED`, `PASS`, `FAIL`, `BLOCKED`. |
| `recordNature` | TEXT | Valor fijo `SYNTHETIC_TEST`. |
| `environment` | TEXT | Valor fijo `WIX_LIVE_CMS`. |
| `commitSha` | TEXT | SHA Git de 40 caracteres. |
| `traceId` | TEXT | Correlación técnica opaca. |
| `schemaVersion` | TEXT | Versión del contrato. |
| `createdAt` | DATETIME | Fecha UTC. |
| `evidenceJson` | OBJECT | Allowlist de booleanos, contadores y códigos técnicos. |

No almacenar bookingId, contactId, memberId, nombre, email, teléfono, dirección, tokens, cookies, payment IDs ni payloads crudos.

## 3. Permisos efectivos verificados

- Permisos de colección: insert/update/remove/read = `ADMIN`.
- Permisos por elemento: itemRead/itemInsert/itemUpdate/itemRemove = `PRIVILEGED`.
- Colección `NATIVE`; sin permisos públicos ni de Site Member.
- El inventario/read-back Wix mostró un plugin `EDITABLE_PAGE_LINK` generado por Wix. Este cambio no ha creado consumidores ni hooks; el inventario completo de automatizaciones del tenant no se ha verificado.

## 4. Escritura y limpieza

- Solo webMethods `Permissions.Admin` con `requireMarianManager`.
- Escritura a través de `adminDraftInsertItem`, que aplica el scope centralizado de mantenimiento CMS, read-back fuerte y auditoría.
- Idempotencia por `_id` determinista derivado de `testRunId + scenarioId + status`; permite estados append-only (STARTED y resultado final) sin actualizar filas.
- Sin update. La limpieza usa `adminDraftRemoveItem`, exige `testRunId` exacto, naturaleza sintética, marcador QA y versión `_updatedDate`; read-back final obligatorio.
- No hay ejecución automática de limpieza.

## 5. Estado de ejecución

La colección se creó y sus permisos efectivos se releyeron desde Wix; el recuento de 0 corresponde a la lectura documentada en la auditoría histórica y debe confirmarse de nuevo antes de ejecutar pruebas. El writer backend está integrado en `main`, pero no se ha acreditado su despliegue ni ejecución en Wix Runtime. No se debe declarar PASS de anotaciones hasta ejecutar create → read-back → cleanup → read-back en Runtime.

La reserva demo creada en Wix Bookings es un registro de Wix Bookings, no una anotación CMS. Su proyección en `CitasF2` no apareció en el read-back de esta intervención. La reserva sigue siendo un efecto externo separado y debe revisarse antes de repetir escrituras.

## 6. Límites

La autorización para anotar QA no habilita reservas, TPV, pagos, cierres, notificaciones, SharePoint sync, Power Automate ni remisiones fiscales. Mantener `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, `QA_RECORD_MARKERS_ENABLED=false` y los gates fiscales sin cambios.
