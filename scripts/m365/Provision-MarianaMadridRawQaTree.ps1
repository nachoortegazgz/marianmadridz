#requires -Version 7.0
#requires -Modules Microsoft.Graph.Authentication
[CmdletBinding()]
param(
    [switch]$VerifyOnly,
    [Parameter(Mandatory)][string]$AdminAppId,
    [Parameter(Mandatory)][string]$CertificateThumbprint,
    [string]$ApplicationClientId = '7f2fe5bf-b5b2-483a-bafd-d3479e11ffef',
    [string[]]$Months = @('2026/12', '2027/01'),
    [string]$ReportPath = ''
)

$ErrorActionPreference = 'Stop'
$TenantId = 'f1524d4e-8509-4e25-b280-dc69d338c1f5'
$SiteId = 'marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba'
$DriveId = 'b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'
$LibraryName = 'MarianMadrid_RegistroFiscal'
$QaFolderName = '_QA_SINTETICO'
$BaseUri = 'https://graph.microsoft.com/v1.0'
$AuthorizedRoots = @(
    '06_Inventario_y_Stock',
    '07_Laboral_RD8_2019',
    '08_Auditoria_y_Trazabilidad'
)
$FunctionalRoots = @(
    '01_Facturacion_Emitida',
    '02_Facturacion_Recibida_Proveedores',
    '03_Cierres_Z_Diarios',
    '04_Libros_Registro_AEAT',
    '05_Paquetes_Gestoria_Trimestral',
    '06_Inventario_y_Stock',
    '07_Laboral_RD8_2019',
    '08_Auditoria_y_Trazabilidad'
)
$RawDomains = @(
    '01_Reservas',
    '02_Pedidos',
    '03_Pagos_Transacciones',
    '04_TPV',
    '05_Caja_Movimientos',
    '06_Devoluciones_Reembolsos',
    '07_Facturas',
    '08_Documentos'
)

# Contract guard: eight approved operational folders under 08, plus isolated
# inventory (06) and labor (07) routes. Only explicit QA legacy aliases below
# may be renamed, preserving the existing folder item and all descendants.
if ($RawDomains.Count -ne 8 -or @($RawDomains | Select-Object -Unique).Count -ne 8) {
    throw 'El mapa raw aprobado debe contener exactamente ocho dominios únicos bajo 08.'
}
if (@($AuthorizedRoots | Select-Object -Unique).Count -ne 3) {
    throw 'El aprovisionador solo puede crear QA bajo las raíces autorizadas 06/07/08.'
}

if ($AdminAppId -notmatch '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$') {
    throw 'AdminAppId debe ser el ClientId GUID de la aplicación administrativa app-only.'
}
if ($CertificateThumbprint -notmatch '^[0-9a-fA-F]{40}$') {
    throw 'CertificateThumbprint debe ser una huella SHA-1 de certificado de 40 caracteres.'
}
if ($ApplicationClientId -notmatch '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$') {
    throw 'ApplicationClientId debe ser el ClientId GUID de la aplicación Wix Sites.Selected.'
}
if (@($Months).Count -eq 0) {
    throw 'La lista de meses debe contener al menos una partición explícita.'
}
$Months = @($Months | ForEach-Object { ([string]$_).Trim() } | Where-Object { $_ } | Select-Object -Unique)
foreach ($monthPath in $Months) {
    if ($monthPath -notmatch '^[0-9]{4}/(0[1-9]|1[0-2])$') {
        throw "Mes inválido '$monthPath'. Usa AAAA/MM, por ejemplo 2026/12."
    }
}

# Use a separate administrative app-only identity with Sites.FullControl.All.
# Never add this permission to the Wix integration app, which must remain Sites.Selected: write.
Connect-MgGraph -TenantId $TenantId -ClientId $AdminAppId -CertificateThumbprint $CertificateThumbprint -NoWelcome
$context = Get-MgContext
if ($AdminAppId -ieq $ApplicationClientId) {
    throw 'La identidad administrativa debe ser distinta de la aplicación Wix de integración.'
}
if (-not $context -or $context.TenantId -cne $TenantId -or
    $context.ClientId -cne $AdminAppId -or $context.AuthType -cne 'AppOnly') {
    throw 'La sesión Graph no corresponde a la aplicación administrativa app-only esperada. No se ha escrito nada.'
}

