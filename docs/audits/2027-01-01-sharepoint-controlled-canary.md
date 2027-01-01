# SharePoint controlled library canary — 2027/01

## Safety contract

- The scheduled/general writer remains closed: `SHAREPOINT_SYNC_CONFIG.ENABLED = false`.
- `runSharePointSync()` and the general raw-source dispatcher are not called by the canary.
- The canary requires `requireMarianManager()` and writes exactly one synthetic JSON annotation with a `PRUEBA-` filename.
- Fixed destination: `MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/2027/01`.
- Upload uses the canonical `Sites.Selected` app-only credentials, Graph conflict behavior `fail`, and SHA-256 byte read-back. No secret values or business PII are included.
- This is not proof of Wix Runtime execution until the deployed Wix Draft/Preview WebMethod returns `SUCCESS`.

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

Expected: `status=SUCCESS`, `folderPath` ending in `/2027/01`, a 64-character `contentChecksum`, `generalSyncEnabled=false`, and `cronDispatchPerformed=false`.

4. Verify the exact `PRUEBA-E2E-202701-001.json` item in the library and compare its content bytes SHA-256 with `contentChecksum`. Do not use the historical broad sync or outbox dispatcher.
5. The canary is create-only. For cleanup, use SharePoint UI after verifying the exact filename and content marker `PRUEBA`; never delete by wildcard.

## PowerShell folder audit (read-only)

Run from an authenticated operator workstation with Microsoft Graph PowerShell:

```powershell
.\scripts\m365\Test-SharePointCanaryAndParity.ps1 `
  -Mode Audit `
  -TenantId $env:MM_GRAPH_TENANT_ID `
  -DriveId $env:MM_GRAPH_DRIVE_ID `
  -ParentPath '08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/2027/01' `
  -ExpectedAccount $env:MM_GRAPH_OPERATOR_ACCOUNT
```

The current PowerShell canary script pins its own QA path to `QA_Annotations/2026/12`; use it only after updating that script in a separately reviewed delegated-canary task. The Wix Runtime method above is the authoritative app-only canary for this flow.
