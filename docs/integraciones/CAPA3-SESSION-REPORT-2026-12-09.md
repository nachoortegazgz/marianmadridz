# Informe de avance — Capa 3 Wix → SharePoint

Fecha de corte: 2026-12-09  
Repositorio: nachoortegazgz/marianmadridz

## Identidades confirmadas
- Wix: nachoortegazgz@gmail.com (confirmada por el propietario).
- GitHub: nachoortegazgz@gmail.com (confirmada por el propietario).
- Microsoft 365 / Entra / SharePoint: admin@marianmadrid.es (perfil SharePoint y sesión visible en Entra y SharePoint Admin Center).

## Métricas verificadas

| Métrica | Resultado |
|---|---:|
| Secretos listados en Wix Secrets Manager | 20 |
| Secretos Graph requeridos presentes por nombre | 5/5 |
| Valores secretos leídos o expuestos | 0 |
| Sitio SharePoint resuelto | 1 |
| Bibliotecas documentales descubiertas | 2 |
| Biblioteca destino correcta identificada | 1/1 |
| Carpetas funcionales en raíz de la biblioteca fiscal | 8 |
| App registration encontrada | 1 |
| Permisos Graph en app registration | 1 |
| Sites.Selected Application con admin consent | 1/1 |
| Grant del sitio con rol write verificado | 0/1 |
| Pruebas app-only desde Wix Runtime | 0 |
| Escrituras Wix / SharePoint / Entra realizadas en esta auditoría | 0 |

## Identidades, Entra y permisos

- Entra y SharePoint Admin Center muestran la cuenta admin@marianmadrid.es. La auditoría del centro de administración identificó el rol Global Administrator.
- App registration: wix-marianmadrid-capa3-sync.
- Application (client) ID: 7f2fe5bf-b5b2-483a-bafd-d3479e11ffef.
- Object ID: a6180cde-379f-408b-9bd1-da4c1b38d9a8.
- Tenant ID: f1524d4e-8509-4e25-b280-dc69d338c1f5.
- Cuenta single-tenant; estado Activated.
- La pantalla API permissions muestra una única permission: Microsoft Graph / Sites.Selected / Application / Admin consent Yes / Granted for marianmadrid.
- Enterprise Application confirma Sites.Selected como Application permission concedida por administrador.
- La app tiene un secreto activo en Entra con expiración mostrada 12/06/2028. No se consultó su valor y no se verificó que el valor almacenado en Wix coincida con ese secreto activo.
- Dos auditorías independientes del SharePoint Admin Center localizaron el sitio y revisaron General, Activity, Membership, Settings y More. Ninguna interfaz expuso los grants de aplicaciones Sites.Selected ni el rol read/write. Las páginas legacy SpoAppPermissions.aspx y AppInv.aspx no permitieron consultar el grant.
- Conclusión: Sites.Selected está consentido a nivel de tenant, pero el grant explícito a MarianMadridCumplimiento con rol write sigue sin verificar. No se concedió ni cambió ningún permiso.

## Requisito oficial para inspeccionar o crear el grant

Microsoft Graph documenta:
- Enumerar permisos de un sitio: GET /sites/{siteId}/permissions. La API requiere Sites.FullControl.All tanto en modalidad delegada como de aplicación.
- Crear el permiso de aplicación: POST /sites/{siteId}/permissions con roles ["write"] y grantedToIdentities.application.id igual al Client ID de wix-marianmadrid-capa3-sync. La API requiere Sites.FullControl.All; en flujo delegado el usuario debe tener rol administrativo SharePoint o superior y ser miembro del sitio.
- Por tanto, ser Global Administrator no basta por sí solo: la sesión delegada debe tener consentido el scope Graph Sites.FullControl.All para llamar a estas operaciones. No está consentido en la app de Wix y no se debe añadir ahí. Tampoco se debe sustituir Sites.Selected por Sites.ReadWrite.All o Sites.FullControl.All en la app de Wix.
- La ruta de menor privilegio para continuar es una sesión administrativa separada y temporal, autorizada explícitamente para las operaciones de gestión de permisos, o PowerShell Microsoft.Graph con consentimiento administrativo existente. Primero GET y comprobar appId/roles; solo si no existe el grant, POST roles ["write"]; después repetir GET y guardar evidencia. No se debe ejecutar POST a ciegas.

