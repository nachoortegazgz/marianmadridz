#requires -Version 7.0
#requires -Modules Microsoft.Graph.Authentication
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'High')]
param(
    [switch]$Execute
)
$ErrorActionPreference = 'Stop'
$TenantId = 'f1524d4e-8509-4e25-b280-dc69d338c1f5'
$SiteId = 'marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba'
$ExpectedAccount = 'marian@marianmadrid.onmicrosoft.com'
$DriveId = 'b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'
$Folders = @(
    '01_Facturacion_Emitida',
    '02_Facturacion_Recibida_Proveedores',
    '03_Cierres_Z_Diarios',
    '04_Libros_Registro_AEAT',
    '05_Paquetes_Gestoria_Trimestral',
    '06_Inventario_y_Stock',
    '07_Laboral_RD8_2019',
    '08_Auditoria_y_Trazabilidad'
)

if (-not $Execute) {
    Write-Host 'PLAN ONLY: eight canonical root paths; no authentication and no writes. Use -Execute to opt in.' -ForegroundColor Yellow
    $Folders | ForEach-Object { Write-Output ("/MarianMadrid_RegistroFiscal/" + $_) }
    return
}

# Delegated Sites.Selected is narrower than tenant-wide Sites.ReadWrite.All.
# The executing principal must already have an explicit grant on this exact site.
Connect-MgGraph -TenantId $TenantId -Scopes 'Sites.Selected' -NoWelcome
$context = Get-MgContext
if (-not $context -or $context.TenantId -ne $TenantId) { throw 'La sesión Graph no corresponde al tenant esperado.' }
if ($context.Account -ne $ExpectedAccount) { throw "Cuenta no verificada o inesperada: '$($context.Account)'. Se esperaba $ExpectedAccount. No se ha escrito nada." }

$base = 'https://graph.microsoft.com/v1.0'
$siteDrives = Invoke-MgGraphRequest -Method GET -Uri "$base/sites/$SiteId/drives?%24select=id,name,webUrl"
$siteDrive = @($siteDrives.value) | Where-Object { $_.id -ceq $DriveId } | Select-Object -First 1
if (-not $siteDrive) { throw 'El drive ID no pertenece al site canónico MarianMadridCumplimiento. No se ha escrito nada.' }
$drive = Invoke-MgGraphRequest -Method GET -Uri "$base/drives/${DriveId}?%24select=id,name,driveType,webUrl"
if ($drive.id -ne $DriveId -or $drive.name -ne 'MarianMadrid_RegistroFiscal') { throw 'El drive no coincide con la biblioteca MarianMadrid_RegistroFiscal.' }

function Get-RootChildren {
    $items = @()
    $uri = "$base/drives/$DriveId/root/children?%24select=id,name,folder,webUrl"
    while ($uri) {
        $page = Invoke-MgGraphRequest -Method GET -Uri $uri
        $items += @($page.value)
        $uri = $page.'@odata.nextLink'
    }
    return $items
}

$results = foreach ($name in $Folders) {
    $existing = Get-RootChildren | Where-Object { $_.name -ceq $name -and $_.folder } | Select-Object -First 1
    if ($existing) { $item = $existing; $status = 'Ya existía' }
    else {
        if (-not $PSCmdlet.ShouldProcess("/MarianMadrid_RegistroFiscal/$name", 'Create missing canonical root folder')) {
            [pscustomobject]@{ Carpeta=$name; Estado='WhatIf / no creada'; IdGraph=$null; RutaAbsoluta="/MarianMadrid_RegistroFiscal/$name"; WebUrl=$null }
            continue
        }
        $body = @{ name = $name; folder = @{}; '@microsoft.graph.conflictBehavior' = 'fail' } | ConvertTo-Json -Depth 5
        $item = Invoke-MgGraphRequest -Method POST -Uri "$base/drives/$DriveId/root/children" -ContentType 'application/json' -Body $body
        $status = 'Creada'
    }
    $verified = Invoke-MgGraphRequest -Method GET -Uri "$base/drives/$DriveId/items/$($item.id)?%24select=id,name,folder,webUrl,parentReference"
    if ($verified.id -ne $item.id -or $verified.name -cne $name -or -not $verified.folder) { throw "Falló la verificación Graph de '$name'." }
    [pscustomobject]@{ Carpeta=$name; Estado=$status; IdGraph=$verified.id; RutaAbsoluta="/MarianMadrid_RegistroFiscal/$name"; WebUrl=$verified.webUrl }
}
$results | Format-Table Carpeta,Estado,IdGraph,RutaAbsoluta,WebUrl -AutoSize -Wrap
if (@($results).Count -ne $Folders.Count) { throw 'Número de carpetas verificadas incorrecto.' }
Write-Host 'OK: exactamente ocho raíces funcionales canónicas comprobadas mediante lectura Graph posterior. QA se provisiona como subcarpeta con ACL separada.' -ForegroundColor Green
