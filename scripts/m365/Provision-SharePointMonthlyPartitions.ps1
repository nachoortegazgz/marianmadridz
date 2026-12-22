#requires -Version 5.1
#requires -Modules Microsoft.Graph.Authentication
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
param(
    [Parameter(Mandatory)][ValidateSet('Audit', 'Apply')][string]$Mode,
    [Parameter(Mandatory)][string]$TenantId,
    [string]$SiteId = 'marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba',
    [string]$LibraryName = 'MarianMadrid_RegistroFiscal',
    [string[]]$Periods = @('2026/12', '2027/01'),
    [int[]]$Years = @(),
    [string[]]$GraphScopes = @('Sites.Selected'),
    [switch]$AllowBroadSiteWriteScope
)

$ErrorActionPreference = 'Stop'
$GraphRoot = 'https://graph.microsoft.com/v1.0'
$DriveId = 'b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'
$AllowedRoots = @(
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas',
    '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos',
    '06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente'
)

if ($Years.Count -gt 0) {
    $invalidYears = @()
    foreach ($year in $Years) {
        if ($year -lt 2026 -or $year -gt 9999) { $invalidYears += $year }
    }
    if ($invalidYears.Count -gt 0) {
        throw 'Todos los años deben ser iguales o superiores a 2026 y tener cuatro dígitos.'
    }
    $Periods = @($Years | Sort-Object -Unique | ForEach-Object {
        $year = $_
        1..12 | ForEach-Object { '{0}/{1:D2}' -f $year, $_ }
    })
}

foreach ($period in $Periods) {
    $parts = $period.Split('/')
    if ($parts.Length -ne 2) { throw "Periodo inválido: $period" }
    if ($parts[0] -notmatch '^\d{4}$') { throw "Año inválido en periodo: $period" }
    if ($parts[1] -notmatch '^(0[1-9]|1[0-2])$') { throw "Mes inválido en periodo: $period" }
    if ([int]$parts[0] -lt 2026) { throw "Periodo fuera del alcance permitido (año >= 2026): $period" }
}
        throw "Periodo fuera del alcance permitido (año >= 2026): $period"
    }
}

# El registro horario se particiona por año, generado desde los periodos solicitados.
$laborYears = @($Periods | ForEach-Object { $_.Split('/')[0] } | Sort-Object -Unique)
foreach ($year in $laborYears) {
    $AllowedRoots += "07_Laboral_RD8_2019/$year/Registros_Horarios_Mensuales"
}

# Sites.Selected requiere consentimiento administrativo, concesion explicita de acceso de la aplicacion al sitio y permisos del usuario delegado conectado. No concede acceso global.
if ($AllowBroadSiteWriteScope) {
    $GraphScopes = @('Sites.ReadWrite.All')
}
if (-not $GraphScopes -or $GraphScopes.Count -eq 0) {
    throw 'Debe indicarse al menos un permiso Graph explícito mediante -GraphScopes.'
}
if ($GraphScopes -contains 'Sites.ReadWrite.All' -and -not $AllowBroadSiteWriteScope) {
    throw 'Sites.ReadWrite.All requiere el opt-in explícito -AllowBroadSiteWriteScope.'
}

Connect-MgGraph -TenantId $TenantId -Scopes $GraphScopes -NoWelcome | Out-Null
$context = Get-MgContext
if (-not $context -or -not $context.Account) { throw 'No se pudo confirmar la sesion Microsoft Graph.' }

function Invoke-Graph {
    param([string]$Method, [string]$Uri, [object]$Body)
    $parameters = @{ Method = $Method; Uri = $Uri; OutputType = 'PSObject' }
    if ($null -ne $Body) {
        $parameters.Body = ($Body | ConvertTo-Json -Depth 10 -Compress)
        $parameters.ContentType = 'application/json'
    }
    Invoke-MgGraphRequest @parameters
}

function Get-ChildFolder {
    param([string]$ParentId, [string]$Name)
    $uri = "$GraphRoot/drives/$DriveId/items/$ParentId/children?%24select=id,name,folder"
    $response = Invoke-Graph -Method GET -Uri $uri -Body $null
    $matches = @($response.value | Where-Object { $_.name -ceq $Name -and $null -ne $_.folder })
    if ($matches.Count -gt 1) { throw "Mas de una carpeta coincide con '$Name'." }
    if ($matches.Count -eq 1) { return $matches[0] }
    return $null
}