Fuentes oficiales:
- https://learn.microsoft.com/en-us/graph/api/site-list-permissions?view=graph-rest-1.0
- https://learn.microsoft.com/en-us/graph/api/site-post-permissions?view=graph-rest-1.0
- https://learn.microsoft.com/en-us/graph/permissions-reference

## Wix Secrets Manager

- Consulta de solo lectura al endpoint oficial de metadatos: 20 secretos listados.
- Los cinco nombres esperados existen: MM_GRAPH_TENANT_ID, MM_GRAPH_CLIENT_ID, MM_GRAPH_CLIENT_SECRET, MM_GRAPH_SITE_ID y MM_GRAPH_DRIVE_ID.
- No se recuperó ningún valor secreto. La presencia por nombre no demuestra que sus valores sean correctos ni que el secreto app-only pueda canjearse por token.

## SharePoint: sitio, bibliotecas y estructura

- Sitio: Marian Madrid - Archivo de Cumplimiento:
  https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento
- Biblioteca destino MarianMadrid_RegistroFiscal, Drive ID:
  b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B
- Biblioteca Documentos separada, Drive ID:
  b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S
- Se descubrieron tres listas visibles: una lista interna oculta de extensiones y las dos bibliotecas.
- La raíz de MarianMadrid_RegistroFiscal devuelve ocho carpetas funcionales: 01_Facturacion_Emitida, 02_Facturacion_Recibida_Proveedores, 03_Cierres_Z_Diarios, 04_Libros_Registro_AEAT, 05_Paquetes_Gestoria_Trimestral, 06_Inventario_y_Stock, 07_Laboral_RD8_2019 y 08_Auditoria_y_Trazabilidad. La carpeta _QA_SINTETICO aún no existe; el adaptador está preparado para crearla durante la primera entrega QA.
- Acceso delegado a SharePoint confirmado; no equivale a acceso app-only de Wix.

## Revisión de código en main

- src/backend/exports/sharePointGraph.js usa los cinco secretos Graph declarados en mmSecrets; obtiene token client-credentials; comprueba que el Drive pertenece al sitio y que el nombre de biblioteca es MarianMadrid_RegistroFiscal; usa rutas permitidas; realiza read-back y compara SHA-256.
- getSharePointConfigurationStatus() comprueba presencia de los secretos sin devolver valores.
- uploadAndVerifySharePointPackage() obtiene token app-only, valida sitio/biblioteca, crea las carpetas de destino permitidas, carga sin sobrescritura, relee bytes y verifica SHA-256.
- src/backend/exports/exportContract.js genera artefacto determinista; rechaza filas sin marcador de prueba y clasifica el paquete como SYNTHETIC_TEST. No genera PRODUCTION_CANDIDATE.
- src/backend/exports/integrationOutbox.js mantiene eventos append-only e idempotentes C3_PACKAGE_PREPARED y C3_PACKAGE_VERIFIED en RegistroIntegracion.
- El código está revisado, pero no se ha ejecutado desde Wix Runtime en esta sesión. El intento de ejecutar un probe que recuperaba secretos y consumía el token fue bloqueado por controles de seguridad; no se extrajo ningún valor ni se solicitó escritura.

## Diff de avance de esta sesión

