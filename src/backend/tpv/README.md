# TPV v3 — Wix Classic + Velo

## Architecture
- `#htmlTPV.txt`: presentation and user intent; no authorization, pricing authority or direct CMS writes.
- `src/public/tpvPageController.js`: HTML bridge and orchestration only.
- `tpvVentas.web.js`: sale/order and sequential partial-payment orchestration.
- `tpvRepository.js`: canonical persistence, append-only physical ledger, idempotency, audit and shared session/projection locks.
- `tpvCaja.web.js`: session opening, state and `CajaActual` projection; reads never bootstrap state.
- `tpvCierres.web.js`: Ticket X and the sole operational Cierre Z writer.
- `tpvCierresCore.js`: pure session summary and six-method count reconciliation.
- `tpvRefunds.web.js` + `tpvRefundCore.js`: cash refund workflow and refund invariants.
- `tpvNativeCommerce.js`: Wix Orders/Order Transactions adapter; card/Bizum are externally confirmed and annotated, not PSP-captured.

## Touch UI and native Wix wiring
- `#htmlTPV.txt` is a touch-first modular grid. The payment keypad edits only the existing `paymentAmount` field and reuses the established validation/summary path; it does not introduce a CMS writer or new payment WebMethod.
- Catalog services come from Wix Bookings Services V2; products/variants come from Stores Catalog V3; customer lookup comes from Wix CRM Contacts V5. Do not use `ServiciosCatalogo` or `ComplementosCatalogo` as an alternative sale-price authority.
- Sale preparation uses the Wix tax calculator. Native orders and order transactions are the commerce record; the TPV CMS collections preserve its own intent, physical cash ledger, session projection, locks and audit.
- V1 payment choices remain cash, externally confirmed card and externally confirmed Bizum. Card/Bizum are not captured by this widget and a Wix offline payment annotation is not PSP settlement.
- UI control-to-WebMethod mapping, tenant collection counts, Bookings/Stores catalog ID reconciliation and remaining Runtime gaps are documented in [TPV UI / Wix reconciliation audit](../../../docs/audits/2026-12-31-tpv-ui-native-wix-reconciliation.md).

## Authorization
WebMethods use `Permissions.Anyone` as transport only. Each protected method enforces the central backend guard. MEMBER and USER require an active Wix identity and server-side role lookup; STAFF is matched by the configured role ID, PROPIETARIO by the approved owner role and system Admin by its Wix role. USER token alone is not authorization. Bookings Staff is optional attribution, not an authorization source. Manager-only operations additionally require PROPIETARIO/Admin. Do not add a second frontend guard or role allowlist.

## Data authority and invariants
- Wix Bookings, catalog, Orders and native payment records remain authoritative for their native domains.
- `TransaccionesTPV` stores sale intent/state; it is not proof of receipt.
- `MovimientosCaja` is the append-only physical cash ledger.
- `CajaActual` is a projection protected by the shared lock; never write it directly from CMS or UI.
- `ControlOperativo` stores locks, idempotency and audit controls.
- `HistoricoCierresZ` is historical read-only; it is not the Cierre Z writer.
- All new synthetic records require the canonical `PRUEBA-AAAAMMDD-XXXXXXX` marker. Legacy `QA-...` markers remain readable for reconciliation. Never infer test nature from date, status, amount or environment.

## Release boundary
- MVP methods: cash, externally confirmed card, externally confirmed Bizum, sequential mixed payments, cash refunds, cash movements, Ticket X and Cierre Z.
- A Wix Order payment record is not a card/Bizum capture or PSP authorization.
- No fiscal writer, AEAT submission, notification, automation or real payment is enabled by this README.
- Release remains NO-GO until authenticated Wix Runtime, RBAC, idempotency/concurrency, persistence read-back, reconciliation and owner acceptance pass on the exact deployed SHA.

References: [TPV flow](../../../docs/TPV-UNIFIED-FLOW.md) · [Development guide](../../../docs/TPV-DEVELOPMENT-GUIDE.md) · [QA policy](../../../docs/QA-TESTING-POLICY.md) · [State](../../../docs/STATE-NOW.md).
