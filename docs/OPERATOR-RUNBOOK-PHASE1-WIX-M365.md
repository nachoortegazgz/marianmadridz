# Guion del operador humano — Fase 1 Wix Draft + M365

**Estado:** procedimiento preparado; no ejecutado.  
**Objetivo:** sincronizar el código revisado en Wix Draft/Preview y verificar la preparación M365 sin habilitar entrega externa ni escrituras fiscales.

## 0. Precondiciones y límites

> El anexo teórico `docs/architecture/CAPA-EXTERNA-ANEXO-DETALLES-IMPLEMENTACION.md` añadido recientemente no es fuente ejecutable: sus dominios y algunas rutas difieren del contrato de `rawSharePointRouting.js` y de los esquemas versionados. No ejecutar su limpieza de colecciones ni su secuencia de activación de flags.
>
> Wix ofrece `siteWindow.viewMode()` para distinguir Preview/Site en frontend, pero no es una señal de autorización backend. `siteWindow.env()` distingue rendering backend/browser y la documentación advierte que Preview no usa SSR; tampoco acredita el contexto de una llamada a WebMethod. No aceptar un parámetro enviado por el navegador como prueba de `synthetic-qa`.

- Repositorio: nachoortegazgz/marianmadridz; partir del main aprobado y anotar su SHA.
- Sitio Wix: Marian Madrid Peluquería y Estética, Site ID 188bed94-177c-4bc9-a9f0-35080d874f3e.
- Sitio SharePoint único: MarianMadridCumplimiento; biblioteca única: MarianMadrid_RegistroFiscal.
- Tenant: f1524d4e-8509-4e25-b280-dc69d338c1f5.
- App ID: 7f2fe5bf-b5b2-483a-bafd-d3479e11ffef.
- Site ID Graph: marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba.
- Drive ID: b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- No utilizar el sitio QA revocado ni la biblioteca Documents.
- No activar MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY, EXTERNAL_INTEGRATION_READ_ONLY, RAW_SOURCE_CAPTURE_MODE, jobs/cron ni gates AEAT. No ejecutar escrituras reales, cargos ni remisiones.
- La creación de raíces SharePoint y la concesión de permisos son mutaciones administrativas: ejecutarlas solo con aprobación explícita del propietario y administrador M365 autorizado. El preflight de este guion es GET-only.

## 1. Sincronizar Wix Editor (Draft)

1. Abrir el sitio Wix con Site ID 188bed94-177c-4bc9-a9f0-35080d874f3e.
2. Sincronizar el código del repositorio desde el main aprobado. Registrar el SHA de GitHub y el momento de sincronización; no declarar sincronización por el mero merge.
3. Copiar el contenido completo de estos cinco archivos, sin reformatear ni modificarlo, en el HtmlComponent correspondiente de Wix Editor:
   - #html1.txt
   - #html2.txt
   - #htmlAdmin.txt
   - #htmlTPV.txt
   - #htmlWidgetCustomService.txt
4. Resolver cada HtmlComponent por su página/ID en el Editor; no inferir un destino a partir del nombre del fichero. Guardar y revisar los cinco componentes.
5. Mantener el sitio en Draft. No pulsar Publish. Registrar los IDs de componentes y el SHA de código realmente sincronizado.

## 2. Wix Secrets Manager — cinco secretos Graph

En el sitio correcto, crear/verificar los nombres siguientes. Introducir los valores directamente en Wix Secrets Manager; nunca pegarlos en chat, código, documentación ni logs. No leer ni imprimir el Client Secret.

| Nombre | Valor esperado |
|---|---|
| MM_GRAPH_TENANT_ID | f1524d4e-8509-4e25-b280-dc69d338c1f5 |
| MM_GRAPH_CLIENT_ID | 7f2fe5bf-b5b2-483a-bafd-d3479e11ffef |
| MM_GRAPH_CLIENT_SECRET | Secreto vigente del registro de aplicación autorizado; cargarlo directamente. |
| MM_GRAPH_SITE_ID | marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba |
| MM_GRAPH_DRIVE_ID | b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B |

- MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY: debe permanecer ausente o desactivada.
- La presencia del nombre no demuestra que el valor sea correcto ni que Runtime pueda leerlo. Registrar solo presencia/ausencia y resultado sanitizado de la comprobación.

## 3. Microsoft 365 / Graph PowerShell

### 3.1 Preflight de permisos (GET-only, identidad administrativa app-only)

