# Auditoría de tareas cerradas y retirada del writer fiscal legacy — 2026-12-15

## Identidad y alcance

- Repositorio: `nachoortegazgz/marianmadridz`.
- Rama base: `main`.
- SHA base inspeccionado: `14c23b762a3a0097d5c94bfadf89441687a48244`.
- Rama de intervención: `refactor/retire-dead-caja-fiscal-writer-20261215`.
- Alcance: comprobar tareas cerradas frente a código, consumidores y pruebas; retirar código muerto solo cuando el contrato activo permite hacerlo.
- No se ejecutó Wix Runtime ni se modificaron datos CMS.

## Diagnóstico principal: writer fiscal legacy de cajas

### Estado previo verificado

PR #1382 añadió `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`, pero el código de `src/backend/cajas.web.js` conservaba el writer completo tras el guard: validación fiscal, firma remota, QR, secuencia, idempotencia, escritura en `MovimientosCaja`, proyección y rollback.

El gate impedía su ejecución, pero no eliminaba la implementación ni su deuda de mantenimiento. También existían pruebas que validaban el orden de guards y ramas de un writer inalcanzable.

### Call graph contrastado

- `citasManager.web.js::confirmPayment` es el único consumidor actual de `registerBookingPayment`.
- `crons.js` ya no importa ni invoca `registerBookingPayment`; su recuperación fiscal utiliza el flujo canónico/eventLog o deriva payloads incompletos a revisión manual. La afirmación anterior de que el cron invocaba el writer legacy estaba obsoleta tras PR #1361.
- `registerManualTransaction` no tiene consumidor de negocio activo detectado; se conserva como WebMethod de compatibilidad.
- `updateCajaActualFromMovement` continúa siendo consumido por eventos y `eventLog.js`; no se retira.
- `queueFiscalRecovery` y `_queueCompensation` siguen siendo necesarios para compensaciones y proyecciones pendientes.
- `verifyFiscalHashChainIntegrity` permanece como lector histórico; el payload interno de cadena se conserva para poder auditar registros existentes.

### Cambio aplicado en la rama

- Retirado `_registerManualTransactionInternal` y su bloque de lógica fiscal inalcanzable.
- Retirados helpers exclusivos del writer: resolución fiscal de escritura, firma, QR, cache de secretos, rate limit legacy, lectura del último movimiento para append, guard de periodo legacy, fingerprint/replay y secuenciación legacy.
- Retirado el flag `LEGACY_CAJAS_FISCAL_WRITES_ENABLED`; ya no existe implementación que pueda reactivarse.
- Conservados `registerManualTransaction` y `registerBookingPayment` como tombstones fail-closed con error estructurado `LEGACY_FISCAL_WRITES_DISABLED`.
- Conservados el guard Staff y `Permissions.SiteMember` del WebMethod público.
- Conservados la proyección `CajaActual`, su lock compartido, la cola de compensaciones y el verificador histórico de hash.
- Eliminadas pruebas redundantes que enviaban múltiples payloads a un writer permanentemente bloqueado; sustituidas por contratos que exigen ausencia de la implementación y preservación de la proyección/recuperación activas.

### Impacto funcional que permanece pendiente

`citasManager.confirmPayment` sigue llamando a `registerBookingPayment`; el tombstone devuelve `LEGACY_FISCAL_WRITES_DISABLED` y el caller no debe proyectar el pago como fiscalmente registrado. Esto ya era el comportamiento efectivo con el kill switch anterior. No se ha inventado un writer sustituto ni se ha reactivado la escritura económica.

Pendiente: migrar el consumidor a un writer fiscal canónico con `ORDER-{orderId}`, idempotencia, payload fiscal completo, recuperación y read-back; después ejecutar E2E en entorno Wix no productivo válido.

## Otras tareas cerradas comprobadas

