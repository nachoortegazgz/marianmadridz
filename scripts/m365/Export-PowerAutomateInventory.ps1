#requires -Version 5.1
[CmdletBinding()]
param(
    [string]$EnvironmentName = 'Default-f1524d4e-8509-4e25-b280-dc69d338c1f5',
    [string]$ReportPath = '.\artifacts\m365-powerautomate-inventory.json',
    [switch]$IncludeDeleted
)

$ErrorActionPreference = 'Stop'

if ($EnvironmentName -notmatch '^Default-[0-9a-fA-F-]{36}$') {
    throw 'EnvironmentName must be the exact default environment ID (Default-{GUID}).'
}

function Get-SafeProperty {
    param(
        [Parameter(Mandatory)]$InputObject,
        [Parameter(Mandatory)][string[]]$CandidatePaths
    )
    foreach ($candidate in $CandidatePaths) {
        $value = $InputObject
        foreach ($segment in $candidate.Split('.')) {
            if ($null -eq $value) { break }
            $property = $value.PSObject.Properties[$segment]
            if ($null -eq $property) {
                $value = $null
                break
            }
            $value = $property.Value
        }
        if ($null -ne $value -and [string]$value -ne '') { return $value }
    }
    return $null
}

# Interactive sign-in supports MFA. No password, client secret, or token is
# accepted by this script or written to the report.
if (-not (Get-Module -ListAvailable -Name Microsoft.PowerApps.Administration.PowerShell)) {
    Install-Module -Name Microsoft.PowerApps.Administration.PowerShell -Scope CurrentUser -Force -AllowClobber
}
Import-Module Microsoft.PowerApps.Administration.PowerShell -ErrorAction Stop
Add-PowerAppsAccount -Endpoint prod

$environment = Get-AdminPowerAppEnvironment -EnvironmentName $EnvironmentName
if (-not $environment) {
    throw "The requested environment '$EnvironmentName' was not returned for the signed-in administrator."
}
$environment = @($environment)[0]

$flows = @(Get-AdminFlow -EnvironmentName $EnvironmentName -IncludeDeleted ([bool]$IncludeDeleted))
$flowReport = foreach ($flow in $flows) {
    $flowId = Get-SafeProperty -InputObject $flow -CandidatePaths @('FlowName', 'Name', 'name')
    $displayName = Get-SafeProperty -InputObject $flow -CandidatePaths @('DisplayName', 'properties.displayName', 'displayName')
    if (-not $flowId) {
        throw 'A flow was returned without a stable FlowName/ID; refusing to emit an incomplete inventory.'
    }

    $ownerRoles = @(Get-AdminFlowOwnerRole -EnvironmentName $EnvironmentName -FlowName ([string]$flowId))
    $owners = foreach ($owner in $ownerRoles) {
        [pscustomobject]@{
            PrincipalType = Get-SafeProperty -InputObject $owner -CandidatePaths @('PrincipalType', 'principalType')
            PrincipalObjectId = Get-SafeProperty -InputObject $owner -CandidatePaths @('PrincipalObjectId', 'principalObjectId')
            RoleName = Get-SafeProperty -InputObject $owner -CandidatePaths @('RoleName', 'roleName')
            DisplayName = Get-SafeProperty -InputObject $owner -CandidatePaths @('DisplayName', 'displayName')
            Email = Get-SafeProperty -InputObject $owner -CandidatePaths @('Email', 'email')
        }
    }

    [pscustomobject]@{
        FlowId = [string]$flowId
        DisplayName = $displayName
        EnvironmentName = Get-SafeProperty -InputObject $flow -CandidatePaths @('EnvironmentName', 'environmentName')
        State = Get-SafeProperty -InputObject $flow -CandidatePaths @('State', 'state', 'properties.state')
        Enabled = Get-SafeProperty -InputObject $flow -CandidatePaths @('Enabled', 'enabled', 'properties.enabled')
        CreatedTime = Get-SafeProperty -InputObject $flow -CandidatePaths @('CreatedTime', 'createdTime', 'properties.createdTime')
        LastModifiedTime = Get-SafeProperty -InputObject $flow -CandidatePaths @('LastModifiedTime', 'lastModifiedTime', 'properties.lastModifiedTime')
        CreatedBy = Get-SafeProperty -InputObject $flow -CandidatePaths @('CreatedBy', 'createdBy', 'properties.createdBy')
        IsManaged = Get-SafeProperty -InputObject $flow -CandidatePaths @('IsManaged', 'isManaged', 'properties.isManaged')
        OwnerRoles = @($owners)
    }
}

$connections = @(Get-AdminPowerAppConnection -EnvironmentName $EnvironmentName)
$connectionReport = foreach ($connection in $connections) {
    [pscustomobject]@{
        ConnectionName = Get-SafeProperty -InputObject $connection -CandidatePaths @('ConnectionName', 'name', 'Name')
        DisplayName = Get-SafeProperty -InputObject $connection -CandidatePaths @('DisplayName', 'displayName')
        ConnectorName = Get-SafeProperty -InputObject $connection -CandidatePaths @('ConnectorName', 'connectorName', 'properties.apiId')
        EnvironmentName = Get-SafeProperty -InputObject $connection -CandidatePaths @('EnvironmentName', 'environmentName')
        CreatedBy = Get-SafeProperty -InputObject $connection -CandidatePaths @('CreatedBy', 'createdBy')
        Status = Get-SafeProperty -InputObject $connection -CandidatePaths @('Status', 'status', 'properties.statuses')
    }
}

$report = [pscustomobject]@{
    SchemaVersion = 1
    Mode = 'READ_ONLY_INVENTORY'
    Environment = [pscustomobject]@{
        EnvironmentName = Get-SafeProperty -InputObject $environment -CandidatePaths @('EnvironmentName', 'name')
        DisplayName = Get-SafeProperty -InputObject $environment -CandidatePaths @('DisplayName', 'displayName')
        Location = Get-SafeProperty -InputObject $environment -CandidatePaths @('Location', 'location')
        EnvironmentSku = Get-SafeProperty -InputObject $environment -CandidatePaths @('EnvironmentSku', 'environmentSku')
    }
    FlowCount = @($flowReport).Count
    ConnectionCount = @($connectionReport).Count
    Flows = @($flowReport)
    Connections = @($connectionReport)
    GeneratedAtUtc = [DateTime]::UtcNow.ToString('o')
    Safety = [pscustomobject]@{
        FlowDefinitionsExported = $false
        ConnectionSecretsExported = $false
        FlowStateChanged = $false
        ConnectionsChanged = $false
        FlowsEnabledOrDisabled = $false
        PermissionsChanged = $false
    }
}

$fullReportPath = [System.IO.Path]::GetFullPath($ReportPath)
$directory = Split-Path -Parent $fullReportPath
if ($directory -and -not (Test-Path -LiteralPath $directory -PathType Container)) {
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
}
$json = $report | ConvertTo-Json -Depth 10
[System.IO.File]::WriteAllText($fullReportPath, $json + [Environment]::NewLine, [System.Text.UTF8Encoding]::new($false))
Write-Output ([pscustomobject]@{
    Mode = $report.Mode
    Environment = $report.Environment.DisplayName
    FlowCount = $report.FlowCount
    ConnectionCount = $report.ConnectionCount
    ReportPath = $fullReportPath
})
