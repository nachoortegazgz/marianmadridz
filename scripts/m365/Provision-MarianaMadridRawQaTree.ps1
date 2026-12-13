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
$TenantId = 'f1524d4e-8509-4e25-b280-dc69d338c1f5'
$SiteId = 'marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba'
$ExpectedAccount = 'marian@marianmadrid.onmicrosoft.com'
$DriveId = 'b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'
$LibraryName = 'MarianMadrid_RegistroFiscal'
$QaRootName = '_QA_SINTETICO'
$YearSegment = $Year.ToString('D4')
$MonthSegment = $Month.ToString('D2')
$BaseUri = 'https://graph.microsoft.com/v1.0'

# This script creates folders only below _QA_SINTETICO. It never writes business records.
$DomainPaths = @(
    @{ Domain = 'bookings'; Path = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/$YearSegment/$MonthSegment" },
    @{ Domain = 'orders'; Path = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/$YearSegment/$MonthSegment" },
    @{ Domain = 'payments'; Path = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/$YearSegment/$MonthSegment" },
    @{ Domain = 'tpv'; Path = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/$YearSegment/$MonthSegment" },
    @{ Domain = 'cash'; Path = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/$YearSegment/$MonthSegment" },
    @{ Domain = 'refunds'; Path = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/$YearSegment/$MonthSegment" },
    @{ Domain = 'invoices'; Path = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/$YearSegment/$MonthSegment" },
    @{ Domain = 'documents'; Path = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/$YearSegment/$MonthSegment" },
    @{ Domain = 'inventory'; Path = "06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/$YearSegment/$MonthSegment" },
    @{ Domain = 'labor'; Path = "07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/$YearSegment/Registros_Horarios_Mensuales/$MonthSegment" }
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
$siteDrive = @($siteDrives.value) | Where-Object { $_.id -ceq $DriveId -and $_.name -ceq $LibraryName } | Select-Object -First 1
if (-not $siteDrive) {
    throw 'El DriveId no corresponde a MarianMadrid_RegistroFiscal dentro del site canónico. No se ha escrito nada.'
}

$driveUri = "$BaseUri/drives/$([uri]::EscapeDataString($DriveId))"
$drive = Invoke-MgGraphRequest -Method GET -Uri "$driveUri?%24select=id,name,driveType,webUrl"
if ($drive.id -cne $DriveId -or $drive.name -cne $LibraryName) {
    throw 'La biblioteca verificada no coincide con MarianMadrid_RegistroFiscal.'
}
$root = Invoke-MgGraphRequest -Method GET -Uri "$driveUri/root?%24select=id"
if (-not $root.id) { throw 'No se pudo verificar el ID de la raíz de la biblioteca.' }

function Get-ChildFolder {
    param([Parameter(Mandatory)][string]$ParentId, [Parameter(Mandatory)][string]$Name)
    $parentUri = "$driveUri/items/$([uri]::EscapeDataString($ParentId))/children"
    $uri = "$parentUri?%24select=id,name,folder,webUrl,parentReference"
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
            $candidate = Invoke-MgGraphRequest -Method POST -Uri "$driveUri/items/$([uri]::EscapeDataString($ParentId))/children" -ContentType 'application/json' -Body $body
            $status = 'Creada'
        }
        catch {
            # Reconcile a concurrent create only by re-reading the exact parent/name.
            $candidate = Get-ChildFolder -ParentId $ParentId -Name $Name
            if (-not $candidate) { throw }
            $status = 'Creada concurrentemente'
        }
        if (-not $candidate.folder -or -not $candidate.id) {
            throw "Graph no confirmó la creación de la carpeta '$Name'."
        }
    }

    $verified = Invoke-MgGraphRequest -Method GET -Uri "$driveUri/items/$([uri]::EscapeDataString([string]$candidate.id))?%24select=id,name,folder,webUrl,parentReference"
    if ($verified.id -cne $candidate.id -or $verified.name -cne $Name -or -not $verified.folder) {
        throw "Falló la lectura posterior de la carpeta '$Name'."
    }
    if ($verified.parentReference.driveId -and $verified.parentReference.driveId -cne $DriveId) {
        throw "La carpeta '$Name' no pertenece al drive fiscal esperado."
    }
    return [pscustomobject]@{
        Item = $verified
        Status = $status
    }
}

$qa = Ensure-ChildFolder -ParentId ([string]$root.id) -Name $QaRootName
$results = foreach ($entry in $DomainPaths) {
    $parentId = [string]$qa.Item.id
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
        RelativePath = "$QaRootName/$($entry.Path)"
        Status = ($statuses -join ' > ')
        FolderItemId = $last.id
        WebUrl = $last.webUrl
    }
}

if (@($results).Count -ne 10) {
    throw "Se esperaban diez destinos RAW; verificados: $(@($results).Count)."
}
$results | ConvertTo-Json -Depth 6
Write-Host "OK: diez destinos RAW de QA verificados para $YearSegment/$MonthSegment. No se han creado archivos ni registros de negocio." -ForegroundColor Green
