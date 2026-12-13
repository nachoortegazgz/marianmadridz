# Q2 — Wix event effect matrix and RAW capture gap

Date: 2026-12-13  
Scope: current main static code review of eight claimed Wix backend event handlers.  
Status: STATIC INVENTORY COMPLETE · RAW EVENT CAPTURE NOT CONNECTED · RUNTIME ORDER/REPLAY NOT CERTIFIED

## Common claim boundary

All eight public event exports route through _runClaimedWixEvent in src/backend/events.js (around lines 3561–3645). It requires metadata.id, supplies eventType/traceId and calls runWithWebhookEventClaim. The claim implementation in src/backend/webhookEventClaims.js (acquire around line 78, complete around 198, release around 220, wrapper around 240) uses a deterministic event claim and version/CAS fencing to suppress duplicate processing and release/recover failed claims.

This is per-event idempotency, not:
- a global sequence across booking, order and payment domains;
- a total order guarantee between different event IDs;
- exactly-once execution of every external side effect;
- a durable copy of the complete original Wix event payload.

The fallback marker written by _runClaimedWixEvent records outcome/reason and orderId/bookingId metadata. It is not a RAW source event envelope. The static code search found no production/domain call to writeRawSourceEvent/writeRawSourceEventCore; the RAW writer is still isolated behind EXTERNAL_INTEGRATION_READ_ONLY=true.

## Handler-by-handler effects

| Event | Handler | Confirmed effects in code | Ordering/replay guard | Remaining risk / gate |
|---|---|---|---|---|
| BOOKING_CREATED | _handleWixBookingsV2_onBookingCreated (events.js ~1292) | Validates native booking; synchronizes/creates CitasF2 projection with PENDING or CONFIRMED status; writes processed marker. | Event claim; duplicate replay checks CitasF2 and repairs missing projection; a late CREATED event does not downgrade CONFIRMED. | No full raw payload capture; Wix Runtime delivery/order not exercised. |
| BOOKING_CONFIRMED | _handleWixBookingsV2_onBookingConfirmed (~1221) | Synchronizes native booking into CitasF2 and records service/ledger provenance marker. | Event claim; duplicate replay checks projection and attempts repair if marker exists but projection is missing. | Projection sync is not globally ordered against other event IDs; no RAW envelope capture. |
| BOOKING_RESCHEDULED | _handleWixBookingsV2_onBookingRescheduled (~1449) | Reads CitasF2, validates increasing native revision, updates slot/time/resource/schedule/service and revision; emits operational alert for dual-booking mismatch; marks event. | Event claim; stale revision ignored; missing CitasF2 row or incomplete slot fails closed and retries. | Alert side effect may be repeated across different event IDs; no global ordering; no RAW capture. |
| BOOKING_CANCELED | _handleWixBookingsV2_onBookingCanceled (~1635) | Reads previous CitasF2 and fiscal movement; for a paid eligible booking/pair, creates a new rectification/refund movement or queues recovery if original movement is missing/ambiguous; updates CitasF2 status; updates dual-cancel flag; marks event. | Event claim; replay reconciles CitasF2 instead of blindly skipping; fiscal transactionId is deterministic/idempotent. | Requires sibling cancellation for dual bookings; recovery queue and operational alerts need Runtime evidence. Original movement is not edited in the normal rectification path. |
| ORDER_CREATED | _handleWixEcom_onOrderCreated (~1896) | Correlates native order ID to linked CitasF2 rows; updates only orderId/correlation metadata; marks event. Does not write custom stock or set payment/booking status. | Event claim; marker check; independent reconciler check; strong read and conflict detection for existing orderId. | No RAW capture; native Wix order reconciliation runtime not tested. |
| ORDER_PAYMENT_STATUS_UPDATED | _handleWixEcom_onOrderPaymentStatusUpdated (~2037) | Re-resolves native order/channel. WEB + PAID booking-only orders can create fiscal EventLog movement. Refund statuses update linked CitasF2 refund projection and call processOrderRefundTransactions. Unsupported/mixed composition routes to manual review. Non-WEB channel routes to manual review. | Event claim; strong read of native order/channel; transactionId/idempotency and refund amount limits in fiscal writer; retries around projection sync. | Event order relative to ORDER_CREATED may invert; not globally sequenced. Fiscal path must remain gated and runtime untested. |
| ORDER_UPDATED | _handleWixEcom_onOrderUpdated (~2889) | Handles only PARTIALLY_REFUNDED/FULLY_REFUNDED states; verifies channel; updates CitasF2 refund status; creates new refund transaction(s); marks event. | Event claim; duplicate marker; strong native order/channel resolution; transaction-level idempotency. | Does not process generic order updates; no RAW capture; no global ordering. |
| ORDER_CANCELED | _handleWixEcom_onOrderCanceled (~2966) | Expands linked/paired booking IDs, sets CitasF2 booking status CANCELED and writes event marker. Wix native catalog owns stock cancellation/restock; this handler does not write stock. | Event claim; duplicate marker; pair expansion. | Does not itself create fiscal refund movement; payment/refund event remains separate. No RAW capture or Runtime order proof. |

## Important architecture conclusions

1. CitasF2 is a projection of Wix Bookings state; it is not the native booking source of truth.
2. Wix Stores Catalog V3 remains the native stock authority. These handlers do not decrement or mirror custom stock.
3. ORDER_CREATED is correlation only; payment/fiscal effects belong to ORDER_PAYMENT_STATUS_UPDATED and refund handling.
4. Refunds/rectifications are new fiscal movement entries with transaction IDs; do not mutate original sales/ledger rows.
5. The event claim is per eventId + eventType. Different event IDs for the same order/booking can still arrive in any order. Revision checks and deterministic transaction IDs reduce specific risks but do not establish a total order.
6. _runClaimedWixEvent fallback marker is metadata, not raw capture. A future raw integration must capture the original event before domain normalization and must not rely on the claim record as a substitute.

## Closure checklist

- [x] Inventory eight public handlers and their static domain effects.
- [x] Identify claim/fencing boundary and distinguish it from total ordering.
- [x] Identify inventory authority and no-custom-stock-write behavior.
- [x] Identify fiscal refund/rectification write paths and append-only intent.
- [ ] Connect RAW capture to every required Wix event source, preserving original payload before normalization.
- [ ] Define source contracts for booking/order/payment/cashier event families and validate actual emitted payloads in Runtime.
- [ ] Test event reordering, duplicate delivery, claim expiry/stale owner, refund replay, and booking dual-pair cancellation in isolated synthetic Runtime.
- [ ] Prove no event is acknowledged as success before durable RAW reservation and required domain effects.
- [ ] Keep production latch enabled until all above gates pass.

## Safety

No event subscriptions, producers, writers, cron, webhooks or external effects were enabled by this audit. No Wix CMS or SharePoint data was written. EXTERNAL_INTEGRATION_READ_ONLY=true. RELEASE NO-GO.
