# Informe de avance — Capa 3 Wix → SharePoint

Fecha de corte: 2026-12-09  
Repositorio: nachoortegazgz/marianmadridz

## Identidades confirmadas
- Wix: nachoortegazgz@gmail.com (confirmada por el propietario).
- GitHub: nachoortegazgz@gmail.com (confirmada por el propietario).
- Microsoft 365 / SharePoint: admin@marianmadrid.es (perfil devuelto por el conector SharePoint).

## Métricas verificadas en esta ejecución

| Métrica | Resultado |
|---|---:|
| Secretos listados en Wix Secrets Manager | 20 |
| Secretos Graph requeridos presentes | 5/5 |
| Valores secretos leídos o expuestos | 0 |
| Sitios SharePoint resueltos | 1 |
| Bibliotecas documentales descubiertas | 2 |
| Biblioteca destino correcta identificada | 1/1 |
| Carpetas funcionales en raíz de la biblioteca fiscal | 8 |
| Escrituras en Wix / SharePoint / Entra realizadas | 0 |
| Pruebas app-only desde Wix Runtime | 0 (pendiente) |

## Verificaciones realizadas

- El conector SharePoint autenticado como admin@marianmadrid.es resuelve el sitio Marian Madrid - Archivo de Cumplimiento:
  https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento
- La biblioteca correcta es MarianMadrid_RegistroFiscal, Drive ID:
  b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B
- La biblioteca Documentos es distinta, Drive ID:
  b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S
- Se consultó Wix Secrets Manager por su endpoint oficial de metadatos. Los cinco nombres esperados existen: MM_GRAPH_TENANT_ID, MM_GRAPH_CLIENT_ID, MM_GRAPH_CLIENT_SECRET, MM_GRAPH_SITE_ID y MM_GRAPH_DRIVE_ID. No se consultaron valores.
- SharePoint devolvió tres listas visibles en el sitio: la lista interna oculta de extensiones y las dos bibliotecas Documentos y MarianMadrid_RegistroFiscal.
- La raíz de MarianMadrid_RegistroFiscal devuelve ocho carpetas funcionales: 01_Facturacion_Emitida, 02_Facturacion_Recibida_Proveedores, 03_Cierres_Z_Diarios, 04_Libros_Registro_AEAT, 05_Paquetes_Gestoria_Trimestral, 06_Inventario_y_Stock, 07_Laboral_RD8_2019 y 08_Auditoria_y_Trazabilidad. La carpeta _QA_SINTETICO aún no existe; el adaptador está preparado para crearla durante la primera entrega QA.
- La identidad y el acceso delegado a SharePoint están confirmados. Esto no prueba que admin@marianmadrid.es tenga un rol concreto de Entra ni que el permiso app-only de Wix esté concedido.

## Revisión de código en main

- src/backend/exports/sharePointGraph.js: usa los cinco secretos Graph declarados en mmSecrets; obtiene token client-credentials; comprueba que el Drive pertenece al sitio y que el nombre de biblioteca es MarianMadrid_RegistroFiscal; usa rutas allowlist; realiza read-back y compara SHA-256.
- src/backend/exports/exportContract.js: genera artefacto determinista; rechaza filas sin marcador de prueba y clasifica el paquete como SYNTHETIC_TEST. No genera PRODUCTION_CANDIDATE.
- src/backend/exports/integrationOutbox.js: eventos append-only e idempotentes C3_PACKAGE_PREPARED y C3_PACKAGE_VERIFIED en RegistroIntegracion.
- La revisión de código confirma que la ruta de entrega genera el nombre exportId-artifactId.json, impide sobrescritura, relee bytes desde Graph y compara SHA-256. No hay prueba real de esa secuencia desde Wix Runtime.

## Diff de avance de esta sesión

No se han modificado código funcional, colecciones Wix, bibliotecas SharePoint ni permisos Entra. Avance verificable:
1. Se resuelve la discrepancia de identidad: Wix/GitHub usan la cuenta indicada por el propietario; Microsoft 365 devuelve admin@marianmadrid.es.
2. Se reconfirma el Drive ID correcto de MarianMadrid_RegistroFiscal y se distingue de Documentos.
3. Se comprueba por metadatos la presencia de 5/5 secretos Graph, sin leer sus valores.
4. Se descubre la estructura actual de la biblioteca fiscal: 8 carpetas raíz y ausencia de _QA_SINTETICO.
5. Se contrasta el código del adaptador, contrato y Outbox.
6. Se delimita el bloqueo: falta probar token app-only y operaciones Graph desde Wix Runtime, así como el grant Sites.Selected específico con rol write.

## Pendiente / criterio de salida

1. Consultar el permiso de la aplicación wix-marianmadrid-capa3-sync en el sitio y verificar grant Sites.Selected con rol write. No conceder permisos amplios.
2. Obtener token app-only y probar lectura de la biblioteca de destino desde Wix Runtime. El intento de ejecutar una comprobación que recuperaba secretos y consumía el token fue bloqueado por controles de seguridad; no se extrajo ningún valor.
3. Ejecutar una prueba sintética controlada en _QA_SINTETICO y confirmar upload, read-back, SHA-256 y evento C3_PACKAGE_VERIFIED.
4. Resolver los metadatos de clasificación SharePoint antes de asignar DocumentCategory; no inferir el mapeo de ACCOUNTING_QUARTERLY.
5. No activar cron ni exportación productiva hasta completar las pruebas y validaciones.

## Estado

NO-GO para producción. Se ha cerrado la verificación de metadatos de configuración Wix (5/5 nombres presentes) y la identificación del destino SharePoint, pero no se ha probado app-only ni la entrega end-to-end. Se mantienen cero escrituras y cero alteraciones de datos.
