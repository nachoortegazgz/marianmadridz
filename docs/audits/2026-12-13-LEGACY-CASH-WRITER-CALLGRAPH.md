# Mapa de escritores legacy de caja y pagos de reservas — MVP-02 / T-02

> **SUPLANTADO EL 16-12-2026:** las tablas inferiores preservan el call graph histórico previo a PR #1399/#1400. La implementación interna `_registerManualTransactionInternal`, signer, QR, secuencia y writer fiscal legacy fueron retirados en PR #1399. PR #1400 retiró también la última llamada desde `citasManager.confirmPayment`, que ahora delega solo la reparación operativa en `events.js::reconcilePendingCitasPaymentProjectionInternal`. Verificación de `main`: `citasManager.web.js` y `crons.js` no importan ni llaman `registerBookingPayment`; el único símbolo restante es el tombstone fail-closed en `cajas.web.js`. `queueFiscalRecovery`, la reconciliación de eventos y la proyección `CajaActual` siguen siendo rutas separadas. Estado vigente: `docs/audits/2026-12-16-CONFIRM-PAYMENT-CANONICAL-RECONCILIATION.md`.


**Corte:** 2026-12-13  
**Base:** `main` leído antes de esta rama.  
**Método:** búsqueda de referencias + lectura de implementación y pruebas. Sin mutaciones CMS, pagos, cierres ni Runtime.

## 1. Mapa de símbolos y efectos

| Símbolo | Implementación / efecto | Callers identificados | Estado |
|---|---|---|---|
| `registerManualTransaction` | WebMethod público legacy, ahora tombstone fail-closed tras PR #1399. | Ningún caller de producción identificado en `main`. | Compatibilidad fail-closed; implementación interna retirada. |
| `registerBookingPayment` | Tombstone fail-closed que devuelve `LEGACY_FISCAL_WRITES_DISABLED`. | Ningún caller de producción identificado en `main` después de PR #1400. | Conservar temporalmente como interfaz de compatibilidad; no reactiva escrituras. |
| `updateCajaActualFromMovement` | Wrapper exportado de `_updateCajaActual`; serializa mediante lock fiscal si no recibe uno compartido; excluye movimientos TPV v3 y operaciones fuera de caja física. | `eventLog.js::registrarEventoEconomico` (lock compartido), `events.js` en recuperación de movimiento ya persistido; pruebas offline. | Proyección derivada, no writer de movimiento. |
| `_updateCajaActual` | Actualiza singleton `CajaActual` solo para canal PRESENCIAL y EFECTIVO/TARJETA/BIZUM; exige sesión ABIERTA y fecha de apertura válida; deduplica por movement ID. En fallo encola `RESYNC_CAJA_BALANCE`. | `registerManualTransaction` tras persistir/reusar movimiento; wrapper público anterior. | Helper interno; no crea una sesión ni sustituye al ledger. |
| `queueFiscalRecovery` | Encola compensación idempotente mediante `_queueCompensation`; conserva transactionId, bookingIds/orderId/refundId, amount, método, fase, origen y processor/scope opcionales. | `events.js` ante ledger fiscal no registrado y refund pendiente; `registerManualTransaction` cuando falla el signer; tests offline. | Cola de recuperación; no escribe por sí sola el ledger fiscal. |
| `verifyFiscalHashChainIntegrity` | Lee secuencia fiscal legacy y verifica hashes; puede emitir auditoría crítica. | Job de salud/cron y pruebas. | Auditoría, no cierre Z. |
| Cierre Z legacy en `cajas.web.js` | No se encontró export/caller activo de `registerZClosing`, `registerZClosingInternal`, `_registerZClosing` ni función equivalente escritora. La colección `HistoricoCierresZ` se usa como fallback de lectura en `_assertPeriodNotClosed`. | Sin caller de escritura localizado. | Writer legacy eliminado del módulo; no borrar colección ni datos históricos. |
| Cierre Z canónico TPV v3 | `tpvCierres.web.js::generarCierreZ` persiste Ticket Z en `MovimientosCaja` con naturaleza `TPV_TICKET_Z`; no usa el antiguo writer de `HistoricoCierresZ`. | UI/controller TPV v3 y sus contratos propios. | Writer distinto; no fusionar por similitud de nombre. |

## 2. Riesgos y dependencias que no deben parchearse por bypass

### 2.1 Recuperación fiscal desde Scheduled Job

`runPendingCompensationsJob` ya no importa `registerBookingPayment`. La recuperación fiscal usa procesadores canónicos con payload explícito y deriva los casos incompletos a revisión manual; no debe recrearse una ruta cron que exija identidad humana de cajero.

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
- `src/backend/citasManager.web.js`: `confirmPayment` valida identidad/ownership y pedido Wix; después delega la proyección `CitasF2` en `reconcilePendingCitasPaymentProjectionInternal` de `events.js`. No crea movimientos.
- `src/backend/crons.js`: no importa `registerBookingPayment`; las recuperaciones fiscales usan los procesadores explícitos de `events.js` o revisión manual.
- `src/backend/events.js`: encola recuperaciones fiscales en rutas de pago/refund; en recuperación de movimiento persistido puede llamar a `updateCajaActualFromMovement`.
- `src/backend/eventLog.js`: llama a `updateCajaActualFromMovement` con el lock fiscal compartido.
- `src/backend/tpv/tpvCierres.web.js`: escritor de Ticket Z TPV v3.
- `src/backend/tests/tpv-ticket-z-period-lock.contract.test.mjs`: contratos que separan Ticket Z TPV v3 de la lectura legacy `HistoricoCierresZ`.
- `src/backend/tests/site.flows.offline.test.mjs` y `src/backend/tests/fiscalLedgerWriters.locking.test.mjs`: pruebas offline de writer, proyección y lock; no equivalen a ejecución Wix.

## 4. Decisiones

1. Mantener el tombstone `registerBookingPayment` fail-closed hasta completar la retirada de compatibilidad; no reactivar el dedupe legacy `ORDER-{orderId}` ni el writer interno. El identificador `ORDER-{orderId}` se conserva en el contrato canónico `events.js`.
2. Mantener `requireCajero` en la superficie humana `registerManualTransaction`; prohibido introducir bypass de rol por caller, payload o cron.
3. No fusionar el ledger legacy con TPV v3 sin ADR y reconciliación de contrato.
4. Mantener `HistoricoCierresZ` como evidencia histórica/read fallback; el cierre nuevo sigue siendo `TPV_TICKET_Z` en `MovimientosCaja`.
5. Revisar y corregir el fallback `FISCAL_LEDGER` en una intervención separada, después de diseñar el actor de sistema y cubrir recuperación.

## 5. Cierre y límites

- **[Verificado en código]** Call graph de los wrappers principales y efectos sobre `MovimientosCaja`, `CajaActual`, `ControlOperativo` y `HistoricoCierresZ`.
- **[Verificado en pruebas fuente]** Existen suites offline que cubren proyección, lock, idempotencia y contratos TPV Z; no se ha ejecutado aquí ninguna suite.
- **[No comprobado]** Frecuencia/entrega real de crons, ejecución de compensaciones en Wix Runtime, estado fiscal de cada movimiento, y read-back de las colecciones.
- **Resultado MVP-02:** mapa estático de escritores/callers cerrado. La tarea permanece **PARCIAL** hasta diseñar/probar el actor interno de recuperación y reconciliar contratos legacy/TPV; no se modifica código económico en esta revisión.
