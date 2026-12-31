# Auditoría — retirada del interruptor global SharePoint

**Fecha:** 2026-12-31  
**Alcance:** código del repositorio y documentación. No se ejecutó Wix Runtime ni se realizaron escrituras reales en Microsoft Graph.

## Decisión del propietario

Se autoriza retirar `SHAREPOINT_SYNC_CONFIG.ENABLED` y permitir que el cron horario ejecute la sincronización incremental normal. Deben conservarse los controles específicos de privacidad, permisos, idempotencia y el gate independiente de `EXECUTION_TRACES_SYNC_ENABLED`.

## Cambios implementados

- Eliminada la propiedad `ENABLED` de `SHAREPOINT_SYNC_CONFIG`; se mantienen los límites operativos.
- Eliminada la salida temprana `SHAREPOINT_SYNC_DISABLED` del runner `runSharePointSync()`.
- Eliminado el guard del entry point `syncSharePointRegistryJob()`; delega directamente en el runner.
- Conservada la programación de `syncSharePointRegistryJob` en `src/backend/jobs.config` (`9 * * * *`).
- Conservada la comprobación independiente `EXECUTION_TRACES_SYNC_ENABLED`: cuando está cerrada, el dominio `executionTraces` sigue devolviendo `SKIPPED`.
- Actualizada la documentación operativa canónica y el contexto de agentes para reflejar la nueva decisión.

## Controles preservados

No se eliminaron ni relajaron:
- Proyección allowlisted y minimización de campos de origen.
- Fallos de privacidad ante campos restringidos/no aprobados.
- Autorización/credenciales y comprobaciones de Graph.
- Lock operativo, idempotencia create-only y verificación de artefactos.
- Cursor CAS, paginación, ventana incremental, retraso de seguridad y presupuesto de ejecución.
- Gate independiente de trazas `EXECUTION_TRACES_SYNC_ENABLED`.

## Verificación

Se añadió una prueba contractual que comprueba la ausencia del interruptor global en configuración, runner y cron, y verifica que el runner normal procesa el dominio de negocio seleccionado mediante adaptadores inyectados. Se conservan las pruebas existentes de dry-run read-only y del gate independiente de trazas.

**Límite de evidencia:** esta auditoría describe el cambio en código. No acredita ejecución del cron en Wix Runtime, identidad app-only efectiva, grant/ACL efectiva, upload/read-back desde Wix ni conciliación E2E. No se han ejecutado sincronizaciones reales, modificado permisos/secretos, ni publicado el sitio.

## Criterio de aceptación pendiente

CI debe pasar sobre el SHA exacto de la PR. Después, Runtime/Graph y conciliación E2E requieren su propia aceptación; no se infieren de los tests offline.