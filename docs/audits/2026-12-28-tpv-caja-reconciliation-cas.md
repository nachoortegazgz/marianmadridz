# TPV CajaActual — CAS de reconciliación y límites Runtime (2026-12-28)

## Resultado

**Código integrado:** PR [#1958](https://github.com/nachoortegazgz/marianmadridz/pull/1958), merge commit `e94d368712eee82ecb6fe072825c36563f54e032`.

La reconciliación de `CajaActual` estaba protegida por el lock fiscal y por comprobaciones de ledgers, pero su última escritura llamaba a `updateItem(CajaActual, updated)` sin una condición atómica. El lock serializaba a los escritores que lo compartían; no impedía que un escritor ajeno al lock modificase el singleton después de la lectura y antes del reemplazo.

## Corrección integrada

- Añadida `updateCajaActualIfUnchanged()` en `dataAccess.js`, dedicada al singleton exacto `SINGLETONS.CAJA_ACTUAL_ITEM_ID` / `SINGLETONS.CAJA_PRINCIPAL`.
- El DAL exige que la lectura siga describiendo el estado legacy esperado: `cashRegisterStatus=OPEN`, `snapshotSource=ONLINE`, `lastOperationType=INITIAL_STATE` y `_updatedDate` válido.
- La escritura utiliza `items.update(collection, item, { condition: items.filter().eq(...) })`. La condición incluye identidad, `_updatedDate` observado y los campos de estado legacy. Wix evalúa la condición como parte de `update()`; no se usa `bulkPatch`, por lo que se conserva el camino de hooks `beforeUpdate/afterUpdate` documentado por Wix.
- Un snapshot que haya cambiado produce `TPV_CASH_REGISTER_RECONCILIATION_CONFLICT`; no se reintenta ni se sobrescribe.
- La lectura STRONG posterior debe confirmar el trace de reconciliación y el estado canónico antes de persistir/confirmar la auditoría.

## Evidencia CI

- PR head probado: `1279fe2ca31eafc26bd8176d0a7a9bde5c96ac5e`.
- Backend offline quality gates PR run [52280626116](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52280626116): SUCCESS.
  - Layer 1: 62 suites / 826 PASS / 0 FAIL.
  - Layer 2: 43 suites / 416 PASS / 0 FAIL.
  - Suite consolidada: 198 suites / 1.667 PASS / 0 FAIL.
  - Pruebas focalizadas de cambios P0: 35 PASS / 0 FAIL.
  - ESLint y verificaciones SDK/guards incluidas en el job: SUCCESS.
- Wix platform guards PR run [52280626067](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52280626067): SUCCESS.
- El merge Git no equivale a sincronización, publicación ni ejecución Runtime de Wix.

## Regresión de concurrencia añadida

El harness offline inyecta una modificación de `lastOperationType` y `_updatedDate` justo antes de evaluar la condición de actualización. La prueba exige:

1. Resultado `TPV_CASH_REGISTER_RECONCILIATION_CONFLICT`.
2. El estado concurrente permanece intacto.
3. No se persiste el evento `CAJA_LEGACY_PROJECTION_RECONCILED`.
4. La llamada de actualización incluye condición CAS.

Esta prueba demuestra el comportamiento del código y del mock contractual; **no demuestra la atomicidad del servicio Wix real**.

## Runtime y datos

**Estado Runtime: NOT RUN**

- No se ejecutó una campaña autenticada Runtime de reservas o TPV en esta intervención.
- No se abrieron sesiones de caja, no se registraron ventas/movimientos, no se ejecutaron pagos, devoluciones ni cierres X/Z, y no se escribieron registros Wix.
- El contexto Wix consultado identifica el sitio como Published, Wix Editor clásico y Velo habilitado. El runbook vigente clasifica CMS como LIVE compartido; `?rc=test-site` es un marcador de ruta, no aislamiento.
- La batería autenticada disponible en `.github/workflows/wix-preview-readonly-battery.yml` es read-only. La fase de escrituras no puede tratarse como segura mientras no exista una frontera de datos no productiva y estén demostradas la contención de Wix Apps, automatizaciones y notificaciones.
- No se ha demostrado el SHA de GitHub sincronizado en el Editor Wix ni el comportamiento de CAS/lectura STRONG en Runtime.

## Siguiente aceptación

1. Ejecutar la batería autenticada read-only de TPV y disponibilidad Bookings en Wix Editor Preview, vinculando artefactos al SHA instalado y verificando identidad, widget y resultados directos de WebMethods.
2. Mantener escrituras TPV/Bookings bloqueadas mientras CMS siga compartido con Published. No convertir `PRUEBA` en autorización para escribir sobre colecciones LIVE.
3. Reabrir la prueba Runtime con escritura solo cuando el propietario disponga de un entorno aislado soportado y se hayan probado los gates de pagos TEST, automatizaciones, notificaciones, roles y limpieza controlada.
4. Mantener issue #525 y el release en NO-GO hasta obtener evidencia Runtime de concurrencia, read-back y conciliación.

## Referencia oficial Wix

- [Wix Data SDK — `items.update()`](https://dev.wix.com/docs/sdk/data-items-sdk/data/items/update): documenta `options.condition` para actualizaciones condicionales y que `update()` ejecuta los hooks `beforeUpdate()` y `afterUpdate()`.