| Tarea | Evidencia | Resultado |
|---|---|---|
| #237 inventario propio | Módulo ausente; eventos sin import de escritor custom; contratos de regresión | Retirada completa en código |
| #522 opciones nativas Bookings | `reservas.web.js` y `bookingSaga.js` consumen señales nativas separadas | Corrección presente; E2E pendiente |
| #525 proyección CajaActual | Writer de proyección conserva lock fiscal compartido y exclusión de ledger TPV | Código integrado; Runtime pendiente |
| #290 claims de eventos | No se certifica aquí sin inspección completa de todos los consumidores y eventos | No marcado como aceptación completa |
| #523 recuperación de reservas | Evidencia de código no sustituye la reconciliación Runtime de cancelaciones | Pendiente |
| #188 área privada | E2E de identidad/cliente no acreditado en esta pasada | Pendiente |
| #415 configuración fiscal | Configuración/aceptación SIF no acreditada | Pendiente |
| #210 branch protection | API de branch devuelve `protected=false` | No completada |

## Pruebas y documentación

Se actualizan contratos de tests para comprobar que no existe el writer legacy, que los wrappers siguen fail-closed y que los flujos activos de proyección, hash histórico y compensaciones permanecen. Se eliminan tests redundantes del writer inalcanzable.

La CI de la rama debe validar suite offline, Layer 1, Layer 2, ESLint, verificadores SDK y secret scanning. Hasta consultar el run del SHA final de esta rama, no se declara PASS.

## Límites

- [Verificado en código] Lectura del árbol Git, archivos fuente, consumidores y contratos.
- [No comprobado] Wix Preview/Runtime, identidad USER/MEMBER, Bookings Cart V2, CMS read-back, pagos, caja real, remisión AEAT y sincronización del SHA desplegado.
- [No comprobado] La configuración de branch protection detallada; el indicador `protected=false` sí fue devuelto por la API.
- No se modifican ledgers, registros CMS, sesiones de caja ni datos fiscales históricos.
- Veredicto comercial/fiscal: **NO-GO**.


## Wix live — verificación de solo lectura 2026-12-15

- `GetSiteContext`: sitio `Marian Madrid Peluquería y Estética` en estado **DRAFT**.
- Query de automatizaciones y Get individual de los 161 IDs: 10 `ACTIVE`, 151 `INACTIVE`.
- Las 10 activas son `PREINSTALLED`; 7 devuelven `disableStatusChange=true` o `readonly=true`, y 3 no muestran esos bloqueos.
- Los orígenes propios `USER` (6), `APPLICATION` (34) y `RECIPE` (1) están inactivos. Hay un registro de origen desconocido.
- Las automatizaciones activas incluyen acciones de correo, recuperación de carrito abandonado, notificación Aria y SMS por cambio de curso. No se ejecutaron ni modificaron; el estado ACTIVE implica que siguen configuradas para responder a sus triggers.
- Esto actualiza los recuentos históricos del issue #520 (7 activas) y del baseline #434 (50/158). El sitio DRAFT reduce exposición pública, pero no es prueba de que cualquier trigger interno o administrativo sea inocuo.


## Wix CMS live — conciliación y permisos 2026-12-15 (solo lectura)

