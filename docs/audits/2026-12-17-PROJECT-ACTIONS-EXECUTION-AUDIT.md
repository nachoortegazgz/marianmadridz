> **CORTE CONSOLIDADO — 17-12-2026 20:16 CET.** Estado de referencia comprobado sobre el código de la rama en `5e5a580426e164859899b31b7bac52e3d58b2ef7`; la actualización documental de este corte generará un nuevo commit, por lo que este SHA identifica la base comprobada, no el nuevo HEAD. PR #1463 sigue abierta en Draft, sin merge; comparación contra `main`: 98 commits ahead, 0 behind, 32 archivos modificados. `main` no se ha modificado. Los cuatro workflows de ese SHA terminaron SUCCESS: Backend offline quality gates (Layer 1, Layer 2, suite completa, P0, SDK Cart/Transactions/TPV y ESLint), Documentation quality, SharePoint PowerShell syntax y Secret scanning. `npm audit` y la carga del informe figuran SKIPPED en `pull_request`. Wix GetSiteContext confirma el sitio Marian Madrid en Draft; no existe ejecución Wix Preview `workflow_dispatch` acreditada ni read-back que pruebe que el SHA de la rama esté sincronizado en el Editor. **Lectura Graph delegada de las cuatro listas técnicas (17-12):** Events=1, Reconciliation=2, DeadLetter=1, Health=1; total 5 filas sintéticas conservadas. PA-01 registra `OBSERVED` / `PATH_PERIOD_UNVERIFIED`; PA-02 `SHAREPOINT_OBSERVATION_ONLY` sin evidencia Wix; PA-03 `INCOMPLETE_EVIDENCE` / `HASH_NOT_VERIFIABLE_NO_BYTES_READ`; PA-04 `OPEN` / `SIMULATED_503`, RetryCount=0; PA-05 `WARNING`, contadores sintéticos 1/1/1. Esto acredita lectura delegada de esas filas, no acceso app-only de Wix ni reconciliación real. PA-01..PA-05 están en Started con trigger manual Request/Button; 10 ejecuciones previas Succeeded, 5 inserciones + 5 replays secuenciales; no hay triggers automáticos ni deduplicación concurrente acreditada. Los 17 jobs solo están declarados y cubiertos por paridad offline; instalación/ejecución Runtime no verificada. Se mantienen `RAW_SOURCE_CAPTURE_MODE=disabled`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, sin publicación ni escrituras comerciales/fiscales/externas, RELEASE NO-GO. **No fusionar:** falta Wix Preview E2E autenticado read-only, sincronización SHA/read-back, y cierre de ACL/índices/app-only/Graph. Las afirmaciones históricas inferiores sobre listas vacías o PA inexistentes quedan supersedidas por este corte.

---


# Auditoría de acciones, ejecución, impacto y deuda — 17-12-2026

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama revisada:** `fix/raw-source-e2e-contracts-20261217`  
**HEAD revisado al inicio:** `4d170ce0d5e0684bdc90ff8dc95fe462b77551d8`  
**PR:** #1463, abierta y en borrador.  
**Main:** `7fa368783d4c1ae6890fea4e52b19f53d9eefefc`.  
**Release:** NO-GO.

## 1. Resultado

La revisión no permite declarar el proyecto completo. Se verifican: los cambios de código y contratos en la rama, las ejecuciones CI del HEAD revisado, la existencia y run history de cinco flujos PA, diez ejecuciones E2E manuales, el inventario de 17 jobs programados declarados en código y tres tareas de automatización ChatGPT.

No se verifican en esta sesión: sincronización de código en Wix, instalación real de los 17 schedules en Wix, ejecución de jobs en Runtime, pruebas autenticadas Runtime de Bookings/TPV, entrega Wix Graph app-only, backfill, ni ACL/índices físicos de las listas.

## 2. GitHub / PR #1463

- PR #1463 permanece `open`, `draft=true`, `mergeable=true`.
- La rama está 93 commits por delante de `main`, 0 por detrás según compare. El diff reportado contiene 30 archivos: cambios en backend, tests, ACL script y documentación.
- No se ha fusionado. No se ha modificado `main`.
- Último commit documental antes de esta auditoría: `4d170ce0d5e0684bdc90ff8dc95fe462b77551d8`.
- Los cuatro workflows asociados al HEAD revisado terminaron `completed/success`:
  - Backend offline quality gates.
  - Documentation quality.
  - SharePoint PowerShell syntax.
  - Secret scanning.