function Ensure-Folder {
    param([string]$ParentId, [string]$Name, [string]$Path)
    $existing = Get-ChildFolder -ParentId $ParentId -Name $Name
    if ($existing) {
        return [pscustomobject]@{ Id = [string]$existing.id; Created = $false; Planned = $false }
    }
    if ($Mode -ne 'Apply') {
        return [pscustomobject]@{ Id = $null; Created = $false; Planned = $false }
    }
    if ($WhatIfPreference) {
        Write-Host "WHATIF: se crearia $Path"
        return [pscustomobject]@{ Id = $null; Created = $false; Planned = $true }
    }
    $uri = "$GraphRoot/drives/$DriveId/items/$ParentId/children"
    $body = @{
        name = $Name
        folder = @{}
        '@microsoft.graph.conflictBehavior' = 'fail'
    }
    try {
        $created = Invoke-Graph -Method POST -Uri $uri -Body $body
        if (-not $created.id -or $null -eq $created.folder) {
            throw "Graph no devolvio una carpeta valida para '$Name'."
        }
        return [pscustomobject]@{ Id = [string]$created.id; Created = $true; Planned = $false }
    }
    catch {
        $afterConflict = Get-ChildFolder -ParentId $ParentId -Name $Name
        if ($afterConflict) {
            return [pscustomobject]@{ Id = [string]$afterConflict.id; Created = $false; Planned = $false }
        }
        throw
    }
}

$site = Invoke-Graph -Method GET -Uri "$GraphRoot/sites/$SiteId?%24select=id,webUrl" -Body $null
if ($site.id -ne $SiteId) { throw 'El sitio Graph no coincide con el SiteId canonico.' }
$driveResponse = Invoke-Graph -Method GET -Uri "$GraphRoot/sites/$SiteId/drives?%24select=id,name" -Body $null
$drive = @($driveResponse.value | Where-Object { $_.id -ceq $DriveId -and $_.name -ceq $LibraryName })
if ($drive.Count -ne 1) { throw 'No se encontro la biblioteca canonica exacta.' }

$root = Invoke-Graph -Method GET -Uri "$GraphRoot/drives/$DriveId/root?%24select=id" -Body $null
if (-not $root.id) { throw 'No se pudo resolver la raiz de la biblioteca.' }

$results = @()
foreach ($allowedRoot in $AllowedRoots) {
    $segments = @($allowedRoot.Split('/'))
    $parentId = [string]$root.id
    $rootMissing = $false
    foreach ($segment in $segments) {
        $folderPath = if ($parentId -eq [string]$root.id) { $segment } else { "$allowedRoot" }
        $folder = Ensure-Folder -ParentId $parentId -Name $segment -Path $folderPath
        if (-not $folder.Id) {
            $rootMissing = $true
            if ($folder.Planned) {
                $results += [pscustomobject]@{ Path = $allowedRoot; Period = $null; Status = 'WHATIF'; Mode = $Mode }
            }
            break
        }
        $parentId = $folder.Id
        if ($folder.Created) {
            $results += [pscustomobject]@{ Path = $allowedRoot; Period = $null; Status = 'CREATED_PARENT'; Mode = $Mode }
        }
    }
    if ($rootMissing) {
        foreach ($period in $Periods) {
            if ($allowedRoot.StartsWith('07_Laboral_RD8_2019/', [System.StringComparison]::Ordinal) -and $period.Split('/')[0] -ne $segments[1]) { continue }
            $results += [pscustomobject]@{ Path = "$allowedRoot/$period"; Period = $period; Status = 'MISSING_PARENT_OR_WHATIF'; Mode = $Mode }
        }
        continue
    }

    foreach ($period in $Periods) {
        $periodParts = @($period.Split('/'))
        if ($allowedRoot.StartsWith('07_Laboral_RD8_2019/', [System.StringComparison]::Ordinal)) {
            $rootYear = $segments[1]
            if ($periodParts[0] -ne $rootYear) { continue }
            $periodParts = @($periodParts[1])
        }
        $periodParentId = $parentId
        foreach ($part in $periodParts) {
            $path = "$allowedRoot/$($periodParts -join '/')"
            $folder = Ensure-Folder -ParentId $periodParentId -Name $part -Path $path
            if (-not $folder.Id) {
                $status = if ($folder.Planned) { 'WHATIF' } else { 'MISSING' }
                $results += [pscustomobject]@{ Path = $path; Period = $period; Status = $status; Mode = $Mode }
                $periodParentId = $null
                break
            }
            $periodParentId = $folder.Id
            if ($folder.Created) {
                $results += [pscustomobject]@{ Path = $path; Period = $period; Status = 'CREATED'; Mode = $Mode }
            }
        }
        if ($periodParentId) {
            $results += [pscustomobject]@{ Path = "$allowedRoot/$period"; Period = $period; Status = 'PRESENT'; Mode = $Mode }
        }
    }
}

