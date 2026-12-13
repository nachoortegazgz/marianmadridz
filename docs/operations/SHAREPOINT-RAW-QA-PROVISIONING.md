> **SUPERSEDIDO / NO VÁLIDO PARA ESTE PROYECTO (2026-12-13):** el sitio `marianmadrid-QA-Sintetico-Integraciones` y la biblioteca `Documents` no son el destino SharePoint del proyecto Marian Madrid. No usar este árbol, sus carpetas ni su grant como evidencia para `MarianMadrid_RegistroFiscal`. El destino canónico es el sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`. La ruta `_QA_SINTETICO` todavía no existe en esa biblioteca; el transporte RAW está bloqueado hasta corregir código, aprobar/provisionar el subárbol allí y verificar el grant app-only específico del sitio canónico. Este documento se conserva solo como registro histórico de una provisión realizada en el destino equivocado.

# SharePoint RAW synthetic QA folder provisioning

Status: **tree creation and independent read-back verified**. No RAW event files or business records have been uploaded.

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

A subsequent independent GET read-back verified the three top-level branches, all eight audit domain folders, the inventory and labor branches, and the ten terminal `12` folders. Each of the ten parent paths returned exactly the expected `12` folder. No file uploads were attempted.

## Wix CMS — revalidación read-only

The Wix `Marian Madrid Peluquería y Estética` site (`188bed94-177c-4bc9-a9f0-35080d874f3e`) returned 44 CMS collections. No collection matched the ID `RawSourceOutbox` or display name `RAW Source Outbox`.

Two superficially related collections were inspected:

- `RegistroIntegracion` / `REGISTRO_INTEGRACION`: existing native collection with `eventId`, `eventType`, `sourceModule`, `sourceCollection`, `sourceItemId`, `occurredAt`, `traceId`, `correlationId`, `idempotencyKey`, `schemaVersion`, `payload`, `payloadHash`, `deliveryStatus`, `deliveryAttempts`, `nextAttemptAt`, `deliveredAt` and `lastDeliveryError`. It lacks the RAW adapter's deterministic reservation/receipt fields (`recordType`, `eventKey`, `environment`, `relativePath`, `fileName`, `contentChecksum`, immutable serialized envelope and separate receipt identity). Its CMS permissions are ADMIN for insert/update/remove/read. **Do not redirect the RAW adapter to this collection** without a separately designed migration and contract change.
- `AeatFiscalOutbox`: separate fiscal delivery/reconciliation collection; its fields are AEAT-specific. It must not be reused for operational RAW source events.

The repository adapter targets `BUSINESS_COLLECTIONS.RAW_SOURCE_OUTBOX = "RawSourceOutbox"`; therefore it has no matching CMS collection on the current Wix site. No collection was created or modified. The connected Wix account lists only the Marian Madrid business site and the CV site; a separate Wix QA site has not been identified. This is a distinct blocker from the now-provisioned SharePoint QA folder tree.

## SharePoint QA root permissions — read-only inspection

The `_QA_SINTETICO` root folder's effective permissions returned the QA site groups: Owners = `owner`, Members = `write`, Visitors = `read`, plus Admin Marian Madrid as `owner`. The only sharing-link entry was scope `existingAccess` (it does not grant new access). No anonymous or organization-wide sharing link was returned. The app's `Sites.Selected: write` grant remains separately evidenced by the site-level `Get-MgSitePermission` result; it is not shown as a folder sharing permission in this listing.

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
| Independent GET of all ten leaf paths | Verified: all ten parent paths returned `12` |
| `_QA_SINTETICO` root permissions | Read: Owners/Admin owner, Members write, Visitors read; no anonymous/org link |
| Wix `RawSourceOutbox` collection | Absent from 44 CMS collections; no collection created |
| Wix app-only token acquisition | Not tested |
| Wix Runtime raw upload + read-back SHA-256 | Not executed |
| Raw outbox reservation and delivery receipt E2E | Not executed |
| `EXTERNAL_INTEGRATION_READ_ONLY` | Keep `true` |
| Power Automate flows | Remain disabled pending action audit |

The connector write used the delegated Admin Marian Madrid identity. It does **not** prove the Wix app-only token can access the same tree. No production or historical compliance resource was changed.