- En Backend quality gates finalizaron SUCCESS Layer 1, Layer 2, suite offline completa, P0, SDK Cart, Transactions, TPV y ESLint. En la última validación completa de código se registraron 193 suites / 1.615 tests / 0 fallos; el HEAD actual incluye cambios documentales posteriores y su workflow vuelve a mostrar los pasos de test SUCCESS.
- Límites de CI: `npm audit` y la subida del artefacto de auditoría fueron `skipped` en evento pull_request; el chequeo de enlaces de todo el repositorio fue `skipped`, aunque el de enlaces modificados terminó SUCCESS. No declarar esas tareas como ejecutadas.
- Los workflows de Runtime Wix (Booking read-only, TPV Preview, Published-site, etc.) no se ejecutaron en esta comprobación.

## 3. Código / pruebas offline

La rama contiene correcciones del contrato RAW de Bookings lifecycle, canonicalización de sourceSystem, captura de refunds completados y reintentos, procedencia temporal, contratos de productores y script ACL SharePoint.

La suite `crons.jobsConfigParity.test.mjs` declara 17 jobs programados, exige que cada uno tenga export en `crons.js` y que el inspector `inspectDualRescheduleJournalsReadOnly` no se programe. Los tests offline prueban además recuperación fiscal controlada, no duplicación de movimientos, protección de WEBHOOK_EVENT append-only, pares duales, pedidos, locks y tokens.

Esto acredita contratos offline; no acredita el comportamiento de Wix SDK en Runtime. No se sincronizó esta rama en Wix Editor ni se ejecutó el sitio.

## 4. Jobs programados Wix declarados en código

`src/backend/jobs.config` declara 17 jobs con timezone Europe/Madrid, concurrencyPolicy Forbid, timeout global 300 s, retry max 3 y alertas por fallo. La paridad con exports está cubierta por el test anterior.

1. `cleanExpiredLocks`
2. `cleanExpiredRateLimits`
3. `cleanExpiredDisplayTokens`
4. `cleanupExpiredDualCache`
5. `runPendingCompensationsJob`
6. `reconcileAbandonedBookingCheckouts`
7. `cleanExpiredDaysCache`
8. `verifyNightlyZClosing`
9. `systemHealthCheck`
10. `cleanAuditLogs`
11. `reconcileUnknownTransactions`
12. `reconcileInconsistentDualPairs`
13. `retryCompletionRequired`
14. `cleanExpiredBookingControl`
15. `reconcileUnmarkedOrderCreatedEvents`
16. `reconcileMissingConfirmedBookingProjections`
17. `recoverRawSourceOutboxJob`

`inspectDualRescheduleJournalsReadOnly` es un inspector exportado, no programado.

**Estado:** 17 declaraciones y paridad de exports verificadas en repositorio. La instalación, horario efectivo, activación y run history de estos jobs en Wix no se pueden consultar desde las herramientas disponibles en esta sesión. No afirmar que los 17 están activos ni que han ejecutado.

