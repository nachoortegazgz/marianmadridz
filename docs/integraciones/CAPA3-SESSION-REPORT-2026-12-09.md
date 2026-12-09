# Informe de avance — Capa 3 Wix → SharePoint

Fecha de corte: 2026-12-09  
Repositorio: nachoortegazgz/marianmadridz

## Identidades confirmadas
- Wix: nachoortegazgz@gmail.com (confirmada por el propietario).
- GitHub: nachoortegazgz@gmail.com (confirmada por el propietario).
- Microsoft 365 / SharePoint: admin@marianmadrid.es (perfil devuelto por el conector SharePoint).

## Verificaciones realizadas
- El conector SharePoint autenticado como admin@marianmadrid.es resuelve el sitio Marian Madrid - Archivo de Cumplimiento:
  https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento
- La biblioteca correcta es MarianMadrid_RegistroFiscal, Drive ID:
  b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B
- La biblioteca Documentos es distinta, Drive ID:
  b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S
- La identidad y el acceso delegado a SharePoint están confirmados. Esto no prueba que admin@marianmadrid.es tenga un rol concreto de Entra ni que el permiso app-only de Wix esté concedido.

## Revisión de código en main
- src/backend/exports/sharePointGraph.js: usa los cinco secretos Graph declarados en mmSecrets; obtiene token client-credentials; comprueba que el Drive pertenece al sitio y que el nombre de biblioteca es MarianMadrid_RegistroFiscal; usa rutas allowlist; realiza read-back y compara SHA-256.
- src/backend/exports/exportContract.js: genera artefacto determinista; rechaza filas sin marcador de prueba y clasifica el paquete como SYNTHETIC_TEST. No genera PRODUCTION_CANDIDATE.
- src/backend/exports/integrationOutbox.js: eventos append-only e idempotentes C3_PACKAGE_PREPARED y C3_PACKAGE_VERIFIED en RegistroIntegracion.
- El estado histórico del repositorio describe los cinco nombres de secretos, pero su presencia no se ha vuelto a comprobar en Wix Secrets Manager durante esta ejecución.

## Diff de avance de esta sesión
No se han modificado código funcional, colecciones Wix, bibliotecas SharePoint ni permisos Entra. Avance verificable:
1. Se resuelve la discrepancia de identidad: Wix/GitHub usan la cuenta indicada por el propietario; Microsoft 365 devuelve admin@marianmadrid.es.
2. Se reconfirma el Drive ID correcto de MarianMadrid_RegistroFiscal y se distingue de Documentos.
3. Se contrasta el código del adaptador, contrato y Outbox descritos arriba.
4. Se delimita el bloqueo: falta probar token app-only y operaciones Graph desde Wix Runtime, así como el grant Sites.Selected específico con rol write.

## Pendiente / criterio de salida
1. Consultar el permiso de la aplicación wix-marianmadrid-capa3-sync en el sitio y verificar grant Sites.Selected con rol write. No conceder permisos amplios.
2. Verificar desde Wix Runtime la presencia de los cinco secretos canónicos sin devolver ni registrar sus valores.
3. Obtener token app-only y probar lectura de la biblioteca de destino desde Wix Runtime.
4. Ejecutar una prueba sintética controlada en _QA_SINTETICO y confirmar upload, read-back, SHA-256 y evento C3_PACKAGE_VERIFIED.
5. Resolver los metadatos de clasificación SharePoint antes de asignar DocumentCategory; no inferir el mapeo de ACCOUNTING_QUARTERLY.
6. No activar cron ni exportación productiva hasta completar las pruebas y validaciones.

## Estado
NO-GO para producción. La estructura de código está preparada para una entrega sintética, pero no existe evidencia de extremo a extremo desde Wix Runtime hacia Graph/SharePoint en esta ejecución.