- Colecciones consultadas con `consistentRead`: `CajaActual=1`, `ControlOperativo=128`, `MovimientosCaja=1`, `CitasF2=20`, `HistoricoCierresZ=1`, `LibroAsientosContablesDetalle=3`, `MapaStaff=7`; `TPV_QA_Ventas` no existe.
- `CajaActual` está etiquetada `recordNature=PRUEBA`, `snapshotSource=ONLINE`, `cashRegisterStatus=OPEN`, `lastOperationType=INITIAL_STATE`, `expectedCash=300`; sus referencias de pago/orden/transacción son placeholders.
- La única fila de `MovimientosCaja` es `ENTRADA_SIMULADA` (99 €), `previousRecordHash=SIMULACRO`, `recordSource` ausente. El cierre Z es `TPV_FUNCTIONAL_TEST / Z_SIMULATED / SIMULATED / NOT_SIGNED`; los tres asientos son `TPV_QA / *_SIMULATED / SIMULATED_ONLY`. Son artefactos QA, no evidencia de ventas reales.
- `CitasF2`: 20 proyecciones; dos `CONFIRMED/PENDING_LEDGER` enlazan con los pedidos POS #10032/#10033 y tres registros siguen `PENDING/NOT_PAID`.
- Compensaciones: tres `FISCAL_LEDGER/PENDING_RECOVERY`, attempts=0. #10033 está `FULLY_REFUNDED` por 18,15 €; su refundId coincide con `ORIGINAL_ORDER_LEDGER_MISSING`. #10032 está `PAID` por 92,45 € con 2 productos físicos + 1 servicio y se clasifica `UNSUPPORTED_ORDER_COMPOSITION`. El propietario confirmó #10032/#10033 como QA sintéticos en #972.
- No hay registros `QA_SYNTHETIC_DISPOSITION` (0). `runPendingCompensationsJob` solo excluye controles con ese marcador; está declarado cada hora. Wix documenta que los scheduled jobs de Wix Editor solo corren en el sitio publicado. El sitio actual es DRAFT y no se ejecutó el cron. **Antes de publicar, disponer append-only los tres controles o implantar y probar una cuarentena equivalente.**
- `AeatFiscalLedger` y `AeatFiscalOutbox` existen pero están vacíos. `MapaStaff` tiene 7 registros; el placeholder fiscal devuelve `verifactuEnabled=false`, `MANUAL_PLACEHOLDER`, `PLACEHOLDER_NO_REAL`; no hay singleton/colección `CONFIG_SISTEMA_FISCAL`.
- Data Permissions API: `PRIVILEGED` para itemRead/Insert/Update/Remove en MovimientosCaja, LibroAsientosContablesDetalle, HistoricoCierresZ, RegistrosHorariosStaff, CajaActual, ControlOperativo, CitasF2, MapaStaff, AeatFiscalLedger y AeatFiscalOutbox; specialPermissions=0. `PaquetesGestoria` no existe. `ConfigRegistroJornada` es CMS_EDITOR, pero no es el ledger de fichajes. #261 queda abierto solo para demostrar en Runtime que los escritores backend elevados siguen insertando con esos permisos.
- `ControlOperativo` incluye 9 `TPV_TEST_RUN/QA_FINDING` OPEN sin expiración, 1 READY, 3 COMPLETED y 5 `TPV_FUNCTIONAL_TEST` COMPLETED. Los artefactos QA permanecen en colecciones compartidas; no existe evidencia de data plane Sandbox aislado.


## Incidencias reabiertas por auditoría de aceptación

Se reabrieron 21 incidencias cerradas prematuramente porque sus criterios Runtime, CMS o de gobierno no estaban acreditados: #434, #435, #237, #522, #159, #261, #471, #224, #260, #173, #223, #520, #290, #291, #525, #523, #188, #441, #162, #415 y #210. #261 tiene permisos CMS endurecidos verificados; queda pendiente la prueba de escritores backend elevados. El resto mantiene los gates indicados en las incidencias y en el informe de auditoría.


## Resultado final de CI y merge — 2026-12-16

- HEAD final de PR: `8364694cb9dfe5c79dcd429fde3bf7b69dcb965f`.
- Backend offline quality gates: SUCCESS, run [49870466889](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49870466889). Layer 1, Layer 2, suite completa (176 suites; 1.553 tests; 0 fallos), tests P0 modificados, verificadores SDK e ESLint: SUCCESS.
- Documentation quality: SUCCESS, run [49870466765](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49870466765).
- Secret scanning: SUCCESS, run [49870466267](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49870466267).
- PR #1399 fusionada mediante squash. Merge SHA y HEAD de `main` verificado: `59c06532e8326da87eea3f2d142c6c60ec64de95`.
- Checks post-merge iniciales de `main` al verificar el merge: Backend offline run `49870910444` y Secret scanning run `49870909974` estaban `in_progress`. La revalidación posterior del HEAD documental `1cec3f86356c9a19b7865cd136b0cd550f99fc20` terminó SUCCESS: Backend offline [49871052369](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49871052369), Documentation quality [49871052278](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49871052278) y Secret scanning [49871052524](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49871052524).
- [No comprobado] Wix Preview/Runtime, identidad USER/MEMBER real, Bookings checkout, CMS read-back posterior al merge, pagos, remisión AEAT y sincronización del SHA desplegado. La integración no cambia el veredicto **NO-GO**.