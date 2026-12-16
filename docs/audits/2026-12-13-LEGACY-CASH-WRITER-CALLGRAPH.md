# Mapa de escritores legacy de caja y pagos de reservas — MVP-02 / T-02

> **SUPLANTADO EL 15-12-2026:** este documento conserva el call graph histórico anterior a la retirada. `crons.js` ya no invoca `registerBookingPayment` (la ruta cron se eliminó en PR #1361). El único consumidor actual es `citasManager.confirmPayment`. La implementación interna `_registerManualTransactionInternal`, el signer, el QR, la secuencia y el writer de `MovimientosCaja` fueron retirados; las dos APIs legacy permanecen como tombstones fail-closed. La proyección `CajaActual`, `queueFiscalRecovery` y `verifyFiscalHashChainIntegrity` continúan activas. Estado vigente: `docs/audits/2026-12-15-COMPLETED-TASK-AUDIT-AND-LEGACY-RETIREMENT.md`.


**Corte:** 2026-12-13  
**Base:** `main` leído antes de esta rama.  
**Método:** búsqueda de referencias + lectura de implementación y pruebas. Sin mutaciones CMS, pagos, cierres ni Runtime.

## 1. Mapa de símbolos y efectos

| Símbolo | Implementación / efecto | Callers identificados | Estado |
|---|---|---|---|
| `registerManualTransaction` | WebMethod `Permissions.SiteMember`; exige `requireCajero`, configuración fiscal, NIF emisor, importe, canal, datos fiscales, idempotencia por `transactionId`, lock fiscal, hash/firma/QR y persistencia `MovimientosCaja`. Proyecta movimientos presenciales compatibles en `CajaActual`. | `registerBookingPayment` como wrapper; además se prueba directamente en suites offline. | Writer legacy fiscal activo en código; no equivalente al writer TPV v3. |
| `registerBookingPayment` | Wrapper que normaliza metadatos y delega en `registerManualTransaction`; usa `ORDER-{orderId}` cuando el caller lo proporciona, bookingIds vinculados y canal ONLINE/WIX_PAYMENTS. | `citasManager.web.js::confirmPayment`; `crons.js::runPendingCompensationsJob` para `kind=FISCAL_LEDGER`. | Dependencia crítica de compatibilidad; no retirar aún. |
| `updateCajaActualFromMovement` | Wrapper exportado de `_updateCajaActual`; serializa mediante lock fiscal si no recibe uno compartido; excluye movimientos TPV v3 y operaciones fuera de caja física. | `eventLog.js::registrarEventoEconomico` (lock compartido), `events.js` en recuperación de movimiento ya persistido; pruebas offline. | Proyección derivada, no writer de movimiento. |
| `_updateCajaActual` | Actualiza singleton `CajaActual` solo para canal PRESENCIAL y EFECTIVO/TARJETA/BIZUM; exige sesión ABIERTA y fecha de apertura válida; deduplica por movement ID. En fallo encola `RESYNC_CAJA_BALANCE`. | `registerManualTransaction` tras persistir/reusar movimiento; wrapper público anterior. | Helper interno; no crea una sesión ni sustituye al ledger. |
| `queueFiscalRecovery` | Encola compensación idempotente mediante `_queueCompensation`; conserva transactionId, bookingIds/orderId/refundId, amount, método, fase, origen y processor/scope opcionales. | `events.js` ante ledger fiscal no registrado y refund pendiente; `registerManualTransaction` cuando falla el signer; tests offline. | Cola de recuperación; no escribe por sí sola el ledger fiscal. |
| `verifyFiscalHashChainIntegrity` | Lee secuencia fiscal legacy y verifica hashes; puede emitir auditoría crítica. | Job de salud/cron y pruebas. | Auditoría, no cierre Z. |
| Cierre Z legacy en `cajas.web.js` | No se encontró export/caller activo de `registerZClosing`, `registerZClosingInternal`, `_registerZClosing` ni función equivalente escritora. La colección `HistoricoCierresZ` se usa como fallback de lectura en `_assertPeriodNotClosed`. | Sin caller de escritura localizado. | Writer legacy eliminado del módulo; no borrar colección ni datos históricos. |
| Cierre Z canónico TPV v3 | `tpvCierres.web.js::generarCierreZ` persiste Ticket Z en `MovimientosCaja` con naturaleza `TPV_TICKET_Z`; no usa el antiguo writer de `HistoricoCierresZ`. | UI/controller TPV v3 y sus contratos propios. | Writer distinto; no fusionar por similitud de nombre. |

## 2. Riesgos y dependencias que no deben parchearse por bypass

### 2.1 Recuperación fiscal desde Scheduled Job

`runPendingCompensationsJob` importa `registerBookingPayment` para compensaciones `FISCAL_LEDGER`. El wrapper delega en `registerManualTransaction`, que ejecuta `requireCajero()` y exige un miembro/operador de caja. Wix documenta que los Scheduled Jobs se ejecutan como plataforma, sin miembro actual. La ruta es estructuralmente incompatible con el contexto de cron y puede fallar antes de escribir.

Esto no autoriza a eliminar `requireCajero`, aceptar identidad del payload ni simular un cajero. La solución requiere separar una API interna server-only de escritura fiscal con actor de sistema explícito, permisos de módulo, idempotencia, lock, periodo cerrado y auditoría; después, el WebMethod humano puede seguir exigiendo `requireCajero`. No implementar esa separación hasta cerrar el contrato de identidad de sistema y las pruebas de recuperación.

La evidencia operativa vigente indica tres compensaciones `PENDING_RECOVERY`, ninguna clasificada como `FISCAL_LEDGER`; por tanto, el defecto del fallback estático es latente y no prueba que esas tres entradas estén bloqueadas por él.

### 2.2 Dos contratos sobre MovimientosCaja

- El writer legacy de pagos de reservas usa el contrato fiscal heredado, firma/QR TEST_EXTERNAL, secuencia/hash y proyección `CajaActual`.
- TPV v3 usa su propio repositorio, secuencia, hash, lock de sesión y Ticket Z append-only.
- Comparten colección física `MovimientosCaja`, pero no son escritores intercambiables.
- `eventLog.js::registrarEventoEconomico` es un tercer camino de dominio fiscal para eventos de Wix; no debe fusionarse con el wrapper de reserva ni con TPV v3 por similitud superficial.

No desactivar `registerBookingPayment`, no redirigirlo a TPV v3 y no cambiar su clave `ORDER-{orderId}` sin diseñar equivalencia de datos, recuperación, pagos ONLINE sin sesión física, y reconciliación de históricos.

## 3. Evidencia y fuentes de código

- `src/backend/cajas.web.js`: implementación de `registerManualTransaction`, `_updateCajaActual`, `updateCajaActualFromMovement`, `registerBookingPayment`, `queueFiscalRecovery` y `verifyFiscalHashChainIntegrity`.
- `src/backend/citasManager.web.js`: valida la reserva y el pedido Wix pagado antes de invocar `registerBookingPayment`; después actualiza el estado de pago de las filas `CitasF2`.
- `src/backend/crons.js`: `runPendingCompensationsJob` importa `registerBookingPayment` para `FISCAL_LEDGER`; no aporta identidad humana de cajero.
- `src/backend/events.js`: encola recuperaciones fiscales en rutas de pago/refund; en recuperación de movimiento persistido puede llamar a `updateCajaActualFromMovement`.
- `src/backend/eventLog.js`: llama a `updateCajaActualFromMovement` con el lock fiscal compartido.
- `src/backend/tpv/tpvCierres.web.js`: escritor de Ticket Z TPV v3.
- `src/backend/tests/tpv-ticket-z-period-lock.contract.test.mjs`: contratos que separan Ticket Z TPV v3 de la lectura legacy `HistoricoCierresZ`.
- `src/backend/tests/site.flows.offline.test.mjs` y `src/backend/tests/fiscalLedgerWriters.locking.test.mjs`: pruebas offline de writer, proyección y lock; no equivalen a ejecución Wix.

## 4. Decisiones

1. Mantener `registerBookingPayment` y su dedupe `ORDER-{orderId}` hasta implementar y verificar el writer interno de recuperación.
2. Mantener `requireCajero` en la superficie humana `registerManualTransaction`; prohibido introducir bypass de rol por caller, payload o cron.
3. No fusionar el ledger legacy con TPV v3 sin ADR y reconciliación de contrato.
4. Mantener `HistoricoCierresZ` como evidencia histórica/read fallback; el cierre nuevo sigue siendo `TPV_TICKET_Z` en `MovimientosCaja`.
5. Revisar y corregir el fallback `FISCAL_LEDGER` en una intervención separada, después de diseñar el actor de sistema y cubrir recuperación.

## 5. Cierre y límites

- **[Verificado en código]** Call graph de los wrappers principales y efectos sobre `MovimientosCaja`, `CajaActual`, `ControlOperativo` y `HistoricoCierresZ`.
- **[Verificado en pruebas fuente]** Existen suites offline que cubren proyección, lock, idempotencia y contratos TPV Z; no se ha ejecutado aquí ninguna suite.
- **[No comprobado]** Frecuencia/entrega real de crons, ejecución de compensaciones en Wix Runtime, estado fiscal de cada movimiento, y read-back de las colecciones.
- **Resultado MVP-02:** mapa estático de escritores/callers cerrado. La tarea permanece **PARCIAL** hasta diseñar/probar el actor interno de recuperación y reconciliar contratos legacy/TPV; no se modifica código económico en esta revisión.
