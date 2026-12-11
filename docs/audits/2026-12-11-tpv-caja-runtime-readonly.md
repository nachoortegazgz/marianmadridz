# TPV Caja y Cierre Z — auditoría Wix Runtime read-only

**Fecha:** 2026-12-11 · **Método:** Wix Data API, lecturas paginadas. Sin mutaciones.

## CajaActual

Lectura HTTP 200, 1/1 registros:

| Campo | Valor |
|---|---|
| singletonKey | `CAJA_PRINCIPAL` |
| cashRegisterStatus | `OPEN` |
| recordNature | `PRUEBA` |
| openingCashAmount / cashAmount / expectedCash | 300 EUR |
| countedCash / difference | 0 EUR |
| salesCount | 0 |
| snapshotSource | `ONLINE` |
| lastOperationType / lastOperationStatus | `INITIAL_STATE` / `NONE` |

La fila no contiene `conceptOperations.tpvRuntime`. Por tanto, no acredita una sesión TPV canónica.

## Contrato de sesión y migración

[Verificado en código] `tpvRepository.js` exige una proyección `TPV_LEDGER` con `sourceType=TPV`, Site ID coincidente, `ledgerVersion=TPV_LEDGER_V3`, `schemaVersion=3`, `sessionId` y `eventHash` SHA-256 válido. `latestOpenTpvSession()` solo devuelve una sesión canónica ABIERTA no pendiente de cierre.

[Verificado en código/datos] `readTpvCajaSnapshot` clasifica la fila como `LEGACY_UNVERIFIED`, con `canStartSession=false` y `requiresAdministrativeMigration=true`. Los datos satisfacen el predicado de elegibilidad de `isSyntheticLegacyCajaActualMigratable`.

La migración prevista es `migrateSyntheticLegacyCajaActualAdmin` (Permissions.Admin), exige `confirmSyntheticQa=true` y `expectedOpeningCash=300`, y no crea movimientos económicos. No se ejecutó: falta acreditar el SHA Wix y una superficie UI administrativa verificada.

## Ledgers y cierres simulados

| Colección | HTTP | Filas | Observación |
|---|---:|---:|---|
| `MovimientosCaja` | 200 | 1 | `ENTRADA_SIMULADA`, EFECTIVO, 99 EUR, secuencia 1; sin marcador `recordNature` |
| `TransaccionesTPV` | 200 | 1 | `SIMULATED`, `recordNature=PRUEBA`, `sourceType=SANDBOX`, 99 EUR |
| `HistoricoCierresZ` | 200 | 1 | `TPV_CUSTOM_QA`, `SIMULATED`, `Z_SIMULATED`; no es un Cierre Z operativo |

La transacción declara que no se creó Draft Order ni cobro. El movimiento de 99 EUR lleva `schemaVersion=SIMULACRO-1`; no convertirlo en venta real ni reutilizar el cierre histórico como cierre operativo.

## ControlOperativo

Se leyeron 128 filas en dos páginas (100 + 28), HTTP 200:

| Tipo | Estado | Cantidad |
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

Los siete RATE_LIMIT ACTIVE tenían `expiresAt` anterior a la consulta; 0 estaban vigentes. No se liberaron ni reescribieron. No aparecieron filas `TPV_SESSION_LOCK`, `TPV_REFUND_LOCK` ni `TPV_PHYSICAL_LEDGER_LOCK`. Los 9 TPV_TEST_RUN OPEN y 3 COMPENSATION PENDING_RECOVERY quedan para revisión independiente.

## Cierre Z — contrato de código

[Verificado en código] `tpvCierres.web.js::generarCierreZ`:
- Relee la sesión dentro de `withTpvSessionLock`.
- Bloquea si `getPendingTpvRefunds(session.sessionId)` devuelve filas.
- Exige resumen conciliado, cero ventas pendientes y recuento por seis medios.
- Si el primer recuento difiere, persiste el intento y marca `closePending`; requiere segundo recuento.
- Finaliza con un único movimiento CIERRE y proyección idempotente/read-back.
- Ticket X declara `readOnly=true` y `closesSession=false`; Cierre Z sigue siendo manual.

Se añade en esta rama una regresión contractual que verifica que el guard de reembolsos pendientes se evalúa bajo el lock y antes del resumen/finalización. Aún pendiente de CI de esta PR.

## Decisión y límites

**NO-GO para escrituras de caja Runtime.** No se ejecutaron migración, apertura/cierre, ventas, refunds, notificaciones, automatizaciones ni crons. Antes de probar caja se requiere sincronizar/acreditar el SHA Wix, verificar la superficie administrativa y ejecutar la migración sintética solo por su WebMethod Admin; después, apertura de sesión QA canónica y read-back.

