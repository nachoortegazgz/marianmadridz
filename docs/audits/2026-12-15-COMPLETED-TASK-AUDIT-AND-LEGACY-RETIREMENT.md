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
