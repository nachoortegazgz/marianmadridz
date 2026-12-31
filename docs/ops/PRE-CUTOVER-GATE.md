# Pre-cutover gate — source invariants

Run `node scripts/ops/pre-cutover-gate.mjs --strict-live --cutover-date=YYYY-MM-DD`.

The strict gate checks source code, not Wix tenant state or Preview Runtime:
- SharePoint global writer flag is explicitly declared false.
- AEAT TPV fiscal writes and AEAT production approval are false.
- Booking deposit policy explicitly declares EUR 0 and both ONLINE / IN_PERSON channels universally enabled.
- No synthetic execution-trace creation or cleanup backdoor is exposed in application source.
- The Madrid-local cutover date has been reached.

The gate deliberately fails closed when a required policy is absent; a missing declaration is not treated as false or as proof of a universal service-level setting.

## Known blockers on baseline 11224e2f08e4d5b8652907d6f61ba1be623eb049

The SharePoint global `ENABLED` property was removed in PR #2308 while the incremental cron continued to invoke the sync runner. The requested false latch is therefore not declared in the current source.

The current booking source does not declare a canonical zero-deposit policy or a universal ONLINE + IN_PERSON policy. Historical/live read-backs also distinguish visible fixed-price services from hidden NO_FEE F2 services; do not infer universal channel support from a subset. Resolve the product policy and native Wix service configuration before expecting `STRICT_LIVE_PASS`.

This source gate does not replace authenticated Wix Editor Preview TPV handshake checks, Bookings Runtime checks, CMS read-back, or owner acceptance. A passing date and source gate alone never authorizes publication or production.
