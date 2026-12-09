# Informe de avance — Capa 3 Wix → SharePoint

Fecha de corte: 2026-12-09  
Repositorio: nachoortegazgz/marianmadridz

## Identidades confirmadas
- Wix: nachoortegazgz@gmail.com (confirmada por el propietario).
- GitHub: nachoortegazgz@gmail.com (confirmada por el propietario).
- Microsoft 365 / Entra / SharePoint: admin@marianmadrid.es (perfil SharePoint y sesión visible en Entra).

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
| App registration encontrada | 1 |
| Permisos Graph en app registration | 1 |
| Sites.Selected Application con admin consent | 1/1 |
| Grant del sitio con rol write verificado | 0/1 |
| Escrituras en Wix / SharePoint / Entra realizadas | 0 |
| Pruebas app-only desde Wix Runtime | 0 (pendiente) |

## Identidades, Entra y permisos

- Entra admin center mostró la cuenta autenticada admin@marianmadrid.es y el tenant marianmadrid.es.
- App registration exacta: wix-marianmadrid-capa3-sync.
- Application (client) ID: 7f2fe5bf-b5b2-483a-bafd-d3479e11ffef.
- Object ID: a6180cde-379f-408b-9bd1-da4c1b38d9a8.
- Tenant ID: f1524d4e-8509-4e25-b280-dc69d338c1f5.
- Cuenta de la app: single tenant; estado Activated.
- La pantalla API permissions muestra una única permission: Microsoft Graph / Sites.Selected / Application / Admin consent Yes / Granted for marianmadrid.
- La pantalla de Enterprise Application confirma Sites.Selected como Application permission concedida por administrador.
- La interfaz no expone en esas pantallas el grant de la app al sitio concreto ni el rol read/write. Por tanto, Sites.Selected está consentido a nivel de tenant, pero el grant explícito a MarianMadridCumplimiento con rol write sigue sin verificar. No se concedió ni cambió ningún permiso.

## Wix Secrets Manager

- Consulta de solo lectura al endpoint oficial de metadatos: 20 secretos listados.
- Los cinco nombres esperados existen: MM_GRAPH_TENANT_ID, MM_GRAPH_CLIENT_ID, MM_GRAPH_CLIENT_SECRET, MM_GRAPH_SITE_ID y MM_GRAPH_DRIVE_ID.
- No se recuperó ningún valor secreto. La presencia por nombre no demuestra que sus valores sean correctos ni que el secreto app-only pueda canjearse por token.

## SharePoint: sitio, bibliotecas y estructura

- El conector SharePoint autenticado como admin@marianmadrid.es resuelve el sitio Marian Madrid - Archivo de Cumplimiento:
  https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento
- Biblioteca destino MarianMadrid_RegistroFiscal, Drive ID:
  b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B
- Biblioteca Documentos separada, Drive ID:
  b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S
- Se descubrieron tres listas visibles: una lista interna oculta de extensiones y las dos bibliotecas.
- La raíz de MarianMadrid_RegistroFiscal devuelve ocho carpetas funcionales: 01_Facturacion_Emitida, 02_Facturacion_Recibida_Proveedores, 03_Cierres_Z_Diarios, 04_Libros_Registro_AEAT, 05_Paquetes_Gestoria_Trimestral, 06_Inventario_y_Stock, 07_Laboral_RD8_2019 y 08_Auditoria_y_Trazabilidad. La carpeta _QA_SINTETICO aún no existe; el adaptador está preparado para crearla durante la primera entrega QA.
- Acceso delegado a SharePoint confirmado; no equivale a acceso app-only de Wix.

## Revisión de código en main

- src/backend/exports/sharePointGraph.js: usa los cinco secretos Graph declarados en mmSecrets; obtiene token client-credentials; comprueba que el Drive pertenece al sitio y que el nombre de biblioteca es MarianMadrid_RegistroFiscal; usa rutas allowlist; realiza read-back y compara SHA-256.
- src/backend/exports/exportContract.js: genera artefacto determinista; rechaza filas sin marcador de prueba y clasifica el paquete como SYNTHETIC_TEST. No genera PRODUCTION_CANDIDATE.
- src/backend/exports/integrationOutbox.js: eventos append-only e idempotentes C3_PACKAGE_PREPARED y C3_PACKAGE_VERIFIED en RegistroIntegracion.
- La revisión de código confirma que la ruta de entrega genera el nombre exportId-artifactId.json, impide sobrescritura, relee bytes desde Graph y compara SHA-256. No hay prueba real de esa secuencia desde Wix Runtime.

