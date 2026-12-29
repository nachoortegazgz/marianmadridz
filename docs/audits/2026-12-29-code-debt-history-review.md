# Auditoría histórica de commits y deuda de código — 2026-12-29

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Baseline Git revisada:** `main@c58b86824b6efbe3657cdbab6ef453ce7237da60`; reader físico y limpieza TPV integrados en los commits anteriores de esta línea.  
**Alcance:** historial reciente de TPV, MovimientosCaja, cierres Z, exportación y trazas; efectos de PR #2154–#2173 y revisión de residuos introducidos por las ediciones.  
**Método:** lectura de commits/diffs, código y tests actuales, PR abiertas/cerradas y ejecuciones CI. No se ejecutó Wix Runtime ni se modificaron datos externos.

## Resultado ejecutivo

- Se identificó y retiró un bloque JSDoc huérfano en `tpvVentas.web.js`, residual de la eliminación de la API interna de recuperación en PR #2168.
- Se corrigió el lenguaje obsoleto de tests que todavía describía el límite eliminado como «entrypoint interno de recuperación» y se añadió una aserción para impedir que vuelva a aparecer una exportación posterior sin revisar el contrato.
- Se detectó y corrigió en la rama de PR #2173 una fixture que declaraba `recordSource=TPV_LEDGER_V3`, incompatible con el discriminador canónico `TPV_LEDGER`. La prueba devolvía cero registros. La fixture ahora importa y usa `TPV_LEDGER_SOURCE`.
- PR #2177 contiene la limpieza de residuos. Backend offline quality gates y Wix platform guards terminaron SUCCESS sobre el SHA de código `881b622e5df83ca89ab4c09989e5ad4a095498af`; la documentación se actualizó después y debe validarse en el SHA documental final.
- PR #2173 fue integrada por squash `7f06391b44ccbaee51bdba2559a0bac7b7cca41f`. Backend offline quality gates y Wix platform guards SUCCESS sobre el head probado `e5e97d6a9bc4cae0155e35db06a6d439c4fba874`.
- No se ha encontrado justificación para borrar hooks CMS, validadores, colecciones históricas, ledgers append-only ni mocks SDK únicamente por similitud de nombre.

## Historial de commits revisado

| Commit / PR | Cambio observado | Evaluación de deuda |
|---|---|---|
| `c1d81a3` / #2154 | Bizum independiente, lector de campos físicos, origen canónico de cierres Z y retirada de la rama inalcanzable de inserción `HistoricoCierresZ` en `dataAccess.insertItem`. | La rama de inserción retirada era código muerto. El hook `HistoricoCierresZ_beforeInsert` y `assertHistoricoCierresZ` siguen siendo barreras CMS activas; no se eliminan. La colección histórica permanece de solo lectura/evidencia. |
| `aded1a0` / #2157 | Paginación de lectura de trazas ampliada a 100 páginas; CSV del libro fiscal conectado a administración/TPV. | `readExecutionTraces` (100 páginas) y `cleanupSyntheticExecutionTraces` (20 páginas) tienen límites independientes por propósito. No unificar ni borrar el límite de cleanup. CSV es exportación de lectura, no writer AEAT. |
| `dc2fcac` / #2161 | La comprobación de cierre Z busca el registro canónico dentro de la ventana antes de fallar por `hasMore`. | Corrección válida: si encuentra el cierre, el resto del ledger no invalida el resultado; si no lo encuentra y la lectura está incompleta, conserva el fail-closed. |
| `a88502b` / #2162 | Filtro de cierre físico cambia de `CIERRE` a `TPV_TICKET_Z`, junto a `TPV_LOGICAL_TICKET_Z`. | Alinea consulta con el valor persistido. No queda código alternativo que deba mantenerse como filtro activo. |
| `fd6001b` / #2164 | Corrige documentación de límites de lectura y limpieza de trazas. | Corrección documental; mantiene la distinción real de límites. |
| `5ad3e0b` / #2168 | Elimina `reconcilePendingTpvSaleInternal` no consumido y el bypass `systemActorId` del core interactivo. | Eliminación correcta: no había consumidor activo. El core STAFF interactivo sigue protegido. Se detectó y eliminó en #2177 el comentario JSDoc huérfano que describía la recuperación programada ya retirada. |
| `14b2b7b` / #2169 | Completa el uso de `readMovementField` en `tpvRepository.js` para campos físicos y semántica fiscal null. | Reader compartido correcto; no altera writers. |
| `314dc6d` / #2165 | Consolida auditoría, contexto y estado. | Documentación. No añade runtime ni código funcional. |
| `ae13d30` | Añade mocks `orderBilling` y `ordersSettings` al loader de tests. | Se conservan: con el acceso de búsqueda de código disponible no se pudo demostrar que no existan consumidores en todas las suites. No eliminar mocks especulativamente. |

## Código y contratos verificados como activos

- `latestTpvSession` no está muerto: `latestOpenTpvSession` lo consume.
- `assertHistoricoCierresZ` sigue conectado a la validación del hook CMS; retirar una rama DAL no elimina la barrera del hook.
- `readMovementField` resuelve aliases físicos y conserva null explícito cuando `taxValuesNotApplicable=true`.
- `cleanupSyntheticExecutionTraces` conserva su paginación de 20 páginas; la lectura de trazas tiene su máximo independiente de 100.
- `MovimientosCaja`, `TransaccionesTPV`, cierres y libros conservan las políticas append-only y evidencia histórica.

