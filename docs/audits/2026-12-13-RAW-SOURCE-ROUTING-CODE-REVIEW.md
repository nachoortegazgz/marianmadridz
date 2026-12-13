# Code review — raw-source routing follow-up — 2026-12-13

## Scope and baseline

Reviewed the current `main` implementation of:
- `src/backend/exports/rawSharePointRouting.js`
- `src/backend/tests/rawSharePointRouting.test.mjs`
- `docs/architecture/RAW-SOURCE-MONTHLY-ROUTING.md`
- `docs/architecture/RAW-SOURCE-EVENT-CONTRACTS.md`

The event contract defines ten source domains, including `invoices`. The route resolver exposed only nine domains and had no invoice route. The timestamp expression also escaped the fractional-second separator incorrectly, so valid ISO timestamps with fractional seconds were rejected despite the stated preservation requirements.

## Corrections proposed in this PR

1. Add an allowlisted `invoices` route under `09_Eventos_Operativos_Raw/07_Facturas`. This is a logical proposal only; no SharePoint folder is created and no physical structure is approved by this code change.
2. Correct ISO fractional-second parsing and add a test with nine fractional digits.
3. Expand the allowlist contract test from nine to ten domains and assert the invoice route.
4. Update the routing specification to enumerate all ten domains and clarify that issued/received invoices remain separate source events, without classification or consolidation.

## Tests

- Added/updated offline unit tests in `rawSharePointRouting.test.mjs`.
- Tests have **not** been executed in this session because no repository checkout/runtime is available through the connected GitHub integration.
- CI must run before merge. No claim of passing tests is made.

## Remaining code review — not covered by this PR

| Priority | Area | Required review |
|---|---|---|
| P0 | Raw event producers | Verify each Wix Bookings, Orders, Payments, TPV, Cash, Invoices, Refunds, Inventory, Labor and Documents producer against native source payloads and event availability. |
| P0 | Raw envelope/schema | Implement versioned JSON Schemas per domain; preserve absent vs null, types, precision, revisions, original IDs and document bytes. |
| P0 | Transformation exclusion | Prove raw capture never calls fiscal aggregators, normalizers, classifiers, totals or derived-document builders. |
| P0 | Delivery/outbox | Implement a separate raw outbox with event-level idempotency, append-only status, uncertain-timeout reconciliation and no overwrite. |
| P1 | SharePoint writer | Build a dedicated raw writer; do not reuse quarterly/normalized `sharePointGraph.js`. Verify bytes SHA-256 before and after read-back. |
| P1 | Permissions | Verify app-only `Sites.Selected` site grant and effective ACLs; segregate labor data and gestor-derived area. |
| P1 | Power Automate | Configure PA-01..PA-05 only after authenticated QA endpoint, unique EventKey, create-only semantics and read-back hash are proven. |
| P1 | Runtime | Compare Wix deployed bundle/source SHA and run synthetic Wix Runtime → SharePoint E2E only after explicit gate approval. |
| P2 | Governance | Obtain gestor/contable acceptance for source/derived zones, formats, retention and legal review. |

## Safety and deployment status

No Wix Runtime deployment, SharePoint folder creation, upload, ACL/secret change, Power Automate flow activation, cron activation or production delivery was performed. The existing read-only and NO-GO gates remain unchanged.
