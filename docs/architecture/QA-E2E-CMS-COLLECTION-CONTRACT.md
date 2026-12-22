# Contrato de colección CMS para anotaciones E2E sintéticas

**Estado:** colección NATIVE en Wix CMS LIVE; writer backend admin-only integrado en `main` por PR #1614. En lectura consistente del 2026-12-22 aparecen 8 anotaciones heredadas que incumplen el contrato del writer; no son evidencia E2E aceptable. Runtime del writer canónico aún no acreditado.  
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

Read-back Wix consistente de esta intervención: colección ID `QAE2ESimulaciones`, displayName `QA E2E — Anotaciones sintéticas`, tipo `NATIVE`, 8 elementos. Los ocho comparten `testRunId=TPV-1797976047595`; sus metadatos presentan `qaMarker` descriptivo no normalizado, `status=passed`, `recordNature=qa-evidence`, `environment=synthetic` y `commitSha=main`. El `evidenceJson` contiene claves no admitidas por el writer (`repository`, `notificationsSimulated`, `paymentsSimulated`, `description`, `aeatIsolated`, `branch`, `total`, `payment`).

Estos registros no pudieron ser creados por el writer canónico tal como está implementado: `createQaE2eAnnotation` exige `testRunId` UUID, `scenarioId` mayúsculo con patrón cerrado, marcador QA válido, estado `STARTED|PASS|FAIL|BLOCKED`, `commitSha` hexadecimal de 40 caracteres y claves de evidencia allowlisted. El origen de los ocho registros no queda acreditado; se clasifican como anotaciones heredadas/no conformes, no como resultados verificados del TPV.

La lectura no modificó los elementos. Tampoco se ejecutó cleanup: `readQaE2eAnnotations` y `cleanupQaE2eAnnotations` exigen un `testRunId` UUID; el cleanup valida además `recordNature` y `qaMarker`, por lo que estos ocho registros quedan fuera del contrato de limpieza canónica. No borrarlos ni alterarlos manualmente. El writer canónico está integrado en `main`, pero su invocación Runtime y read-back siguen sin demostrarse. No declarar PASS de anotaciones ni E2E hasta obtener una nueva ejecución con UUID, marcador, SHA exacto y evidencia allowlisted.

La reserva demo creada en Wix Bookings es un registro de Wix Bookings, no una anotación CMS. Su proyección en `CitasF2` no apareció en el read-back de esta intervención. La reserva sigue siendo un efecto externo separado y debe revisarse antes de repetir escrituras.

## 6. Límites

La autorización para anotar QA no habilita reservas, TPV, pagos, cierres, notificaciones, SharePoint sync, Power Automate ni remisiones fiscales. Mantener `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, `QA_RECORD_MARKERS_ENABLED=false` y los gates fiscales sin cambios.
