# Paridad producción/QA — generación de marcadores fuera del runtime

**Fecha:** 2026-12-29  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Baseline:** `main@4e6659c5d43c4672c789c62c74a99daad318d4f4`  
**PR:** [#2204](https://github.com/nachoortegazgz/marianmadridz/pull/2204)  
**Head de auditoría:** `def8a3e16df4fa7e3ba5ac346a5838231e785a8b`

## Hallazgo

El backend desplegable contenía `createQaRecordMarker` y `ensureQaRecordMarker`, además del flag `QA_RECORD_MARKERS_ENABLED` y una inyección de dependencias `qaRecordMarkersEnabled` que permitía habilitar generación automática desde el runtime de TPV. El flag estaba desactivado por defecto, pero el código y la vía de activación seguían formando parte del producto.

## Corrección propuesta en PR #2204

- Retiradas la generación y la configuración de activación del árbol `src/backend`.
- Movidas las funciones de generación a `scripts/qaRecordMarker.js`, consumidas por pruebas y runners E2E.
- `src/backend/qaRecordMarker.js` conserva validación de marcador explícito, lectura de marcadores históricos y prefijado controlado de conceptos.
- TPV ventas, cierre Z y repositorio ya no aceptan un flag de activación ni una dependencia que genere marcadores automáticamente.
- Las pruebas contractuales verifican que el runtime no contiene el flag y que los marcadores solo se validan cuando llegan explícitamente.

## Invariantes preservados

- Las reglas de ventas, pagos, movimientos, arqueo y cierre Z no se modifican.
- No se cambia el formato canónico `PRUEBA-AAAAMMDD-XXXXXXX` ni la lectura histórica `QA-`.
- Los datos reales no se clasifican por fecha, importe, entorno o estado.
- No se han ejecutado escrituras Wix/CMS, pagos, jobs, Graph, notificaciones ni remisiones AEAT.
- No se ha sincronizado ni publicado código en Wix.

## Verificación

- Diff GitHub: 12 archivos; generación trasladada fuera de `src/backend`.
- Wix platform guards: SUCCESS para el head de la PR.
- Backend quality gates: en ejecución al redactar este documento; no declarar PASS hasta consultar el resultado final del mismo SHA.
- Wix Runtime/tenant: NOT RUN. Este cambio no acredita sincronización ni aceptación Runtime.

## Alcance pendiente

Esta PR elimina una vía concreta de generación de QA en runtime. No equivale a una auditoría exhaustiva de todos los flags, simuladores, fixtures, demos o interfaces temporales del repositorio. La siguiente pasada debe revisar esos elementos individualmente y retirar solo los que no tengan función de seguridad, trazabilidad, test automatizado o compatibilidad histórica.