$results | ConvertTo-Json -Depth 6
Disconnect-MgGraph | Out-Null
 -or [int]($period.Split('/')[0]) -lt 2026) {
        throw "Periodo fuera del alcance permitido (año >= 2026): $period"
    }
}

# El registro horario se particiona por año, generado desde los periodos solicitados.
$laborYears = @($Periods | ForEach-Object { $_.Split('/')[0] } | Sort-Object -Unique)
foreach ($year in $laborYears) {
    $AllowedRoots += "07_Laboral_RD8_2019/$year/Registros_Horarios_Mensuales"
}

# Sites.Selected requiere consentimiento administrativo, concesion explicita de acceso de la aplicacion al sitio y permisos del usuario delegado conectado. No concede acceso global.
if ($AllowBroadSiteWriteScope) {
    $GraphScopes = @('Sites.ReadWrite.All')
}
if (-not $GraphScopes -or $GraphScopes.Count -eq 0) {
    throw 'Debe indicarse al menos un permiso Graph explícito mediante -GraphScopes.'
}
if ($GraphScopes -contains 'Sites.ReadWrite.All' -and -not $AllowBroadSiteWriteScope) {
    throw 'Sites.ReadWrite.All requiere el opt-in explícito -AllowBroadSiteWriteScope.'
}

Connect-MgGraph -TenantId $TenantId -Scopes $GraphScopes -NoWelcome | Out-Null
$context = Get-MgContext
if (-not $context -or -not $context.Account) { throw 'No se pudo confirmar la sesion Microsoft Graph.' }

function Invoke-Graph {
    param([string]$Method, [string]$Uri, [object]$Body)
    $parameters = @{ Method = $Method; Uri = $Uri; OutputType = 'PSObject' }
    if ($null -ne $Body) {
        $parameters.Body = ($Body | ConvertTo-Json -Depth 10 -Compress)
        $parameters.ContentType = 'application/json'
    }
    Invoke-MgGraphRequest @parameters
}

function Get-ChildFolder {
    param([string]$ParentId, [string]$Name)
    $uri = "$GraphRoot/drives/$DriveId/items/$ParentId/children?%24select=id,name,folder"
    $response = Invoke-Graph -Method GET -Uri $uri -Body $null
    $matches = @($response.value | Where-Object { $_.name -ceq $Name -and $null -ne $_.folder })
    if ($matches.Count -gt 1) { throw "Mas de una carpeta coincide con '$Name'." }
    if ($matches.Count -eq 1) { return $matches[0] }
    return $null
}

function Ensure-Folder {
    param([string]$ParentId, [string]$Name, [string]$Path)
    $existing = Get-ChildFolder -ParentId $ParentId -Name $Name
    if ($existing) {
        return [pscustomobject]@{ Id = [string]$existing.id; Created = $false; Planned = $false }
    }
    if ($Mode -ne 'Apply') {
        return [pscustomobject]@{ Id = $null; Created = $false; Planned = $false }
    }
    if ($WhatIfPreference) {
        Write-Host "WHATIF: se crearia $Path"
        return [pscustomobject]@{ Id = $null; Created = $false; Planned = $true }
    }
    $uri = "$GraphRoot/drives/$DriveId/items/$ParentId/children"
    $body = @{
        name = $Name
        folder = @{}
        '@microsoft.graph.conflictBehavior' = 'fail'
    }
    try {
        $created = Invoke-Graph -Method POST -Uri $uri -Body $body
        if (-not $created.id -or $null -eq $created.folder) {
            throw "Graph no devolvio una carpeta valida para '$Name'."
        }
        return [pscustomobject]@{ Id = [string]$created.id; Created = $true; Planned = $false }
    }
    catch {
        $afterConflict = Get-ChildFolder -ParentId $ParentId -Name $Name
        if ($afterConflict) {
            return [pscustomobject]@{ Id = [string]$afterConflict.id; Created = $false; Planned = $false }
        }
        throw
    }
}

