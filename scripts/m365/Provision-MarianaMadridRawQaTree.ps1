#requires -Version 7.0
#requires -Modules Microsoft.Graph.Authentication
[CmdletBinding()]
param(
    [switch]$VerifyOnly,
    [string]$ApplicationClientId = ""
)

$ErrorActionPreference = 'Stop'
$TenantId = 'f1524d4e-8509-4e25-b280-dc69d338c1f5'
$SiteId = 'marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba'
$ExpectedAccount = 'marian@marianmadrid.onmicrosoft.com'
$DriveId = 'b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'
$LibraryName = 'MarianMadrid_RegistroFiscal'
$QaFolderName = '_QA_SINTETICO'
$BaseUri = 'https://graph.microsoft.com/v1.0'
$AuthorizedRoots = @(
    '05_Paquetes_Gestoria_Trimestral',
    '06_Inventario_y_Stock',
    '07_Laboral_RD8_2019',
    '08_Auditoria_y_Trazabilidad'
)

# The script only creates the QA marker folders below the four authorized
# roots. It never creates business files, moves history, or changes ACLs.
Connect-MgGraph -TenantId $TenantId -Scopes 'Sites.FullControl.All' -NoWelcome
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
    throw 'El DriveId no corresponde a MarianMadrid_RegistroFiscal dentro del sitio canónico.'
}

$driveUri = "$BaseUri/drives/$([uri]::EscapeDataString($DriveId))"
$drive = Invoke-MgGraphRequest -Method GET -Uri "$driveUri?%24select=id,name,driveType,webUrl"
if ($drive.id -cne $DriveId -or $drive.name -cne $LibraryName) {
    throw 'La biblioteca verificada no coincide con MarianMadrid_RegistroFiscal.'
}
$root = Invoke-MgGraphRequest -Method GET -Uri "$driveUri/root?%24select=id"
if (-not $root.id) { throw 'No se pudo verificar la raíz de la biblioteca.' }

function Get-ChildFolder {
    param(
        [Parameter(Mandatory)][string]$ParentId,
        [Parameter(Mandatory)][string]$Name
    )
    $uri = "$driveUri/items/$([uri]::EscapeDataString($ParentId))/children?%24select=id,name,folder,webUrl,parentReference"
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

    $body = @{
        name = $Name
        folder = @{}
        '@microsoft.graph.conflictBehavior' = 'fail'
    } | ConvertTo-Json -Depth 5
    try {
        $created = Invoke-MgGraphRequest -Method POST -Uri "$driveUri/items/$([uri]::EscapeDataString($ParentId))/children" -ContentType 'application/json' -Body $body
    }
    catch {
        # A concurrent creator is accepted only after an exact parent/name read-back.
        $created = Get-ChildFolder -ParentId $ParentId -Name $Name
        if (-not $created) { throw }
    }
    $verified = Invoke-MgGraphRequest -Method GET -Uri "$driveUri/items/$([uri]::EscapeDataString([string]$created.id))?%24select=id,name,folder,parentReference,webUrl"
    if ($verified.id -cne $created.id -or $verified.name -cne $Name -or -not $verified.folder) {
        throw "No se pudo verificar la carpeta '$Name' después de crearla."
    }
    if ($verified.parentReference.driveId -and $verified.parentReference.driveId -cne $DriveId) {
        throw "La carpeta '$Name' pertenece a un drive distinto del canónico."
    }
    return $verified
}

if ($VerifyOnly) {
    if ($ApplicationClientId -notmatch '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$') {
        throw 'En VerifyOnly se requiere -ApplicationClientId con el ClientId GUID exacto de la aplicación.'
    }

    # GET only. A delegated scope is not accepted as proof of the app-only grant.
    $permissions = Invoke-MgGraphRequest -Method GET -Uri "$BaseUri/sites/$([uri]::EscapeDataString($SiteId))/permissions?%24select=id,roles,grantedToIdentities,grantedToIdentitiesV2"
    $appGrant = @($permissions.value) | Where-Object {
        $identities = @($_.grantedToIdentitiesV2) + @($_.grantedToIdentities)
        @($identities | Where-Object {
            $_.application.id -and $_.application.id -ieq $ApplicationClientId
        }).Count -gt 0
    } | Select-Object -First 1
    $roles = @($appGrant.roles | ForEach-Object { [string]$_ })
    if (-not $appGrant -or -not ($roles -contains 'write' -or $roles -contains 'owner')) {
        throw 'No se ha demostrado un grant Sites.Selected efectivo de escritura para el ClientId indicado.'
    }

    $results = foreach ($rootName in $AuthorizedRoots) {
        $rootFolder = Get-ChildFolder -ParentId ([string]$root.id) -Name $rootName
        if (-not $rootFolder) {
            [pscustomobject]@{ Root = $rootName; QaFolder = $false; Status = 'ROOT_MISSING' }
            continue
        }
        $qaFolder = Get-ChildFolder -ParentId ([string]$rootFolder.id) -Name $QaFolderName
        [pscustomobject]@{
            Root = $rootName
            QaFolder = [bool]$qaFolder
            Status = if ($qaFolder) { 'VERIFIED' } else { 'QA_SUBTREE_MISSING' }
        }
    }
    $missing = @($results | Where-Object { -not $_.QaFolder })
    [pscustomobject]@{
        Mode = 'VERIFY_ONLY_READ_ONLY'
        SiteId = $SiteId
        DriveId = $DriveId
        Library = $LibraryName
        ApplicationClientId = $ApplicationClientId
        SitesSelectedWriteGrant = $true
        Roots = $results
        Success = ($missing.Count -eq 0)
    } | ConvertTo-Json -Depth 6
    if ($missing.Count -gt 0) { throw 'VerifyOnly: faltan subárboles _QA_SINTETICO; no se ha escrito nada.' }
    return
}

$created = foreach ($rootName in $AuthorizedRoots) {
    $rootFolder = Get-ChildFolder -ParentId ([string]$root.id) -Name $rootName
    if (-not $rootFolder) {
        throw "La raíz autorizada '$rootName' no existe. No se crea ninguna raíz de negocio."
    }
    $qaFolder = Ensure-ChildFolder -ParentId ([string]$rootFolder.id) -Name $QaFolderName
    [pscustomobject]@{
        Root = $rootName
        QaFolderId = $qaFolder.id
        WebUrl = $qaFolder.webUrl
    }
}
$created | ConvertTo-Json -Depth 5
Write-Host 'OK: subcarpetas _QA_SINTETICO verificadas bajo las cuatro raíces autorizadas. No se han creado archivos de negocio ni modificado ACL.' -ForegroundColor Green
