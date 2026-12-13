# RAW sequencer — atomicity decision and gate assessment

Date: 2026-12-13  
Base: `main` at `3d34c92f3ce346cc76acf79d0c095c9fdebfba80`  
Status: DESIGN DECISION + READ-ONLY GATE EVIDENCE · RELEASE NO-GO

## Executive decision

Do not add a timestamp-derived sequence, a process-local counter, or a read-max-then-insert allocator. None is safe under concurrent Wix Runtime invocations.

The existing `RawSourceOutbox` adapter guarantees deterministic idempotency per `eventKey`; it does not allocate a global sequence or a previous hash. Its current event reservation and delivery receipt are separate immutable rows. This is not a chain sequencer.

A single-document compare-and-swap (CAS) reservation is the only viable Wix-CMS candidate identified in the current data-access layer, but it is **not approved for implementation against the current physical collection yet**. The physical collection schema and adapter schema do not match, and the CMS field policy/size limits for the proposed control record have not been reconciled.

## Required chain contract

For one globally ordered stream, define:

- `sequence`: positive, monotonically increasing safe integer; never derived from wall-clock time.
- `eventKey`: existing canonical, length-prefixed source identity.
- `eventChecksum`: SHA-256 of the canonical serialized source envelope.
- `previousHash`: hash of the immediately preceding committed chain entry; genesis uses one documented constant.
- `entryHash`: SHA-256 over a versioned, unambiguous canonical tuple containing stream ID, sequence, eventKey, eventChecksum and previousHash.
- `reservationId`: deterministic idempotency identity for the same stream + eventKey + eventChecksum.
- `state`: explicit `RESERVED`, `COMMITTED`, or recoverable failure; never report committed before the immutable entry is durable.

The chain hash is an internal integrity mechanism. It is not an AEAT/Veri*Factu hash and must not be labelled as one.

## Candidate Wix-CMS protocol (single in-flight reservation)

This protocol is deliberately serialized. It favours correctness over throughput and prevents later sequence numbers overtaking an unresolved reservation.

1. Read the one stream-head control item with strong consistency. It contains committed sequence/hash, CAS version, and at most one pending reservation.
2. If the same `eventKey` is already pending or committed, compare the event checksum. Return the existing reservation/result for an exact retry; reject a different checksum as an idempotency conflict.
3. If another reservation is pending, return an explicit busy/recovery-required result. Do not allocate a later sequence.
4. Construct the next sequence and entry hash from the committed head.
5. Use one conditional `bulkPatchItems` operation on the single head item, with equality conditions on the exact prior version, committed sequence/hash and empty pending state. The same atomic patch stores the complete pending reservation (including the original serialized payload or a verified immutable payload reference), next sequence, previous hash and entry hash. Exactly one concurrent caller may win.
6. Persist the immutable sequenced entry under a deterministic ID derived from stream + sequence. On duplicate insert, read back and compare every identity/hash field; never overwrite.
7. CAS the head from that exact pending reservation to committed sequence/hash and clear pending. Only then may the next reservation proceed.
8. Recovery reads the head. If a pending reservation exists, it idempotently completes or verifies step 6, then finalizes step 7. It never allocates a new sequence for the same event.
9. Any unknown result, failed read, CAS miss, schema mismatch or checksum mismatch fails closed with a stable error code and trace correlation.

Crash semantics:
- Crash before step 5: no sequence was reserved.
- Crash after step 5 and before step 6: the durable head contains the complete pending reservation; recovery can finish it.
- Crash after step 6 and before step 7: recovery verifies the deterministic immutable entry and finalizes the head.
- A competing writer cannot pass step 3 while a pending reservation exists.
- A stale owner cannot finalize because every transition is fenced by the head version and exact pending identity.

This protocol is not a claim that two CMS rows are transactionally committed together. The atomic linearization point is the single head CAS; the pending reservation is the durable write-ahead record. The immutable entry is a recoverable projection of that reservation.

## Preconditions before implementation

All of the following are mandatory:

1. Reconcile the actual Wix `RawSourceOutbox` field schema with the adapter. Current documented physical fields include `eventId`, `eventType`, object `payload`, `idempotencyKey`, `deliveryStatus`, `deliveryAttempts`, `payloadHash`, and `contentChecksum`; the current adapter instead expects flat `recordType`, `eventKey`, `serialized`, `status`, and receipt rows. No silent schema assumptions.
2. Confirm whether the CMS collection supports the required object payload size and strong-consistency read semantics for the full pending reservation. If the full source envelope cannot fit safely in the CAS control item, use a separately proven transactional store or a provider primitive with atomic conditional create/update; do not store only a pointer to an uncommitted payload.
3. Review `dataAccessPolicy.js` allowlisting and `bulkPatchItems` conditions for the new head fields and state transitions. The current helper accepts only equality conditions and delegates one-item bulkPatch; verify Wix's actual concurrency semantics with official contract evidence and race tests.
4. Add deterministic concurrency tests with barriers (N simultaneous writers), exact retry, same key/different checksum, crash at every transition, stale owner, failed read, failed CAS, and recovery idempotency.
5. Prove a single chain head per intended stream. Do not silently partition by domain if the business requirement is one global order. If throughput later requires partitioning, approve the change as a different contract with one chain per explicit stream.
6. Keep sequence/hash fields out of the original atomic source payload. They belong to the technical custody envelope/ledger and must not mutate source facts.

