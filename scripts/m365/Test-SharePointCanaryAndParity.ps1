#requires -Version 5.1
#requires -Modules Microsoft.Graph.Authentication
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][ValidateSet('Audit', 'Apply')][string]$Mode,
    [Parameter(Mandatory = $true)][string]$TenantId,
    [Parameter(Mandatory = $true)][string]$DriveId,
    [string]$ParentPath = '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12',
    [Parameter(Mandatory = $true)][string]$ExpectedAccount,
    [string[]]$GraphScopes = @('Files.ReadWrite')
)
# Microsoft Graph DriveItem upload and delete use delegated Files.ReadWrite as their documented least-privileged permission.
$ErrorActionPreference = 'Stop'
$GraphRoot = 'https://graph.microsoft.com/v1.0'
if ([string]::IsNullOrWhiteSpace($DriveId)) { throw 'DriveId is required.' }
if ($GraphScopes.Count -ne 1 -or $GraphScopes[0] -ne 'Files.ReadWrite') {
    throw 'Only the delegated Files.ReadWrite scope is permitted for the SharePoint canary.'
}
$ExpectedPath = '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12'
if ($ParentPath -cne $ExpectedPath) { throw 'Canary path is outside the approved QA_Annotations/2026/12 folder.' }

$tempJson = $null
$tempReadback = $null
$canaryId = $null
$canaryETag = $null
$connected = $false
try {
    Connect-MgGraph -TenantId $TenantId -Scopes $GraphScopes -NoWelcome | Out-Null
    $connected = $true
    $context = Get-MgContext
    if (-not $context -or $context.TenantId -ne $TenantId -or $context.Account -ne $ExpectedAccount -or $context.Scopes -notcontains 'Files.ReadWrite') {
        throw 'Microsoft Graph tenant/account did not match the explicitly expected identity.'
    }
    $tempJson = [System.IO.Path]::GetTempFileName()
    $tempReadback = [System.IO.Path]::GetTempFileName()
    $parentPathEncoded = (($ParentPath -split '/') | ForEach-Object { [System.Uri]::EscapeDataString($_) }) -join '/'
    $parentUri = "$GraphRoot/drives/$DriveId/root:/$parentPathEncoded"
    $parent = Invoke-MgGraphRequest -Method GET -Uri $parentUri -OutputType PSObject
    if (-not $parent.id -or -not $parent.folder) { throw 'Approved canary parent folder was not found.' }
    if ($Mode -eq 'Audit') {
        [pscustomobject]@{ Mode = $Mode; Status = 'READY'; DriveId = $DriveId; ParentPath = $ParentPath; WritePerformed = $false } | ConvertTo-Json -Compress
        return
    }

    $uuid = [guid]::NewGuid().ToString()
    $fileName = "QA-CANARY-$uuid.json"
    $payload = [ordered]@{
        schema = 'MM_SHAREPOINT_CANARY_V1'
        marker = 'PRUEBA'
        canaryId = $uuid
        createdAtUtc = [DateTime]::UtcNow.ToString('o')
        purpose = 'Synthetic write/read-back SHA-256 parity test'
    }
    $json = $payload | ConvertTo-Json -Depth 5
    [System.IO.File]::WriteAllText($tempJson, $json, (New-Object System.Text.UTF8Encoding($false)))
    $expectedHash = (Get-FileHash -LiteralPath $tempJson -Algorithm SHA256).Hash.ToLowerInvariant()

    $sessionUri = "$GraphRoot/drives/$DriveId/items/$($parent.id):/$fileName" + ':/createUploadSession'
    $sessionBody = @{ item = @{ name = $fileName; '@microsoft.graph.conflictBehavior' = 'fail' } } | ConvertTo-Json -Depth 5 -Compress
    $uploadSession = Invoke-MgGraphRequest -Method POST -Uri $sessionUri -Body $sessionBody -ContentType 'application/json' -OutputType PSObject
    if (-not $uploadSession.uploadUrl) { throw 'Graph did not return an upload URL.' }

    $payloadBytes = (Get-Item -LiteralPath $tempJson).Length
    if ($payloadBytes -le 0) { throw 'Canary payload is empty.' }
    $contentRange = 'bytes 0-' + ($payloadBytes - 1) + '/' + $payloadBytes
    $uploadedItem = Invoke-RestMethod -Method PUT -Uri $uploadSession.uploadUrl -InFile $tempJson -ContentType 'application/octet-stream' -Headers @{ 'Content-Range' = $contentRange }
    if ($uploadedItem.id) { $canaryId = [string]$uploadedItem.id }
    if ($uploadedItem.eTag) { $canaryETag = [string]$uploadedItem.eTag }
    $itemPath = "$ParentPath/$fileName"
    $itemPathEncoded = (($itemPath -split '/') | ForEach-Object { [System.Uri]::EscapeDataString($_) }) -join '/'
    if (-not $canaryId) {
        $itemUri = "$GraphRoot/drives/$DriveId/root:/$itemPathEncoded"
        $itemByPath = Invoke-MgGraphRequest -Method GET -Uri $itemUri -OutputType PSObject
        if ($itemByPath.id) { $canaryId = [string]$itemByPath.id }
    }
    if (-not $canaryId) { throw 'Upload completed without a resolvable canary item ID; manual exact-path inspection is required.' }
    $item = Invoke-MgGraphRequest -Method GET -Uri "$GraphRoot/drives/$DriveId/items/$canaryId" -OutputType PSObject
    if ($item.id -cne $canaryId -or $item.name -cne $fileName -or -not $item.file -or
        $item.parentReference.id -cne $parent.id -or [string]::IsNullOrWhiteSpace([string]$item.eTag)) {
        throw 'Uploaded canary item identity, parent folder or eTag did not match the exact upload target.'
    }
    $canaryETag = [string]$item.eTag
    $downloadUrl = [string]$item.'@microsoft.graph.downloadUrl'
    if ([string]::IsNullOrWhiteSpace($downloadUrl)) { throw 'Graph did not provide a read-back download URL.' }
    Invoke-WebRequest -Uri $downloadUrl -OutFile $tempReadback -UseBasicParsing | Out-Null
    $actualHash = (Get-FileHash -LiteralPath $tempReadback -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -ne $expectedHash) { throw 'SHAREPOINT_CANARY_HASH_MISMATCH' }

    $itemUri = "$GraphRoot/drives/$DriveId/items/$canaryId"
    Invoke-MgGraphRequest -Method DELETE -Uri $itemUri -Headers @{ 'If-Match' = [string]$item.eTag } | Out-Null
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
    $canaryId = $null
    [pscustomobject]@{ Mode = $Mode; Status = 'SUCCESS'; FileName = $fileName; Sha256 = $actualHash; HashMatched = $true; CanaryDeleted = $true } | ConvertTo-Json -Depth 5 -Compress
}
finally {
    if ($null -ne $canaryId) {
        if ([string]::IsNullOrWhiteSpace($canaryETag)) {
            Write-Warning "Canary cleanup was not attempted because no exact eTag is available. DriveId=$DriveId ItemId=$canaryId FileName=$fileName"
        }
        else {
            try {
                Invoke-MgGraphRequest -Method DELETE -Uri "$GraphRoot/drives/$DriveId/items/$canaryId" -Headers @{ 'If-Match' = $canaryETag } | Out-Null
            }
            catch {
                Write-Warning "Canary cleanup failed. DriveId=$DriveId ItemId=$canaryId ETag=$canaryETag FileName=$fileName. Use Remove-ExactSharePointCanary.ps1 for exact recovery."
            }
        }
    }
    if ($null -ne $tempJson -and (Test-Path -LiteralPath $tempJson)) { Remove-Item -LiteralPath $tempJson -Force }
    if ($null -ne $tempReadback -and (Test-Path -LiteralPath $tempReadback)) { Remove-Item -LiteralPath $tempReadback -Force }
    if ($connected) {
        try { Disconnect-MgGraph | Out-Null }
        catch { Write-Warning 'Microsoft Graph disconnect did not complete cleanly.' }
    }
}
