# Raw Source Outbox — Wix CMS Contract

> **RECTIFICACIÓN 2026-12-13:** el esquema live de revisión 18 usa 31 campos de aplicación. El adaptador mapea el envelope serializado a `serialized`, `payload`, `schemaVersion`, `eventType` e `idempotencyKey`; los campos técnicos `eventKey`, `recordType`, `status`, `relativePath`, `fileName` y `contentChecksum` se mantienen separados. `attempt` y `transportItemId` son opcionales en la colección porque solo existen en el recibo de entrega; el código los valida/añade en ese momento.

---

Status: physical schema reconciled in Wix live revision 18; adapter mapping implemented in branch `fix/raw-outbox-physical-schema-20261213`. Collection remains empty and no producer is connected. CI and a real isolated insert/read-back are still required before activation.

## Collection identity

- Collection ID: `RawSourceOutbox`
- Display name: `RAW Source Outbox`
- Data owner: integration runtime
- Purpose: technical delivery ledger only; never an accounting classification or a gestoría output.
- Write model: append-only. No update, save, delete, bulk update or bulk delete.

## Permissions

- Read: ADMIN
- Insert: ADMIN
- Update: ADMIN
- Remove: ADMIN

The application accesses the collection only through the elevated, allowlisted backend data-access boundary. The collection must not be exposed to site visitors, members or public APIs.

## Fields

| Field | Wix type | Required | Meaning |
|---|---|---:|---|
| `_id` | TEXT | yes | Deterministic `raw_<sha256>` event reservation or `raw_<sha256>_delivered_1` receipt |
| `recordType` | TEXT | yes | `RAW_SOURCE_EVENT` or `RAW_SOURCE_DELIVERY_RECEIPT` |
| `eventKey` | TEXT | yes | Length-prefixed canonical source identity |
| `eventId` | TEXT | yes | Original source event identifier |
| `sourceDomain` | TEXT | yes | Canonical raw domain |
| `environment` | TEXT | yes | Must equal `synthetic-qa`; production reservations are rejected |
| `occurredAt` | DATETIME | yes | Original event occurrence instant |
| `relativePath` | TEXT | yes | Canonical logical SharePoint path, excluding QA root |
| `fileName` | TEXT | yes | Deterministic artifact filename |
| `contentChecksum` | TEXT | yes | SHA-256 of exact serialized JSON bytes |
| `serialized` | TEXT | yes | Exact immutable serialized envelope, retained on both event and receipt rows |
| `payload` | OBJECT | yes | Original `rawPayload` object extracted from the serialized envelope without semantic transformation |
| `schemaVersion` | TEXT | yes | Envelope schema version |
| `eventType` | TEXT | yes | Native producer event type |
| `idempotencyKey` | TEXT | yes | Exact same technical key as `eventKey` |
| `status` | TEXT | yes | `PENDING` for reservation; `DELIVERED` for receipt |
| `transportItemId` | TEXT | receipt only; optional in CMS | SharePoint driveItem ID returned by Graph |
| `attempt` | NUMBER | receipt only; optional in CMS | Attempt number; receipt logic writes `1` |
| `webUrl` | TEXT | receipt | Graph-provided item URL |
| `createdAt` | DATETIME | yes | Technical ledger insertion time |

## Concurrency and immutability

1. Hash the canonical `eventKey` to obtain the reservation `_id`.
2. Insert the reservation once. Wix CMS uniqueness of `_id` is the atomic winner election.
3. On an insert conflict, read the same ID with strong consistency. Matching key and checksum means duplicate; a mismatch is an idempotency conflict.
4. Only the winning invocation may dispatch the SharePoint request.
5. On verified delivery, insert a separate immutable receipt. Never overwrite the original reservation or raw payload.
6. A pending reservation is durable across worker termination. createRawSourceOutboxAdapter().listPending() pages only RAW_SOURCE_EVENT records in PENDING and synthetic-qa, ordered by creation time. It checks the deterministic receipt ID and excludes reservations that already have a matching immutable DELIVERED receipt. It returns scannedCount/nextOffset/hasMore so recovery can advance past delivered rows. recoverPendingRawSourceEvents() replays unresolved records and appends the immutable delivery receipt only after SharePoint read-back verification. The reservation itself is never updated.

## Safety boundary

- The collection already exists in the current Wix site; do not create a duplicate or change its schema until all callers, Preview/Live scope and field mappings are reviewed.
- `EXTERNAL_INTEGRATION_READ_ONLY=true` remains unchanged.
- No production SharePoint writes, Wix producer hooks, AEAT calls or historical data migrations are enabled.
- The current Wix site remains in test; owner confirms Preview records are stored in the collections sandbox and are synthetic-marked. Verify external side effects separately. Do not create a second Wix site.

