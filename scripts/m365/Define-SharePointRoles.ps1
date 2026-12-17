#requires -Version 7.0
#requires -Modules PnP.PowerShell
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$SiteUrl,
    [Parameter(Mandatory)][string]$ClientId,
    [string]$Tenant = 'marianmadrid.onmicrosoft.com',
    [string]$LibraryName = 'MarianMadrid_RegistroFiscal',
    [string]$GroupName = 'Integrantes de la Marian Madrid - Archivo de Cumplimiento',
    [switch]$Apply
)

$ErrorActionPreference = 'Stop'
$RoleName = 'Wix_AppendOnly_SinBorrado'
$TargetRoots = @('', '01_Facturacion_Emitida', '02_Facturacion_Recibida_Proveedores', '03_Cierres_Z_Diarios', '04_Libros_Registro_AEAT', '06_Inventario_y_Stock', '08_Auditoria_y_Trazabilidad')
$Forbidden = @('DeleteListItems', 'DeleteVersions', 'EditListItems')
# Use PnP's named PermissionKind exclusions rather than a scalar 0xFFFFFFB3 mask;
# BasePermissions is a CSOM mask pair and the enum-based API is auditable/read-back verifiable.

if ($ClientId -notmatch '^[0-9a-fA-F-]{36}$') { throw 'ClientId debe ser un GUID.' }
if ($SiteUrl -notmatch '^https://[^/]+\.sharepoint\.com/sites/MarianMadridCumplimiento/?$') {
    throw 'SiteUrl debe ser el sitio canónico MarianMadridCumplimiento.'
}

Connect-PnPOnline -Url $SiteUrl -Tenant $Tenant -ClientId $ClientId -Interactive
$connection = Get-PnPConnection
$web = Get-PnPWeb
$library = Get-PnPList -Identity $LibraryName -Includes RootFolder,EnableVersioning,MajorVersionLimit,NoCrawl
$group = Get-PnPGroup -Identity $GroupName
if (-not $library -or -not $group) { throw 'No se encontró la biblioteca o el grupo exacto.' }

$existingRole = Get-PnPRoleDefinition -Identity $RoleName -ErrorAction SilentlyContinue

# Retain file history while preventing search crawling of the fiscal library.
if ($Apply) {
    Set-PnPList -Identity $LibraryName -EnableVersioning $true -MajorVersions 500 -NoCrawl -Connection $connection
    $library = Get-PnPList -Identity $LibraryName -Includes RootFolder,EnableVersioning,MajorVersionLimit,NoCrawl
    if (-not $library.EnableVersioning -or [int]$library.MajorVersionLimit -ne 500 -or -not $library.NoCrawl) {
        throw 'Read-back fallido: versionado=500 y NoCrawl=true no quedaron aplicados.'
    }
}

if (-not $existingRole) {
    if ($Apply) {
        $contrib = Get-PnPRoleDefinition -Identity 'Contribute' -Connection $connection
        if (-not $contrib) { throw 'No se encontró el rol base Contribute.' }
        Add-PnPRoleDefinition -RoleName $RoleName -Description 'Permite lectura y alta de elementos; prohíbe editar y borrar elementos/versiones.' -Clone $contrib -Exclude $Forbidden -Connection $connection
        $existingRole = Get-PnPRoleDefinition -Identity $RoleName
    } else {
        Write-Output "PLAN: crear $RoleName clonando Contribute y excluyendo $($Forbidden -join ', ')."
    }
}

