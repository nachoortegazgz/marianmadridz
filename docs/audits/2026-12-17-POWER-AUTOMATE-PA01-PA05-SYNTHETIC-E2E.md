# Power Automate PA-01..PA-05 — pruebas sintéticas en tenant

**Fecha:** 2026-12-17 · **Run ID lógico:** `SIM-PA-20261217-01`  
**Entorno:** `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5`  
**Sitio:** `MarianMadridCumplimiento` · **Biblioteca:** `MarianMadrid_RegistroFiscal`

## Alcance y seguridad

Se crearon cinco flows editables en el entorno Default. Los cinco usan un trigger manual Request/Button de certificación; no hay recurrencias ni trigger automático de biblioteca. No se conectaron a los eventos reales del writer Wix ni se habilitó ingestión automática. Las pruebas escribieron exclusivamente filas sintéticas marcadas `[SIMULACRO E2E SIM-PA-20261217-01]` en las cuatro listas técnicas ya existentes. No se crearon ni modificaron archivos/carpetas de la biblioteca, datos Wix, permisos, ACL, secretos o configuración fiscal/comercial.

Conexión SharePoint usada: `shared-sharepointonl-31f6443f-2ab9-41f5-ba3e-899f647339c7` (estado Connected en inventario de conexiones). La identidad autenticada es `marian@marianmadrid.onmicrosoft.com`. Los flows ejecutan bajo esa conexión delegada; esto no acredita el permiso app-only de Wix Graph.

## Flows creados

| ID | Flow ID | Función probada |
|---|---|---|
| PA-01 | `6a3c4c36-1ed6-da6f-17a4-470d3a695f5e` | Lee ObservationKey antes de insertar observación; detecta duplicado |
| PA-02 | `38a73e67-7e5c-0e03-3719-c8b121d93657` | Lee observación y clasifica explícitamente SHAREPOINT_OBSERVATION_ONLY; deduplica por ReconciliationKey |
| PA-03 | `29cce589-c71d-cab2-a0fc-556d3577f25b` | Registra evidencia documental incompleta; no descarga bytes ni afirma SHA-256; deduplica |
| PA-04 | `744ad713-afe0-a32d-ae9b-2aa8e32022cf` | Registra dead-letter técnico sin payload ni PII; deduplica |
| PA-05 | `1b1dcca2-b875-9f96-bb69-e02ab3147033` | Registra estado agregado WARNING; deduplica |

## Ejecuciones y evidencias

### PA-01 — observación

- Run de inserción: `08584040733642674607678893594CU29` — Succeeded.
- Acción Get_Existing_Observation: HTTP 200, cero filas previas.
- Acción Create_Observation: HTTP 201, fila SharePoint ID 1 en `MM_IntegrationEvents`.
- ObservaciónKey: `SIM-PA-20261217-01|synthetic-drive|synthetic-item-001`.
- Drive/item IDs sintéticos; no representan un archivo real.
- Segunda ejecución: `08584040733465439215812627586CU17` — Succeeded; GetItems devolvió la fila ID 1, Mark_Duplicate devolvió DUPLICATE y Create_Observation fue Skipped. No se insertó una segunda fila.

### PA-02 — conciliación solo de observación

- Run inicial: `08584040732602520955902754039CU28` — Succeeded.
- Read_Observation encontró MM_IntegrationEvents ID 1.
- Resultado `SHAREPOINT_OBSERVATION_ONLY`, WixEvidenceAvailable=false.
- Escritura HTTP 201: fila ID 1 en `MM_IntegrationReconciliation`.
- Reejecución después de añadir deduplicación: Succeeded; encontró ID 1, Mark_Duplicate=DUPLICATE y Write_Reconciliation=Skipped.

### PA-03 — verificación documental limitada

