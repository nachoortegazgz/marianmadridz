# Wix RAW outbox — live schema reconciliation and sequencer gate

Date: 2026-12-13  
Wix site: `Marian Madrid Peluquería y Estética` (`188bed94-177c-4bc9-a9f0-35080d874f3e`)  
Repository base: `004a246ed87e14730f9a2bef4ba4aa7100775555`  
Status: LIVE READ-ONLY SCHEMA VERIFIED · ADAPTER MAPPING MERGED AFTER OFFLINE CI PASS · SEQUENCER NOT YET WIRED · RELEASE NO-GO

## 1. Live Wix read-back

The authenticated Wix REST `Get Data Collection` call returned HTTP 200 for `RawSourceOutbox` with `consistentRead=true`.

Observed:
- Collection ID: `RawSourceOutbox`
- Display name: `RAW Source Outbox — eventos originales`
- Collection type: `NATIVE`
- Revision: `16` (not revision 1 in the older documentation snapshot)
- Collection permissions: read/insert/update/remove = `ADMIN`
- Data permission metadata: `CMS_EDITOR` for item read/insert/update/remove; the backend elevated data-access boundary remains the intended writer.
- Live item query with `consistentRead=true`: `total=0`, `count=0`. No test or business records were inserted.

The live schema contains both the adapter's technical fields and additional physical fields. The previous statement that the collection simply did not match the adapter was too broad. The actual blocker was the set of required physical fields not populated by the adapter.

## 2. Required physical field mapping

| Physical Wix field | Required | Writer mapping |
|---|---:|---|
| `recordType` | yes | `RAW_SOURCE_EVENT` / `RAW_SOURCE_DELIVERY_RECEIPT` |
| `eventId` | yes | original envelope `eventId` |
| `eventType` | yes | original envelope `eventType`; fail closed if absent |
| `sourceDomain` | yes | original envelope `sourceDomain` |
| `environment` | yes | `synthetic-qa` only |
| `occurredAt` | yes | original envelope instant |
| `relativePath`, `fileName` | yes | deterministic transport metadata |
| `contentChecksum` | yes | SHA-256 of exact canonical serialized envelope |
| `serialized` | yes | exact canonical serialized envelope string |
| `payload` | yes | parsed `rawPayload` object, no classification or normalization |
| `schemaVersion` | yes | envelope `schemaVersion` |
| `eventKey`, `idempotencyKey` | yes | same canonical idempotency identity |
| `attempt` | yes | 0 on reservation; 1 on immutable delivery receipt |
| `transportItemId` | yes | empty string on not-yet-delivered reservation; actual Graph item ID on receipt |
| `status` | yes | `PENDING` / `DELIVERED` |
| `createdAt` | yes | technical insertion instant |
| `deliveryStatus` | no | `PENDING` / `DELIVERED` |
| `deliveryAttempts` | no | 0 / 1 |
| `deliveredAt`, `webUrl` | no | receipt only |
| `sourceModule`, `sourceCollection`, `sourceItemId`, `traceId`, `correlationId`, `testRunId` | no | only when the source contract supplies them |

`payloadHash` is optional and is not populated by this patch; `contentChecksum` continues to cover the full canonical envelope. Do not conflate the two.

The CMS schema makes `eventType` required while the RAW envelope v1 currently permits it to be absent. The adapter now fails closed with `RAW_OUTBOX_PHYSICAL_REQUIRED_FIELDS_MISSING` when it is absent; it does not invent an event type.

## 3. Code correction in this branch

`src/backend/exports/rawSourceOutbox.js` now:
- parses the exact serialized envelope only to project the already-present `rawPayload`, `eventType`, and `schemaVersion` into the physical CMS fields;
- includes the physical required fields on both event and receipt rows;
- uses `attempt=0` and `transportItemId=""` for a pending event because the physical schema requires non-null values even before transport exists;
- requires a real Graph `itemId` before inserting a delivery receipt;
- keeps event and receipt rows append-only and separate.

The original `serialized` envelope and its SHA-256 checksum remain unchanged. No derived accounting or business classifications are added to `payload`.

Offline tests now assert the live field mapping, required-field failure, deterministic reservation, concurrent duplicate winner, immutable receipt, and delivery item-ID requirement.

## 4. Sequencer architecture — corrected candidate

The live `ControlOperativo` collection was also read with `consistentRead=true`:
- revision `97`;
- item permissions are `PRIVILEGED`;
- physical fields include `controlType`, `dedupeKey`, `traceId`, object `payload`, and numeric `version`.

The repository's existing `DATA_ACCESS_BULK_PATCH_POLICY` already implements version-conditioned patch allowlists for mutable `ControlOperativo` types, including `SYSTEM_FLAG`. `webhookEventClaims.js` uses the same conditional `bulkPatchItems` + version fencing pattern. The approved candidate is therefore a dedicated control type for a single RAW chain head plus an insert-only chain-entry type in `ControlOperativo`; it does not require adding fields to `RawSourceOutbox`.

Proposed records:
- Head: deterministic `_id`, dedicated `controlType`, `dedupeKey`, `traceId`, `version`, and `payload` containing committed sequence/hash plus at most one complete pending reservation.
- Entry: deterministic `_id` from stream + sequence, dedicated insert-only `controlType`, `dedupeKey`, `traceId`, and `payload` containing sequence, event key/checksum, previous hash and entry hash.
- CAS transition: one conditional patch of the head using `controlType` + exact `version`; update the pending reservation and increment version. Insert the immutable entry idempotently; then conditionally finalize the head. Recovery completes the pending reservation before allowing the next sequence.

