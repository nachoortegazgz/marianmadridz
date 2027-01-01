# SharePoint controlled library canary — 2027/01

## Safety contract

- The scheduled/general business writer is authorized and has no global enable/disable latch; it runs through `syncSharePointRegistryJob`.
- `runSharePointSync()` and the general raw-source dispatcher are not called by the canary.
- The canary requires `requireMarianManager()` and writes exactly one synthetic JSON annotation with a `PRUEBA-` filename.
- Fixed destination: `MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/2027/01`.
- Upload uses the canonical `Sites.Selected` app-only credentials, Graph conflict behavior `fail`, and SHA-256 byte read-back. No secret values or business PII are included.
- This canary validates only its own synthetic annotation path. It does not prove the scheduled general writer's Wix Runtime execution, Graph ACL or business-record reconciliation.

## Wix Runtime E2E

1. Deploy/sync the approved branch to Wix Draft/Preview; do not publish production.
2. As Marian Manager, invoke `backend/exports/sharePointPreflight.web.js / runSharePointAppOnlyPreflight()`. Expected: `ok=true`, `status=OK`, `identityValid=true`, `reachable=true`; zero SharePoint writes.
3. As the same manager, invoke:

```js
import { runSharePointLibraryCanaryE2E } from "backend/exports/sharePointPreflight.web";

const result = await runSharePointLibraryCanaryE2E({
  canaryId: "PRUEBA-E2E-202701-001",
});
console.log(result);
```

Expected: `status=SUCCESS`, `folderPath` ending in `/2027/01`, a 64-character `contentChecksum`, `generalSyncDispatched=false`, and `cronDispatchPerformed=false`.

4. Verify the exact `PRUEBA-E2E-202701-001.json` item in the library and compare its content bytes SHA-256 with `contentChecksum`. Do not use the historical broad sync or outbox dispatcher.
5. The canary is create-only. CI exercises the same canonical Graph writer with a deterministic mocked transport; it does not use tenant credentials or contact Microsoft Graph. For cleanup, use SharePoint UI after verifying the exact filename and content marker `PRUEBA`; never delete by wildcard.

## PowerShell folder audit (read-only, exact 2027/01 route)

The legacy `Test-SharePointCanaryAndParity.ps1` pins its own path to `QA_Annotations/2026/12`; do not pass it a different path. For this E2E partition, use this read-only Graph request instead (no upload, delete, or permission change):

```powershell
Import-Module Microsoft.Graph.Authentication
Connect-MgGraph -TenantId $env:MM_GRAPH_TENANT_ID -Scopes 'Files.Read.All' -NoWelcome
$driveId = $env:MM_GRAPH_DRIVE_ID
$path = '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/2027/01'
$encoded = (($path -split '/') | ForEach-Object { [uri]::EscapeDataString($_) }) -join '/'
$uri = "https://graph.microsoft.com/v1.0/drives/$driveId/root:/$encoded"
$folder = Invoke-MgGraphRequest -Method GET -Uri $uri -OutputType PSObject
if (-not $folder.id -or -not $folder.folder) { throw '2027/01 canary folder is not provisioned.' }
$folder | Select-Object id,name,webUrl | ConvertTo-Json -Compress
Disconnect-MgGraph
```

This checks folder existence only. The authoritative app-only write/read-back SHA-256 test is the Wix Runtime method above; do not use the legacy delegated Apply mode as a substitute.
