# SharePoint RAW synthetic QA folder provisioning

Status: script prepared; **not executed**. No SharePoint folders are claimed as created by this change.

## Scope

`scripts/m365/Provision-MarianaMadridRawQaTree.ps1` provisions exactly ten RAW domain destinations below the technical `_QA_SINTETICO` folder in the `Documents` library of the dedicated `marianmadrid-QA-Sintetico-Integraciones` site. It does not create business records, upload files, modify ACLs, change retention, or touch production data.

The ten paths are derived from `src/backend/exports/rawSharePointRouting.js` and preserve its domain/year/month layout:

- bookings, orders, payments, TPV, cash, refunds, invoices and documents below the audit RAW subtree;
- inventory below the inventory RAW subtree;
- labor below the separate labor RAW subtree.

The default period is `2026/12`, matching the current synthetic test fixtures. Use `-Year` and `-Month` to provision another period.

## Identity and target guards

The script stops unless all of the following match:

- Tenant: `f1524d4e-8509-4e25-b280-dc69d338c1f5`
- Authenticated account: `marian@marianmadrid.onmicrosoft.com`
- Site: `marianmadrid-QA-Sintetico-Integraciones` (`https://marianmadrid.sharepoint.com/sites/marianmadrid-QA-Sintetico-Integraciones`)
- Drive: the exact `Documents` drive ID embedded in the script.

It lists the drive from the canonical site before writing. It creates folders only below `_QA_SINTETICO`, uses Graph conflict behavior `fail`, reconciles concurrent folder creation by re-reading the exact parent/name, and verifies every created/existing folder by Graph item ID.


## Destino QA aislado — actualización 2026-12-13

- Site ID: `marianmadrid.sharepoint.com,88e0cd3b-cb87-4d13-bc20-18255b5b1378,65ce9319-d152-4a7a-a7ab-a02807e5f2cd`.
- Drive ID: `b!O83giIfLE028IBglW1sTeBmTzmVS0XpKp6ugKAfl8s3JFRsIu5KES6utdGeLriaC`.
- Library: `Documents`.
- App grant `Sites.Selected: write` para `wix-marianmadrid-capa3-sync` verificado mediante `Get-MgSitePermission`.
- El writer raw de Wix está fijado por código a este Site ID, Drive ID y nombre de biblioteca; no consume `MM_GRAPH_SITE_ID` ni `MM_GRAPH_DRIVE_ID` del perfil C3.
- El transporte conserva `EXTERNAL_INTEGRATION_READ_ONLY=true` como bloqueo absoluto hasta la aprobación de una prueba de escritura Runtime separada.
- La ruta lógica mantiene las ocho raíces aprobadas bajo `_QA_SINTETICO`; el provisionador solo crea carpetas y no sube eventos ni archivos de negocio.

La aplicación tiene grant app-only, pero el token desde Wix no se ha probado. La creación del árbol con la identidad delegada del script tampoco se ha ejecutado.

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

La lectura online del sitio histórico MarianMadridCumplimiento mostró seis carpetas raíz; esa observación no se traslada al nuevo sitio QA. En el sitio QA, la biblioteca `Documents` estaba vacía en la consulta delegada previa. El provisionador de este documento queda ahora fijado al Site ID y Drive ID exactos del sitio QA aislado; **no se ha ejecutado** en el tenant.

El script de subárbol RAW tampoco se ha ejecutado: no se observan los diez destinos bajo `_QA_SINTETICO`. La ejecución debe hacerse en PowerShell 7 con la cuenta `marian@marianmadrid.onmicrosoft.com`, usando únicamente `Provision-MarianaMadridRawQaTree.ps1`. No ejecutar `Provision-MarianaMadridFiscalFolders.ps1`: pertenece al sitio histórico de cumplimiento y no forma parte del aprovisionamiento QA.

La sesión actual puede listar contenido por Drive ID exacto, pero las acciones de creación del conector SharePoint seleccionan la biblioteca predeterminada del sitio, sin permitir fijar el Drive ID. No se usará esa vía para crear rutas si no se ha verificado previamente que el destino es `Documents` del sitio QA. No se ha hecho ninguna escritura desde esta revalidación.