$siteDrives = Invoke-MgGraphRequest -Method GET -Uri "$BaseUri/sites/$SiteId/drives?%24select=id,name,webUrl"
$siteDrive = @($siteDrives.value) | Where-Object {
    $_.id -ceq $DriveId -and $_.name -ceq $LibraryName
} | Select-Object -First 1
if (-not $siteDrive) {
    throw 'El DriveId no corresponde a MarianMadrid_RegistroFiscal dentro del sitio canónico. No se ha escrito nada.'
}
$driveUri = "$BaseUri/drives/$([uri]::EscapeDataString($DriveId))"
$drive = Invoke-MgGraphRequest -Method GET -Uri "$driveUri?%24select=id,name,driveType,webUrl"
if ($drive.id -cne $DriveId -or $drive.name -cne $LibraryName) {
    throw 'La biblioteca verificada no coincide con MarianMadrid_RegistroFiscal. No se ha escrito nada.'
}
$root = Invoke-MgGraphRequest -Method GET -Uri "$driveUri/root?%24select=id"
if (-not $root.id) { throw 'No se pudo verificar la raíz de la biblioteca.' }

# The app-only grant is checked before either verification or provisioning.
$permissions = Invoke-MgGraphRequest -Method GET -Uri "$BaseUri/sites/$SiteId/permissions?%24select=id,roles,grantedToIdentities,grantedToIdentitiesV2"
$matchingGrants = @($permissions.value | Where-Object {
    $identities = @($_.grantedToIdentitiesV2) + @($_.grantedToIdentities)
    @($identities | Where-Object {
        $_.application.id -and $_.application.id -ieq $ApplicationClientId
    }).Count -gt 0
})
if ($matchingGrants.Count -ne 1) {
    throw "Se esperaba exactamente un grant Sites.Selected para la aplicación Wix; encontrados: $($matchingGrants.Count). No se ha escrito nada."
}
$grantRoles = @($matchingGrants[0].roles | ForEach-Object { [string]$_ })
if ($grantRoles.Count -ne 1 -or $grantRoles[0] -cne 'write') {
    throw 'El grant de la aplicación Wix debe contener exclusivamente el rol write. No se ha escrito nada.'
}

function Get-ChildFolder {
    param(
        [Parameter(Mandatory)][string]$ParentId,
        [Parameter(Mandatory)][string]$Name
    )
    $uri = "$driveUri/items/$([uri]::EscapeDataString($ParentId))/children?%24select=id,name,folder,parentReference,webUrl"
    while ($uri) {
        $page = Invoke-MgGraphRequest -Method GET -Uri $uri
        $match = @($page.value) | Where-Object { $_.name -ceq $Name } | Select-Object -First 1
        if ($match) {
            if (-not $match.folder -or -not $match.id) {
                throw "El elemento '$Name' existe pero no es una carpeta."
            }
            return $match
        }
        $uri = [string]$page.'@odata.nextLink'
    }
    return $null
}

function Ensure-ChildFolder {
    param(
        [Parameter(Mandatory)][string]$ParentId,
        [Parameter(Mandatory)][string]$Name
    )
    $existing = Get-ChildFolder -ParentId $ParentId -Name $Name
    if ($existing) { return $existing }

    # Rename only unambiguous legacy names in the synthetic RAW subtree.
    # This is a metadata PATCH of the same DriveItem; it never deletes or moves
    # descendants. If both names exist, stop for manual reconciliation.
    $legacyAliases = @{
        '03_Pagos_Transacciones' = @('04_Pagos')
        '04_TPV' = @('03_TPV_Ventas')
        '06_Devoluciones_Reembolsos' = @('08_Devoluciones')
        '07_Facturas' = @('07_Facturas_AEAT')
    }
    if ($legacyAliases.ContainsKey($Name)) {
        $legacy = @($legacyAliases[$Name] | ForEach-Object {
            Get-ChildFolder -ParentId $ParentId -Name $_
        } | Where-Object { $_ })
        if ($legacy.Count -gt 1) {
            throw "Se detectaron varios alias para '$Name'. Reconciliación manual requerida."
        }
        if ($legacy.Count -eq 1) {
            if (-not $Create) { return $null }
            $legacyItem = $legacy[0]
            $body = @{ name = $Name } | ConvertTo-Json -Depth 3
            $renamed = Invoke-MgGraphRequest -Method PATCH -Uri "$driveUri/items/$([uri]::EscapeDataString([string]$legacyItem.id))" -ContentType 'application/json' -Body $body
            $verifiedRename = Invoke-MgGraphRequest -Method GET -Uri "$driveUri/items/$([uri]::EscapeDataString([string]$legacyItem.id))?%24select=id,name,folder,parentReference,webUrl"
            if ($verifiedRename.id -cne $legacyItem.id -or $verifiedRename.name -cne $Name -or
                $verifiedRename.parentReference.id -cne $ParentId -or -not $verifiedRename.folder) {
                throw "No se pudo verificar el renombrado no destructivo '$($legacyItem.name)' a '$Name'."
            }
            return $verifiedRename
        }
    }

    $body = @{
        name = $Name
        folder = @{}
        '@microsoft.graph.conflictBehavior' = 'fail'
    } | ConvertTo-Json -Depth 5
    try {
        $created = Invoke-MgGraphRequest -Method POST -Uri "$driveUri/items/$([uri]::EscapeDataString($ParentId))/children" -ContentType 'application/json' -Body $body
    }
    catch {
        # Accept a concurrent creator only after an exact parent/name read-back.
        $created = Get-ChildFolder -ParentId $ParentId -Name $Name
        if (-not $created) { throw }
    }
    $verified = Invoke-MgGraphRequest -Method GET -Uri "$driveUri/items/$([uri]::EscapeDataString([string]$created.id))?%24select=id,name,folder,parentReference,webUrl"
    if ($verified.id -cne $created.id -or $verified.name -cne $Name -or -not $verified.folder -or
        $verified.parentReference.id -cne $ParentId -or $verified.parentReference.driveId -cne $DriveId) {
        throw "La carpeta '$Name' no coincide con el elemento, padre o drive canónico esperado."
    }
    return $verified
}