## Diff de avance de esta sesión

No se han modificado código funcional, colecciones Wix, bibliotecas SharePoint ni permisos Entra. Avance verificable:
1. Se resuelve la discrepancia de identidad: Wix/GitHub usan la cuenta indicada por el propietario; Microsoft 365/Entra devuelve admin@marianmadrid.es.
2. Se reconfirma el Drive ID correcto de MarianMadrid_RegistroFiscal y se distingue de Documentos.
3. Se comprueba por metadatos la presencia de 5/5 secretos Graph, sin leer sus valores.
4. Se descubre la estructura actual de la biblioteca fiscal: 8 carpetas raíz y ausencia de _QA_SINTETICO.
5. Se verifica visualmente la app registration y el consentimiento tenant-wide de Sites.Selected.
6. Se contrasta el código del adaptador, contrato y Outbox.
7. Se delimita el bloqueo: falta verificar el grant del sitio con rol write y probar token app-only y operaciones Graph desde Wix Runtime.

## Pendiente / criterio de salida

1. Consultar el permiso de la aplicación wix-marianmadrid-capa3-sync en el site ID exacto y verificar grant Sites.Selected con rol write. No conceder permisos amplios.
2. Obtener token app-only y probar lectura de la biblioteca de destino desde Wix Runtime. La comprobación automatizada que intentaba recuperar secretos y consumir el token fue bloqueada por controles de seguridad; no se extrajo ningún valor.
3. Ejecutar una prueba sintética controlada en _QA_SINTETICO y confirmar upload, read-back, SHA-256 y evento C3_PACKAGE_VERIFIED.
4. Resolver los metadatos de clasificación SharePoint antes de asignar DocumentCategory; no inferir el mapeo de ACCOUNTING_QUARTERLY.
5. No activar cron ni exportación productiva hasta completar las pruebas y validaciones.

## Estado

NO-GO para producción. Se han cerrado la verificación de identidad, los metadatos de configuración Wix (5/5 nombres presentes), la identificación del destino SharePoint y el consentimiento de Sites.Selected en Entra. No se ha verificado el grant site-specific ni la entrega end-to-end app-only. Se mantienen cero escrituras y cero alteraciones de datos.


## Verificación administrativa adicional (SharePoint Admin Center)

- Sesión visible: admin@marianmadrid.es; el panel identificó la cuenta como Global Administrator.
- Sitio MarianMadridCumplimiento localizado en SharePoint Admin Center.
- Revisadas las pestañas General, Activity, Membership y Settings, y el menú More. No aparece sección que exponga grants de aplicaciones Sites.Selected ni el rol de la app.
- Las páginas legacy SpoAppPermissions.aspx y AppInv.aspx no permitieron consultar el grant (error/no disponible).
- Resultado: el rol de Global Administrator de la cuenta está acreditado por la sesión de administración observada; el grant app-to-site de wix-marianmadrid-capa3-sync sigue NO VERIFICADO. La interfaz no lo expone. No se modificó ningún permiso.
- Dos comprobaciones independientes de la interfaz de administración coincidieron en esta limitación.

## Decisión de ejecución

No conceder permisos ni crear un grant a ciegas: aunque el consentimiento de Sites.Selected está concedido en Entra, el permiso explícito de sitio puede ya existir y duplicar o cambiarlo sin inspección no es una decisión segura. Tampoco se debe sustituir por Sites.ReadWrite.All o Sites.FullControl.All. La verificación concluyente requiere Graph GET /sites/{site-id}/permissions mediante una identidad administrativa con el scope mínimo autorizado para inspeccionar ese endpoint, o PowerShell Microsoft.Graph con consentimiento administrativo existente. Después, solo si falta, crear POST /sites/{site-id}/permissions con roles ["write"] y el appId exacto; verificar el resultado inmediatamente.
