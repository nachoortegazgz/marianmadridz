#requires -Version 5.1
#requires -Modules Microsoft.Graph.Authentication
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('Audit', 'Apply')][string]$Mode,
    [Parameter(Mandatory)][string]$TenantId,
    [string]$SiteId = 'marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba',
    [string]$LibraryName = 'MarianMadrid_RegistroFiscal',
    [string[]]$Periods = @('2026/12', '2027/01')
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
    '06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente',
    '07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales',
    '07_Laboral_RD8_2019/2027/Registros_Horarios_Mensuales'
)

foreach ($period in $Periods) {
    if ($period -notmatch '^(2026|2027)/(0[1-9]|1[0-2])$') {
        throw "Periodo fuera del alcance permitido: $period"
    }
}

Connect-MgGraph -TenantId $TenantId -Scopes 'Sites.ReadWrite.All' -NoWelcome | Out-Null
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
    param([string]$ParentId, [string]$Name, [bool]$Create)
    $existing = Get-ChildFolder -ParentId $ParentId -Name $Name
    if ($existing) {
        return [pscustomobject]@{ Id = [string]$existing.id; Created = $false }
    }
    if (-not $Create) {
        return [pscustomobject]@{ Id = $null; Created = $false }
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
        return [pscustomobject]@{ Id = [string]$created.id; Created = $true }
    }
    catch {
        $afterConflict = Get-ChildFolder -ParentId $ParentId -Name $Name
        if ($afterConflict) {
            return [pscustomobject]@{ Id = [string]$afterConflict.id; Created = $false }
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
        $folder = Ensure-Folder -ParentId $parentId -Name $segment -Create ($Mode -eq 'Apply')
        if (-not $folder.Id) {
            $rootMissing = $true
            break
        }
        $parentId = $folder.Id
        if ($folder.Created) {
            $results += [pscustomobject]@{ Path = $allowedRoot; Period = $null; Status = 'CREATED_PARENT'; Mode = $Mode }
        }
    }
    if ($rootMissing) {
        foreach ($period in $Periods) {
            $results += [pscustomobject]@{ Path = "$allowedRoot/$period"; Period = $period; Status = 'MISSING_PARENT'; Mode = $Mode }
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
            $folder = Ensure-Folder -ParentId $periodParentId -Name $part -Create ($Mode -eq 'Apply')
            if (-not $folder.Id) {
                $results += [pscustomobject]@{ Path = "$allowedRoot/$period"; Period = $period; Status = 'MISSING'; Mode = $Mode }
                $periodParentId = $null
                break
            }
            $periodParentId = $folder.Id
            if ($folder.Created) {
                $results += [pscustomobject]@{ Path = "$allowedRoot/$period"; Period = $period; Status = 'CREATED'; Mode = $Mode }
            }
        }
        if ($periodParentId) {
            $results += [pscustomobject]@{ Path = "$allowedRoot/$period"; Period = $period; Status = 'PRESENT'; Mode = $Mode }
        }
    }
}

$results | ConvertTo-Json -Depth 6
Disconnect-MgGraph | Out-Null
