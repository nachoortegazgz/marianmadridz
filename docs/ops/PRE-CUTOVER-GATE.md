# Pre-cutover gate — source invariants

Run `node scripts/ops/pre-cutover-gate.mjs --strict-live --cutover-date=YYYY-MM-DD`.

The strict gate checks source code, not Wix tenant state or Preview Runtime:
- `SHAREPOINT_SYNC_CONFIG.ENABLED` is explicitly declared `false` in `src/backend/internalConfig.js`.
- AEAT TPV fiscal writes are false; AEAT production approval is false; the only allowed environment is `TEST_EXTERNAL`.
- `DEPOSIT_POLICY` in `src/backend/internalConfig.js` explicitly declares `DEFAULT_DEPOSIT_TYPE: "FREE"`, `DEFAULT_DEPOSIT_AMOUNT_EUR: 0`, and `UNIVERSAL_CHANNELS_ENABLED: true`.
- No synthetic execution-trace creation or cleanup backdoor is exposed in application source.
- The Madrid-local cutover date has been reached.

The gate deliberately fails closed when a required policy is absent; a missing declaration is not treated as false or as proof of a universal service-level setting.

## Source declarations and remaining release controls

The SharePoint `ENABLED: false` declaration and `DEPOSIT_POLICY` are source contracts consumed by this gate. They do not, by themselves, prove that every incremental SharePoint invocation is runtime-blocked or that every native Wix Bookings service exposes the declared deposit/channel behavior. Validate those enforcement paths independently in Preview/Runtime and against Wix service configuration.

Historical/live read-backs distinguish visible fixed-price services from hidden NO_FEE F2 services; do not infer universal channel support from a subset. A source declaration is not a substitute for service-level read-back or owner acceptance.

This source gate does not replace authenticated Wix Editor Preview TPV handshake checks, Bookings Runtime checks, CMS read-back, or owner acceptance. A passing date and source gate alone never authorizes publication or production.


## Wix Editor Preview booking runner

The authenticated booking QA runner preserves the Editor Preview document URL when resolving internal routes and waits for the service title plus the `Reservar` CTA to appear in the rendered frame before continuing. A URL change alone is not proof of page hydration. This runner change remains separate from live booking submission, CMS reconciliation and release acceptance.
