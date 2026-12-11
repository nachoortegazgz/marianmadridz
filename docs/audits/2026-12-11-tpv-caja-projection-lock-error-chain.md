# Auditoría — errores simultáneos en lock de proyección CajaActual

**Fecha:** 2026-12-11  
**Alcance:** src/backend/tpv/tpvRepository.js, withCajaActualProjectionLock().

## Diagnóstico

[Verificado en código] El helper capturaba únicamente un booleano operationFailed. Si la operación de proyección fallaba y releaseFiscalLedgerLock() también devolvía released=false, el helper registraba el fallo secundario y propagaba solo el error original. El caller no recibía evidencia estructurada de que el lock podía seguir retenido. Si la liberación lanzaba una excepción, esta podía reemplazar el error original sin una normalización específica.

## Corrección

- Capturar por separado el error de operación y el resultado/error de liberación.
- Generar un error de liberación específico cuando la operación principal haya terminado correctamente.
- Generar un error combinado cuando fallen ambas fases, preservando el error original en cause.
- Adjuntar traceId y un código de causa de liberación normalizado; no exponer mensajes crudos del proveedor.
- Añadir los códigos al catálogo de errores backend y al catálogo público del controlador.
- Añadir tests unitarios del helper puro y un contrato del wrapper.

## Límites

No modifica locks, TTL, CAS, proyecciones, CajaActual, sesiones, ventas, pagos, devoluciones ni cierres. No realiza escrituras Wix. No acredita ejecución Wix Runtime.