No se han modificado código funcional, colecciones Wix, bibliotecas SharePoint ni permisos Entra. Avance verificable:
1. Confirmadas las tres identidades declaradas: Wix/GitHub y Microsoft 365.
2. Confirmado el rol Global Administrator de admin@marianmadrid.es en la sesión de administración observada.
3. Reconfirmado el Drive ID correcto de MarianMadrid_RegistroFiscal y separado de Documentos.
4. Comprobada por metadatos la presencia de 5/5 nombres de secretos Graph, sin leer sus valores.
5. Descubierta la estructura de la biblioteca fiscal: 8 carpetas raíz y ausencia de _QA_SINTETICO.
6. Verificada la app registration y el consentimiento tenant-wide de Sites.Selected.
7. Revisadas dos veces las interfaces de administración; no exponen el grant app-to-site.
8. Consultadas las especificaciones oficiales de Graph: la lectura y creación de permisos de sitio requieren Sites.FullControl.All, también en modalidad delegada.
9. Delimitado el bloqueo de seguridad: no existe actualmente una sesión Graph administrativa con ese scope autorizado ni una prueba app-only desde Wix Runtime.

## Pendiente / criterio de salida

1. Obtener una sesión administrativa separada con scope Graph Sites.FullControl.All autorizado para la operación de gestión del permiso. No añadir este scope a la app Wix.
2. Ejecutar GET /sites/{siteId}/permissions y buscar exactamente el Client ID 7f2fe5bf-b5b2-483a-bafd-d3479e11ffef. Si ya tiene roles ["write"], conservarlo. Si no existe, crear solo ese grant con roles ["write"] y verificarlo con GET.
3. Validar desde Wix Runtime que los cinco secretos están correctamente alineados con Tenant ID, Client ID, Client Secret activo, Site ID y Drive ID. No devolver ni registrar secretos ni tokens.
4. Ejecutar prueba sintética controlada en _QA_SINTETICO: token app-only, lectura de drives, upload sin sobrescritura, read-back, SHA-256 y evento C3_PACKAGE_VERIFIED.
5. Resolver metadatos de clasificación SharePoint antes de asignar DocumentCategory; no inferir el mapeo de ACCOUNTING_QUARTERLY.
6. No activar cron ni exportación productiva hasta completar las validaciones anteriores.

## Estado

NO-GO para producción. Se han cerrado identidad, inventario de secretos por nombre, destino SharePoint y consentimiento tenant-wide Sites.Selected. El grant de sitio sigue sin verificar y el flujo app-only end-to-end no se ha ejecutado. Se mantienen cero escrituras y cero alteraciones de datos.

## Addendum de revalidación — 2026-12-09 (prevalece sobre cifras anteriores)

La tabla y conclusión anteriores sobre el grant de sitio reflejaban el estado previo a la comprobación administrativa posterior. En la revalidación más reciente:
- `GET /servicePrincipals(appId='7f2fe5bf-b5b2-483a-bafd-d3479e11ffef')/appRoleAssignments` devolvió HTTP 200.
- `GET /sites/{siteId}/permissions` del sitio MarianMadridCumplimiento devolvió HTTP 200.
- Se observó el grant de aplicación para el Client ID anterior con rol `write` en el sitio de destino.
- No se modificaron permisos ni se añadió `Sites.ReadWrite.All` o `Sites.FullControl.All` a la app Wix.

Por tanto, el dato anterior `Grant del sitio con rol write verificado: 0/1` queda supersedido: el grant puntual `write` está comprobado por lectura administrativa. Esto **no** prueba que Wix Runtime obtenga token app-only, que el valor del secreto Wix corresponda al secreto vigente de Entra, ni que pueda escribir/read-back.

En esta rama se añadió `verifyExternalSharePointConnection`, un diagnóstico administrativo de solo lectura que valida client-credentials y acceso de lectura al drive exacto sin exponer token/secretos ni crear/escribir recursos. Está pendiente sincronizar/desplegar el backend en Wix y ejecutarlo desde Runtime. Después debe ejecutarse un paquete sintético E2E y verificarse `C3_PACKAGE_VERIFIED`.
