#requires -Version 5.1
#requires -Modules Microsoft.Graph.Authentication
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'High')]
param(
    [Parameter(Mandatory = $true)][string]$TenantId,
    [Parameter(Mandatory = $true)][string]$DriveId,
    [Parameter(Mandatory = $true)][string]$ItemId,
    [Parameter(Mandatory = $true)][string]$ExpectedETag,
    [string]$ExpectedFileName = 'MM-GRAPH-CANARY-20261228-01.json',
    [string]$ExpectedCanaryId = 'MM-GRAPH-CANARY-20261228-01',
    [string]$ExpectedParentPath = '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12',
    [Parameter(Mandatory = $true)][string]$ExpectedAccount,
    [string[]]$GraphScopes = @('Files.ReadWrite')
)
# Microsoft Graph DriveItem upload and delete use delegated Files.ReadWrite as their documented least-privileged permission.
$ErrorActionPreference = 'Stop'
$GraphRoot = 'https://graph.microsoft.com/v1.0'
if ([string]::IsNullOrWhiteSpace($DriveId) -or [string]::IsNullOrWhiteSpace($ItemId)) {
    throw 'Exact DriveId and ItemId are required.'
}
if ($GraphScopes.Count -ne 1 -or $GraphScopes[0] -ne 'Files.ReadWrite') {
    throw 'Only the delegated Files.ReadWrite scope documented for DriveItem deletion is permitted.'
}
$tempReadback = $null
$connected = $false
try {
    Connect-MgGraph -TenantId $TenantId -Scopes $GraphScopes -NoWelcome | Out-Null
    $connected = $true
    $tempReadback = [System.IO.Path]::GetTempFileName()
    $context = Get-MgContext
    if (-not $context -or $context.TenantId -ne $TenantId -or $context.Account -ne $ExpectedAccount -or $context.Scopes -notcontains 'Files.ReadWrite') {
        throw 'Microsoft Graph tenant/account did not match the explicitly expected identity.'
    }

    $itemUri = "$GraphRoot/drives/$DriveId/items/$ItemId"
    $item = Invoke-MgGraphRequest -Method GET -Uri $itemUri -OutputType PSObject
    if ($item.id -cne $ItemId -or $item.name -cne $ExpectedFileName -or -not $item.file -or $item.eTag -cne $ExpectedETag) {
        throw 'Exact item ID is not the expected canary file. Nothing was deleted.'
    }
    $expectedParentSuffix = '/root:/' + $ExpectedParentPath
    if (-not ([string]$item.parentReference.path).EndsWith($expectedParentSuffix, [System.StringComparison]::Ordinal)) {
        throw 'Canary parent path did not match the approved QA folder. Nothing was deleted.'
    }
    if (-not $item.'@microsoft.graph.downloadUrl' -or [string]::IsNullOrWhiteSpace($ExpectedETag)) {
        throw 'Graph did not return the exact canary download URL and eTag.'
    }

    Invoke-WebRequest -Uri $item.'@microsoft.graph.downloadUrl' -OutFile $tempReadback -UseBasicParsing | Out-Null
    $payload = Get-Content -LiteralPath $tempReadback -Raw | ConvertFrom-Json
    if ($payload.schema -cne 'MM_SHAREPOINT_CANARY_V1' -or
        $payload.marker -cne 'PRUEBA' -or
        $payload.canaryId -cne $ExpectedCanaryId) {
        throw 'Canary content marker did not match the approved synthetic item. Nothing was deleted.'
    }

    if ($PSCmdlet.ShouldProcess("$DriveId/$ItemId ($ExpectedFileName)", 'Delete exact verified synthetic canary')) {
        Invoke-MgGraphRequest -Method DELETE -Uri $itemUri -Headers @{ 'If-Match' = $ExpectedETag } | Out-Null
        $deleted = $false
        try {
            $remaining = Invoke-MgGraphRequest -Method GET -Uri $itemUri -OutputType PSObject
            if ($remaining.id) { throw 'Exact canary item still exists after DELETE.' }
        }
        catch {
            $message = [string]$_.Exception.Message
            if ($message -match '404|itemNotFound|not found') { $deleted = $true }
            else { throw }
        }
        if (-not $deleted) { throw 'Graph did not confirm exact canary deletion.' }
        [pscustomobject]@{
            Status = 'SUCCESS'
            DriveId = $DriveId
            ItemId = $ItemId
            FileName = $ExpectedFileName
            ParentPath = $ExpectedParentPath
            CanaryDeleted = $true
            ContentValidated = $true
        } | ConvertTo-Json -Compress
    }
}
finally {
    if ($null -ne $tempReadback -and (Test-Path -LiteralPath $tempReadback)) {
        Remove-Item -LiteralPath $tempReadback -Force
    }
    if ($connected) {
        try { Disconnect-MgGraph | Out-Null }
        catch { Write-Warning 'Microsoft Graph disconnect did not complete cleanly.' }
    }
}
