# Raw Source Outbox — Wix CMS Contract

> **RECTIFICACIÓN 2026-12-13:** el esquema físico real usa `eventId`, `eventType`, `payload` (OBJECT), `idempotencyKey`, `deliveryStatus`, `deliveryAttempts`, `payloadHash` y `contentChecksum`, entre otros campos. El esquema de reserva/recibo descrito abajo (`recordType`, `eventKey`, `serialized`, `relativePath`, `fileName`, `status`) es el modelo interno del adaptador, no el esquema CMS provisionado. Hace falta un mapeo explícito sin transformar el payload atómico.

---

Status: code contract under reconciliation. The owner confirmed the Wix site currently contains `RawSourceOutbox` (schema revision 16, privileged CRUD/read permissions, zero items at the P0-03 read-back). This physical CMS schema does **not** match the adapter fields documented below. Do not treat this file's adapter schema as the provisioned CMS schema; reconcile the mapping before connecting producers.

## Live schema read-back — P0-03 (2026-12-13)

A read-only Wix Get Data Collection + Get Permissions check returned collection revision **16**, type **NATIVE**, 35 fields, and **0 items** (consistent Count). The collection metadata reports ADMIN for read/insert/update/remove; the separate Get Permissions endpoint reports CMS_EDITOR for itemRead/itemInsert/itemUpdate/itemRemove. Reconcile this role-label difference before production; neither response grants public access.

The physical collection has these required fields relevant to the writer:
- recordType, contentChecksum, occurredAt, eventId, attempt, transportItemId, createdAt, environment, status, serialized, fileName, relativePath, sourceDomain, eventKey, eventType, idempotencyKey, schemaVersion and payload (OBJECT).
- payloadHash, deliveryStatus, deliveryAttempts, nextAttemptAt, deliveredAt, lastDeliveryError, testRunId and provenance fields are also present.

**Confirmed incompatibility with the current adapter (no live insert was attempted):**
- reserveEvent() currently omits required attempt, transportItemId, eventType, idempotencyKey, schemaVersion and payload.
- It writes eventKey but does not map it to idempotencyKey, and writes serialized but does not provide the required payload OBJECT.
- markDelivered() adds transportItemId and attempt, but still does not provide all required fields; it also models a separate receipt row while the physical collection requires transportItemId/attempt even on a reservation.
- The adapter's internal status and receipt model is not mapped to the physical deliveryStatus/deliveryAttempts fields.

This is not safe to fix with invented placeholder values (for example a fake transportItemId) or by silently changing append-only semantics. Before any producer is connected, choose and test one explicit design: revise the physical schema in the development scope to support immutable reservation + receipt rows; or design a separately provisioned append-only collection with the required fields; or approve a different outbox lifecycle and update its threat model. Preserve the original serialized envelope and raw payload without projecting one into the other. The collection is empty, so no migration is required at this cut.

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
| `serialized` | TEXT | event only | Exact immutable serialized envelope |
| `status` | TEXT | yes | `PENDING` for reservation; `DELIVERED` for receipt |
| `transportItemId` | TEXT | receipt | SharePoint driveItem ID returned by Graph |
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
- The Wix RawSourceOutbox collection is not provisioned in a separate synthetic QA site.
- EXTERNAL_INTEGRATION_READ_ONLY=true remains in force; Graph writes are blocked.
- No live Wix, SharePoint, Power Automate, AEAT or historical-data side effects were executed.


## Addendum — live Wix schema read-back and adapter reconciliation (2026-12-13)

A later authenticated Wix Get Data Collection call returned HTTP 200 for RawSourceOutbox, revision 16, type NATIVE, and a strongly consistent item query returned zero records. The earlier revision-1 schema note is a creation-time snapshot, not the current revision.

The live schema contains the adapter fields and additional required fields. PR #1323 has now been merged and maps the required eventType, idempotencyKey, schemaVersion, payload, attempt and transportItemId fields. Pending event rows use attempt=0 and transportItemId=""; immutable receipts use attempt=1 and the actual Graph item ID. The payload is the envelope rawPayload object; serialized and contentChecksum remain the canonical envelope bytes/hash. eventType is required by the physical collection, so the adapter fails closed if absent.

No live items were inserted; collection item count remains zero. The schema revision and permissions were read only. The offline mapping does not prove a Wix Runtime insert/read-back.
