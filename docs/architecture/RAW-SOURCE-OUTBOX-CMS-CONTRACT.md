# Raw Source Outbox — Wix CMS Contract

Status: implementation contract for the isolated RAW writer. The CMS collection is not provisioned in the live site by this change.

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
6. A pending reservation is durable across worker termination. Automated lease-based recovery is a separate gate and is not claimed by this implementation.

## Safety boundary

- This contract does not create the collection in the live Wix site.
- `EXTERNAL_INTEGRATION_READ_ONLY=true` remains unchanged.
- No production SharePoint writes, Wix producer hooks, AEAT calls or historical data migrations are enabled.
- The collection must be provisioned in an isolated synthetic QA site/environment before runtime activation.
