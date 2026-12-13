# Wix producers and raw source-event audit

**Date:** 2026-12-13  
**Scope:** static review revalidated against repository `main` at `8e977591761926d9bbb4a2bbf8aee6b784c1944e` on 2026-12-13. The original audit was first drafted against `bbc453958ca2014c12cfc08190ada83f85876177`; the current file hashes below identify the re-read sources.  
**Method:** read-only source inspection. No Wix runtime writes, SharePoint writes, permission changes, secret changes, or flow activation.

## Executive finding

The repository contains backend domain handlers for Wix Bookings V2, Wix eCommerce, TPV, cash movements, refunds and timeclock. These handlers persist business projections, ledgers and idempotency markers. The inspected code does **not** persist the complete original event envelope or request DTO into an independent append-only raw-source outbox before domain normalization.

Therefore, the current domain ledger is not equivalent to the required atomic raw event archive. The next implementation should add a separate capture boundary and must not replace or alter reservation/payment/TPV business logic.

## 1. Reservations — Bookings V2

File: `src/backend/events.js`.

Exported Velo handlers:
- `wixBookings_onBookingCreated`
- `wixBookingsV2_onBookingConfirmed`
- `wixBookings_onBookingRescheduled`
- `wixBookingsV2_onBookingCanceled`

The handlers acquire an event claim, validate the Wix envelope, extract `eventId`, `bookingId` and booking entity, then synchronize the native booking to `CitasF2`. This is a projection used by the existing backend reservation workflow; it does not replace native Bookings V2.

**Gap:** `_normalizeBookingsEvent` extracts a subset, and `markEventAsProcessed` stores a bounded marker with event identity/type, processing timestamp, trace and selected metadata. The complete event payload is not stored. Add a raw append before projection, preserving the original envelope.

## 2. Orders and payments — Wix eCommerce

File: `src/backend/events.js`.

Exported handlers:
- `wixEcom_onOrderCreated`
- `wixEcom_onOrderPaymentStatusUpdated`
- `wixEcom_onOrderUpdated`
- `wixEcom_onOrderCanceled`

Observed behavior:
- `ORDER_CREATED` records an idempotency marker and line-item count. Wix native catalog owns inventory; no custom stock write occurs.
- `ORDER_PAYMENT_STATUS_UPDATED` resolves the native sales channel. Only verified `WEB` orders enter the automatic fiscal writer; other channels go to manual review. A paid order creates/recovers a movement identified by `ORDER-{orderId}`.
- Refund states trigger a read of Wix Order Transactions. `listTransactionsForSingleOrder` is used as the authoritative transaction source.
- `ORDER_CANCELED` updates linked booking projections and records a marker.

**Gap:** no complete order revision/event envelope or each payment transaction is archived as raw independently. The fiscal movement is a domain record, not a byte-preserving order/payment event copy.

## 3. Refunds

Files: `src/backend/events.js`, `src/backend/refundTransactions.js`.

Refund handling:
- Runs for `PARTIALLY_REFUNDED` and `FULLY_REFUNDED` order states.
- Reads the order's transactions from Wix.
- `resolveCompletedRefunds` defers nonterminal statuses and reconciles successful transaction amounts to the provider summary.
- The fiscal correction is idempotently identified by `REFUND-{orderId}-{refundId}`.

**Gap:** the original refund object and its full transaction array are interpreted to obtain refund ID and amount, but not persisted intact as raw. Store each refund and its original transaction payload separately; keep the fiscal correction as a derived record.

## 4. TPV, cash and Z closing

Files:
- `src/backend/tpv/tpvVentas.web.js`
- `src/backend/tpv/tpvNativeCommerce.js`
- `src/backend/tpv/tpvCierres.web.js`
- `src/backend/cajas.web.js`
- `src/backend/eventLog.js`

Observed writers:
- `registrarVenta` persists a TPV sale intent in `TransaccionesTPV`, creates a native Wix POS order, optionally adds an offline payment already received externally, then appends audit events.
- `registrarCobroVentaPendiente` persists partial-payment intent and reconciles it with the native order and cash ledger.
- `generarCierreZ` is the canonical TPV v3 Z-close writer.
- `registerManualTransaction` accepts a manual cash transaction and calls the fiscal ledger path.
- `registrarEventoEconomico` normalizes movement keys and enums, resolves catalog data and validates amounts before inserting `MovimientosCaja`.

**Gap:** these are domain writers, not raw capture. Capture the original authorized request DTO and relevant provider response/read-back before normalization, without duplicating any payment or cash action. Do not treat Wix Add Payments as a payment gateway charge or card-terminal authorization.

## 5. Inventory and stock

File: `src/backend/events.js`; Wix native order configuration also documented in `docs/TPV-UNIFIED-FLOW.md`.

The order-created handler explicitly sets `inventoryAuthority=WIX_CATALOG_OWNER` and `inventoryAction=NO_CUSTOM_STOCK_WRITE`. The TPV native-order path checks the Wix inventory update trigger and requires `ON_ORDER_PLACED`.

