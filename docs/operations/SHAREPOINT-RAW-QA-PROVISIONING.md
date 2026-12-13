# SharePoint RAW synthetic QA folder provisioning

Status: script prepared; **not executed**. No SharePoint folders are claimed as created by this change.

## Scope

`scripts/m365/Provision-MarianaMadridRawQaTree.ps1` provisions exactly ten RAW domain destinations below the technical `_QA_SINTETICO` folder in the `MarianMadrid_RegistroFiscal` library. It does not create business records, upload files, modify ACLs, change retention, or touch production data.

The ten paths are derived from `src/backend/exports/rawSharePointRouting.js` and preserve its domain/year/month layout:

- bookings, orders, payments, TPV, cash, refunds, invoices and documents below the audit RAW subtree;
- inventory below the inventory RAW subtree;
- labor below the separate labor RAW subtree.

The default period is `2026/12`, matching the current synthetic test fixtures. Use `-Year` and `-Month` to provision another period.

## Identity and target guards

The script stops unless all of the following match:

- Tenant: `f1524d4e-8509-4e25-b280-dc69d338c1f5`
- Authenticated account: `marian@marianmadrid.onmicrosoft.com`
- Site: `MarianMadridCumplimiento`
- Drive: the exact `MarianMadrid_RegistroFiscal` drive ID embedded in the script.

It lists the drive from the canonical site before writing. It creates folders only below `_QA_SINTETICO`, uses Graph conflict behavior `fail`, reconciles concurrent folder creation by re-reading the exact parent/name, and verifies every created/existing folder by Graph item ID.

## Local execution

From the repository root in PowerShell 7:

```powershell
Install-Module Microsoft.Graph.Authentication -Scope CurrentUser
./scripts/m365/Provision-MarianaMadridRawQaTree.ps1
```

For another month:

```powershell
./scripts/m365/Provision-MarianaMadridRawQaTree.ps1 -Year 2027 -Month 1
```

The output contains the ten verified logical paths, item IDs and Graph web URLs. Preserve that output as provisioning evidence.

## Gates not covered

- This script does not prove effective Wix app-only Graph permissions.
- It does not create or configure the Wix `RawSourceOutbox` collection.
- It does not grant access to the gestoría or alter ACLs.
- It does not execute a file upload or SHA-256 read-back test.
- The RAW writer remains blocked by `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- Do not use the CV site or the live Wix business site as a QA environment.


## Revalidación física posterior al merge — 2026-12-13 07:07 CET

La lectura online de la biblioteca después del merge de este provisionador sigue mostrando solo seis carpetas raíz: 01, 02, 03, 04, 06 y 08. No aparecen 05, 07 ni `_QA_SINTETICO`. Por tanto, el script está incorporado al repositorio, pero **no se ha ejecutado** en el tenant.

El script de subárbol RAW tampoco se ha ejecutado: no se observan los diez destinos bajo `_QA_SINTETICO`. La ejecución debe hacerse en PowerShell 7 con la cuenta `marian@marianmadrid.onmicrosoft.com`, primero con `Provision-MarianaMadridFiscalFolders.ps1` y después con `Provision-MarianaMadridRawQaTree.ps1`.

La sesión actual puede listar contenido por Drive ID exacto, pero las acciones de creación disponibles en el conector SharePoint no aceptan un Drive ID explícito. No usar la creación genérica por ruta, porque podría seleccionar la biblioteca predeterminada `Documentos`. No se ha hecho ninguna escritura desde esta revalidación.
