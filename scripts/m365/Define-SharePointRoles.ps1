#requires -Version 7.0
#requires -Modules PnP.PowerShell
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$SiteUrl,
    [Parameter(Mandatory)][string]$ClientId,
    [string]$Tenant = 'marianmadrid.onmicrosoft.com',
    [string]$LibraryName = 'MarianMadrid_RegistroFiscal',
    [switch]$Apply
)

$ErrorActionPreference = 'Stop'
$ReadRole = 'Read'
# Fixed target: this script must never be repointed to Visitantes or Propietarios.
$GroupName = 'Integrantes de la Marian Madrid - Archivo de Cumplimiento'
# Integrantes is an observer group, never a RAW writer. The Wix service principal is
# handled separately through the site-level Sites.Selected grant and backend contract.
$TargetRoots = @(
    '',
    '06_Inventario_y_Stock',
    '06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente',
    '08_Auditoria_y_Trazabilidad',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones'
)
# These roots must have unique ACLs before removing the group's direct assignment.
$RestrictedRoots = @(
    '05_Paquetes_Gestoria_Trimestral',
    '07_Laboral_RD8_2019'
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
    $folder = Get-PnPFolder -Url $FolderUrl -Includes ListItemAllFields -Connection $connection -ErrorAction Stop
    Get-PnPProperty -ClientObject $folder.ListItemAllFields -Property RoleAssignments,HasUniqueRoleAssignments | Out-Null
    foreach ($roleAssignment in $folder.ListItemAllFields.RoleAssignments) {
        Get-PnPProperty -ClientObject $roleAssignment -Property Member,RoleDefinitionBindings | Out-Null
        if ($roleAssignment.Member.Title -eq $GroupName) {
            return @($roleAssignment.RoleDefinitionBindings | ForEach-Object { $_.Name })
        }
    }
    return @()
}

function Get-FolderHasUniqueRoleAssignments {
    param([Parameter(Mandatory)][string]$FolderUrl)
    $folder = Get-PnPFolder -Url $FolderUrl -Includes ListItemAllFields -Connection $connection -ErrorAction Stop
    Get-PnPProperty -ClientObject $folder.ListItemAllFields -Property HasUniqueRoleAssignments | Out-Null
    return [bool]$folder.ListItemAllFields.HasUniqueRoleAssignments
}

# Preflight every target before the first mutation. A missing folder, inaccessible
# path or inherited restricted ACL aborts the whole operation without partial writes.
$rootPlans = foreach ($rootName in $TargetRoots) {
    $folderUrl = if ([string]::IsNullOrWhiteSpace($rootName)) {
        $library.RootFolder.ServerRelativeUrl
    } else {
        "$($library.RootFolder.ServerRelativeUrl.TrimEnd('/'))/$rootName"
    }
    $null = Get-PnPFolder -Url $folderUrl -ErrorAction Stop -Connection $connection
    [pscustomobject]@{
        Root = if ($rootName) { $rootName } else { '<LIBRARY_ROOT>' }
        FolderUrl = $folderUrl
        CurrentRoles = @(Get-GroupRoles -FolderUrl $folderUrl)
    }
}

$restrictedPlans = foreach ($rootName in $RestrictedRoots) {
    $folderUrl = "$($library.RootFolder.ServerRelativeUrl.TrimEnd('/'))/$rootName"
    $null = Get-PnPFolder -Url $folderUrl -ErrorAction Stop -Connection $connection
    $hasUniqueRoleAssignments = Get-FolderHasUniqueRoleAssignments -FolderUrl $folderUrl
    $currentRoles = @(Get-GroupRoles -FolderUrl $folderUrl)
    if ($Apply -and -not $hasUniqueRoleAssignments) {
        throw "ACL restringida insegura: $folderUrl hereda permisos. No se rompe herencia automáticamente."
    }
    [pscustomobject]@{
        Root = $rootName
        FolderUrl = $folderUrl
        CurrentRoles = $currentRoles
        HasUniqueRoleAssignments = $hasUniqueRoleAssignments
    }
}

