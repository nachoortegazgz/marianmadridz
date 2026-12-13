# SharePoint RAW synthetic QA folder provisioning

Status: **tree created through the connected SharePoint account; independent read-back pending**. No RAW event files or business records have been uploaded.

## Isolated target

- Site: `marianmadrid-QA-Sintetico-Integraciones`
- URL: https://marianmadrid.sharepoint.com/sites/marianmadrid-QA-Sintetico-Integraciones
- Site ID: `marianmadrid.sharepoint.com,88e0cd3b-cb87-4d13-bc20-18255b5b1378,65ce9319-d152-4a7a-a7ab-a02807e5f2cd`
- Library: `Documents`
- Drive ID: `b!O83giIfLE028IBglW1sTeBmTzmVS0XpKp6ugKAfl8s3JFRsIu5KES6utdGeLriaC`
- App: `wix-marianmadrid-capa3-sync`, Client ID `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`
- Site grant: `Sites.Selected: write`, confirmed by the owner's `Get-MgSitePermission` read-back.
- The historic `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal` target is separate and was not modified.

## Provisioning performed — 2026-12-13

The SharePoint connector's Primary account, displayed as **Admin Marian Madrid** (`admin@marianmadrid.es`), successfully created the QA folder tree in the exact `Documents` drive. The alternate connected identity `marian@marianmadrid.onmicrosoft.com` received HTTP 403 on a read-only listing, so it was not used for writes.

The creation responses returned `status: created` for the requested folders:
- `_QA_SINTETICO` root;
- the three top-level RAW branches: audit, inventory and labor;
- the eight operational RAW domain folders under audit;
- the inventory `Movimientos_Fuente` branch;
- the labor `2026/Registros_Horarios_Mensuales` branch;
- the ten leaf destinations for `2026/12`.

**37 folder creation results** were returned as `created` across the six batches. The ten leaf paths are:

```text
_QA_SINTETICO/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/2026/12
_QA_SINTETICO/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12
_QA_SINTETICO/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/2026/12
_QA_SINTETICO/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/2026/12
_QA_SINTETICO/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/2026/12
_QA_SINTETICO/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/2026/12
_QA_SINTETICO/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/2026/12
_QA_SINTETICO/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/2026/12
_QA_SINTETICO/06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/2026/12
_QA_SINTETICO/07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/2026/Registros_Horarios_Mensuales/12
```

The connector rate-limited the subsequent independent read-back requests (HTTP 429, Retry-After 62 seconds). Therefore the creation API responses are recorded, but a separate GET verification of all ten leaf paths is still pending. No file uploads were attempted.

## Code alignment

- `src/backend/exports/sharePointGraph.js` pins the RAW writer to the exact QA Site ID, Drive ID and `Documents` library.
- The RAW writer does not consume C3's `MM_GRAPH_SITE_ID` or `MM_GRAPH_DRIVE_ID` values.
- Allowed RAW paths are restricted to the approved audit, inventory and labor subtrees.
- Uploads remain create-only (`conflictBehavior=fail`) with read-back and SHA-256 verification.
- `EXTERNAL_INTEGRATION_READ_ONLY=true` remains an absolute block before token acquisition and upload.
- C3 quarterly package routing remains unchanged and is not redirected to this QA site.

## PowerShell provisioner

`scripts/m365/Provision-MarianaMadridRawQaTree.ps1` is retargeted to this QA Site ID and Drive ID and now checks `admin@marianmadrid.es`. **It was not executed**; the folder tree above was created through the SharePoint connector. Do not run the legacy `Provision-MarianaMadridFiscalFolders.ps1`, which targets the historical compliance site.

## Remaining verification gates

| Gate | State |
|---|---|
| App-only `Sites.Selected: write` grant on QA site | Confirmed by PowerShell read-back |
| QA `Documents` library and Drive ID | Confirmed |
| Folder creation responses | 37 returned as `created` |
| Independent GET of all ten leaf paths | Pending after connector rate limit |
| Effective folder ACL / inheritance | Not independently checked |
| Wix app-only token acquisition | Not tested |
| Wix Runtime raw upload + read-back SHA-256 | Not executed |
| Raw outbox reservation and delivery receipt E2E | Not executed |
| `EXTERNAL_INTEGRATION_READ_ONLY` | Keep `true` |
| Power Automate flows | Remain disabled pending action audit |

The connector write used the delegated Admin Marian Madrid identity. It does **not** prove the Wix app-only token can access the same tree. No production or historical compliance resource was changed.
