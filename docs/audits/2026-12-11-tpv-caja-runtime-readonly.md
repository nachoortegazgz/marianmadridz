# TPV Caja y Cierre Z — auditoría Wix Runtime read-only

**Fecha:** 2026-12-11 · **Sitio:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Método:** Wix Data API `POST /wix-data/v2/items/query`, lecturas paginadas. Sin mutaciones.

## 1. Estado físico de CajaActual

Lectura de `CajaActual`: HTTP 200, 1/1 registros.

| Campo | Valor observado |
|---|---|
| singletonKey | `CAJA_PRINCIPAL` |
| cashRegisterStatus | `OPEN` |
| recordNature | `PRUEBA` |
| openingCashAmount | 300 EUR |
| cashAmount | 300 EUR |
| expectedCash | 300 EUR |
| countedCash | 0 EUR |
| difference | 0 EUR |
| salesCount | 0 |
| snapshotSource | `ONLINE` |
| lastOperationType | `INITIAL_STATE` |
| lastOperationStatus | `NONE` |

La proyección no contiene `conceptOperations.tpvRuntime`; `conceptOperations` no tiene claves. El estado nativo no es canónico para el repositorio TPV.

## 2. Contrato de sesión del repositorio

[Verificado en código] `src/backend/tpv/tpvUtils.js`:

- `getTpvRuntimeState(caja)` lee exclusivamente `caja.conceptOperations.tpvRuntime`.
- `_sessionFromCaja` en `tpvRepository.js` exige estado `ABIERTA`/`CERRADA`, `snapshotSource=TPV_LEDGER`, `sourceType=TPV`, Site ID coincidente, `ledgerVersion=TPV_LEDGER_V3`, `schemaVersion=3`, `sessionId` y `eventHash` SHA-256 válido.
- `queryTpvRecords(TPV_COLLECTIONS.SESIONES_CAJA)` deriva la sesión únicamente de `_sessionFromCaja(await _getCajaActual())`.
- `latestOpenTpvSession()` solo devuelve la sesión cuando su estado es `ABIERTA` y no está pendiente de cierre.
- `obtenerResumenCaja`, `generarTicketX` y `generarCierreZ` dependen de esa sesión canónica.

[Verificado en datos Wix] El singleton actual tiene `cashRegisterStatus=OPEN`, `snapshotSource=ONLINE` y no contiene `conceptOperations.tpvRuntime`. Por tanto, no satisface el contrato de sesión actual. **No se ha invocado ningún WebMethod ni se ha probado su respuesta Runtime**; la consecuencia anterior se deriva del código y del estado leído, no de una ejecución funcional.

[Verificado en código] `readTpvCajaSnapshot` clasifica este estado como `LEGACY_UNVERIFIED`, con `canStartSession=false` y `requiresAdministrativeMigration=true`: no anuncia al cajero una apertura que aún no está preparada.

[Verificado en datos contra el predicado de código] La fila satisface el alcance exacto de `isSyntheticLegacyCajaActualMigratable` (singleton, PRUEBA, 300 EUR, cero actividad, referencias vacías y estado INITIAL_STATE). El movimiento de 99 EUR tiene `schemaVersion=SIMULACRO-1`; `migrateSyntheticLegacyCajaActual` lo clasifica como sintético mediante `schemaVersion.startsWith("SIMULACRO")`. No es un movimiento real sin marcar.

La vía prevista es `migrateSyntheticLegacyCajaActualAdmin` (`Permissions.Admin`), que exige `confirmSyntheticQa=true` y `expectedOpeningCash=300`, y no crea movimientos económicos. La reconciliación genérica `reconcileUnverifiedCajaActual` no sustituye esta migración: su predicado es distinto y el movimiento de simulacro no tiene un marcador textual PRUEBA/QA. Tras la migración habrá que volver a leer CajaActual y abrir una sesión QA mediante el flujo normal.

La migración administrativa y la apertura de sesión son pasos de escritura. No se ejecutaron.

## 3. Ledger físico observado

| Colección | HTTP | Registros | Resumen |
|---|---:|---:|---|
| `MovimientosCaja` | 200 | 1 | `ENTRADA_SIMULADA`, EFECTIVO, 99 EUR, secuencia 1; sin `recordNature` ni `recordSource` |
| `TransaccionesTPV` | 200 | 1 | `SIMULATED`, `recordNature=PRUEBA`, `sourceType=SANDBOX`, 99 EUR, `requiresReconciliation=false` |
| `HistoricoCierresZ` | 200 | 1 | `recordDomain=TPV_CUSTOM_QA`, `closingStatus=SIMULATED`, `closingType=Z_SIMULATED` |

La transacción declara `draftOrderReason=SIMULACRO AISLADO: no se creó Draft Order ni cobro`. El cierre histórico simulado no contiene `fiscalPeriod`, `operationDate`, `totalTaxAmount` ni `totalTaxBase`. No es un cierre Z real; no se actualiza ni elimina.

## 4. ControlOperativo — lectura completa

Se leyeron las 128 filas mediante dos páginas (100 + 28), HTTP 200. Distribución por tipo y estado:

| controlType | status | Cantidad |
|---|---|---:|
| RATE_LIMIT | ACTIVE | 7 |
| SLOT_LOCK | UNSET | 21 |
| IDEMPOTENCY | UNSET | 12 |
| DAYS_CACHE | UNSET / INVALIDATED | 8 / 3 |
| TPV_TEST_RUN | OPEN / COMPLETED / READY | 9 / 3 / 1 |
| WEBHOOK_EVENT | COMPLETED | 19 |
| WEBHOOK_CLAIM | COMPLETED | 37 |
| TPV_FUNCTIONAL_TEST | COMPLETED | 5 |
| COMPENSATION | PENDING_RECOVERY | 3 |

Los siete RATE_LIMIT con estado ACTIVE tienen `expiresAt` anterior al momento de la consulta (2026-12-11); 0 están vigentes. [Verificado en código] `security.js::rateLimiter` decide admisión usando `payload.tat` (GCRA) y actualiza `payload.tat`, `requestCount`, `version` y `expiresAt` mediante CAS; por tanto, un registro ACTIVE expirado no equivale por sí solo a un bloqueo vigente. No se liberaron ni reescribieron.

No aparecen registros de tipo `TPV_SESSION_LOCK`, `TPV_REFUND_LOCK` ni `TPV_PHYSICAL_LEDGER_LOCK` en estas 128 filas. Los 21 `SLOT_LOCK` y 12 `IDEMPOTENCY` sin estado no se clasifican como locks TPV ni se purgan. Se conservan 9 `TPV_TEST_RUN` en estado OPEN y 3 `COMPENSATION` en `PENDING_RECOVERY` como pendientes de revisión independiente.

## 5. Revisión de código y cobertura de cierre

[Verificado en código] `tpvCierres.web.js::generarCierreZ`:
- Relee la sesión dentro de `withTpvSessionLock`.
- Bloquea el cierre si `getPendingTpvRefunds(session.sessionId)` devuelve filas.
- Exige resumen conciliado, cero ventas pendientes y recuento por los seis medios de pago.
- Si el primer recuento no cuadra, persiste el intento y marca `closePending`; no libera escritores hasta el segundo recuento.
- El cierre crea un único movimiento `CIERRE` y la proyección de caja se repara con idempotencia/read-back.
- Ticket X declara explícitamente `readOnly: true` y `closesSession: false`; Cierre Z es manual, sin ruta cron.

[Verificado en código] `tpv.z-close-session.regression.test.mjs` ya cubría ventas pendientes, recuento por método, segundo conteo, bloqueo de escritores, movimiento único, proyección idempotente y ausencia de cierre automático. Se añadió una aserción contractual para comprobar que la lectura y bloqueo de reembolsos pendientes ocurren bajo el lock y antes del resumen/finalización del nuevo cierre. [Ejecutado en CI/offline] La aserción pasó en el run 48811432261 (HEAD de código 44b1b7c04b0d2fa3c013b037f7575c65c8af1df9).

[Verificado en código y consumidores] `src/backend/cajas.web.js::registerManualTransaction` no es un duplicado muerto del writer TPV v3: `registerBookingPayment` sigue teniendo consumidores desde `citasManager.web.js` y `crons.js`. Mantiene contrato fiscal legacy separado. No se elimina ni fusiona en esta intervención.

**Límite del Bloque D:** se inspeccionaron los caminos de `_sessionFromCaja`, `queryTpvRecords`, `latestTpvSession`, `latestOpenTpvSession`, `insertTpvEvent` y el contrato de caja. No se ha completado una lectura línea por línea de todo `tpvRepository.js` ni de toda `tpvValidation.js`; no se declara cerrado el bloque transversal.

## 6. Conclusión y siguientes pruebas

- [Ejecutado en Wix Runtime — solo lectura] Estado actual de CajaActual y cuatro colecciones operativas recuperadas; ControlOperativo paginado completo.
- [Verificado en código] No existe sesión TPV canónica mientras CajaActual no tenga la proyección `conceptOperations.tpvRuntime` y los metadatos exigidos.
- [No comprobado] apertura de sesión, resumen X, cierre Z, segunda cuenta, devolución pendiente bloqueando cierre, idempotencia/replay, liberación de locks y proyección read-back.
- [Bloqueo de preparación] antes de una prueba de caja funcional hay que decidir y autorizar la migración de la caja sintética de 300 EUR y la apertura de una sesión QA canónica. No reutilizar la fila simulada de 99 EUR como venta real ni convertir el cierre Z simulado en cierre operativo.

No se ejecutaron escrituras, migraciones, apertura/cierre de caja, ventas, reembolsos, notificaciones ni automatizaciones.


## Decisión posterior — autorización del propietario y preparación predeploy

El propietario autorizó que se continúe con decisiones técnicas profesionales. La autorización no sustituye la necesidad de ejecutar la migración por su WebMethod Admin ni acredita que el código de GitHub esté desplegado. Se preparó un workflow manual de autenticación TPV estrictamente read-only; no realiza la migración ni abre una sesión.

La elegibilidad de migración se mantiene como [Verificado en código] y [Verificado en datos contra el predicado]. La ejecución de `migrateSyntheticLegacyCajaActualAdmin` sigue [No ejecutado]: el sitio está en Draft según Wix GetSiteContext, no hay SHA de GitHub acreditado como sincronizado, y no existe una superficie frontend administrativa verificada para invocar el WebMethod sin saltarse la arquitectura.