## Why code is not changed in this PR

The physical collection schema is explicitly documented as different from the adapter contract. Implementing CAS against guessed fields would create a false green test: mocks would validate a shape not accepted by Wix CMS. The current adapter's deterministic insert proves event-key uniqueness only, not global sequence allocation.

The correct next code change is blocked on schema read-back plus a written field mapping and Wix contract evidence for the conditional patch semantics. No CMS schema, Wix collection, secrets, or Runtime configuration is changed here.

## Read-only evidence captured

### GitHub / code

- Repository HEAD at start of this work: `3d34c92f3ce346cc76acf79d0c095c9fdebfba80`.
- `src/backend/exports/rawSourceOutbox.js`: deterministic event reservation ID from `eventKey`; separate deterministic delivery receipt; strong read on duplicate; no sequence/head/hash-chain allocator.
- `src/backend/exports/rawSourceWriterCore.js`: calculates canonical envelope checksum, reserves the event, then dispatches Graph; no `sequence` or `previousHash`.
- `src/backend/dataAccess.js`: exposes `bulkPatchItems`; conditional filters are restricted to equality clauses; Wix bulkPatch is the only observed CAS-like primitive in this code path.
- `src/backend/exports/rawSourceWriter.js`: checks `EXTERNAL_INTEGRATION_READ_ONLY` before core invocation.
- Existing Layer 2 tests cover outbox idempotency/recovery and Graph checksum; they do not prove global sequence ordering or the Wix CMS CAS race semantics.

### SharePoint canonical site and library

Read-only Graph discovery using both connected SharePoint profiles resolved the same canonical site:
- Site: `MarianMadridCumplimiento`
- Library: `MarianMadrid_RegistroFiscal`
- Both profiles listed the same eight approved root folders, including `05_Paquetes_Gestoria_Trimestral` and `07_Laboral_RD8_2019`.
- The library root permission listing exposed the tenant's Members group and a connector-account principal; it did not identify effective membership for the two intended Marian identities. Empty/omitted role fields are not proof of effective access.

### Gate Q4 — labor folder ACL

- `marian@marianmadrid.onmicrosoft.com`: listing permissions for `07_Laboral_RD8_2019` returned HTTP 403 `accessDenied`.
- `admin@marianmadrid.es`: the same request returned an Owners group entry with role `owner`; it did not enumerate the gestor's effective permission.
- Result: **OPEN / BLOCKED**. Do not infer access from site discovery, library listing, or group names. Need a direct read test as the intended gestor identity and authoritative group membership/ACL evidence. No ACL changes were made.

## Pending gates — exact disposition

| Gate | Disposition | Evidence still required |
|---|---|---|
| Atomic global sequence + previous hash | OPEN / DESIGN SPECIFIED | Reconcile physical CMS schema, prove CAS semantics and run race/recovery tests |
| Outbox physical schema ↔ adapter | OPEN | Wix collection schema read-back and explicit no-loss field mapping |
| SharePoint root/library discovery | READ-ONLY PASS | Same canonical site and library resolved by both profiles |
| Root ACL effective identities | OPEN | Effective user/group membership and permission roles |
| Labor root ACL for Marian identity | OPEN / 403 | Intended identity access proof; no inferred group access |
| Q2 event-effect matrix | OPEN | Handler-by-handler side-effect inventory and replay/order analysis |
| Wix W1–W6 contract checks | OPEN | Version-matched official Wix docs and installed SDK contract tests |
| BOE N1–N5 fiscal/legal checks | OPEN | Exact applicable legal provisions and gestoría validation |
| Power Automate PA-01…PA-05 | DESIGN ONLY / OPEN | Tenant export of flows, states, triggers, owners, connection references, DLP and run history |
| Wix Runtime → Graph E2E | NOT RUN | Synthetic-only approved execution after all prior gates; read-back SHA-256 |
| Production approval | NO-GO | Separate explicit release approval after evidence review |

## Safety invariants retained

- `EXTERNAL_INTEGRATION_READ_ONLY=true`; no producer, writer, cron, webhook, flow, payment, refund, AEAT or external side effect is enabled.
- No Wix CMS schema or data was modified; no SharePoint file, folder, ACL or historical record was changed.
- No historical ledger, fiscal movement, labor record or finalized close is moved, edited or deleted.
- Synthetic records remain isolated/marked; this document does not authorize E2E writes.
- Git `main` is unchanged by this work; this document is delivered on a review branch only.

## Acceptance checklist for the next implementation PR

- [ ] Physical schema and adapter mapping signed off.
- [ ] Wix conditional patch semantics verified against current official API contract.
- [ ] CAS head item and immutable entry model reviewed against CMS size/field limits.
- [ ] Concurrency and crash-recovery tests pass against a faithful adapter contract.
- [ ] Layer 2 and full offline suites pass.
- [ ] SharePoint ACL for the intended gestor is evidenced on all eight roots, including labor.
- [ ] Q2 effects matrix and Wix/BOE checks have evidence references.
- [ ] No runtime or production switch changed.