## PRs revisadas y decisión

### PR #2173 — extracción del reader físico (integrada)

- Extrae `MOVIMIENTOS_CAJA_PHYSICAL_FIELDS` y `readMovementField` a `src/backend/movimientosCajaFields.js`.
- `data.js` reexporta el reader para no romper consumidores existentes; `tpvRepository.js` importa el módulo puro directamente.
- Añade test unitario de aliases y test de integración del reader con filas físicas.
- La primera ejecución detectó la fixture incorrecta `TPV_LEDGER_V3`; se corrigió a `TPV_LEDGER_SOURCE`.
- Backend offline quality gates y Wix platform guards SUCCESS en el head probado `e5e97d6a9bc4cae0155e35db06a6d439c4fba874`; squash integrado `7f06391b44ccbaee51bdba2559a0bac7b7cca41f`.

### PR #2177 — limpieza de residuos de recuperación (integrada)

- Retira el comentario huérfano que sobrevivió a #2168.
- Actualiza los mensajes de tests que mencionaban el entrypoint eliminado y añade la aserción de que el core STAFF sigue siendo el flujo terminal.
- Integrada por squash `2b93f4938971f636f3d755bd0370ba6b7d182a8b`.
- CI post-merge sobre el SHA integrado: Backend offline quality gates run `52467997428` SUCCESS; Wix platform guards run `52467997421` SUCCESS; Documentation quality run `52467997506` SUCCESS.

### PR #2171 / #2176 — recuperación programada

- PR #2171 fue cerrada sin merge; la propuesta sucesora #2176 permanece en Draft.
- #2176 reintroduce `systemActorId`, `reconcilePendingTpvSaleInternal` y un cron horario en `jobs.config`. No está integrada ni ejecutada.
- No reintroducir identidad SYSTEM, cron ni escritura automática de recuperación TPV sin autorización específica del propietario y aceptación Runtime. El MVP conserva la ruta de cobro interactiva STAFF.

## Cambios de limpieza de este lote

1. Eliminado el JSDoc huérfano del final de `src/backend/tpv/tpvVentas.web.js`.
2. Eliminadas referencias textuales de tests al «entrypoint interno» ya suprimido.
3. Añadida aserción contractual que detecta exportaciones posteriores no revisadas tras el core de cobro pendiente.
4. Corregida la fixture de PR #2173 para utilizar el discriminador de origen canónico `TPV_LEDGER_SOURCE`.

## Límites

- No se borraron datos CMS, ledgers, registros de auditoría ni colecciones.
- No se modificaron Wix Runtime, SharePoint, Graph, permisos, secretos, jobs, cron, pagos ni AEAT.
- No se hizo limpieza masiva de archivos o imports sin una búsqueda de referencias completa.
- No se declara aceptación fiscal, Runtime ni RELEASE.

**Dictamen:** limpieza focalizada integrada en `main@2b93f4938971f636f3d755bd0370ba6b7d182a8b`; los tres controles post-merge (Backend, Wix platform guards y Documentation quality) terminaron SUCCESS. No hay evidencia para una purga más amplia sin riesgo de eliminar controles activos o evidencia probatoria.


## Revalidación final — main@c58b86824b6efbe3657cdbab6ef453ce7237da60 (2026-12-29)

- HEAD de `main`: `c58b86824b6efbe3657cdbab6ef453ce7237da60`. Backend offline quality gates SUCCESS (run `52468226599`) y Documentation quality SUCCESS (run `52468226637`). Wix platform guards SUCCESS en los SHA exactos de PR #2173 y #2177.
- Verificación de consumidores en el HEAD actual: `tpvVentas.web.js` no contiene `reconcilePendingTpvSaleInternal` ni `systemActorId`; `crons.js` no contiene `reconcilePendingTpvSales`; `jobs.config` conserva 18 jobs y no declara el job de recuperación. La limpieza de #2168/#2177 permanece efectiva.
- PR #2176 está en Draft y no integrada. Añade un job horario (minuto 14) con lotes de tres ventas; al ejecutarse puede escribir `OrderTransactions`, `MovimientosCaja` y `TransaccionesTPV` a partir de confirmaciones de caja previas. No realiza captura externa, pero cambia el estado financiero. No integrar ni publicar sin autorización expresa del propietario para el entorno y los registros permitidos.
- PR #2176 parte de una base anterior (`ae13d30`) y debe actualizarse a main si se autoriza continuar. No se ha activado ningún job ni realizado cobros reales.
- PR #2174 (gobierno documental) sigue abierta, sin integración al corte; no altera código funcional.
- PR #2173 y #2177 están integradas. El reader físico usa el módulo puro `movimientosCajaFields.js`, conserva reexportación desde `data.js` y dispone de pruebas de alias y proyección real; los residuos JSDoc y los mensajes de tests quedaron limpios.
- No se ha demostrado sincronización de los cinco HTML embeds, Runtime Wix autenticado, checkout/pago E2E, conciliación completa de TPV ni ejecución Graph/SharePoint. RELEASE permanece NO-GO.

**Estado final del lote:** limpieza de código confirmada en Git y CI offline; recuperación automática de ventas TPV permanece bloqueada por autorización del job y aceptación Runtime.