- Run inicial: `08584040732537738094788787711CU05` — Succeeded.
- Escritura HTTP 201: fila ID 2 en `MM_IntegrationReconciliation`.
- Resultado `INCOMPLETE_EVIDENCE`; DetailsCode `HASH_NOT_VERIFIABLE_NO_BYTES_READ`; WixEvidenceAvailable=false.
- No se descargó ni leyó contenido documental. No es una validación de hash.
- Reejecución con deduplicación: Succeeded; encontró ID 2, DUPLICATE y no insertó.

### PA-04 — dead-letter

- Run inicial: `08584040732459900571589297599CU22` — Succeeded.
- Escritura HTTP 201: fila ID 1 en `MM_IntegrationDeadLetter`.
- FailureStage `SIMULATED_CONNECTOR_FAILURE`; ErrorCode `SIMULATED_503`; RetryCount 0; Status OPEN.
- No se almacenó payload, PII ni secreto.
- Reejecución con deduplicación: Succeeded; encontró ID 1, DUPLICATE y no insertó.

### PA-05 — health

- Run inicial: `08584040732391184637321604666CU06` — Succeeded.
- Escritura HTTP 201: fila ID 1 en `MM_IntegrationHealth`.
- Contadores sintéticos: observed=1, errors=1, dead-letter abiertos=1; estado WARNING.
- Reejecución con deduplicación: Succeeded; encontró ID 1, DUPLICATE y no insertó.

## Correcciones tras la primera prueba

1. La primera definición de PA-05 falló al guardar porque se usó `item/FlowName/Value`; la columna real es texto plano `item/FlowName`. Se corrigió consultando el esquema dinámico de SharePoint y la segunda creación guardó correctamente.
2. PA-02..PA-05 se ampliaron con patrón read-before-write para evitar duplicados. Las reejecuciones confirmaron que la rama de inserción queda Skipped y se devuelve DUPLICATE.
3. El catálogo dinámico confirmó que `MM_IntegrationReconciliation.Result` solo acepta SHAREPOINT_OBSERVATION_ONLY, MATCHED, MISSING_IN_SHAREPOINT, PATH_MISMATCH, ITEM_MISMATCH e INCOMPLETE_EVIDENCE. No se emitieron opciones ausentes.
4. Se detectó que las claves idempotentes siguen siendo columnas opcionales y no se ha verificado índice único físico. Read-before-write no elimina la carrera concurrente; requiere unicidad física antes de ejecución concurrente.

## Limitaciones y gates abiertos

- PA-01 sigue siendo un harness manual: el campo routeStatus lo aporta el trigger y no se valida contra una allowlist dentro del flow. No sustituir por trigger de biblioteca hasta implementar clasificación independiente de ruta, tipo de elemento, año/mes, ruta QA y valores Choice.
- PA-01..PA-05 están en estado Started, pero solo con triggers manuales Button; no existe recurrencia ni suscripción de biblioteca. Mantenerlos manuales hasta completar la certificación de esquema, ACL, idempotencia y solución/ALM.
- PA-02 no consulta un endpoint Wix GET-only; por tanto, nunca declara MATCHED ni concilia Wix Outbox.
- PA-03 no calcula ni valida SHA-256.
- PA-04 no reintenta operaciones.
- PA-05 usa contadores suministrados por el trigger de prueba; no calcula todavía métricas reales de las listas.
- Los registros sintéticos permanecen en las listas técnicas como evidencias, marcados de forma visible. No eliminarlos automáticamente.
- Las pruebas no certifican permisos efectivos de lista, índices únicos, Sites.Selected app-only, ni Graph writer Wix.
- No se ha sincronizado el código Wix ni abierto los gates de captura/entrega. RELEASE continúa NO-GO.

## Condición para siguiente iteración

Antes de sustituir triggers manuales: certificar ACL e índices, definir allowlist ejecutable, mapear campos del trigger real, implantar idempotencia con restricción única, exportar solución Power Platform y repetir E2E en un sitio de ensayo aprobado. Solo después preparar PA-01 como trigger de biblioteca; PA-02/PA-05 seguirán manuales inicialmente.
