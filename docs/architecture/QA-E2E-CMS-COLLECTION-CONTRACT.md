# Contrato de colección CMS para anotaciones E2E sintéticas

**Estado:** colección NATIVE en Wix CMS. El writer actualizado se propone en `fix/qa-cms-annotation-writer-native`: WebMethods `Permissions.Admin`, writer DAL dedicado y sin dependencia del mantenimiento CMS Draft. El 2026-12-24 se verificó un insert/read-back directo mediante Wix Data API (`CMS-DATA-API-ROUNDTRIP`, PASS); esto acredita la colección y el permiso API, no la invocación del WebMethod ni TPV Runtime. Graph upload/read-back sigue sin ejecutar.  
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

- `createQaE2eAnnotation`, `readQaE2eAnnotations` y `cleanupQaE2eAnnotations` usan `Permissions.Admin`. No añaden autorización paralela por roles TPV/Bookings; el control de invocación corresponde a Wix.
- El acceso a la colección sigue cerrado en CMS: Read/Insert/Update/Remove = ADMIN; itemRead/itemInsert/itemUpdate/itemRemove = PRIVILEGED. No se conceden permisos públicos ni Site Member en la colección.
- La inserción usa `insertQaE2eAnnotation` del DAL, fijado exclusivamente a `QAE2ESimulaciones` y a metadatos `SYNTHETIC_TEST/WIX_LIVE_CMS`. No usa `adminDraftInsertItem`, no depende del modo Draft y no amplía la allowlist general de inserciones. La autorización del WebMethod es `Permissions.Admin`.
- La lectura devuelve solo proyecciones allowlisted y omite filas no conformes; nunca devuelve registros CMS completos. La limpieza usa `removeQaE2eAnnotation`, fijado a la misma colección, con lectura fuerte, naturaleza/entorno sintéticos, control de versión `_updatedDate` y read-back de ausencia. No usa el scope CMS Draft.
- Idempotencia por `_id` determinista derivado de `testRunId + scenarioId + status`; los estados son append-only. No hay update ni limpieza automática.
- `QAE2ESimulaciones` se retira de `CMS_DRAFT_OWN_COLLECTIONS` y de los scopes CMS Draft. No se altera la política Draft de otras colecciones ni las protecciones fiscales/contables/TPV.

## 5. Estado de ejecución

Read-back Wix consistente de esta intervención: colección ID `QAE2ESimulaciones`, displayName `QA E2E — Anotaciones sintéticas`, tipo `NATIVE`, 8 elementos. Los ocho comparten `testRunId=TPV-1797976047595`; sus metadatos presentan `qaMarker` descriptivo no normalizado, `status=passed`, `recordNature=qa-evidence`, `environment=synthetic` y `commitSha=main`. El `evidenceJson` contiene claves no admitidas por el writer (`repository`, `notificationsSimulated`, `paymentsSimulated`, `description`, `aeatIsolated`, `branch`, `total`, `payment`).

Estos registros no pudieron ser creados por el writer canónico tal como está implementado: `createQaE2eAnnotation` exige `testRunId` UUID, `scenarioId` mayúsculo con patrón cerrado, marcador QA válido, estado `STARTED|PASS|FAIL|BLOCKED`, `commitSha` hexadecimal de 40 caracteres y claves de evidencia allowlisted. El origen de los ocho registros no queda acreditado; se clasifican como anotaciones heredadas/no conformes, no como resultados verificados del TPV.

La lectura no modificó los elementos. Tampoco se ejecutó cleanup: los ocho registros heredados incumplen UUID, marcador, estado, naturaleza, entorno y allowlist; quedan fuera del contrato de limpieza canónica. No borrarlos ni alterarlos manualmente. El nuevo writer de esta rama admite MEMBER con rol Wix STAFF/PROPIETARIO para crear anotaciones, y reserva lectura/cleanup al propietario. La invocación Runtime y read-back siguen sin demostrarse. No declarar PASS hasta obtener una ejecución nueva con UUID, marcador, SHA exacto y evidencia allowlisted.

La reserva demo creada en Wix Bookings es un registro de Wix Bookings, no una anotación CMS. Su proyección en `CitasF2` no apareció en el read-back de esta intervención. La reserva sigue siendo un efecto externo separado y debe revisarse antes de repetir escrituras.

## 6. Límites

La autorización para anotar QA no habilita reservas, ventas TPV, pagos, cierres, notificaciones, Power Automate ni remisiones fiscales. `SHAREPOINT_SYNC_CONFIG.ENABLED` permanece `false`; solo el dominio manual `qaAnnotations` tiene un gate independiente. Mantener `QA_RECORD_MARKERS_ENABLED=false` y los gates fiscales sin cambios.

## 7. Exportación externa de anotaciones

- `sharePointSync.js` ya no serializa `rawPayload`: los dominios de negocio emiten solo metadatos técnicos con referencia SHA-256 opaca; no exportan campos de cliente, pedidos, pagos, TPV o laboral.
- `qaAnnotations` proyecta únicamente `testRunId`, `qaMarker`, `scenarioId`, `status`, `recordNature`, `environment`, `commitSha`, `traceId`, `schemaVersion`, `createdAt` y `evidenceJson` escalar allowlisted.
- La ruta lógica dedicada es `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/{año}/{mes}`. El preflight owner-only verifica la carpeta existente; no crea carpetas automáticamente.
- `preflightQaE2eAnnotationsToSharePoint` es read-only. `syncQaE2eAnnotationsToSharePoint` requiere propietario, pero `QA_ANNOTATIONS_SYNC_ENABLED=false` mantiene bloqueado el upload hasta preflight de carpeta/ACL y autorización expresa. No existe cron ni activación del sync general.
- Ningún Graph Runtime upload/read-back se ha ejecutado todavía. El reset de la biblioteca de QA antes de apertura comercial debe realizarse mediante procedimiento aprobado y conservar solo las evidencias necesarias.
