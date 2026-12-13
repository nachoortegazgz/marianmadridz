BeforeAll {
    $script:ProvisionerPath = Join-Path $PSScriptRoot '../../scripts/m365/Provision-MarianaMadridFiscalFolders.ps1'
    $script:ExpectedDriveId = 'b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'
    $script:FolderStore = @{}
    $script:PostCount = 0

    function Connect-MgGraph { param($TenantId, $Scopes, [switch]$NoWelcome) }
    function Get-MgContext { [pscustomobject]@{ TenantId='f1524d4e-8509-4e25-b280-dc69d338c1f5'; Account='marian@marianmadrid.onmicrosoft.com' } }
    function Invoke-MgGraphRequest { param($Method, $Uri, $ContentType, $Body) }

    Mock Connect-MgGraph {}
    Mock Get-MgContext {
        [pscustomobject]@{
            TenantId = 'f1524d4e-8509-4e25-b280-dc69d338c1f5'
            Account = 'marian@marianmadrid.onmicrosoft.com'
        }
    }
    Mock Invoke-MgGraphRequest {
        param($Method, $Uri, $ContentType, $Body)
        if ($Method -eq 'GET' -and $Uri -match '/sites/.+/drives\?') {
            return @{ value = @(@{ id='b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'; name='MarianMadrid_RegistroFiscal' }) }
        }
        if ($Method -eq 'GET' -and $Uri -match '/root/children\?') {
            return @{ value = @($script:FolderStore.Values) }
        }
        if ($Method -eq 'GET' -and $Uri -match '/drives/[^?]+\?') {
            return @{ id='b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'; name='MarianMadrid_RegistroFiscal' }
        }
        if ($Method -eq 'POST' -and $Uri -match '/root/children$') {
            $script:PostCount++
            $request = $Body | ConvertFrom-Json
            if ($script:FolderStore.ContainsKey([string]$request.name)) {
                throw "DUPLICATE_CREATE:$($request.name)"
            }
            $item = @{ id="id-$($request.name)"; name=[string]$request.name; folder=@{childCount=0}; webUrl="https://example.test/$($request.name)" }
            $script:FolderStore[[string]$request.name] = $item
            return $item
        }
        if ($Method -eq 'GET' -and $Uri -match '/items/([^?]+)\?') {
            $id = [uri]::UnescapeDataString($Matches[1])
            $found = @($script:FolderStore.Values) | Where-Object { $_.id -eq $id } | Select-Object -First 1
            if (-not $found) { throw "UNKNOWN_ITEM:$id" }
            return $found
        }
        throw "UNEXPECTED_GRAPH_CALL:$Method $Uri"
    }
}

Describe 'Provision-MarianaMadridFiscalFolders safety and idempotence' {
    BeforeEach {
        $script:FolderStore = @{
            '2025_HISTORICAL' = @{ id='historic-1'; name='2025_HISTORICAL'; folder=@{childCount=0}; webUrl='https://example.test/historical' }
        }
        $script:PostCount = 0
    }

    It 'creates only the eight missing roots and is idempotent on a second execution' {
        & $script:ProvisionerPath -Execute -Confirm:$false | Out-Null
        $firstCount = $script:PostCount
        $firstStore = $script:FolderStore.Clone()

        & $script:ProvisionerPath -Execute -Confirm:$false | Out-Null
        $secondCount = $script:PostCount

        $firstCount | Should -Be 8
        $secondCount | Should -Be 8
        $script:FolderStore.Count | Should -Be 9
        $script:FolderStore['2025_HISTORICAL'].id | Should -Be 'historic-1'
        $script:FolderStore['2025_HISTORICAL'].name | Should -Be '2025_HISTORICAL'
        foreach ($name in $firstStore.Keys) {
            $script:FolderStore.ContainsKey($name) | Should -BeTrue
        }
    }

    It 'supports WhatIf without creating, renaming or deleting anything' {
        $before = $script:FolderStore.Clone()
        & $script:ProvisionerPath -Execute -WhatIf | Out-Null

        $script:PostCount | Should -Be 0
        $script:FolderStore.Count | Should -Be $before.Count
        $script:FolderStore['2025_HISTORICAL'].id | Should -Be 'historic-1'
    }
}