**Gap and correction:** no Velo inventory event handler was identified in `events.js`; this does not mean Wix lacks inventory events. The later GET-only native catalog audit confirms that Wix Catalog V3 documents REST webhooks for inventory item created/updated/updated-with-reason/stock-status-updated/deleted. Their effective app subscription, endpoint, delivery and retry behavior remain unverified. Capture those source events only after subscription and security checks; do not mirror or mutate Wix stock from the raw layer. Cost/valuation still needs its own purchase/source evidence.

## 6. Invoices

The Wix Invoices app is documented as installed, but the inspected repository does not show a producer that captures the original Wix Invoice object and original PDF/XML bytes. The fiscal ledger and quarterly C3 package do not prove original invoice document custody.

**Gap:** identify the native Wix Invoices APIs/events, source identifiers, revision behavior and document download method. Preserve original bytes and MIME/filename/size/hash separately from fiscal ledger and derived exports.

## 7. Supplier invoices / received documents

No Wix collection, writer or event producer for the original supplier invoice document was identified.

**Gap:** define an external document-intake process that captures the exact original file and receipt metadata. Never synthesize supplier invoices from payments or supplier master data.

## 8. Timeclock

File: `src/backend/horario.web.js`.

- `registrarFichaje` is a SiteMember web method.
- It builds and seals a record with SHA-256 and HMAC before insertion.
- `registrarAjusteHorario` is an Admin method.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` and `ADJUSTMENTS_ENABLED=false`.

**Gap:** the method constructs a sealed business record from authenticated context and options; the original request envelope is not preserved. Keep both gates disabled until isolated QA approval and capture the request DTO at the boundary without logging secrets.

## 9. Cross-cutting raw-source gap

- `WEBHOOK_CLAIM` provides concurrency/idempotency control; it is not raw storage.
- `WEBHOOK_EVENT` stores a marker with bounded metadata; it is not a full event archive.
- `CitasF2`, `MovimientosCaja`, `TransaccionesTPV`, `CajaActual` and `HistoricoCierresZ` are business projections/ledgers and retain their own transformation rules.
- C3 is a quarterly accounting package (`ACCOUNTING_QUARTERLY`); it normalizes records, converts money to minor units, converts tax rates to basis points and produces aggregates. It is not raw.
- `rawSharePointRouting.js` is only an allowlisted route resolver. It does not write or capture events.
- No independent per-domain raw outbox/writer was identified.

## Current-source revalidation (main `8e977591`)

The following source files were re-read on the current main commit:

- `src/backend/events.js` — SHA `2a532599e05fc88494c57d88a0ab88804bc38efe`.
- `src/backend/webhookEventClaims.js` — SHA `9ad986825a47ec319bc8a13362c91330fa8d2a2e`.
- `src/backend/tpv/tpvVentas.web.js` — SHA `b336e97ceca11de6ad95fabfb9a79701a76bfff3`.
- `src/backend/horario.web.js` — SHA `536975cc46bd05634b8f93d48e785aa8ada0451c`.
- `src/backend/exports/exportContract.js` — SHA `c75194c9b54528582f204677c7934004949c5e21`.

The source-level findings below remain valid for the reviewed files: Velo event handlers preserve the decoded object at entry but do not append it to an independent raw store; webhook claims and markers are idempotency metadata, not source copies; TPV/cash/timeclock methods remain business writers; C3 remains normalized/aggregated. The separate native Wix REST webhook inventory is documented in `RAW-SOURCE-P0-INVENTORY-2026-12-11.md` and `STATE-NOW.md`. It corrects the scope of the earlier Velo-only inventory, not the raw-capture gap.

## 10. Implementation sequence

1. Add a separate raw capture boundary before any handler projection/normalization.
2. Store the complete original event/request envelope, source system/domain, event type, stable entity/event ID, source revision when provided, original timestamps when provided, received timestamp, content type and raw serialized bytes/hash. Represent missing source fields as missing; never infer.
3. Use a dedicated append-only raw outbox, independent of `WEBHOOK_CLAIM`, `WEBHOOK_EVENT` and C3.
4. Use create-only storage and an idempotency key including source system, event type, event ID and source revision; preserve replays and concurrency evidence without overwriting the first source copy.
5. For TPV/cash/timeclock WebMethods, capture the authorized original DTO at the boundary before normalization; exclude credentials, bearer tokens and secrets.
6. Add separate native producers for Inventory and Wix Invoices only after validating their API/event schemas and permissions.
7. Define supplier-invoice document intake for original files.
8. Test synthetic QA round-trip for bytes, null vs absent, types, decimal precision, IDs, event order, duplicate delivery, concurrency and replay.
9. Only after QA isolation and ACL approval, test Wix → SharePoint → read-back and SHA-256 of original bytes.

## Safety decision

Keep `EXTERNAL_INTEGRATION_READ_ONLY=true`. Keep timeclock and AEAT fiscal writer gates closed. Do not write to the real fiscal library, change ACLs, move historical data, activate flows or enter production. This audit is static and does not prove that the repository SHA is deployed to Wix Runtime.