$site = Invoke-Graph -Method GET -Uri "$GraphRoot/sites/$SiteId?%24select=id,webUrl" -Body $null
if ($site.id -ne $SiteId) { throw 'El sitio Graph no coincide con el SiteId canonico.' }
$driveResponse = Invoke-Graph -Method GET -Uri "$GraphRoot/sites/$SiteId/drives?%24select=id,name" -Body $null
$drive = @($driveResponse.value | Where-Object { $_.id -ceq $DriveId -and $_.name -ceq $LibraryName })
if ($drive.Count -ne 1) { throw 'No se encontro la biblioteca canonica exacta.' }

$root = Invoke-Graph -Method GET -Uri "$GraphRoot/drives/$DriveId/root?%24select=id" -Body $null
if (-not $root.id) { throw 'No se pudo resolver la raiz de la biblioteca.' }

$results = @()
foreach ($allowedRoot in $AllowedRoots) {
    $segments = @($allowedRoot.Split('/'))
    $parentId = [string]$root.id
    $rootMissing = $false
    foreach ($segment in $segments) {
        $folderPath = if ($parentId -eq [string]$root.id) { $segment } else { "$allowedRoot" }
        $folder = Ensure-Folder -ParentId $parentId -Name $segment -Path $folderPath
        if (-not $folder.Id) {
            $rootMissing = $true
            if ($folder.Planned) {
                $results += [pscustomobject]@{ Path = $allowedRoot; Period = $null; Status = 'WHATIF'; Mode = $Mode }
            }
            break
        }
        $parentId = $folder.Id
        if ($folder.Created) {
            $results += [pscustomobject]@{ Path = $allowedRoot; Period = $null; Status = 'CREATED_PARENT'; Mode = $Mode }
        }
    }
    if ($rootMissing) {
        foreach ($period in $Periods) {
            if ($allowedRoot.StartsWith('07_Laboral_RD8_2019/', [System.StringComparison]::Ordinal) -and $period.Split('/')[0] -ne $segments[1]) { continue }
            $results += [pscustomobject]@{ Path = "$allowedRoot/$period"; Period = $period; Status = 'MISSING_PARENT_OR_WHATIF'; Mode = $Mode }
        }
        continue
    }

    foreach ($period in $Periods) {
        $periodParts = @($period.Split('/'))
        if ($allowedRoot.StartsWith('07_Laboral_RD8_2019/', [System.StringComparison]::Ordinal)) {
            $rootYear = $segments[1]
            if ($periodParts[0] -ne $rootYear) { continue }
            $periodParts = @($periodParts[1])
        }
        $periodParentId = $parentId
        foreach ($part in $periodParts) {
            $path = "$allowedRoot/$($periodParts -join '/')"
            $folder = Ensure-Folder -ParentId $periodParentId -Name $part -Path $path
            if (-not $folder.Id) {
                $status = if ($folder.Planned) { 'WHATIF' } else { 'MISSING' }
                $results += [pscustomobject]@{ Path = $path; Period = $period; Status = $status; Mode = $Mode }
                $periodParentId = $null
                break
            }
            $periodParentId = $folder.Id
            if ($folder.Created) {
                $results += [pscustomobject]@{ Path = $path; Period = $period; Status = 'CREATED'; Mode = $Mode }
            }
        }
        if ($periodParentId) {
            $results += [pscustomobject]@{ Path = "$allowedRoot/$period"; Period = $period; Status = 'PRESENT'; Mode = $Mode }
        }
    }
}

$results | ConvertTo-Json -Depth 6
Disconnect-MgGraph | Out-Null
