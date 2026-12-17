# TPV backend

- Runtime: Wix Classic + Velo, JavaScript SDK v2.
- WebMethods are the public backend boundary; internal modules hold domain logic.
- `tpvVentas.web.js`: sales and sequential offline-payment workflow.
- `tpvCaja.web.js`: cash-register session and movement operations.
- `tpvCierres.web.js`: Ticket X and Z closing operations.
- `tpvRepository.js`: CMS persistence, ledger reads/writes, locks and projections.
- `tpvNativeCommerce.js`: Wix eCommerce Orders and payment/refund operations.
- `tpvCatalogo.web.js`: Wix Bookings/Stores catalog and CRM contact lookup.
- `tpvValidation.js` and core modules: pure domain validation/calculation.
- Amounts are represented in integer minor units.
- Authorization is enforced by backend staff/manager guards.
- Runtime acceptance remains pending; offline tests do not certify Wix Runtime.
