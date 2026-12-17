#requires -Version 7.0
#requires -Modules PnP.PowerShell
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$ClientId,
    [string]$Tenant = 'marianmadrid.onmicrosoft.com',
    [string]$SiteUrl = 'https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento',
    [string]$LibraryName = 'Documentos',
    [string]$ConfirmTarget,
    [switch]$Apply,
    [switch]$ConfirmNoFlowDependencies,
    [switch]$ConfirmNoAppOrLookupDependencies,
    [switch]$ConfirmNoRetentionHold
)

$ErrorActionPreference = 'Stop'
$CanonicalSiteUrl = 'https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento'
$CanonicalLibraryName = 'MarianMadrid_RegistroFiscal'
$ExpectedTarget = 'MarianMadridCumplimiento/Documentos'

if ($ClientId -notmatch '^[0-9a-fA-F-]{36}$') { throw 'ClientId debe ser un GUID.' }
if ($SiteUrl.TrimEnd('/') -ne $CanonicalSiteUrl) { throw 'Solo se permite el sitio canónico MarianMadridCumplimiento.' }
if ($LibraryName -ne 'Documentos' -or $LibraryName -eq $CanonicalLibraryName) {
    throw 'Solo se permite retirar la biblioteca obsoleta Documentos; la biblioteca canónica está protegida.'
}
if ($ConfirmTarget -ne $ExpectedTarget) {
    throw "ConfirmTarget debe ser exactamente '$ExpectedTarget'."
}
if ($Apply -and -not $ConfirmNoFlowDependencies) {
    throw 'Antes de aplicar, confirme que ningún flow/app depende de Documentos con -ConfirmNoFlowDependencies.'
}
if ($Apply -and -not $ConfirmNoAppOrLookupDependencies) {
    throw 'Antes de aplicar, confirme que no hay apps, lookups ni integraciones dependientes con -ConfirmNoAppOrLookupDependencies.'
}
if ($Apply -and -not $ConfirmNoRetentionHold) {
    throw 'Antes de aplicar, confirme que no hay retención/hold legal con -ConfirmNoRetentionHold.'
}

Connect-PnPOnline -Url $SiteUrl -Tenant $Tenant -ClientId $ClientId -Interactive
$connection = Get-PnPConnection
$library = Get-PnPList -Identity $LibraryName -Includes RootFolder,ItemCount,BaseTemplate,Hidden -Connection $connection
if (-not $library) { throw 'La biblioteca Documentos no existe; no hay nada que retirar.' }
if ([int]$library.BaseTemplate -ne 101) { throw 'El destino no es una biblioteca documental estándar.' }
if ($library.Hidden) { throw 'La biblioteca está oculta; se requiere revisión manual.' }
if (-not $library.RootFolder.ServerRelativeUrl) { throw 'No se pudo verificar la ruta física de la biblioteca.' }

# Full preflight: the library must be empty by both metadata count and item enumeration.
$items = @(Get-PnPListItem -List $LibraryName -PageSize 2000 -Fields 'ID','FileLeafRef','FileRef','FSObjType' -Connection $connection)
$itemCount = [int]$library.ItemCount
if ($itemCount -ne 0 -or $items.Count -ne 0) {
    $sample = @($items | Select-Object -First 10 | ForEach-Object { $_.FieldValues.FileRef })
    throw "Documentos no está vacía (ItemCount=$itemCount; enumerated=$($items.Count)). No se borra contenido. Muestra: $($sample -join ', ')"
}

$plan = [pscustomobject]@{
    Site = $SiteUrl
    Library = $LibraryName
    CanonicalLibraryProtected = $CanonicalLibraryName
    RootFolder = $library.RootFolder.ServerRelativeUrl
    ItemCount = $itemCount
    EnumeratedItems = $items.Count
    Action = if ($Apply) { 'RECYCLE_EMPTY_LIBRARY' } else { 'PLAN_ONLY' }
    RecycleBin = $true
    FlowDependenciesConfirmed = [bool]$ConfirmNoFlowDependencies
    AppOrLookupDependenciesConfirmed = [bool]$ConfirmNoAppOrLookupDependencies
    RetentionHoldConfirmed = [bool]$ConfirmNoRetentionHold
}

if ($Apply) {
    # Recycle, never permanently delete. No list items are deleted individually.
    Remove-PnPList -Identity $LibraryName -Recycle -Force -Connection $connection
    $remaining = Get-PnPList -Identity $LibraryName -ErrorAction SilentlyContinue -Connection $connection
    if ($remaining) { throw 'Read-back fallido: Documentos sigue presente después de Remove-PnPList -Recycle.' }
    $plan.Action = 'RECYCLED_AND_VERIFIED'
}

$plan | ConvertTo-Json -Depth 5
