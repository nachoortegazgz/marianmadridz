# Clasificación única de datos: sintéticos y operativos

Fecha: 2026-12-11

## SSOT de clasificación

El único discriminador funcional es el campo CMS `recordNature`:

- `SYNTHETIC_TEST`: dato creado durante `FASE_DESARROLLO`.
- `OPERATIONAL`: dato creado durante `ACTIVIDAD_REAL`.

El interruptor único reside en `src/backend/internalConfig.js`:

```js
export const DATA_LIFECYCLE_MODE = "FASE_DESARROLLO";
```

No se infiere el modo a partir de Wix Preview/Live, query strings, fechas, nombres de colecciones, texto libre ni valores enviados por el navegador. El backend aplica la marca al insertar en colecciones nativas de ledger y rechaza que el cliente intente imponer una naturaleza distinta.

## Código consolidado

- `src/backend/recordNature.js`: enum, lectura exacta, normalización, stamping desde el interruptor y rechazo de valores desconocidos.
- `src/backend/dataAccess.js`: aplica el modo central a `CitasF2`, `TransaccionesTPV`, `MovimientosCaja`, `LibroAsientosContablesDetalle`, `HistoricoCierresZ` y `RegistrosHorariosStaff`.
- `src/backend/data.js`: replica la misma política en los hooks CMS de inserción para esas colecciones.
- `src/backend/tpv/tpvRecordTimestamp.js`: genera timestamp TPV y toma la naturaleza del interruptor central.
- La verificación de integridad de la cadena procesa movimientos de ambas naturalezas con el mismo algoritmo; la naturaleza no cambia el cálculo de hash. El Outbox AEAT admite solo `OPERATIONAL`; el agregador mantiene su población y el contrato C3 solo admite lotes homogéneos `SYNTHETIC_TEST` para QA.
- `src/backend/aeatOutbox.js`: solo admite movimientos `OPERATIONAL`; omite tanto los sintéticos como los registros sin clasificar.
- El exportador exige una población de registros sintéticos clasificada; los registros sin marca o mixtos no se aceptan como lote sintético.

## Mecanismos paralelos retirados

- Eliminados `src/backend/qaRecordMarker.js` y `src/backend/tests/qa-record-marker.test.mjs`.
- Eliminados los prefijos `PRUEBA-...` de conceptos TPV, notas de reserva y referencias del E2E.
- Eliminada la detección por `hasPruebaMarker()`, `recordSource=SMOKE_TEST`, `schemaVersion=SIMULACRO` y `recordType=SIMULATED/SYNTHETIC` como clasificadores funcionales.
- Renombrado `tpvRecordNature.js` a `tpvRecordTimestamp.js`: ese módulo solo gestiona timestamps, no una segunda naturaleza.

## Valores técnicos que no son clasificadores

Se conservan porque tienen otra semántica y no deben confundirse con `recordNature`:

- `recordSource=TPV_LEDGER`: origen técnico del movimiento y selección de su lector/cadena.
- `environment=QA/PRODUCTION` y `endpointEnvironment=TEST/PRODUCTION`: enrutamiento y validación del transporte AEAT.
- `testRunId`, `traceId`, idempotency keys y fingerprints: correlación, auditoría y repetición segura.
- Los alias históricos `SIMULATED_TPV_*` permanecen solo como compatibilidad de lectura hasta inventariar y migrar los registros persistidos; no clasifican naturaleza ni autorizan escrituras.

## Tratamiento de registros antiguos

- Un registro sin `recordNature` queda sin clasificar. Nunca se convierte automáticamente en sintético.
- La verificación de cadena puede auditar su integridad, pero no se admite como origen AEAT ni como lote C3 sintético. La revisión de inventario lo mantiene como pendiente de clasificación.
- La reconciliación de caja considera los registros sin marca como no sintéticos y bloquea una migración/reset si aparecen.
- No se actualizan registros históricos ni se eliminan filas en esta PR.

## Campos CMS

Verificado y añadido en Wix: `recordNature:TEXT`, opcional, editable y no cifrado, en CitasF2 (revisión 61), LibroAsientosContablesDetalle (10), HistoricoCierresZ (48) y RegistrosHorariosStaff (3). MovimientosCaja y TransaccionesTPV ya tenían el campo. Los cuatro cambios se limitaron a añadir campos; no se modificaron registros ni permisos.

## Estado y límites

- Modo actual de la rama: `FASE_DESARROLLO`; nuevas inserciones nativas clasificadas como `SYNTHETIC_TEST`.
- El modo `ACTIVIDAD_REAL` aún requiere gate de liberación, pruebas de bloqueo append-only y aprobación de limpieza de fixtures. Cambiar la constante por sí solo no borra ni resetea colecciones.
- No se ejecutó ningún borrado, reset de `CajaActual`, cambio de permisos, exportación, envío AEAT ni publicación Wix.
- La rama PR #1052 permanece Draft; los cambios no están desplegados.
