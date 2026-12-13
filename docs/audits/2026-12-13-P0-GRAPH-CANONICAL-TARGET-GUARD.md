# P0 — Graph destination canonical guard

**Date:** 2026-12-13  
**Status:** merged in PR #1333 (`d30262dcd4af9e9b2e0c832f9374ca304dcf6cba`); PR CI and post-merge CI passed. Wix deployment and Runtime status read-back remain pending.  
**Production:** NO-GO. `EXTERNAL_INTEGRATION_READ_ONLY=true`.

## Finding

The current `sharePointGraph.js` reads `SECRETS.GRAPH_SITE_ID` and `SECRETS.GRAPH_DRIVE_ID`. It does not contain hard-coded `RAW_QA_SITE_ID`/`RAW_QA_DRIVE_ID` constants, and `RAW_QA_LIBRARY_NAME` aliases `TARGET_LIBRARY_NAME = MarianMadrid_RegistroFiscal`. The secret values were not read; therefore the effective Wix Runtime destination was not proven.

The code previously selected the configured drive by ID and library name, but did not compare the secret site/drive IDs with the canonical site and drive verified through the SharePoint connector. A stale or incorrect secret could therefore point the transport to another site.

## Canonical destination independently verified

Read-only SharePoint `get_site` and `list_site_drives` confirmed:

- Site: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`
- Library: `MarianMadrid_RegistroFiscal`
- Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`

These identifiers are destination metadata, not credentials. No client secret, token, or secret value was read or written.

## Correction

The code change:

1. Pins the canonical site ID and drive ID as non-secret constants.
2. Adds `isCanonicalSharePointTarget(siteId, driveId)` and a fail-closed assertion.
3. Enforces the assertion before requesting a Graph token in all three transport paths:
   - C3 synthetic package.
   - RAW JSON artifact.
   - RAW binary artifact.
4. Extends `getSharePointConfigurationStatus()` with `targetMatchesCanonical`. It returns only a boolean and secret-name diagnostics; it never returns or logs secret values.
5. Keeps the existing create-only upload, path allowlist, `_QA_SINTETICO` prefix and read-back checksum checks.

If either configured ID differs from the canonical pair, transport stops before Graph authentication with a specific noncanonical-target error.

## Tests

- Contract test pins the constants and asserts all three transport paths invoke the guard.
- Offline integration test verifies the status diagnostic reports a boolean without exposing IDs.
- Offline integration test changes the mocked site secret to a revoked value and verifies C3 rejects it before any Graph/network call.
- Raw JSON and binary writes remain blocked by `EXTERNAL_INTEGRATION_READ_ONLY=true`.

CI must pass before merge. A successful offline test does not prove that the deployed Wix Secrets Manager values match the canonical pair. After Wix deployment, call `getSharePointConfigurationStatus()` and require `targetMatchesCanonical === true` before any separately authorized synthetic E2E.

## Remaining gates

- Actual secret values remain unread and Runtime destination remains unverified until the status function is deployed and called.
- The app-only `Sites.Selected` grant on the canonical site is not proven by delegated SharePoint listing.
- The physical `_QA_SINTETICO` subtrees are not yet provisioned under roots 05, 06, 07 and 08. The transport must continue to fail closed until ACL review and exact-drive provisioning.
- No Wix, Graph, SharePoint, Power Automate or historical-data writes were performed.
- No ACLs, secrets, site IDs, drive IDs or permissions were changed.

**Decision:** this guard is necessary before any Wix Runtime Graph delivery, but it does not authorize or enable delivery. Production remains NO-GO.
