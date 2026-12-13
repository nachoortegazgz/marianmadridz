$ErrorActionPreference = 'Stop'
$script:ProvisionerPath = Join-Path $PSScriptRoot '../../scripts/m365/Provision-MarianaMadridFiscalFolders.ps1'
$script:CanonicalDriveId = 'b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'
$global:MMProvisionerTestStore = @{}
$global:MMProvisionerPostCount = 0

function Assert-Equal {
    param($Actual, $Expected, [string]$Message)
    if ($Actual -ne $Expected) { throw "ASSERT_FAILED:$Message expected=[$Expected] actual=[$Actual]" }
}
function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) { throw "ASSERT_FAILED:$Message" }
}

function Connect-MgGraph {
    param($TenantId, $Scopes, [switch]$NoWelcome)
}
function Get-MgContext {
    [pscustomobject]@{
        TenantId = 'f1524d4e-8509-4e25-b280-dc69d338c1f5'
        Account = 'marian@marianmadrid.onmicrosoft.com'
    }
}
function Invoke-MgGraphRequest {
    param($Method, $Uri, $ContentType, $Body)
    if ($Method -eq 'GET' -and $Uri -match '/sites/.+/drives\?') {
        return @{ value = @(@{ id='b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'; name='MarianMadrid_RegistroFiscal' }) }
    }
    if ($Method -eq 'GET' -and $Uri -match '/root/children\?') {
        return @{ value = @($global:MMProvisionerTestStore.Values) }
    }
    if ($Method -eq 'GET' -and $Uri -match '/items/([^?]+)\?') {
        $id = [uri]::UnescapeDataString($Matches[1])
        $found = @($global:MMProvisionerTestStore.Values) | Where-Object { $_.id -eq $id } | Select-Object -First 1
        if (-not $found) { throw "UNKNOWN_ITEM:$id" }
        return $found
    }
    if ($Method -eq 'GET' -and $Uri -match '/drives/[^?]+\?') {
        return @{ id='b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'; name='MarianMadrid_RegistroFiscal' }
    }
    if ($Method -eq 'POST' -and $Uri -match '/root/children$') {
        $global:MMProvisionerPostCount++
        $request = $Body | ConvertFrom-Json
        if (@($global:MMProvisionerTestStore.Keys) -contains [string]$request.name) { throw "DUPLICATE_CREATE:$($request.name)" }
        $item = @{ id="id-$($request.name)"; name=[string]$request.name; folder=@{childCount=0}; webUrl="https://example.test/$($request.name)" }
        $global:MMProvisionerTestStore[[string]$request.name] = $item
        return $item
    }
    throw "UNEXPECTED_GRAPH_CALL:$Method $Uri"
}

# Existing historical content is a sentinel: the provisioner must not touch it.
$global:MMProvisionerTestStore = @{
    '2025_HISTORICAL' = @{ id='historic-1'; name='2025_HISTORICAL'; folder=@{childCount=0}; webUrl='https://example.test/historical' }
}
$global:MMProvisionerPostCount = 0
try {
    & $script:ProvisionerPath -Execute -Confirm:$false | Out-Null
} catch {
    Write-Output ("PROVISIONER_STACKTRACE=" + $_.ScriptStackTrace)
    Write-Output ("PROVISIONER_POSITION=" + $_.InvocationInfo.PositionMessage)
    throw
}
Assert-Equal $global:MMProvisionerPostCount 8 'first run creates exactly eight missing roots'
$firstNames = @($global:MMProvisionerTestStore.Keys)
& $script:ProvisionerPath -Execute -Confirm:$false | Out-Null
Assert-Equal $global:MMProvisionerPostCount 8 'second run creates zero duplicates'
Assert-Equal $global:MMProvisionerTestStore.Count 9 'eight canonical roots plus untouched historical sentinel'
Assert-Equal $global:MMProvisionerTestStore['2025_HISTORICAL'].id 'historic-1' 'historical item id unchanged'
Assert-Equal $global:MMProvisionerTestStore['2025_HISTORICAL'].name '2025_HISTORICAL' 'historical item name unchanged'
foreach ($name in $firstNames) {
    Assert-True (@($global:MMProvisionerTestStore.Keys) -contains $name) "existing item retained: $name"
}

# WhatIf must not issue POST, rename, delete, or mutate the historical sentinel.
$global:MMProvisionerTestStore = @{
    '2025_HISTORICAL' = @{ id='historic-1'; name='2025_HISTORICAL'; folder=@{childCount=0}; webUrl='https://example.test/historical' }
}
$global:MMProvisionerPostCount = 0
& $script:ProvisionerPath -Execute -WhatIf | Out-Null
Assert-Equal $global:MMProvisionerPostCount 0 'WhatIf performs no POST'
Assert-Equal $global:MMProvisionerTestStore.Count 1 'WhatIf leaves store unchanged'
Assert-Equal $global:MMProvisionerTestStore['2025_HISTORICAL'].id 'historic-1' 'WhatIf leaves historical item unchanged'

Write-Output 'PASS: idempotence (two executions), no duplicate creates, no historical rename/delete, WhatIf no-write.'