**Semánticas que no deben confundirse con una acción completada:**
- `verifyNightlyZClosing` es observacional; no crea un cierre Z ni modifica CajaActual.
- `cleanAuditLogs` es observacional en esta versión; cuenta candidatos de retención y no los elimina. WEBHOOK_EVENT permanece append-only.
- `recoverRawSourceOutboxJob` queda no-op mientras `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- La reconciliación dual exige evidencia nativa y contable estricta; discrepancias permanecen REPAIR_REQUIRED.
- Las compensaciones de caja/fiscal incompletas se derivan a conciliación manual; no se inventan movimientos.

## 5. Power Automate — ejecución real observada

Inventario actual del entorno `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5`: exactamente cinco flows PA-01..PA-05, todos `Started`, todos con trigger `Request/Button`, sin Recurrence ni trigger de SharePoint. La conexión SharePoint delegada usada está `Connected`; no acredita el app-only Wix Graph.

| Flow | ID | Ejecuciones | Resultado |
|---|---|---:|---|
| PA-01 Ingest Monitor | `6a3c4c36-1ed6-da6f-17a4-470d3a695f5e` | 2 | Succeeded: inserción y repetición DUPLICATE |
| PA-02 Reconcile | `38a73e67-7e5c-0e03-3719-c8b121d93657` | 2 | Succeeded: observación y repetición DUPLICATE |
| PA-03 Document Verify | `29cce589-c71d-cab2-a0fc-556d3577f25b` | 2 | Succeeded: evidencia incompleta y repetición DUPLICATE |
| PA-04 DeadLetter | `744ad713-afe0-a32d-ae9b-2aa8e32022cf` | 2 | Succeeded: fallo simulado y repetición DUPLICATE |
| PA-05 Health | `1b1dcca2-b875-9f96-bb69-e02ab3147033` | 2 | Succeeded: estado WARNING y repetición DUPLICATE |

Todas las 10 ejecuciones visibles terminaron Succeeded; no se devolvió error top-level. Las repeticiones comprobaron deduplicación secuencial (lectura previa + omisión de POST), no concurrencia.

### Efecto generado en SharePoint

Los cinco POST iniciales devolvieron HTTP 201 y crearon únicamente estas filas sintéticas:

- `MM_IntegrationEvents`: 1 observación PA-01.
- `MM_IntegrationReconciliation`: 2 filas, PA-02 y PA-03.
- `MM_IntegrationDeadLetter`: 1 dead-letter PA-04.
- `MM_IntegrationHealth`: 1 health PA-05.

Los títulos llevan `[SIMULACRO E2E SIM-PA-20261217-01]`. Las claves repetidas fueron encontradas y los POST omitidos. Se conservaron los cinco registros deliberadamente como evidencia. No se crearon archivos ni carpetas en la biblioteca, no se escribieron datos Wix, no hubo pedidos, pagos, notificaciones ni cambios de ACL.

### Corrección aplicada a los flows

La primera definición de PA-05 usó erróneamente `item/FlowName/Value`. La lectura del esquema dinámico identificó `FlowName` como texto simple; se corrigió a `item/FlowName` y las pruebas posteriores fueron satisfactorias.

### Deuda actual de PA-01..PA-05

- Son flows independientes editables, no se ha acreditado su empaquetado en una solución Power Platform/ALM exportable.
- PA-01 acepta `routeStatus` del payload manual y no calcula/valida una allowlist de ruta/periodo; no se debe cambiar al trigger de biblioteca.
- PA-02 no consulta Wix Outbox; solo clasifica SHAREPOINT_OBSERVATION_ONLY.
- PA-03 no descarga bytes ni calcula SHA-256; registra INCOMPLETE_EVIDENCE.
- PA-04 no reintenta; registra un fallo sintético.
- PA-05 recibe contadores por payload; no calcula health de las listas.
- Las claves idempotentes aparecen opcionales y no hay evidencia de índice único físico. Read-before-write no protege contra dos ejecuciones concurrentes.
- ACL por lista, Indexed/EnforceUniqueValues y permiso efectivo de la identidad delegada a nivel de lista siguen sin certificación.
- El inventario de definiciones completas no se pudo volver a leer al agotarse el límite de uso del conector FlowStudio; el inventario de flows y los run histories sí se leyeron.

No borrar los flows: son la base editable autorizada y sus ejecuciones/filas son evidencia. Mantener triggers manuales hasta cerrar estos puntos.

## 6. Automatizaciones ChatGPT asociadas al proyecto

Inventario actual: 3 tareas.
- `Revisión documental Marian Madrid`: activa, semanal lunes, Europe/Madrid; última ejecución registrada 14-12-2026 y próxima 21-12-2026. Su prompt solo permite revisión documental/PR Draft; no modifica código de aplicación, Wix Runtime, CMS ni datos.
- `Continuar limpieza técnica de MarianMadrid`: deshabilitada/finalizada.
- `Vigilar CI de PR #16`: pausada, sin ejecuciones recientes.

No se modificaron ni ejecutaron estas automatizaciones.

## 7. Impacto previo que permanece como dato de prueba

Además de las cinco filas PA anteriores, el historial del proyecto contiene un booking demo Wix con ID `af76060d-c8d4-4a7c-b7f6-c115692a0155` y un carrito demo sin pedido ni pago. No se cancelaron ni borraron en esta auditoría: no hay autorización específica para eliminar esos objetos y podrían existir efectos colaterales. Permanecen anotados como sintéticos.
Siete JSON de evidencia del simulacro anterior están en `08_Auditoria_y_Trazabilidad`; no se alteraron.

## 8. Deuda documental detectada y corrección

La checklist anterior seguía indicando PA-01..PA-05 como no creados y pedía PA-04/PA-05 en OFF. Eso contradice el estado tenant real: los cinco existen en Started con trigger manual. Se actualizó `docs/DEPLOYMENT-PENDING-CHECKLIST.md` para reflejar creación y pruebas, manteniendo pendiente la aceptación de triggers automáticos. Esta auditoría es la referencia de estado más reciente.

