[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$TenantHost,
    [string]$SitePath = '/sites/MarianMadrid_RegistroFiscal',
    [string]$LibraryName = 'MarianMadrid_RegistroFiscal'
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$canonicalRoots = @(
    '01_Cierres_Diarios_Z','02_Transacciones_TPV_Raw','03_Reservas_Online_eCom',
    '04_Fiscal_VeriFactu','05_Auditoria_Seguridad_Logs','06_Fichajes_Jornada_Laboral',
    '07_Inventario_Catalogo_Snapshots','08_Paquetes_Gestoria_Trimestral','_QA_SINTETICO'
)
function Invoke-Graph {
    param([ValidateSet('GET','POST')][string]$Method,[string]$Uri,[object]$Body)
    $params = @{ Method=$Method; Uri=$Uri; OutputType='PSObject' }
    if ($null -ne $Body) { $params.Body=($Body | ConvertTo-Json -Depth 10 -Compress); $params.ContentType='application/json' }
    Invoke-MgGraphRequest @params
}
function Get-AllPages {
    param([string]$Uri)
    $items = [System.Collections.Generic.List[object]]::new()
    $next = $Uri
    while (-not [string]::IsNullOrWhiteSpace($next)) {
        $page = Invoke-Graph -Method GET -Uri $next
        foreach ($item in @($page.value)) { $items.Add($item) }
        $next = [string]$page.'@odata.nextLink'
    }
    return $items
}
if ($SitePath -notmatch '^/sites/[A-Za-z0-9._-]+$') { throw 'SITE_PATH_INVALID' }
$TenantHost = $TenantHost.Trim().TrimEnd('/')
if ($TenantHost -notmatch '^[A-Za-z0-9.-]+$') { throw 'TENANT_HOST_INVALID' }
Import-Module Microsoft.Graph.Authentication -ErrorAction Stop
$context = Get-MgContext
if ($null -eq $context -or $context.AuthType -ne 'Delegated' -or -not ($context.Scopes -contains 'Sites.ReadWrite.All')) {
    Connect-MgGraph -Scopes 'Sites.ReadWrite.All' -NoWelcome | Out-Null
}
$context = Get-MgContext
if (-not ($context.Scopes -contains 'Sites.ReadWrite.All')) { throw 'GRAPH_SCOPE_MISSING' }
$siteUri = 'https://graph.microsoft.com/v1.0/sites/' + $TenantHost + ':' + $SitePath
$site = Invoke-Graph -Method GET -Uri $siteUri
if (-not $site.id -or -not $site.webUrl) { throw 'SITE_RESOLUTION_FAILED' }
$expectedSiteUrl = 'https://' + $TenantHost + $SitePath
if ([uri]$site.webUrl -ne [uri]$expectedSiteUrl) { throw "SITE_URL_MISMATCH: $($site.webUrl)" }
$siteIdEscaped = [uri]::EscapeDataString([string]$site.id)
$drivesUri = 'https://graph.microsoft.com/v1.0/sites/' + $siteIdEscaped + '/drives?$select=id,name,webUrl,driveType'
$drives = Get-AllPages -Uri $drivesUri
$matches = @($drives | Where-Object { $_.name -ceq $LibraryName -and $_.driveType -eq 'documentLibrary' })
if ($matches.Count -ne 1) { throw "LIBRARY_RESOLUTION_FAILED: '$LibraryName'; matches=$($matches.Count)" }
$drive = $matches[0]
if (-not $drive.id) { throw 'DRIVE_ID_MISSING' }
$driveIdEscaped = [uri]::EscapeDataString([string]$drive.id)
$root = Invoke-Graph -Method GET -Uri ('https://graph.microsoft.com/v1.0/drives/' + $driveIdEscaped + '/root?$select=id,name,webUrl')
if (-not $root.id) { throw 'DRIVE_ROOT_RESOLUTION_FAILED' }
$childrenUri = 'https://graph.microsoft.com/v1.0/drives/' + $driveIdEscaped + '/items/' + [uri]::EscapeDataString([string]$root.id) + '/children?$select=id,name,folder,webUrl'
$childrenBeforeWrite = Get-AllPages -Uri $childrenUri
$previousCanonicalRoots = @(
    '01_Facturacion_Emitida','02_Facturacion_Recibida_Proveedores','03_Cierres_Z_Diarios',
    '04_Libros_Registro_AEAT','05_Paquetes_Gestoria_Trimestral','06_Inventario_y_Stock',
    '07_Laboral_RD8_2019','08_Auditoria_y_Trazabilidad'
)
$conflictingRoots = @($childrenBeforeWrite | Where-Object {
    $_.folder -and ($previousCanonicalRoots -ccontains $_.name) -and ($canonicalRoots -cnotcontains $_.name)
})
if ($conflictingRoots.Count -gt 0) {
    $names = ($conflictingRoots | ForEach-Object { $_.name }) -join ', '
    throw "ROOT_MAP_CONFLICT: la biblioteca ya contiene raíces del mapa canónico anterior ($names). No se crearán raíces adicionales hasta reconciliar el mapa y el router raw."
}
$createUri = 'https://graph.microsoft.com/v1.0/drives/' + $driveIdEscaped + '/items/' + [uri]::EscapeDataString([string]$root.id) + '/children'
$results = foreach ($name in $canonicalRoots) {
    $children = Get-AllPages -Uri $childrenUri
    $existing = @($children | Where-Object { $_.name -ceq $name })
    if ($existing.Count -gt 1) { throw "DUPLICATE_ROOT_NAME: $name" }
    if ($existing.Count -eq 1) {
        if (-not $existing[0].folder -or -not $existing[0].id) { throw "ROOT_NAME_OCCUPIED_BY_NON_FOLDER: $name" }
        [pscustomobject]@{'Root Name'=$name;Status='AlreadyExists';'Graph ID'=[string]$existing[0].id;WebUrl=[string]$existing[0].webUrl}
        continue
    }
    $body = @{name=$name;folder=@{};'@microsoft.graph.conflictBehavior'='fail'}
    if (-not $PSCmdlet.ShouldProcess(($drive.webUrl + '/' + $name),'Create SharePoint folder')) {
        [pscustomobject]@{'Root Name'=$name;Status='NotCreated';'Graph ID'='';WebUrl=''}
        continue
    }
    try { $created = Invoke-Graph -Method POST -Uri $createUri -Body $body }
    catch {
        $children = Get-AllPages -Uri $childrenUri
        $existing = @($children | Where-Object { $_.name -ceq $name -and $_.folder -and $_.id })
        if ($existing.Count -ne 1) { throw }
        $created = $existing[0]
        [pscustomobject]@{'Root Name'=$name;Status='AlreadyExists';'Graph ID'=[string]$created.id;WebUrl=[string]$created.webUrl}
        continue
    }
    if (-not $created.id -or -not $created.folder) { throw "CREATE_NOT_CONFIRMED: $name" }
    [pscustomobject]@{'Root Name'=$name;Status='Created';'Graph ID'=[string]$created.id;WebUrl=[string]$created.webUrl}
}
Write-Host ('Resolved siteId: ' + $site.id)
Write-Host ('Resolved driveId: ' + $drive.id)
$results | Format-Table -Property 'Root Name',Status,'Graph ID',WebUrl -AutoSize