if ($existingRole) {
    $existingRole = Get-PnPRoleDefinition -Identity $RoleName
    $base = $existingRole.BasePermissions
    $stillForbidden = @($Forbidden | Where-Object {
        $kind = [System.Enum]::Parse([Microsoft.SharePoint.Client.PermissionKind], $_)
        $base.Has($kind)
    })
    if ($stillForbidden.Count -gt 0) {
        if ($Apply) {
            Set-PnPRoleDefinition -Identity $RoleName -Clear $stillForbidden -Connection $connection
            $existingRole = Get-PnPRoleDefinition -Identity $RoleName
            $base = $existingRole.BasePermissions
            $stillForbidden = @($Forbidden | Where-Object {
                $kind = [System.Enum]::Parse([Microsoft.SharePoint.Client.PermissionKind], $_)
                $base.Has($kind)
            })
        }
        if ($stillForbidden.Count -gt 0) {
            throw "El rol $RoleName conserva permisos prohibidos: $($stillForbidden -join ', ')."
        }
    }
    if (-not $base.Has([Microsoft.SharePoint.Client.PermissionKind]::AddListItems)) {
        throw "El rol $RoleName no permite AddListItems; no es append-only utilizable."
    }
}

$report = foreach ($rootName in $TargetRoots) {
    $folderUrl = if ([string]::IsNullOrWhiteSpace($rootName)) { $library.RootFolder.ServerRelativeUrl } else { "$($library.RootFolder.ServerRelativeUrl.TrimEnd('/'))/$rootName" }
    $folder = Get-PnPFolder -Url $folderUrl -ErrorAction SilentlyContinue
    if (-not $folder) { throw "No existe la raíz canónica $folderUrl." }

    $assignment = [pscustomobject]@{
        Root = if ($rootName) { $rootName } else { '<LIBRARY_ROOT>' }
        Group = $GroupName
        Role = $RoleName
        Action = if ($Apply) { 'APPLY' } else { 'PLAN_ONLY' }
        RemovedContribute = $false
        RemovedWrite = $false
        AssignedAppendOnly = $false
    }

    if ($Apply) {
        Set-PnPFolderPermission -List $LibraryName -Identity $folderUrl -Group $GroupName -RemoveRole 'Contribute' -Connection $connection
        Set-PnPFolderPermission -List $LibraryName -Identity $folderUrl -Group $GroupName -RemoveRole 'Write' -Connection $connection
        Set-PnPFolderPermission -List $LibraryName -Identity $folderUrl -Group $GroupName -AddRole $RoleName -Connection $connection
        $assignment.RemovedContribute = $true
        $assignment.RemovedWrite = $true
        $assignment.AssignedAppendOnly = $true

        $folder = Get-PnPFolder -Url $folderUrl -Includes ListItemAllFields -Connection $connection
        Get-PnPProperty -ClientObject $folder.ListItemAllFields -Property RoleAssignments,HasUniqueRoleAssignments | Out-Null
        $groupRoles = @()
        foreach ($roleAssignment in $folder.ListItemAllFields.RoleAssignments) {
            Get-PnPProperty -ClientObject $roleAssignment -Property Member,RoleDefinitionBindings | Out-Null
            if ($roleAssignment.Member.Title -eq $GroupName) {
                $groupRoles = @($roleAssignment.RoleDefinitionBindings | ForEach-Object { $_.Name })
            }
        }
        if ($RoleName -notin $groupRoles) {
            throw "Read-back ACL fallido para $GroupName en $rootName."
        }
        if (@($groupRoles | Where-Object { $_ -in @('Contribute', 'Write') }).Count -gt 0) {
            throw "Read-back detecta permisos amplios residuales para $GroupName en $rootName."
        }
    }

    $assignment
}

[pscustomobject]@{
    Site = $SiteUrl
    Library = $LibraryName
    Group = $GroupName
    Role = $RoleName
    Apply = [bool]$Apply
    ForbiddenPermissions = $Forbidden
    Roots = @($report)
    Versioning = [pscustomobject]@{ Enabled = [bool]$library.EnableVersioning; MajorVersionsCurrent = $library.MajorVersionLimit; MajorVersionsDesired = 500; NoCrawlCurrent = [bool]$library.NoCrawl; NoCrawlDesired = $true }
    Warning = 'El rol se aplica a las asignaciones directas del grupo en las rutas indicadas. Revisar herencia, grupos anidados y permisos directos antes de producción.'
} | ConvertTo-Json -Depth 8