La documentación antigua de inventario Power Automate contiene addenda históricos que afirmaban cero flows. Deben interpretarse como cortes anteriores, no como estado actual; esta auditoría y `2026-12-17-POWER-AUTOMATE-PA01-PA05-SYNTHETIC-E2E.md` los sustituyen para el estado PA.

## 9. Gates que siguen cerrados

- Wix sigue en Draft; no se sincronizó el código de la rama ni se publicó.
- `RAW_SOURCE_CAPTURE_MODE=disabled`.
- `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- No está acreditado el grant app-only `Sites.Selected` de `wix-marianmadrid-capa3-sync`.
- `MM_RAW_RECONCILE_API_TOKEN` no se ha verificado en Wix Secrets Manager ni el endpoint GET-only en Runtime.
- No se ha probado Wix Outbox insert/read-back real, Graph writer, reconciliación o backfill.
- No se han certificado ACL/índices físicos de las cuatro listas.
- No se han probado los 17 schedules en Wix Runtime.
- No se ha hecho E2E autenticado Booking/TPV de Preview con la rama revisada.

## 10. Criterio de cierre

No declarar la auditoría completa ni release GO hasta:
1. Reconciliar y revisar el tamaño/alcance de PR #1463 (93 commits ahead) antes de cualquier merge.
2. Sincronizar un SHA aprobado en Wix Draft y ejecutar E2E read-only autenticado.
3. Verificar los 17 jobs/schedules instalados y run history en Wix.
4. Verificar ACL e índices únicos de las cuatro listas y el grant app-only Wix sin ampliar permisos globales.
5. Probar endpoint Wix GET-only y writer Graph con un único registro QA autorizado, anotado y con read-back exacto.
6. Probar concurrencia, replay, error/retry y dead-letter en PA antes de trigger automático.
7. Resolver los límites PA-01..PA-05 descritos arriba.
8. Mantener los datos de prueba identificados; retirar únicamente artefactos cuya eliminación haya sido aprobada y cuyo efecto colateral se haya descartado.

**Resultado final:** avances de código y PA documentados y parcialmente verificados; ejecución completa del proyecto NO acreditada. No fusionar, publicar ni abrir gates.


## 11. Wix CMS RawSourceOutbox — read-back conectado — 17-12-2026 20:18 CET

Consulta exclusivamente GET/COUNT mediante la conexión Wix al siteId `188bed94-177c-4bc9-a9f0-35080d874f3e`; no se modificaron colecciones, elementos ni índices.

- `GET /data/v2/collections`: 45 colecciones devueltas; `RawSourceOutbox` existe con displayName `RAW Source Outbox — eventos originales`, revisión 19 y 35 campos.
- Permisos reales devueltos por la colección: `read=ADMIN`, `insert=ADMIN`, `update=ADMIN`, `remove=ADMIN`.
- `serialized`: TEXT, encrypted=true, immutable=true. `eventKey`, `contentChecksum`, `recordType`, `occurredAt`, `eventId`, `createdAt`, `environment`, `status`, `fileName`, `relativePath` y `sourceDomain` constan como required e immutable. `idempotencyKey` también es required, pero su flag physical immutable es false; varios campos de proyección/entrega son mutables a nivel de esquema. El permiso ADMIN y el patrón insert-only del adapter limitan el acceso, pero no equivalen a una prueba Runtime de inmutabilidad.
- `POST /wix-data/v2/items/count`: totalCount=0 en el site consultado.
- `GET /wix-data/v2/indexes?dataCollectionId=RawSourceOutbox`: dos índices ACTIVE de sistema: `_createdDate DESC` y `_id ASC`. No hay índice custom unique para `eventKey`.
- El código reserva eventos con `_id = raw_ + SHA256(eventKey)` y usa insert/read-back. El índice no-unique de sistema sobre `_id` no acredita por sí mismo la semántica de colisión; la unicidad primaria de `_id` y el comportamiento ante respuesta perdida deben probarse en Runtime con un registro QA. No crear un índice unique sobre `eventKey`: eventos y recibos comparten eventKey por diseño.
- Resultado: colección y esquema conectados verificados; persistencia, colisión de `_id`, lectura fuerte y recuperación siguen sin E2E Runtime. Mantener `RAW_SOURCE_CAPTURE_MODE=disabled` y `EXTERNAL_INTEGRATION_READ_ONLY=true`.
