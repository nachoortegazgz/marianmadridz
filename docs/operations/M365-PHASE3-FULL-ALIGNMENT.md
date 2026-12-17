# M365 Phase 3 — SharePoint RAW QA alignment

This runbook provisions only the approved synthetic QA paths in the existing
`MarianMadrid_RegistroFiscal` library. It does not create business roots,
upload files, delete data, change Wix, or enable production writes.

## 1. Provision the RAW QA tree

Prerequisites:
- PowerShell 7 and `Microsoft.Graph.Authentication`.
- A dedicated administrative Entra application, distinct from Wix app
  `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`, with app-only
  `Sites.FullControl.All` and a certificate installed in the local certificate
  store.
- The Wix app must retain only its site-scoped `Sites.Selected: write` grant.
  The script verifies that grant before proceeding.
- Existing eight library roots must already exist.

The provisioner defaults to read-only. Use an explicit `-Mode Apply` for writes.

First run read-only verification:

```powershell
$adminAppId = $env:M365_ADMIN_APP_ID
$thumbprint = $env:M365_ADMIN_CERT_THUMBPRINT

pwsh -NoProfile -File .\scripts\m365\Provision-MarianaMadridRawQaTree.ps1 `
  -AdminAppId $adminAppId `
  -CertificateThumbprint $thumbprint `
  -VerifyOnly `
  -ReportPath .\artifacts\m365-raw-qa-verify.json
```

Then apply the idempotent provisioning and read-back:

```powershell
pwsh -NoProfile -File .\scripts\m365\Provision-MarianaMadridRawQaTree.ps1 `
  -AdminAppId $adminAppId `
  -CertificateThumbprint $thumbprint `
  -Mode Apply `
  -Months @('2026/12','2027/01') `
  -ReportPath .\artifacts\m365-raw-qa-apply.json
```

The expected logical destinations are the eight operational domains under
`08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`, plus inventory under
`06_Inventario_y_Stock` and labor under `07_Laboral_RD8_2019`. Each receives
`_QA_SINTETICO` and the specified month partitions.

Only these unambiguous aliases inside the QA operational RAW root may be
renamed in place: `04_Pagos` → `03_Pagos_Transacciones`,
`03_TPV_Ventas` → `04_TPV`, `08_Devoluciones` →
`06_Devoluciones_Reembolsos`, and `07_Facturas_AEAT` → `07_Facturas`.
The same SharePoint DriveItem is renamed; descendants are preserved. If both
legacy and canonical names exist, the script stops. `06_Cierres_Z` is not a
router domain and is deliberately not renamed or created as RAW; daily Z
closures remain represented by the approved `03_Cierres_Z_Diarios` business
root.

## 2. Create and assign the append-only role

Prerequisites:
- PnP.PowerShell and an interactive delegated PnP app authorized for the
  SharePoint site.
- The SharePoint group `Integrantes` and the two canonical roots exist.

Preview the operation (no ACL writes):

```powershell
pwsh -NoProfile -File .\scripts\m365\Define-SharePointRoles.ps1 `
  -SiteUrl 'https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento' `
  -ClientId $env:M365_PNP_CLIENT_ID
```

Apply and verify the role assignments:

```powershell
pwsh -NoProfile -File .\scripts\m365\Define-SharePointRoles.ps1 `
  -SiteUrl 'https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento' `
  -ClientId $env:M365_PNP_CLIENT_ID `
  -Apply
```

The custom role clones `Contribute` but excludes `DeleteListItems`,
`DeleteVersions`, and `EditListItems`; it retains `AddListItems`. The
script removes `Contribute` and `Write` from `Integrantes` and assigns the
custom role on roots 06 and 08. It does not clear unrelated principals or
change other roots.

The supplied scalar mask `0xFFFFFFB3` is intentionally not used: the script
uses PnP's named `PermissionKind` exclusions and verifies the effective role
flags through CSOM. This is less ambiguous than relying on a hand-packed mask.

## 3. Read-back parity

Wix `verifyRawSourceParity` checks recent delivered receipts using
`verifySharePointDriveItemParity`. Graph verification is GET-only; content
bytes are hashed with SHA-256. A mismatch emits a deduplicated structured alert
to `ControlOperativo`; it never renames, recreates, uploads, or repairs a
SharePoint item.

## 4. Production posture

Keep `RELEASE: NO-GO`, `EXTERNAL_INTEGRATION_READ_ONLY=true`,
`RAW_SOURCE_CAPTURE_MODE=disabled`, and all commercial/fiscal write flags
disabled. This runbook is for QA tree and permission preparation only.