function Resolve-QaPath {
    param(
        [Parameter(Mandatory)][string]$RelativePath,
        [switch]$Create
    )
    $parts = @($RelativePath.Split('/'))
    $rootName = $parts[0]
    if ($AuthorizedRoots -notcontains $rootName) {
        throw "Raíz RAW no autorizada: '$rootName'."
    }
    $rootFolder = Get-ChildFolder -ParentId ([string]$root.id) -Name $rootName
    if (-not $rootFolder) {
        throw "La raíz autorizada '$rootName' no existe. No se crea ninguna raíz de negocio."
    }

    $parentId = [string]$rootFolder.id
    $segments = @($QaFolderName) + @($parts | Select-Object -Skip 1)
    $current = $null
    foreach ($segment in $segments) {
        $current = if ($Create) {
            Ensure-ChildFolder -ParentId $parentId -Name $segment
        } else {
            Get-ChildFolder -ParentId $parentId -Name $segment
        }
        if (-not $current) {
            return [pscustomobject]@{
                Path = "$rootName/$QaFolderName/" + (($parts | Select-Object -Skip 1) -join '/')
                Status = 'MISSING'
                ItemId = $null
                WebUrl = $null
            }
        }
        $parentId = [string]$current.id
    }
    return [pscustomobject]@{
        Path = "$rootName/$QaFolderName/" + (($parts | Select-Object -Skip 1) -join '/')
        Status = 'VERIFIED'
        ItemId = $current.id
        WebUrl = $current.webUrl
    }
}

# Canonicalize known legacy labels only below the approved QA RAW operational root.
# VerifyOnly reports aliases as missing canonical paths; Apply renames the same
# SharePoint DriveItem after confirming the canonical target does not exist.
$create = -not $VerifyOnly
$operationalRawRoot = Resolve-QaPath -RelativePath '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw' -Create:$create
$legacyAliases = @(
    [pscustomobject]@{ Canonical = '03_Pagos_Transacciones'; Legacy = '04_Pagos' },
    [pscustomobject]@{ Canonical = '04_TPV'; Legacy = '03_TPV_Ventas' },
    [pscustomobject]@{ Canonical = '06_Devoluciones_Reembolsos'; Legacy = '08_Devoluciones' },
    [pscustomobject]@{ Canonical = '07_Facturas'; Legacy = '07_Facturas_AEAT' }
)
$legacyResults = foreach ($alias in $legacyAliases) {
    $canonical = Get-ChildFolder -ParentId ([string]$operationalRawRoot.ItemId) -Name $alias.Canonical
    $legacy = Get-ChildFolder -ParentId ([string]$operationalRawRoot.ItemId) -Name $alias.Legacy
    if ($canonical -and $legacy) {
        throw "Colisión: existen '$($alias.Canonical)' y su alias '$($alias.Legacy)'. No se sobrescribe ni elimina ninguno."
    }
    if ($legacy -and -not $canonical -and $create) {
        $body = @{ name = $alias.Canonical } | ConvertTo-Json -Depth 3
        $null = Invoke-MgGraphRequest -Method PATCH -Uri "$driveUri/items/$([uri]::EscapeDataString([string]$legacy.id))" -ContentType 'application/json' -Body $body
        $readBack = Invoke-MgGraphRequest -Method GET -Uri "$driveUri/items/$([uri]::EscapeDataString([string]$legacy.id))?%24select=id,name,folder,parentReference"
        if ($readBack.name -cne $alias.Canonical -or $readBack.parentReference.id -cne $operationalRawRoot.ItemId -or -not $readBack.folder) {
            throw "Read-back fallido al renombrar '$($alias.Legacy)' a '$($alias.Canonical)'."
        }
        [pscustomobject]@{ Legacy = $alias.Legacy; Canonical = $alias.Canonical; Status = 'RENAMED' }
    } elseif ($legacy -and -not $canonical) {
        [pscustomobject]@{ Legacy = $alias.Legacy; Canonical = $alias.Canonical; Status = 'LEGACY_NAME_MISMATCH' }
    } else {
        [pscustomobject]@{ Legacy = $alias.Legacy; Canonical = $alias.Canonical; Status = 'CANONICAL' }
    }
}

