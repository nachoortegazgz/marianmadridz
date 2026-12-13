#requires -Version 7.0
#requires -Modules Microsoft.Graph.Authentication
[CmdletBinding()]
param(
    [ValidateRange(2000, 2099)]
    [int]$Year = 2026,
    [ValidateRange(1, 12)]
    [int]$Month = 12
)

$ErrorActionPreference = 'Stop'

# Canonical project destination. Never use the site's default drive.
$TenantId = 'f1524d4e-8509-4e25-b280-dc69d338c1f5'
$SiteId = 'marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba'
$ExpectedAccount = 'admin@marianmadrid.es'
$DriveId = 'b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'
$LibraryName = 'MarianMadrid_RegistroFiscal'
$QaRootName = '_QA_SINTETICO'
$YearSegment = $Year.ToString('D4')
$MonthSegment = $Month.ToString('D2')
$BaseUri = 'https://graph.microsoft.com/v1.0'
$DriveUri = "$BaseUri/drives/$([uri]::EscapeDataString($DriveId))"

# Mirrors sharePointGraph.js:
# - C3 synthetic derivatives: 05/_QA_SINTETICO
# - RAW inventory: 06/_QA_SINTETICO/03_Fuentes_Atomicas_Raw/...
# - RAW labor: 07/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/...
# - Other RAW domains: 08/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/...
# This script creates folders only; it does not create, move, or delete files/business records.
$TargetPaths = @(
    @{ Domain = 'C3_SYNTHETIC_DERIVED'; Path = "05_Paquetes_Gestoria_Trimestral/$QaRootName" },
    @{ Domain = 'RAW_BOOKINGS'; Path = "08_Auditoria_y_Trazabilidad/$QaRootName/01_Fuentes_Atomicas_Raw/01_Reservas/$YearSegment/$MonthSegment" },
    @{ Domain = 'RAW_ORDERS'; Path = "08_Auditoria_y_Trazabilidad/$QaRootName/01_Fuentes_Atomicas_Raw/02_Pedidos/$YearSegment/$MonthSegment" },
    @{ Domain = 'RAW_PAYMENTS'; Path = "08_Auditoria_y_Trazabilidad/$QaRootName/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/$YearSegment/$MonthSegment" },
    @{ Domain = 'RAW_TPV'; Path = "08_Auditoria_y_Trazabilidad/$QaRootName/01_Fuentes_Atomicas_Raw/04_TPV/$YearSegment/$MonthSegment" },
    @{ Domain = 'RAW_CASH'; Path = "08_Auditoria_y_Trazabilidad/$QaRootName/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/$YearSegment/$MonthSegment" },
    @{ Domain = 'RAW_REFUNDS'; Path = "08_Auditoria_y_Trazabilidad/$QaRootName/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/$YearSegment/$MonthSegment" },
    @{ Domain = 'RAW_INVOICES'; Path = "08_Auditoria_y_Trazabilidad/$QaRootName/01_Fuentes_Atomicas_Raw/07_Facturas/$YearSegment/$MonthSegment" },
    @{ Domain = 'RAW_DOCUMENTS'; Path = "08_Auditoria_y_Trazabilidad/$QaRootName/01_Fuentes_Atomicas_Raw/08_Documentos/$YearSegment/$MonthSegment" },
    @{ Domain = 'RAW_INVENTORY'; Path = "06_Inventario_y_Stock/$QaRootName/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/$YearSegment/$MonthSegment" },
    @{ Domain = 'RAW_LABOR'; Path = "07_Laboral_RD8_2019/$QaRootName/01_Fuentes_Atomicas_Raw/$YearSegment/Registros_Horarios_Mensuales/$MonthSegment" }
)

Connect-MgGraph -TenantId $TenantId -Scopes 'Sites.ReadWrite.All' -NoWelcome
$context = Get-MgContext
if (-not $context -or $context.TenantId -ne $TenantId) {
    throw 'La sesión Graph no corresponde al tenant esperado. No se ha escrito nada.'
}
if ($context.Account -cne $ExpectedAccount) {
    throw "Cuenta inesperada '$($context.Account)'. Se esperaba $ExpectedAccount. No se ha escrito nada."
}

$siteDrives = Invoke-MgGraphRequest -Method GET -Uri "$BaseUri/sites/$SiteId/drives?%24select=id,name,webUrl"
$siteDrive = @($siteDrives.value) | Where-Object {
    $_.id -ceq $DriveId -and $_.name -ceq $LibraryName
} | Select-Object -First 1
if (-not $siteDrive) {
    throw 'El DriveId no corresponde a MarianMadrid_RegistroFiscal en el sitio canónico. No se ha escrito nada.'
}

