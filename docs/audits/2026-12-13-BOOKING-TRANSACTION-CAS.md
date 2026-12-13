# CAS de transacciones de reserva — MVP-15 / T-25

**Corte:** 2026-12-13  
**Base:** `main` después de PR #1255.  
**Estado:** integrado en `main`; CI offline SUCCESS; Runtime pendiente.

## Diagnóstico

`bookingCore._writeTransaction()` usaba `elevatedUpdate()` sobre `ControlOperativo` para modificar la transacción completa. El builder copiaba `_revision`, pero la documentación Wix de `wix-data.update()` describe reemplazo del elemento y no establece ese campo como condición CAS. Esto no es una garantía suficiente para transiciones concurrentes.

Los mismos registros IDEMPOTENCY también se modificaban desde `updateBookingWriterIntent()` y `claimTransaction()`; parchear solo `_writeTransaction()` dejaría escritores paralelos sobre el mismo control.

## Corrección integrada en `main`

- Cada control IDEMPOTENCY nuevo incluye `version: 0` y `heartbeatAt` en la raíz y en `payload`.
- Todas las transiciones de estado pasan por `_writeTransaction()`, que usa `bulkPatchItems()` con condición de tipo y versión esperada; el patch incrementa la versión de forma atómica.
- Para filas históricas sin `version`, se usa temporalmente el `heartbeatAt` raíz existente como condición de comparación y se inicializa `version: 1`; si faltan ambos, se falla cerrado. Las filas que ya tienen `version` usan esa condición incluso si falta el heartbeat raíz y lo reparan en el patch. Una versión existente con tipo/valor inválido se rechaza.
- El resultado sin fila actualizada se resuelve con lectura fuerte. Solo se acepta como idempotente si el payload completo coincide, excluyendo el heartbeat técnico; si no, se devuelve `TRANSACTION_WRITE_CONFLICT`.
- `updateBookingWriterIntent()` reintenta conflictos y vuelve a leer antes de combinar F1/F2. `claimTransaction()` convierte conflicto de CAS en `CLAIM_RACE`. `_completeTransaction()` devuelve error estructurado; `_failTransaction()` propaga el fallo para que la saga registre que no pudo persistir el estado.
- La allowlist `DATA_ACCESS_BULK_PATCH_POLICY` añade únicamente el tipo IDEMPOTENCY, campos concretos y condición obligatoria `controlType` + `version` o heartbeat histórico. No se amplía la política genérica de otras colecciones.

## Pruebas añadidas

- `BCORE-TX-10`: versión inicial y avance de CAS al guardar writer intent.
- `BCORE-TX-11`: escrituras concurrentes de F1 y F2 conservan ambas fases tras reintento CAS.
- `BCORE-TX-12`: dos claims concurrentes no asignan la misma lease a dos propietarios.
- `BCORE-TX-13`: una fila legacy sin versión se actualiza una vez mediante heartbeat CAS y se inicializa en versión 1.
- `BCORE-TX-14`: versión tipada incorrectamente o ausencia simultánea de versión/heartbeat se rechaza sin mutación.
- `BCORE-TX-15`: una fila versionada puede reparar un heartbeat raíz ausente usando la versión como CAS.
- `dataAccess.bulkPatch.policy.test.mjs`: solo acepta condiciones versionadas o el fallback heartbeat y rechaza escrituras sin condición.

## Evidencia oficial Wix

- [Wix Data update()](https://dev.wix.com/docs/velo/apis/wix-data/update): actualizar reemplaza las propiedades del elemento; los campos omitidos se pierden.
- [Wix Data Bulk Patch run()](https://dev.wix.com/docs/sdk/data-items-sdk/data/items/wix-data-bulk-patch/run): devuelve `updatedItemIds`, `updated` y `errors`.
- [Wix Data Bulk Patch incrementField()](https://dev.wix.com/docs/sdk/data-items-sdk/data/items/wix-data-bulk-patch/increment-field): incremento atómico en servidor.
- [Wix Data Bulk Patch API](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/bulk-patch-data-items): el patch conserva campos no mencionados y admite condición; los incrementos se aplican atómicamente.

## Límites

- **[Verificado en código]** Las transiciones de IDEMPOTENCY inspeccionadas ya no usan `elevatedUpdate(TRANSACTIONS_COL,...)`; todas delegan en el patch condicionado.
- **[CI verificado en PR #1258]** Backend offline quality gates SUCCESS (run `49105005129`: Layer 1, Layer 2, suite completa, SDK verifiers y ESLint); Documentation quality SUCCESS (run `49105005193`, changed links); Gitleaks SUCCESS (run `49105005114`). `npm audit`, su informe y el escaneo de todos los enlaces del repositorio se omitieron por configuración del workflow PR.
- **[No comprobado]** No se ha ejecutado Wix Runtime ni se ha probado el comportamiento real de los hooks del sitio con esta ruta.
- **[Pendiente en MVP-15]** Identidad `sessionMemberId` antes del rate limit de `confirmPayment` sigue pendiente. `rescheduleDualBookings` ya contiene locks de intervalos originales y destino, orden canónico, heartbeat y liberación con token/versión; falta prueba dedicada de concurrencia y Runtime.
- **[Seguridad]** No se cambia autenticación de miembros, permisos, reservas nativas, pagos, CMS físico ni configuración de Wix.
