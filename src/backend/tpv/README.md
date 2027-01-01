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
WebMethods use `Permissions.Anyone` as transport only. Each protected method enforces the central backend guard. MEMBER requires an active token whose subject matches the current member; server-side `currentMember.getRoles()` matches STAFF by the immutable Wix role ID `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`, owner by immutable Wix role ID `3a929562-bc31-46ac-8799-6daec4be5db2` and system Admin as manager. USER is a separate path: exact site-scoped developer allowlist or a Bookings Staff mapping with exact `wixUserId`, resource and allowlisted website role, independent of connection status; do not use `currentMember.getRoles()` for USER. Manager-only operations require owner/Admin authority. `getTpvAccessContext()` may remain available to backend integrations, but `#htmlTPV` does not consume roles/capabilities and does not hide or disable controls by identity. Page visibility/access is controlled only by native Wix Members page ACL. Backend WebMethod guards remain a separate server-side integrity/security boundary and are not UI filters.

### Capability and control visibility
- `#htmlTPV` renders the same complete control surface for every visitor who has reached the page through Wix native ACL; it contains no role/capability visibility policy.
- Operational preconditions remain: active cash session, valid quote, non-empty ticket, no pending request, valid amount/reference and other domain rules.
- Privileged WebMethods continue to enforce backend guards even though the corresponding controls remain visible. A denied operation is reported by the backend; the HTML does not pre-hide the control.

### CMS ACL boundary (live read-only check 2026-12-31)
- `CajaActual`, `ControlOperativo`, `TransaccionesTPV`, `MovimientosCaja`, `HistoricoCierresZ` and `CitasF2`: item-level read/insert/update/remove all `PRIVILEGED`, no special grants.
- `ServiciosCatalogo` and `ComplementosCatalogo`: item-level operations all `CMS_EDITOR`, no special grants. A TPV staff role does not itself grant CMS Editor access.
- Backend Wix Data access uses `auth.elevate` behind `dataAccess.js`; `dataAccessPolicy.js` and `data.js` enforce writer allowlists, validation and append-only invariants. No HTML direct CMS writes.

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
