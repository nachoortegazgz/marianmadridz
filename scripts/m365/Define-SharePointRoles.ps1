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
$ReadRole = 'Read'
# Integrantes is an observer group, never a RAW writer. Remove any broad or
# legacy append-only assignment; the Wix service principal is handled separately
# through the site-level Sites.Selected grant and backend append-only contract.
$ForbiddenRoles = @('Contribute', 'Write', 'Edit', 'Wix_AppendOnly_SinBorrado')
$TargetRoots = @(
    '',
    '01_Facturacion_Emitida',
    '02_Facturacion_Recibida_Proveedores',
    '03_Cierres_Z_Diarios',
    '04_Libros_Registro_AEAT',
    '06_Inventario_y_Stock',
    '07_Laboral_RD8_2019',
    '08_Auditoria_y_Trazabilidad'
)

if ($ClientId -notmatch '^[0-9a-fA-F-]{36}$') { throw 'ClientId debe ser un GUID.' }
if ($SiteUrl -notmatch '^https://[^/]+\.sharepoint\.com/sites/MarianMadridCumplimiento/?$') {
    throw 'SiteUrl debe ser el sitio canónico MarianMadridCumplimiento.'
}

Connect-PnPOnline -Url $SiteUrl -Tenant $Tenant -ClientId $ClientId -Interactive
$connection = Get-PnPConnection
$library = Get-PnPList -Identity $LibraryName -Includes RootFolder,EnableVersioning,MajorVersionLimit,NoCrawl
$group = Get-PnPGroup -Identity $GroupName
if (-not $library -or -not $group) { throw 'No se encontró la biblioteca o el grupo exacto.' }

function Get-GroupRoles {
    param([Parameter(Mandatory)][string]$FolderUrl)
    $folder = Get-PnPFolder -Url $FolderUrl -Includes ListItemAllFields -Connection $connection
    Get-PnPProperty -ClientObject $folder.ListItemAllFields -Property RoleAssignments,HasUniqueRoleAssignments | Out-Null
    foreach ($roleAssignment in $folder.ListItemAllFields.RoleAssignments) {
        Get-PnPProperty -ClientObject $roleAssignment -Property Member,RoleDefinitionBindings | Out-Null
        if ($roleAssignment.Member.Title -eq $GroupName) {
            return @($roleAssignment.RoleDefinitionBindings | ForEach-Object { $_.Name })
        }
    }
    return @()
}

# Preserve file history and prevent search crawling. Apply remains opt-in.
if ($Apply) {
    Set-PnPList -Identity $LibraryName -EnableVersioning $true -MajorVersions 500 -NoCrawl -Connection $connection
    $library = Get-PnPList -Identity $LibraryName -Includes RootFolder,EnableVersioning,MajorVersionLimit,NoCrawl
    if (-not $library.EnableVersioning -or [int]$library.MajorVersionLimit -ne 500 -or -not $library.NoCrawl) {
        throw 'Read-back fallido: versionado=500 y NoCrawl=true no quedaron aplicados.'
    }
}

$report = foreach ($rootName in $TargetRoots) {
    $folderUrl = if ([string]::IsNullOrWhiteSpace($rootName)) {
        $library.RootFolder.ServerRelativeUrl
    } else {
        "$($library.RootFolder.ServerRelativeUrl.TrimEnd('/'))/$rootName"
    }
    $folder = Get-PnPFolder -Url $folderUrl -ErrorAction SilentlyContinue -Connection $connection
    if (-not $folder) { throw "No existe la raíz canónica $($folderUrl)." }

    $currentRoles = @(Get-GroupRoles -FolderUrl $folderUrl)
    $removedRoles = @()
    if ($Apply) {
        foreach ($role in $ForbiddenRoles) {
            if ($role -in $currentRoles) {
                Set-PnPFolderPermission -List $LibraryName -Identity $folderUrl -Group $GroupName -RemoveRole $role -Connection $connection
                $removedRoles += $role
            }
        }
        if ($ReadRole -notin $currentRoles) {
            Set-PnPFolderPermission -List $LibraryName -Identity $folderUrl -Group $GroupName -AddRole $ReadRole -Connection $connection
        }

        $currentRoles = @(Get-GroupRoles -FolderUrl $folderUrl)
        if ($ReadRole -notin $currentRoles) {
            throw "Read-back ACL fallido: $GroupName no conserva lectura en $folderUrl."
        }
        $remainingForbidden = @($currentRoles | Where-Object { $_ -in $ForbiddenRoles })
        if ($remainingForbidden.Count -gt 0) {
            throw "Read-back detecta escritura para $GroupName en $($folderUrl): $($remainingForbidden -join ', ')."
        }
    }

    [pscustomobject]@{
        Root = if ($rootName) { $rootName } else { '<LIBRARY_ROOT>' }
        Group = $GroupName
        CurrentRoles = $currentRoles
        DesiredRole = $ReadRole
        RemovedRoles = $removedRoles
        Action = if ($Apply) { 'APPLY' } else { 'PLAN_ONLY' }
    }
}

[pscustomobject]@{
    Site = $SiteUrl
    Library = $LibraryName
    Group = $GroupName
    Apply = [bool]$Apply
    ForbiddenRoles = $ForbiddenRoles
    Roots = @($report)
    Versioning = [pscustomobject]@{
        Enabled = [bool]$library.EnableVersioning
        MajorVersionsCurrent = $library.MajorVersionLimit
        MajorVersionsDesired = 500
        NoCrawlCurrent = [bool]$library.NoCrawl
        NoCrawlDesired = $true
    }
    Warning = 'Este script mantiene Integrantes en lectura. No concede escritura a usuarios ni aplicaciones. Verificar por separado permisos directos, herencia, grupos anidados y el grant app-only Sites.Selected del principal Wix.'
} | ConvertTo-Json -Depth 8