# SSOT: src/backend/exports/rawSharePointRouting.js.
# The eight 08-root terminal folders are listed in $RawDomains; inventory and
# labor are provisioned in their isolated 06/07 roots. QA inserts _QA_SINTETICO
# immediately after each functional root. 05 is derived-only and never RAW.
$paths = [System.Collections.Generic.List[string]]::new()
foreach ($monthPath in $Months) {
    $parts = $monthPath.Split('/')
    $year = $parts[0]
    $month = $parts[1]
    $paths.Add("06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/$year/$month")
    $paths.Add("07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/$year/Registros_Horarios_Mensuales/$month")
    foreach ($domain in $RawDomains) {
        $paths.Add("08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/$domain/$year/$month")
    }
}

$create = -not $VerifyOnly
# Validate all eight existing functional roots without ever creating a root.
$rootResults = foreach ($rootName in $FunctionalRoots) {
    $folder = Get-ChildFolder -ParentId ([string]$root.id) -Name $rootName
    [pscustomobject]@{
        Name = $rootName
        Status = if ($folder) { 'VERIFIED' } else { 'MISSING' }
    }
}
$missingRoots = @($rootResults | Where-Object { $_.Status -ne 'VERIFIED' })
$results = foreach ($path in $paths) {
    Resolve-QaPath -RelativePath $path -Create:$create
}
$missing = @($results | Where-Object { $_.Status -ne 'VERIFIED' })
$output = [pscustomobject]@{
    Mode = if ($VerifyOnly) { 'VERIFY_ONLY_READ_ONLY' } else { 'CREATE_OR_VERIFY_QA_TREE' }
    Site = 'MarianMadridCumplimiento'
    Library = $LibraryName
    SitesSelectedWriteGrant = $true
    GrantRoles = $grantRoles
    Months = $Months
    ExpectedRootCount = $FunctionalRoots.Count
    VerifiedRootCount = @($rootResults | Where-Object { $_.Status -eq 'VERIFIED' }).Count
    MissingRootCount = $missingRoots.Count
    Roots = @($rootResults)
    ExpectedPathCount = $paths.Count
    VerifiedPathCount = @($results | Where-Object { $_.Status -eq 'VERIFIED' }).Count
    MissingPathCount = $missing.Count
    Success = ($missingRoots.Count -eq 0 -and $missing.Count -eq 0)
    GeneratedAtUtc = [DateTime]::UtcNow.ToString('o')
    LegacyAliases = @($legacyResults)
    Paths = @($results | ForEach-Object {
        [pscustomobject]@{
            Path = $_.Path
            Status = $_.Status
        }
    })
}
$json = $output | ConvertTo-Json -Depth 6
if ($ReportPath) {
    $reportDirectory = Split-Path -Parent $ReportPath
    if ($reportDirectory) { New-Item -ItemType Directory -Path $reportDirectory -Force | Out-Null }
    [System.IO.File]::WriteAllText($ReportPath, $json + [Environment]::NewLine, [System.Text.UTF8Encoding]::new($false))
}
Write-Output $json
if ($missingRoots.Count -gt 0 -or $missing.Count -gt 0 -or @($legacyResults | Where-Object { $_.Status -eq 'LEGACY_NAME_MISMATCH' }).Count -gt 0) {
    throw 'Faltan raíces funcionales o rutas RAW QA. Revisa el informe; no se han creado raíces de negocio ni modificado ACL.'
}
Write-Host 'OK: ocho raíces funcionales y diez rutas RAW QA canónicas verificadas. Los alias QA permitidos se han renombrado sin eliminar contenido; no se han modificado ACL.' -ForegroundColor Green