## Recovery and retry semantics

- Recovery is an explicit backend function, not an installed Wix cron and not an active runtime worker.
- The caller must inject the isolated-QA outbox adapter. No live Wix site or production collection is enabled by this change.
- A replay uses the same relative path, filename, serialized envelope and SHA-256 checksum as the durable reservation.
- If Graph reports that the create-only target already exists, the transport reads that exact drive item and downloads its content. It reports success only when the existing bytes hash to the reserved checksum; a different checksum remains a hard conflict.
- A reservation stays PENDING if transport, read-back, checksum verification or receipt insertion fails. A later recovery invocation may safely retry.
- Concurrent recoveries may race. SharePoint create-only semantics plus exact read-back checksum and deterministic receipt ID make identical replays convergent; different bytes never overwrite the existing item.
- No lease, retry schedule, maximum-attempt policy or automated cron registration is claimed. Those require a separate runtime deployment and QA-site validation.

## Code-review corrections in this revision

- Added bounded, strongly consistent enumeration of pending synthetic-QA reservations.
- Removed the legacy non-atomic findByEventId/appendPending writer adapter; dispatch now requires both deterministic reserveEvent and immutable markDelivered receipt operations.
- Added sourceRevision to the artifact filename when supplied and a deterministic event-key hash suffix for long names, avoiding revision collisions and SharePoint segment-length failures without changing envelope values.
- Added a recovery function that replays immutable payload bytes, pages past delivered reservations using deterministic receipt lookups, returns a continuation offset, and appends a receipt only after verified delivery.
- Changed Graph conflict handling from unconditional failure to exact existing-item read-back and checksum comparison, resolving the lost-response retry case without overwrite.
- Added pre-upload SHA-256 validation and a strict JSON filename allowlist to prevent corrupted outbox records or path-bearing filenames from creating unusable SharePoint artifacts.
- Added Microsoft Graph upload-session support for binary payloads above 4 MiB, using sequential 10 MiB chunks (320 KiB alignment) and a final binary read-back SHA-256 check.
- Changed RAW folder resolution to read-only: the writer now requires `_QA_SINTETICO` and the complete domain/year/month folder path to exist before upload; it no longer creates folders on first event.
- Added offline tests for recovery success/failure, QA-only filtering, outbox enumeration, checksum mismatch and filename traversal rejection.

## Remaining gates

- The recovery function is not scheduled or wired to a Wix runtime producer.
- The Wix RawSourceOutbox collection is provisioned in the current site; its 31-field physical schema was reconciled in revision 18. QA remains an isolated subfolder tree inside the canonical SharePoint library, not a separate site.
- EXTERNAL_INTEGRATION_READ_ONLY=true remains in force; Graph writes are blocked.
- No live Wix, SharePoint, Power Automate, AEAT or historical-data side effects were executed.


## Physical schema reconciliation — 2026-12-13

- Wix live revision 16 was read-only inspected: both `attempt` and `transportItemId` were required although they belong only to the DELIVERED receipt. Their required flags were safely relaxed to false through the official Update Data Collection Field endpoint; revision advanced to **18**. No items existed and none were inserted.
- The adapter now parses the exact serialized envelope and writes its `rawPayload`, `schemaVersion`, `eventType` and `idempotencyKey` into their physical CMS fields for both reservation and receipt rows, while preserving `serialized` unchanged. The receipt requires a non-empty Graph `transportItemId` before insertion.
- Unit tests now assert the physical mapping, pending-vs-receipt semantics, and rejection when the Graph item ID is missing. CI must pass before this correction is considered code-validated.
- The Wix collection remains at zero items. No live insert, Graph upload, producer wiring or writer enablement was performed.


## SharePoint QA path verification — 2026-12-13

Read-only enumeration using the canonical library `MarianMadrid_RegistroFiscal` found the approved RAW root `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` and its eight domain folders, all empty. The parent `08_Auditoria_y_Trazabilidad` contains the RAW root, ADRs, alerts and hash-chain logs; it does **not** contain `_QA_SINTETICO`. Therefore the current `syntheticQaPath()` target `08_Auditoria_y_Trazabilidad/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/...` is not provisioned and the resolver will fail closed.

No folder was created. Historical records, RAW folders and ACLs were not modified. Creating the QA subtree remains blocked until effective ACL, retention/audit and deletion-protection controls are verified for the canonical library. Do not enable the writer or producers.


## CI correction note — 2026-12-13

The first backend workflow attempt found an invalid JSON string literal in the new negative test. The fixture was corrected to use a single-quoted JSON literal. The failed run is retained as audit evidence; validation must be repeated on the current PR head.


Validation branch marker: this file is part of PR #1328; all executable changes are in rawSourceOutbox.js and rawSourceOutbox.test.mjs.
