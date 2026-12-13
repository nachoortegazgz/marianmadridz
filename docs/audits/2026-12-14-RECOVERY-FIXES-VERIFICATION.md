# Verificación de correcciones de lectura y recuperación

Fecha: 2026-12-14  
Repositorio: `nachoortegazgz/marianmadridz`  
Base verificada: `main` en `a92616733b4348ffb6ec705419873f92e2df8762`

## 1. Correcciones comprobadas en código

### Lectura de eventos económicos

Archivo: `src/backend/eventLog.js`, método `getEventoPorId()`.

- La lectura DAL ya no usa `.catch(() => null)`.
- La ausencia confirmada se representa como `NOT_FOUND`.
- Los errores de lectura se propagan al catch exterior y se devuelven como `LOOKUP_FAILED` con `traceId`.
- Cobertura contractual: `src/backend/tests/eventLog.catalog-provider-failure.contract.test.mjs`, caso `C0-EVENT-READ-01`.

### Recuperación del ledger de caja/fiscal

Archivo: `src/backend/cajas.web.js`.

- `_queueCompensation()` no interpreta un fallo de read-back posterior a un insert incierto como duplicado/ausencia; devuelve `COMPENSATION_RESULT_UNKNOWN`.
- `_matchesManualTransactionReplay()` propaga los errores de lectura del claim.
- `registerManualTransaction()` distingue lectura fallida, movimiento ambiguo, claim existente, ausencia confirmada y replay compatible.
- La recuperación comprueba el fingerprint de la petición antes de aceptar idempotencia.
- Si el resultado no puede probarse seguro, devuelve estados `LEDGER_RESULT_UNKNOWN` / `LEDGER_REPAIR_REQUIRED` y retiene el lock cuando corresponde.
- Cobertura contractual: `src/backend/tests/cajas.manual-ledger-read-failures.contract.test.mjs`, caso `C0-CASH-RECOVERY-01`.

## 2. Impacto y límites

- Cambios fail-closed: ante incertidumbre de lectura se prefiere detener y reconciliar antes que duplicar o aceptar un estado fiscal desconocido.
- Impacto operativo previsto: pueden quedar locks/filas en estado de reparación manual; esto es intencional y debe monitorizarse.
- No se cambia el esquema CMS, firmas públicas de los WebMethods, hash/huella fiscal, QR, signer ni política de writers.
- No se ha modificado ni leído información personal, ni se han ejecutado mutaciones Wix/M365/SharePoint/AEAT.

## 3. Evidencia CI

En el SHA consolidado actual de main `a92616733b4348ffb6ec705419873f92e2df8762`:

| Workflow | Run | Resultado |
|---|---:|---|
| Backend offline quality gates | [49177450178](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49177450178) | SUCCESS — npm audit, Layer 1, Layer 2, suite offline completa, tests P0 modificados, verificadores SDK y ESLint |
| Documentation quality | [49177450276](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49177450276) | SUCCESS |
| Secret scanning | [49177450177](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49177450177) | SUCCESS |

Historial de validación que no debe ocultarse:
- En el merge SHA de #1339, Backend offline quality gates terminó FAILURE en Layer 2 (run 49168809861).
- En el merge SHA de #1338, Backend offline quality gates terminó CANCELLED antes de ejecutar las capas (run 49168983186).
- El run completo posterior del main consolidado sí terminó SUCCESS en todos los pasos anteriores; no se atribuye PASS retroactivo a los SHA previos.

## 4. Deuda y gates abiertos

- Wix Preview/Runtime y persistencia real del ledger/outbox: NO PROBADO.
- Concurrencia real, locks y recuperación bajo fallos Wix Runtime: NO PROBADO.
- Graph/SharePoint E2E y read-back SHA-256: NO PROBADO.
- Captura RAW de productores y secuenciador global RAW: PENDIENTE.
- PA-01…PA-05, permisos efectivos M365, retención y auditoría tenant: PENDIENTE.
- Aceptación fiscal/legal y despliegue: PENDIENTE.

Se mantienen `EXTERNAL_INTEGRATION_READ_ONLY=true`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y RELEASE **NO-GO**.

## 5. Reconciliación documental adicional

Se corrige el resumen inicial de `docs/STATE-NOW.md` que aún afirmaba 31 campos físicos de RawSourceOutbox. La última evidencia física documentada es revisión 19 / 35 campos / cero registros. El contrato de código usa `serialized` cifrado/inmutable para el envelope y `payload` como puntero técnico + checksum. El insert/read-back Runtime sigue sin ejecutarse.
