# Diseño de consolidación SharePoint Graph sobre RegistroIntegracion

**Estado:** diseño previo; no modifica runtime, secretos ni SharePoint.  
**Base:** `main` `1a1d5529a7892f74db63815b33ff9a5ed266eb0a`.

## Evidencia del código actual

- `sharePointGraph.js` declara IDs canónicos de site y drive en constantes y también lee `GRAPH_SITE_ID`/`GRAPH_DRIVE_ID` de Secrets Manager.
- El flujo actual lista drives mediante `/sites/{siteId}/drives` antes de validar el drive y luego opera mediante `/drives/{driveId}`.
- Los secretos Graph se consultan por operación; el flujo de upload RAW adquiere token OAuth client-credentials por llamada. No existe un caché común de token entre operaciones.
- El módulo contiene caminos separados de transporte C3/RAW, resolución de carpetas por ruta y verificación SHA-256 de read-back.
- `jobs.config` declara `recoverRawSourceOutboxJob` como job 17; la existencia de su definición no demuestra que esté desplegado o ejecutándose en Wix.

## Diseño objetivo

1. **Secretos:** `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`, `GRAPH_CLIENT_SECRET`, `GRAPH_SITE_ID` y `GRAPH_DRIVE_ID` son la única fuente de IDs/credenciales. Eliminar IDs duplicados del código después de verificar que Secrets Manager contiene los valores correctos. Nunca registrar valores.
2. **Sites.Selected:** evitar enumerar `/sites/{siteId}/drives` en el camino de entrega. Con el grant efectivo limitado al site seleccionado, resolver y operar directamente sobre `/drives/{driveId}`; comprobar `root` y permisos mediante GET antes de habilitar writes. El permiso efectivo debe validarse en Entra, no inferirse del nombre del scope.
3. **Token OAuth:** caché en memoria del proceso con `expiresAt`, margen de expiración y promesa compartida para evitar adquisiciones concurrentes. Renovar una sola vez ante 401. El access token no se guarda en `RegistroIntegracion`, CMS, logs ni Secrets Manager.
4. **Folder ID:** persistir en `RegistroIntegracion` la asociación determinista entre site/drive, ruta canónica y `folderId`; usar `_id` determinista como idempotencia. El esquema actual de `RegistroIntegracion` debe inspeccionarse antes de fijar nombres/campos; no se debe inventar ni reutilizar una fila de evento como caché sin validar el contrato.
5. **Resolución:** cache hit valida el folderId con una lectura GET; 404 invalida y vuelve a resolver por ruta. No crear carpetas automáticamente en producción. Las ocho raíces canónicas permanecen preaprovisionadas.
6. **Cron:** limitar cada ejecución a un presupuesto total de 35 segundos. Antes de cada elemento comprobar el tiempo restante; procesar solo elementos que quepan en el presupuesto y dejar el resto para la siguiente ejecución. No extender el lote con retries ilimitados.
7. **Verificación:** mantener create-only, read-back y SHA-256. No reportar entrega por un PUT sin lectura de vuelta coincidente.

## Secuencia de implementación

1. Leer esquema/consumidores actuales de `RegistroIntegracion` y confirmar los secretos IDs en Wix Secrets Manager.
2. Añadir tests offline para token-cache hit/expiry/401, deduplicación concurrente, folderId hit/miss/404 y presupuesto 35s.
3. Cambiar una sola ruta Graph y verificar con test de contrato `Sites.Selected` que no se llama a `/sites/{siteId}/drives`.
4. Reutilizar la ruta validada en los demás caminos y eliminar duplicidades.
5. Mantener cualquier ejecución real de Graph fuera de este PR; requiere permisos/credenciales verificados por el operador.

**No se declara conformidad Sites.Selected ni éxito de transporte:** este documento prepara el diseño; el grant de Entra, secretos y permisos del site no son visibles desde este repositorio.
