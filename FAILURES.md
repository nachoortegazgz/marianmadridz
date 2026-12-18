# FAILURES

## Reproduced Runtime failures
None evidenced in this iteration. No Test Site execution was performed; static findings are not relabelled as Runtime failures.

## Static findings requiring disposition
- `tpvAdminMigrations.web.js`: two explicitly administrative webMethods; repository search finds no frontend/automation call site. Classified as manual administrative invocation, not orphaned. Runtime use remains unverified.
- `events.js`: Wix-managed Bookings/eCommerce handlers remain exported. `RAW_SOURCE_CAPTURE_MODE="disabled"` disables RAW capture only; it is not an event-handler kill switch.

## Runtime acceptance still outstanding
- Authenticated Wix Test Site read-only E2E and SHA read-back.
- Wix Test Site write E2E with QA-prefixed synthetic records, only after CMS isolation and side-effect controls are confirmed.
- Runtime authorization, persistence/read-back, idempotency and event delivery evidence.


## Live Wix inspection — 2026-12-18 (read-only)

No Runtime failure is claimed: Preview E2E was not run. Verified environment findings:
- Site Context reports Draft, but does not expose the Preview URL or prove CMS Sandbox selection/isolation.
- Wix Payments is installed; the payments API returned 8 historical transactions, including one approved `com.wix.wixpay.us` credit-card transaction. Current gateway connection state is unknown; do not perform QA writes until Dashboard confirms the live provider is disconnected or the test path is otherwise proven unable to invoke it.
- `TransaccionesTPV` lacks QA marker fields present in `CajaActual` and `MovimientosCaja`; propagation is unverified.
- No `ProcessedEvents` collection exists in the inspected 45-collection inventory. Do not add a new collection without proving the current idempotency design cannot use an existing unique key.
- Runtime permissions, Member/no-Staff behavior, persistence, idempotency, Ticket Z and bridge handshake remain untested.

Evidence: [docs/WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md](docs/WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md).


## Wix environment distinction — verified official contract (2026-12-18)

- Do not equate Editor Preview and Test Site. Editor Preview can use optional Sandbox collections; Preview runs as Admin and cannot prove Member/no-Staff permissions.
- Test Site (`?rc=test-site`) shares the CMS database with Published; writes affect both revisions. It is not CMS isolation.
- Wix App collections may be Live-only even when Editor Preview uses Sandbox.
- The connected Site Context currently proves Draft/classic Editor/Velo only. It does not expose the Preview URL or per-collection Sandbox enablement.
- This is a configuration/evidence blocker, not a reproduced Runtime failure. Do not run writes until the exact environment and payment/external-effect controls are verified.