**Importante:** Microsoft Graph no admite permisos delegados para listar permisos del sitio con Get-MgSitePermission. El preflight requiere un principal administrativo separado con permiso de aplicación Sites.FullControl.All y consentimiento de administrador. No usar la app Wix objetivo (que debe conservar Sites.Selected: write) como identidad administrativa. Usar certificado, no copiar secretos a este guion.

Si el tenant ya dispone de una aplicación de administración autorizada con Sites.FullControl.All y certificado disponible en el equipo, completar los dos valores locales siguientes. Si no existe esa identidad, detenerse y solicitar al administrador M365 que ejecute el preflight; no crear una app de privilegio alto sin autorización.

```powershell
Import-Module Microsoft.Graph.Authentication
Import-Module Microsoft.Graph.Sites
Import-Module Microsoft.Graph.Files

$tenantId = "f1524d4e-8509-4e25-b280-dc69d338c1f5"
$siteId = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba"
$driveId = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B"
$appId = "7f2fe5bf-b5b2-483a-bafd-d3479e11ffef" # aplicación Wix objetivo
$appName = "MarianMadrid-WixIntegration"
$adminAppId = "<ADMIN_APP_ID_WITH_SITES_FULLCONTROL_ALL>"
$certificateThumbprint = "<LOCAL_CERTIFICATE_THUMBPRINT>"

Connect-MgGraph -TenantId $tenantId -ClientId $adminAppId -CertificateThumbprint $certificateThumbprint -NoWelcome

$permissions = Get-MgSitePermission -SiteId $siteId -All
$matching = @($permissions | Where-Object {
    $ids = @(
        $_.GrantedToIdentities | ForEach-Object { $_.Application.Id }
        $_.GrantedToIdentitiesV2 | ForEach-Object { $_.Application.Id }
        $_.GrantedTo.Application.Id
    ) | Where-Object { $_ }
    $ids -contains $appId
})

$matching | Select-Object Id, Roles
if ($matching.Count -gt 1) {
    throw "Hay grants duplicados para la aplicación; detenerse y reconciliar manualmente."
}
if ($matching.Count -eq 1) {
    if (@($matching[0].Roles) -notcontains "write") {
        throw "El grant existente no contiene write; no crear un grant duplicado."
    }
    Write-Host "Grant existente localizado; comprobar que el alcance aprobado es exactamente Sites.Selected: write."
} else {
    Write-Host "No existe grant para la app Wix en este sitio; la creación requiere aprobación expresa."
}
```

### 3.2 Crear el grant Sites.Selected: write (MUTACIÓN — aprobación obligatoria)

Ejecutar solo si el preflight app-only encontró cero grants, el administrador confirmó tenant/app/sitio y el propietario autorizó expresamente la mutación. Se mantiene la misma identidad administrativa app-only del paso 3.1. No conceder owner, manage, fullcontrol ni permisos tenant-wide a la app Wix objetivo.

```powershell
$params = @{
    roles = @("write")
    grantedToIdentities = @(
        @{
            application = @{
                id = $appId
                displayName = $appName
            }
        }
    )
}

$grant = New-MgSitePermission -SiteId $siteId -BodyParameter $params
$grant | Select-Object Id, Roles

# Verificación posterior obligatoria con la misma identidad app-only
$verified = Get-MgSitePermission -SiteId $siteId -All
$verified | Where-Object {
    $ids = @(
        $_.GrantedToIdentities | ForEach-Object { $_.Application.Id }
        $_.GrantedToIdentitiesV2 | ForEach-Object { $_.Application.Id }
        $_.GrantedTo.Application.Id
    ) | Where-Object { $_ }
    $ids -contains $appId
} | Select-Object Id, Roles
```

**Alternativa delegada:** el endpoint de creación también admite un usuario delegado con Sites.FullControl.All, pero ese usuario debe tener rol administrador de SharePoint (o superior) y ser miembro del sitio objetivo. Get-MgSitePermission sigue sin admitir delegated; por tanto, la verificación posterior debe volver a ejecutarse con la identidad administrativa app-only del paso 3.1. No mezclar ambos contextos en la misma sesión.

Si no hay identidad administrativa app-only con certificado y Sites.FullControl.All ya aprobada, no ejecutar el grant ni intentar compensarlo con Sites.ReadWrite.All o con la app Wix objetivo.

### 3.3 Verificar y, solo con aprobación, crear las raíces 05 y 07

La lectura física del 2026-12-14 encontró ausentes las raíces 05_Paquetes_Gestoria_Trimestral y 07_Laboral_RD8_2019. El mapa aprobado contiene ocho raíces; no crear una novena. Primero comprobar el root y todas sus páginas:

```powershell
$root = Invoke-MgGraphRequest -Method GET -Uri "https://graph.microsoft.com/v1.0/drives/$driveId/root"
$uri = "https://graph.microsoft.com/v1.0/drives/$driveId/items/$($root.id)/children?%24select=id,name,folder"
$children = @()
while ($uri) {
    $page = Invoke-MgGraphRequest -Method GET -Uri $uri
    $children += @($page.value)
    $uri = $page.'@odata.nextLink'
}
$children | Select-Object id, name, folder
```

Para crear únicamente una raíz ausente, después de aprobación expresa y tras confirmar que no existe un elemento con ese nombre:

```powershell
$requiredRoots = @("05_Paquetes_Gestoria_Trimestral", "07_Laboral_RD8_2019")
foreach ($name in $requiredRoots) {
    $matches = @($children | Where-Object { $_.name -ceq $name })
    if ($matches.Count -gt 1) {
        throw "Hay duplicados para $name; detenerse."
    }
    if ($matches.Count -eq 1) {
        if (-not $matches[0].folder) { throw "$name existe pero no es carpeta." }
        Write-Host "Ya existe: $name"
        continue
    }

    # MUTACIÓN: requiere autorización expresa para crear esta raíz de negocio.
    $body = @{
        name = $name
        folder = @{}
        "@microsoft.graph.conflictBehavior" = "fail"
    }
    New-MgDriveItemChild -DriveId $driveId -DriveItemId $root.id -BodyParameter $body
}
```

Volver a ejecutar el bloque GET-only y guardar evidencia sanitizada de que ambas raíces existen una sola vez. No crear carpetas de año/mes ni subárboles QA en este paso.

### 3.4 Verificación del árbol QA sin escrituras

Solo tras confirmar IDs canónicos, grant y existencia de raíces:

```powershell
$appId = "7f2fe5bf-b5b2-483a-bafd-d3479e11ffef"
& .\scripts\m365\Provision-MarianaMadridRawQaTree.ps1 -VerifyOnly -ApplicationClientId $appId
```

VerifyOnly debe permanecer GET-only. Si informa rutas ausentes, detenerse; no ejecutar provisión en este corte sin aprobación específica.

## 4. Orden de smokes en Wix Preview

Usar exclusivamente identidades de prueba y datos sintéticos aislados. Mantener las notificaciones/cobros reales deshabilitados.

1. **Reservas SIMPLE:** disponibilidad → reserva → confirmación → read-back; comprobar que no se emiten notificaciones externas.
2. **Reservas DUAL:** disponibilidad de ambas fases, gap, persistencia correlacionada y read-back de F1/F2; comprobar idempotencia y ausencia de duplicados.
3. **Rechazo de MEMBER no staff en TPV:** iniciar sesión con un SiteMember que no sea colaborador Bookings Staff; invocar bootstrap/WebMethods TPV y comprobar rechazo backend FORBIDDEN/no autorización. No basta con ocultar la página.
4. **TPV completo con staff autorizado:** apertura de sesión, venta, pago, devolución simulada, movimientos, arqueo doble y cierre Z con usuario de dirección. No usar terminal ni medios de pago reales.
5. **Round-trip RAW sintético en _QA_SINTETICO:** NO EJECUTAR hasta que exista señal backend verificable Preview/Live, contrato fuente aprobado, whitelist PII, grant/ACL, secretos, árbol físico, Runtime SHA acreditado y autorización específica. Entonces comprobar reserva append-only, checksum, read-back y recibo inmutable. La bandera sigue desactivada hasta ese momento.

## Criterios de parada

Detener el procedimiento ante un grant duplicado/ambiguo, raíz existente con tipo incorrecto, 403/404 inesperado, SHA Runtime no coincidente, identidad no reconocida, notificación/cargo real, datos personales no previstos o cualquier intento de activar Graph delivery. No corregirlo mediante elevación de permisos, bypass de autorización o habilitación de flags.

## Referencias oficiales

- [New-MgSitePermission — Microsoft Learn](https://learn.microsoft.com/en-us/powershell/module/microsoft.graph.sites/new-mgsitepermission?view=graph-powershell-1.0)
- [Create a new folder in a drive — Microsoft Graph](https://learn.microsoft.com/en-us/graph/api/driveitem-post-children?view=graph-rest-1.0)
- [Wix siteWindow.viewMode()](https://dev.wix.com/docs/sdk/frontend-modules/window/view-mode)
- [Wix siteWindow.env()](https://dev.wix.com/docs/sdk/frontend-modules/window/rendering/env)
