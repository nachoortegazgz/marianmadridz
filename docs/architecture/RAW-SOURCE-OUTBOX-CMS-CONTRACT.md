> **SUPERSEDIDO — NO OPERATIVO (decisión del propietario 2026-12-22):** la colección CMS `RawSourceOutbox` fue retirada. No recrear, aprovisionar, escribir ni reactivar esta colección o sus writers. Este archivo se conserva únicamente como antecedente de diseño; no constituye contrato vigente ni tarea de implementación. La decisión actual y la prueba de regresión propuesta se registran en [STATE-NOW](../STATE-NOW.md) y PR [#1892](https://github.com/nachoortegazgz/marianmadridz/pull/1892).

> **RETIRADO — 2026-12-22:** este contrato de RawSourceOutbox describe un componente que el propietario ordenó eliminar. No crear ni migrar la colección, no insertar datos, no usar el adaptador ni recuperar eventos. La colección fue eliminada de CMS (DELETE 200; GET 404 WDE0025) tras confirmar 0 registros. El documento se conserva como evidencia histórica, no como contrato vigente. La autoridad permanece en las colecciones Wix originales. Ver STATE-NOW y arquitectura técnica vigente.

> **Reconciliación vigente 2026-12-21:** las referencias históricas a `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` describen latches retirados de main, no gates efectivos actuales. Existen call sites parciales de productores (events, bookingSaga, TPV), pero el writer predeterminado no inyecta el adaptador Outbox requerido por `rawSourceWriterCore.js` y devuelve `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`. El wrapper fuerza `synthetic-qa`; no habilitar Graph ni inferir captura persistida. Consultar [STATE-NOW](../STATE-NOW.md) y [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia).

> **NOTA DE ALCANCE — 2026-12-17:** este documento refleja el contrato/código de la fase sintética anterior, que todavía contiene filtros `synthetic-qa`. No representa el contrato objetivo de la biblioteca real. La migración del envelope/outbox/writer/recovery está pendiente y se especifica en [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md, sección 12.11](POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md). No ejecutar escrituras ni cambiar gates basándose únicamente en este documento.

---

# Raw Source Outbox — Wix CMS Contract

> **RECTIFICACIÓN 2026-12-13:** el esquema físico real usa `eventId`, `eventType`, `payload` (OBJECT), `idempotencyKey`, `deliveryStatus`, `deliveryAttempts`, `payloadHash` y `contentChecksum`, entre otros campos. El adaptador implementa el mapeo de los campos obligatorios. El campo CMS `payload` está sin cifrar y se usa únicamente como puntero técnico no sensible; el payload de origen completo permanece dentro de `serialized`, cifrado e inmutable.

---

Status: adapter mapping aligned with the observed Wix CMS schema revision 19. The collection has 35 fields and zero items. Collection metadata reports ADMIN; the latest Data Permissions read-back reports PRIVILEGED for item read/insert/update/remove. The mapping is covered by memoryStore tests but still requires a synthetic Wix CMS insert/read-back before producers can be connected. The CMS payload OBJECT is unencrypted, so the adapter stores only a non-sensitive pointer there; the full raw envelope is preserved in the encrypted serialized field.

## Initial live schema read-back — revision 18 (superseded by revision 19 addendum)

Read-only Wix Get Data Collection + Get Permissions, revalidated after the first P0-03 read:
- Collection revision **18**, type **NATIVE**, 35 fields, **0 items** (Count with consistentRead).
- Required fields: recordType, contentChecksum, occurredAt, eventId, createdAt, environment, status, serialized, fileName, relativePath, sourceDomain, eventKey, eventType, idempotencyKey, schemaVersion and payload (OBJECT).
- attempt and transportItemId are now optional and immutable; they are receipt-only fields.
- serialized is TEXT, required, encrypted and immutable.
- payload is OBJECT, required, currently unencrypted.
- Collection metadata reports ADMIN for read/insert/update/remove; Get Permissions reports CMS_EDITOR for itemRead/itemInsert/itemUpdate/itemRemove. Reconcile this role-label difference before production; neither response grants public access.

**Adapter mapping:** the full current rawSourceOutbox.js implementation already maps eventType, idempotencyKey, schemaVersion and the CMS payload field; reservation and receipt records are separate. The first P0-03 report incorrectly stated that these required fields were missing because it did not inspect the complete adapter/test. That finding is withdrawn.

**Privacy correction in this PR:** the adapter now stores only non-sensitive pointer metadata (storageField + contentChecksum) in the unencrypted payload field. The complete rawPayload remains unchanged inside serialized. Pending reservations omit receipt-only attempt/transportItemId; receipts contain the actual attempt and Graph item ID.

No live insert has been attempted. The physical collection remains empty. The adapter is covered by memoryStore tests; those tests do not prove Wix Runtime/CMS insertion. A synthetic live insert remains blocked by EXTERNAL_INTEGRATION_READ_ONLY=true.

## Collection identity

- Collection ID: `RawSourceOutbox`
- Display name: `RAW Source Outbox`
- Data owner: integration runtime
- Purpose: technical delivery ledger only; never an accounting classification or a gestoría output.
- Write model: append-only. No update, save, delete, bulk update or bulk delete.

## Permissions

- Collection metadata: read/insert/update/remove = ADMIN.
- Get Permissions endpoint: itemRead/itemInsert/itemUpdate/itemRemove = CMS_EDITOR.
- The initial role-label difference was superseded by the latest revision-19 Data Permissions read-back below; treat the collection as privileged-only.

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
| `serialized` | TEXT | event and receipt | Exact immutable serialized envelope; encrypted at rest and immutable |
| `payload` | OBJECT | yes | Non-sensitive pointer to the encrypted serialized field; must not duplicate personal/raw source values |
| `attempt` | NUMBER | receipt | Immutable delivery attempt number; absent on reservation |
| `transportItemId` | TEXT | receipt | Actual Microsoft Graph driveItem ID; absent on reservation |
| `status` | TEXT | yes | `PENDING` for reservation; `DELIVERED` for receipt |
| `webUrl` | URL | receipt | Graph-provided item URL |
| `deliveryStatus` | TEXT | no | Technical delivery state, if used by the adapter |
| `deliveryAttempts` | NUMBER | no | Technical attempt count, if used by the adapter |
| `nextAttemptAt` | DATETIME | no | Retry scheduling metadata |
| `deliveredAt` | DATETIME | no | Verified delivery timestamp |
| `lastDeliveryError` | TEXT | no | Last transport error metadata |
| `payloadHash` | TEXT | no | Optional checksum of payload representation |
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
- Current receipt identity is fixed to `_delivered_1` and markDelivered writes attempt=1. Failed transport attempts do not yet create immutable attempt rows or increment a durable attempt counter. Do not enable automatic retry until this ledger is implemented and tested.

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
- No se ha acreditado una separación sintética aislada dentro del único sitio/biblioteca canónicos aprobados. No crear un segundo sitio QA; resolver subárbol y ACL en el destino canónico conforme a STATE-NOW.
- EXTERNAL_INTEGRATION_READ_ONLY=true remains in force; Graph writes are blocked.
- No live Wix, SharePoint, Power Automate, AEAT or historical-data side effects were executed.


## Addendum — live schema revision 19 and effective permissions (2026-12-13, latest read-back)

The latest authenticated Wix Get Data Collection read supersedes the revision-18 snapshot above:
- RawSourceOutbox revision 19, 35 fields, NATIVE, strongly consistent count 0.
- serialized is TEXT, required, encrypted and immutable; it holds the complete canonical envelope and original rawPayload.
- payload is OBJECT, required, unencrypted; current adapter stores only {storageField:"serialized", contentChecksum}. Never duplicate personal/raw source values into this field.
- attempt and transportItemId are optional, immutable receipt-only fields.
- Data Permissions API read-back: itemRead/itemInsert/itemUpdate/itemRemove = PRIVILEGED; specialPermissions empty. This supersedes the earlier CMS_EDITOR observation.
- No Wix item insert/read-back was performed. The collection remains empty.

The current main implementation must be evaluated at the HEAD recorded in STATE-NOW; this historical commit reference is not a live baseline. Offline memoryStore tests do not prove Wix Runtime/CMS insertion. P0-03 remains BLOCKED until synthetic insert/read-back, binary outbox/recovery, authentic fixtures and producers are verified.

## Addendum — live Wix schema revalidation (2026-12-17)

Authenticated, strongly consistent Wix Data Collection read of RawSourceOutbox:
- Collection ID RawSourceOutbox; revision 19; type NATIVE; updatedDate 2026-12-13T20:14:41.374Z; 35 fields.
- Configured collection permissions returned by Get Data Collection: read/insert/update/remove = ADMIN. The separate allowedDataPermissions booleans are the current caller's allowed operations, not public access levels.
- serialized: TEXT, required, encrypted=true, immutable=true. It contains the canonical serialized envelope and rawPayload; encryption is configured at the Wix field level, not implemented by JavaScript in rawSourceWriterCore.
- payload: OBJECT, required, encrypted=false. The adapter stores only the pointer {storageField:"serialized", contentChecksum}; no raw payload duplication.
- Strongly consistent Count Data Items returned totalCount=0. No insert, update, delete, or schema mutation was performed.
- The current collection metadata confirms that a duplicate collection must not be created. Runtime producer capture and SharePoint Graph delivery remain disabled; collection existence and encryption configuration do not prove an E2E write.

## Addendum — índices Wix y semántica de idempotencia (2026-12-17)

ListIndexes(RawSourceOutbox) devuelve únicamente dos índices SYSTEM activos: _createdDate DESC y _id ASC. No hay índices USER/AUTO sobre eventKey, recordType, status, environment, createdAt o deliveredAt.

Esto no significa que la reserva sea no idempotente: rawSourceOutbox reserva cada evento con _id determinista raw_<SHA256(eventKey)> y `insertOrRead` verifica eventKey + contentChecksum tras una colisión. El delivery receipt usa otro _id determinista raw_<SHA256(eventKey)>_delivered_1 y comparte intencionadamente el mismo eventKey que el evento. Por tanto, **no crear un índice unique sobre eventKey**: impediría guardar el receipt.

Las pruebas offline cubren dos reservas concurrentes con un único owner y un duplicado, y conflicto de checksum fail-closed. La documentación de Insert Data Item no especifica aquí el conflicto por `_id` duplicado; por tanto, la unicidad/colisión real del CMS Wix y el read-back tras respuesta perdida siguen pendientes de Runtime sintético.

El único punto de rendimiento pendiente es la consulta listPending/listRecentDeliveredReceipts, que filtra por recordType/status/environment y ordena por createdAt/deliveredAt/eventKey sin índices compuestos. No bloquea la idempotencia por _id; revisar un índice compuesto no único antes de volumen productivo y solo tras medir.