# No writes occur above this line. Apply is explicit and begins only after all
# folder paths and restricted-root inheritance have passed preflight.
if ($Apply) {
    Set-PnPList -Identity $LibraryName -EnableVersioning $true -MajorVersions 500 -NoCrawl -Connection $connection
    $library = Get-PnPList -Identity $LibraryName -Includes RootFolder,EnableVersioning,MajorVersionLimit,NoCrawl
    if (-not $library.EnableVersioning -or [int]$library.MajorVersionLimit -ne 500 -or -not $library.NoCrawl) {
        throw 'Read-back fallido: versionado=500 y NoCrawl=true no quedaron aplicados.'
    }
}

$restrictedReport = foreach ($plan in $restrictedPlans) {
    $removedRoles = @()
    if ($Apply) {
        foreach ($role in $plan.CurrentRoles) {
            Set-PnPFolderPermission -List $LibraryName -Identity $plan.FolderUrl -Group $GroupName -RemoveRole $role -Connection $connection
            $removedRoles += $role
        }
        $currentRoles = @(Get-GroupRoles -FolderUrl $plan.FolderUrl)
        if ($currentRoles.Count -gt 0) {
            throw "Read-back ACL fallido: $GroupName conserva asignaciones directas en $($plan.FolderUrl) ($($currentRoles -join ', '))."
        }
    } else {
        $currentRoles = @($plan.CurrentRoles)
    }

    [pscustomobject]@{
        Root = $plan.Root
        Group = $GroupName
        CurrentRoles = $currentRoles
        DesiredRole = 'NO_ACCESS'
        RemovedRoles = $removedRoles
        HasUniqueRoleAssignments = $plan.HasUniqueRoleAssignments
        Action = if ($Apply) { 'APPLY_NO_ACCESS' }
            elseif ($currentRoles.Count -gt 0) { 'REVIEW_REQUIRED' }
            elseif ($plan.HasUniqueRoleAssignments) { 'VERIFY_ONLY' }
            else { 'INHERITANCE_REVIEW_REQUIRED' }
    }
}

$report = foreach ($plan in $rootPlans) {
    $removedRoles = @()
    if ($Apply) {
        foreach ($role in $plan.CurrentRoles) {
            if ($role -ne $ReadRole) {
                Set-PnPFolderPermission -List $LibraryName -Identity $plan.FolderUrl -Group $GroupName -RemoveRole $role -Connection $connection
                $removedRoles += $role
            }
        }
        if ($ReadRole -notin $plan.CurrentRoles) {
            Set-PnPFolderPermission -List $LibraryName -Identity $plan.FolderUrl -Group $GroupName -AddRole $ReadRole -Connection $connection
        }

        $currentRoles = @(Get-GroupRoles -FolderUrl $plan.FolderUrl | Sort-Object -Unique)
        if ($currentRoles.Count -ne 1 -or $currentRoles[0] -ne $ReadRole) {
            throw "Read-back ACL no exacta: $GroupName debe tener solo Read en $($plan.FolderUrl); actual: $($currentRoles -join ', ')."
        }
    } else {
        $currentRoles = @($plan.CurrentRoles)
    }

    [pscustomobject]@{
        Root = $plan.Root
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
    Roots = @($report)
    RestrictedRoots = @($restrictedReport)
    Versioning = [pscustomobject]@{
        Enabled = [bool]$library.EnableVersioning
        MajorVersionsCurrent = $library.MajorVersionLimit
        MajorVersionsDesired = 500
        NoCrawlCurrent = [bool]$library.NoCrawl
        NoCrawlDesired = $true
    }
    Warning = 'Integrantes queda en lectura solo en raíces operativas aprobadas; 05_Paquetes_Gestoria_Trimestral y 07_Laboral_RD8_2019 quedan sin asignación directa para el grupo general y exigen ACL única. No se alteran permisos directos de usuarios, grupo Visitantes ni enlaces existingAccess; la membresía de Visitantes y grupos anidados requiere auditoría separada. No se concede escritura a aplicaciones. Verificar el grant app-only Sites.Selected por separado.'
} | ConvertTo-Json -Depth 8
