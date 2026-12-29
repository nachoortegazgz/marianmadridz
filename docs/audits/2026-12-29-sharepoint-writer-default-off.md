# HISTÓRICO / SUPERSEDIDO — SharePoint writer gate default-off

> Esta auditoría describe la decisión anterior de mantener un latch global. Queda supersedida por la instrucción explícita del propietario del 2026-12-29 y la PR `refactor/remove-sharepoint-global-sync-gate`. No usar como descripción del código propuesto actual.

# SharePoint writer gate — default off (2026-12-29)

## Finding

The checklist requires the external SharePoint sync to remain isolated and disabled. The current code no longer contained `SHAREPOINT_SYNC_CONFIG.ENABLED`, and `syncSharePointRegistryJob` called `runSharePointSync()` hourly. The runner had no global business-writer gate; it could acquire the lock, query Wix sources, upload Graph artifacts and advance cursors when deployed with credentials.

That state did not satisfy the current owner checklist or the project invariant prohibiting external writers/jobs without explicit approval and tenant gates.

## Change in this PR

- Restore `SHAREPOINT_SYNC_CONFIG.ENABLED: false`.
- Make `runSharePointSync()` return `SKIPPED / SHAREPOINT_SYNC_DISABLED` before lock acquisition, CMS queries, Graph upload, cursor writes or alerts unless explicitly enabled by an internal test adapter.
- Keep `dryRun: true` available as a read-only preflight while the writer is disabled.
- Offline tests use an explicit test-only override; production configuration remains false.
- The hourly job declaration may remain present, but its normal execution is a no-op until the owner-approved gate is changed. This PR does not activate the writer.

## Validation scope

CI validates the default-off branch and test-only override. This does not demonstrate Wix Runtime deployment, Graph app-only permissions, SharePoint ACLs, upload/read-back SHA-256, or E2E reconciliation. No SharePoint files, CMS cursors, locks, permissions, secrets, notifications or external records are changed by this PR.

## Required before any future activation

1. Explicit owner approval to activate the external writer.
2. Verified Entra app-only identity and `Sites.Selected` grant on the canonical SharePoint site/library.
3. Read-back of effective ACLs and canonical folder paths.
4. Wix Runtime preflight and isolated canary with SHA-256 upload/read-back.
5. Reconciliation evidence and a separately reviewed data-purpose/privacy mapping.