**Important limitation:** Wix's official Patch Data Item documentation confirms a conditional `condition.filter` and the bulk-patch documentation explicitly describes atomic increments. It does not, by itself, state a full linearizability guarantee for arbitrary conditional `SET_FIELD` updates under concurrent Wix Runtime invocations. The existing repository claim pattern and offline mock are not proof of Wix's live concurrency semantics. Therefore no sequence allocator is approved as production-safe until a synthetic Runtime race test demonstrates one winner, no duplicate sequence, stable previousHash and stale-owner fencing.

No sequencer control type, record, or Runtime call was created in this branch.

## 5. SharePoint read-only verification

Both connected profiles resolved the same canonical site and the same two document libraries. Both enumerated all eight approved root folders in `MarianMadrid_RegistroFiscal`:
1. `01_Facturacion_Emitida`
2. `02_Facturacion_Recibida_Proveedores`
3. `03_Cierres_Z_Diarios`
4. `04_Libros_Registro_AEAT`
5. `05_Paquetes_Gestoria_Trimestral`
6. `06_Inventario_y_Stock`
7. `07_Laboral_RD8_2019`
8. `08_Auditoria_y_Trazabilidad`

Read-only access test on `07_Laboral_RD8_2019`:
- Primary profile `marian@marianmadrid.onmicrosoft.com`: folder enumeration returned `404 itemNotFound`.
- Admin profile `admin@marianmadrid.es`: folder enumeration succeeded and returned `01_Fuentes_Atomicas_Raw` and `2026`.

This is a material permission/access difference. Do not interpret the primary profile's successful library-root listing as proof of labor-root access. No ACL changes were made.

## 6. Other pending gates

| Gate | Result | Closure evidence still required |
|---|---|---|
| Live Outbox schema | READ-ONLY PASS | adapter patch CI + later synthetic Wix insert/read-back |
| Outbox adapter mapping | PATCHED IN BRANCH | CI and approved synthetic Runtime test |
| Global sequence / previousHash | DESIGN ONLY | dedicated head/entry code, Wix Runtime race + crash/recovery test |
| SharePoint eight root folders | READ-ONLY PASS | effective ACL review remains separate |
| Labor root access for Marian | OPEN | intended identity must list/read the labor folder successfully |
| Q2 event-effect matrix | STATIC AUDIT PARTIAL | handler-by-handler effects + raw-capture wiring decision |
| Wix W1–W6 | OPEN | version-matched docs/contract tests for every relevant method |
| BOE N1–N5 | OPEN | exact legal provisions, application to this business and gestoría sign-off |
| Power Automate PA-01…PA-05 | NOT INSPECTABLE HERE | no Power Automate/Power Platform administration action is available in this session; provide an export/solution or authorized admin action surface |
| Wix Runtime → Graph E2E | NOT RUN | isolated synthetic execution and SHA-256 read-back |
| Production | NO-GO | separate release approval |

## 7. Safety invariants

- `EXTERNAL_INTEGRATION_READ_ONLY=true` remains unchanged.
- No Wix CMS schema or records were changed; the live collection remains at zero items.
- No SharePoint files, folders, ACLs or historical records were modified.
- No Power Automate flows, webhooks, cron, payments, refunds, AEAT or production writers were activated.
- No historical ledger, fiscal movement, labor record or finalized close was edited, moved or deleted.
- PR #1323 was squash-merged; merge commit `f7c941605085edc8add502115ed3e679438c3317`. The merge changed code/docs only; no Wix or SharePoint data was written. PR #1309 was closed as superseded.


## Addendum — Wix data-permission hardening and full root access matrix (2026-12-13)

The live Data Permissions API initially returned CMS_EDITOR for all four RawSourceOutbox item actions. That role would allow CMS collaborators with a CMS role to read/insert/update/remove raw items. This was broader than the intended privileged backend boundary.

The collection item permissions were tightened via the official Wix Data Permissions API and read back successfully:
- itemRead = PRIVILEGED
- itemInsert = PRIVILEGED
- itemUpdate = PRIVILEGED
- itemRemove = PRIVILEGED
- specialPermissions = []

A subsequent strongly consistent query still returned total=0. No records were inserted or changed. Backend dataAccess uses auth.elevate for Wix Data item operations; no writer was enabled by this permission change.

Read-only item-permission audit also returned PRIVILEGED for ControlOperativo, AeatFiscalLedger, AeatFiscalOutbox, MovimientosCaja, LibroAsientosContablesDetalle, RegistrosHorariosStaff, HistoricoCierresZ, MapaStaff and CitasF2.

Direct folder enumeration by the two connected SharePoint identities:
- marian@marianmadrid.onmicrosoft.com: READ_OK on roots 01, 02, 03, 04, 06, 08; READ_FAILED (404 itemNotFound) on 05_Paquetes_Gestoria_Trimestral and 07_Laboral_RD8_2019.
- admin@marianmadrid.es: READ_OK on all eight roots.
- Permission listing for 05 and 07 via admin showed only the Owners group and the tenant app/owner principal with role owner; no Members/gestoría principal was exposed.

No SharePoint ACL was changed. Effective gestor access and the intended Marian access to 05/07 remain open pending identity/role confirmation.
