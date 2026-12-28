# Auditoría de correcciones P0 — Booking y SharePoint

**Fecha:** 2026-12-28  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama integrada:** `main`  
**HEAD observado:** `e9074bd07c64ec20484d2efe9c440bdf4e745483`

## Resultado ejecutivo

Se integraron dos correcciones P0:

1. **Fencing de transacciones Booking** — PR [#1933](https://github.com/nachoortegazgz/marianmadridz/pull/1933), merge commit `e9074bd07c64ec20484d2efe9c440bdf4e745483`.
2. **Redacción del preflight SharePoint** — PR [#1930](https://github.com/nachoortegazgz/marianmadridz/pull/1930), merge commit `eb6cd1afa986268af8fb16ae2fb0816447f2bc9e`.

Las dos PR ejecutaron Backend quality gates y Wix platform guards con SUCCESS sobre sus SHA finales de PR:
- #1930, head `c07677886bc91c115fd2b6ddf9505fe11194ed6c`: backend run [52269509344](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52269509344), platform guards [52269509324](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52269509324).
- #1933, head `ed48fd511c6d1ee87b56057650790d26830f1ef1`: backend run [52269847495](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52269847495), platform guards [52269847499](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52269847499).

El CI post-merge del SHA `e9074bd` también finalizó SUCCESS: Backend offline quality gates (push main) run [52270120204](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52270120204) y Wix platform guards [52270120195](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52270120195). Esto no demuestra Wix Runtime, permisos efectivos del tenant ni E2E.

## Correcciones integradas

### Booking: fencing del propietario

- `_initTransaction()` crea un `ownerLeaseId` opaco por nueva transacción/reapertura.
- `claimTransaction()` rota el lease cuando reclama una transacción expirada.
- `_completeTransaction()` exige coincidencia de lease, execution owner y trace owner, y que el lease no haya expirado. La persistencia sigue pasando por el CAS de `_writeTransaction()`.
- Un worker antiguo recibe `STALE_WORKER` y no puede completar la transacción.
- `bookingSaga.js` propaga su lease al finalizar.
- `retryCompletionRequired()` reclama el lease expirado antes de finalizar; no usa una excepción que omita el fencing.
- La prueba `BCORE-TX-19` reproduce A expirado → B reclama → A rechazado → B completa.

**Límite:** no se ejecutó Wix Preview/Runtime. La evidencia es código + tests offline + CI.

### SharePoint: minimización de preflight

- El WebMethod administrativo devuelve exclusivamente `ok`, `status`, `errorCode`, `checkedAt`, `configured` y `reachable`.
- El contexto de log queda limitado a `status`, `errorCode`, `httpStatus`, `checkedAt` y `hasConfiguration`.
- Se elimina la segunda lectura innecesaria de `MM_GRAPH_TENANT_ID`.
- Se añade contrato que protege el DTO, el contexto de logs y el carácter Admin/read-only.

**Límite:** no se ejecutó el WebMethod en tenant real; no se modificaron secretos, ACL, app registration, Graph permissions ni writers.

## Reconciliación de los 14 hallazgos

| N.º | Estado | Resolución |
|---:|---|---|
| 1 | CORREGIDO | Fencing por lease, owner, trace, expiración y CAS; #1933. |
| 2 | NO REPRODUCIDO | El helper solo marca NOT_CREATED ante SLOT_NOT_AVAILABLE explícito. Timeout conserva resultado incierto. Mantener regresión. |
| 3 | CORREGIDO | DTO de preflight allowlisted; #1930. |
| 4 | CORREGIDO | Logs de preflight allowlisted; #1930. |
| 5 | SIN CAMBIO | Preflight ya es Admin. Métodos de trazas requieren revisar contrato de autorización individual; no cambiar permisos de transporte por inferencia. |
| 6 | SIN CAMBIO | TPV mantiene transporte Anyone con guard central de colaborador y roles de negocio. Cambiarlo a SiteMember/Admin sin comprobar los contratos USER/MEMBER podría romper el acceso legítimo. |
| 7 | SIN CAMBIO | Exportaciones requieren auditoría método a método de transporte y guard interno antes de restringir permisos. |
| 8 | FALSO POSITIVO | Pago negativo descuenta el efectivo; DEVOLUCION_EFECTIVO es evidencia correlacionada. No debe contarse dos veces. |
| 9 | PARCIAL / PENDIENTE E2E | Existe intención idempotente por saleId y búsqueda por identidad externa. Falta demostrar en Runtime recuperación tras timeout y read-back del mismo orderId. |
| 10 | PARCIAL / PENDIENTE E2E | El flujo ya lee de vuelta pago nativo y persiste ledger antes de finalizar. Falta campaña de recuperación de estados intermedios sin repetir cobros. |
| 11 | PARCIAL / PENDIENTE E2E | Wix calcula disponibilidad reembolsable actual por pago y líneas; hay lock por venta y pruebas offline. Falta validar concurrencia y acumulado en Runtime. |
| 12 | ABIERTO P1 | Reconciliación de ventas: auditar el patch/CAS real y sustituir escrituras de documento completo donde no exista protección de revisión. |
| 13 | DIFERIDO | Regla ESLint oficial permanece desactivada por incompatibilidad previa del plugin Wix. Mantener guard contractual propio; reactivar solo tras probar compatibilidad. |
| 14 | ABIERTO — ACEPTACIÓN | Ejecutar Preview/Runtime: bridge, read-only, autorización negativa, escritura PRUEBA, read-back y reconciliación. |

## Decisiones de seguridad

- No se modificaron permisos, secretos, ACL, configuración sensible ni datos productivos.
- No se activaron pagos, capturas, notificaciones, automatizaciones, jobs, writers externos, sincronización Graph ni remisiones AEAT.
- No se ejecutó Wix Preview/Runtime ni se publicó/sincronizó Wix.
- No se alteró el contrato de caja ni se duplicó el movimiento de devolución.

## Estado de release

**NO-GO.** Las dos correcciones P0 anteriores están integradas en Git y sus CI de PR pasaron. No equivalen a aceptación operativa. Siguen pendientes reconciliación TPV P1, validación de recuperación de pedidos/pagos/reembolsos, Runtime Wix autenticado, read-back E2E y verificación de permisos efectivos/SharePoint app-only. Veri*Factu producción permanece bloqueado.
