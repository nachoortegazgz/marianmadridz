# M365 — permisos de aplicación verificados

Fecha de verificación: 2026-12-17  
Repositorio/base auditada: `main` en `7fa368783d4c1ae6890fea4e52b19f53d9eefefc`

## Identidad de aplicación

- Nombre: `wix-marianmadrid-capa3-sync`
- Client ID: `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`
- Tenant ID: `f1524d4e-8509-4e25-b280-dc69d338c1f5`
- Application object ID: `a6180cde-379f-408b-9bd1-da4c1b38d9a8`
- Credencial registrada: `MM_GRAPH_CLIENT_SECRET`
- Metadatos de credencial observados en Entra: Key ID `d0b5546d-d393-4cac-9bd8-fa892e8eb919`; inicio 2026-12-07; caducidad 2028-12-06. El valor secreto no se recuperó ni se almacena en esta documentación.

## Permisos efectivos comprobados

La consulta de asignaciones de roles de aplicación del service principal confirmó asignaciones efectivas `Sites.Selected` en ambos recursos:

| Recurso | Permiso de aplicación | Evidencia |
|---|---|---|
| Microsoft Graph (`00000003-0000-0000-c000-000000000000`) | `Sites.Selected` | App role assignment consultado |
| Office 365 SharePoint Online (`00000003-0000-0ff1-ce00-000000000000`) | `Sites.Selected` | App role assignment consultado |

La misma salida de asignaciones efectivas mostró permisos globales adicionales de sitios, entre ellos `Sites.Read.All`, `Sites.ReadWrite.All` y `Sites.FullControl.All` en Microsoft Graph y SharePoint Online. Por tanto, `Sites.Selected` **no es la única autorización efectiva** de la aplicación. Esta documentación registra el estado observado; no afirma que el acceso esté limitado a un solo sitio ni recomienda cambiar permisos sin una revisión específica.

## Grant específico de SharePoint

Consulta realizada mediante Microsoft Graph:

- Sitio: `MarianMadridCumplimiento`
- URL: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`
- Grant ID: `aTowaS50fG1zLnNwLmV4dHw3ZjJmZTViZi1iNWIyLTQ4M2EtYmFmZC1kMzQ3OWUxMWZmZWZAZjE1MjRkNGUtODUwOS00ZTI1LWIyODAtZGM2OWQzMzhjMWY1`
- Aplicación concedida: `wix-marianmadrid-capa3-sync` / `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`
- Rol del grant sobre el sitio: `write`

Este grant es específico del sitio y se observó en `GET /sites/{site-id}/permissions`.

## Credencial y secretos Wix

La consulta de configuración Wix confirmó la presencia (no el valor) de estos secretos:

- `MM_GRAPH_TENANT_ID`
- `MM_GRAPH_CLIENT_ID`
- `MM_GRAPH_CLIENT_SECRET`
- `MM_GRAPH_SITE_ID`
- `MM_GRAPH_DRIVE_ID`

No se encontró `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` en esa consulta. No se copiaron valores secretos a GitHub ni a esta documentación.

## Límites de esta verificación

**Verificado:** metadatos de la aplicación y credencial en Entra; asignaciones efectivas de roles de aplicación indicadas; grant `write` del sitio; presencia de los cinco secretos Wix; identificadores de sitio y biblioteca consultados.

**No verificado todavía:** intercambio OAuth `client_credentials` ejecutado con el secreto de Wix; token app-only; lectura Graph del sitio y drive bajo esa identidad; escritura/lectura de vuelta de un artefacto de prueba.

Las consultas de SharePoint realizadas con el conector de usuario administrador son lecturas delegadas y no prueban acceso app-only.

## Regla para auditorías posteriores

No volver a solicitar al usuario los permisos ya acreditados en este documento. Reutilizar esta evidencia y comprobar únicamente si ha cambiado la configuración o si una prueba de ejecución falla. No solicitar, imprimir ni registrar el valor de `MM_GRAPH_CLIENT_SECRET`.

La integración continúa en modo de solo lectura y la captura RAW está desactivada según la configuración observada en esta auditoría. Este documento no autoriza activar entregas, crear carpetas, cambiar ACL ni modificar permisos de Entra.