$drive = Invoke-MgGraphRequest -Method GET -Uri "$DriveUri?%24select=id,name,driveType,webUrl"
if ($drive.id -cne $DriveId -or $drive.name -cne $LibraryName) {
    throw 'La biblioteca verificada no coincide con MarianMadrid_RegistroFiscal.'
}
$root = Invoke-MgGraphRequest -Method GET -Uri "$DriveUri/root?%24select=id"
if (-not $root.id) { throw 'No se pudo verificar la raíz de la biblioteca canónica.' }

function Get-ChildFolder {
    param([Parameter(Mandatory)][string]$ParentId, [Parameter(Mandatory)][string]$Name)
    $uri = "$DriveUri/items/$([uri]::EscapeDataString($ParentId))/children?%24select=id,name,folder,webUrl,parentReference"
    while ($uri) {
        $page = Invoke-MgGraphRequest -Method GET -Uri $uri
        $match = @($page.value) | Where-Object { $_.name -ceq $Name } | Select-Object -First 1
        if ($match) { return $match }
        $uri = $page.'@odata.nextLink'
    }
    return $null
}

function Ensure-ChildFolder {
    param([Parameter(Mandatory)][string]$ParentId, [Parameter(Mandatory)][string]$Name)
    $existing = Get-ChildFolder -ParentId $ParentId -Name $Name
    if ($existing) {
        if (-not $existing.folder -or -not $existing.id) {
            throw "El elemento '$Name' ya existe pero no es una carpeta."
        }
        $candidate = $existing
        $status = 'Ya existía'
    }
    else {
        $body = @{
            name = $Name
            folder = @{}
            '@microsoft.graph.conflictBehavior' = 'fail'
        } | ConvertTo-Json -Depth 5
        try {
            $candidate = Invoke-MgGraphRequest -Method POST -Uri "$DriveUri/items/$([uri]::EscapeDataString($ParentId))/children" -ContentType 'application/json' -Body $body
            $status = 'Creada'
        }
        catch {
            $candidate = Get-ChildFolder -ParentId $ParentId -Name $Name
            if (-not $candidate) { throw }
            $status = 'Creada concurrentemente'
        }
        if (-not $candidate.folder -or -not $candidate.id) {
            throw "Graph no confirmó la creación de la carpeta '$Name'."
        }
    }

    $verified = Invoke-MgGraphRequest -Method GET -Uri "$DriveUri/items/$([uri]::EscapeDataString([string]$candidate.id))?%24select=id,name,folder,webUrl,parentReference"
    if ($verified.id -cne $candidate.id -or $verified.name -cne $Name -or -not $verified.folder) {
        throw "Falló la lectura posterior de la carpeta '$Name'."
    }
    if ($verified.parentReference.driveId -cne $DriveId) {
        throw "La carpeta '$Name' no pertenece al drive fiscal canónico."
    }
    if ($verified.parentReference.id -cne $ParentId) {
        throw "La carpeta '$Name' no pertenece al padre solicitado."
    }
    return [pscustomobject]@{ Item = $verified; Status = $status }
}

$results = foreach ($entry in $TargetPaths) {
    $parentId = [string]$root.id
    $segments = $entry.Path.Split('/', [System.StringSplitOptions]::RemoveEmptyEntries)
    $last = $null
    $statuses = [System.Collections.Generic.List[string]]::new()
    foreach ($segment in $segments) {
        $step = Ensure-ChildFolder -ParentId $parentId -Name $segment
        $parentId = [string]$step.Item.id
        $last = $step.Item
        $statuses.Add($step.Status)
    }
    [pscustomobject]@{
        Domain = $entry.Domain
        RelativePath = $entry.Path
        Status = ($statuses -join ' > ')
        FolderItemId = $last.id
        WebUrl = $last.webUrl
    }
}

if (@($results).Count -ne 11) {
    throw "Se esperaban once destinos QA (C3 + diez dominios RAW); verificados: $(@($results).Count)."
}
$results | ConvertTo-Json -Depth 6
Write-Host "OK: once destinos QA verificados en MarianMadrid_RegistroFiscal para $YearSegment/$MonthSegment. No se han creado archivos ni registros de negocio." -ForegroundColor Green
