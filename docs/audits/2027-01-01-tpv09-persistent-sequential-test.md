# TPV-09 persistent sequential payment contract — 2027-01-01

The Layer 2 test `src/backend/tests/tpv-09-persistent-sequential.integration.test.mjs` invokes the actual Velo WebMethods against the repository's persistent Wix CMS mock:

1. Opens an offline TPV session.
2. Seeds one pending 100 EUR sale linked to a simulated Wix eCommerce order.
3. Calls `registrarCobroVentaPendiente` in three separate requests: 30 EUR cash, 50 EUR external card and 20 EUR Bizum.
4. Reads back the sale, payment ledger, physical `MovimientosCaja` entries and native-order payment status after each request.
5. Verifies that `generarCierreZ` rejects the session while the sale has an unpaid balance, then closes successfully after the three independently persisted tenders sum to 100 EUR.

The Wix Orders/Transactions API is replaced by a stateful in-memory test double; no external payment gateway or Wix tenant is called. The test does not execute fiscal remittance or customer notifications. A passing CI result proves the offline integration contract only, not Wix Runtime behavior.

## Defect exposed and corrected

The real session-opening WebMethod exposed a production defect in `tpvRepository.js`: `_fingerprintOf()` returned stable JSON serialization, while the TPV physical-envelope validator requires a 64-character SHA-256 `requestFingerprint`. This prevented the opening movement from passing CMS validation after the session projection had already been persisted. The helper now returns SHA-256 of the stable serialization; the same digest is used for idempotency comparison and the CajaActual session envelope. The integration test exercises the actual session-opening WebMethod and its read-back, so this defect cannot be hidden by manually seeding an open session.
