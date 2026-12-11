# Copilot instructions — Marian Madrid

Read [STATE-NOW](../docs/STATE-NOW.md), [PROJECT-DIRECTIVES](../docs/PROJECT-DIRECTIVES.md), [QA-TESTING-POLICY](../docs/QA-TESTING-POLICY.md), and the contract/README for the module being changed. Do not treat historical handoffs or audit recommendations as current facts.

## Project baseline
Wix Editor clásico + Velo + JavaScript SDK V2. Wix Apps own native domains; Wix CMS owns project entities/projections; GitHub owns versioned code, not Wix deployment state. Current release is NO-GO until authenticated Wix Runtime/E2E acceptance is evidenced.

## Engineering
- One business-logic path across QA and production. Fixtures/adapters replace external effects only, never domain rules.
- Backend owns domain validation, pricing, tax calculation, idempotency, locks and persistence. **TPV v3 access decision:** Wix native page visibility controls access to the page; the configured page roles are exactly `ROL MIEMBROS STAFF` and `ROL MIEMBROS PROPIETARIO`. Every TPV WebMethod declares `Permissions.Anyone` at the Wix transport boundary but must resolve an active Wix `USER` or `MEMBER` identity through `getTpvIdentityContext()` directly or via `getTpvOperatorContext()` / `resolveTpvContext()`. This mandatory server authentication rejects anonymous and unresolved identities. It does not apply a second role, staff, siteId, `MapaStaff`, capability or page-visibility filter. Do not add another RBAC layer. Because page visibility is not propagated to WebMethods, any active Wix `USER` or `MEMBER` who knows a WebMethod contract can invoke it directly even without page access; this residual exposure is accepted by the project owner. Preserve business invariants (active cash session, valid catalog/prices/tax, idempotency, locks, ledger and reconciliation); they are not access controls.
- Use canonical DAL/hooks and writers. No direct CMS bypasses.
- Keep money in integer minor units/canonical helpers. Preserve append-only ledgers and finalized closes.
- Treat uncertain external writes as uncertain; use read-back and recovery, not blind retries.
- Validate `postMessage` origin/source, protocol version, peer bridgeId, cryptographic 256-bit nonce and message/request correlation in both directions; never use wildcard target origin. The TPV handshake nonce must use `crypto.getRandomValues` and fail closed if unavailable. Retry the initial handshake with bounded exponential backoff and keep the total retry budget below the Velo watchdog. Cancel retry timers when destroying/replacing a bridge. Never automatically retry a write with an unknown outcome; preserve idempotency and require read-back/reconciliation.
- Current V1 payment methods in inspected code: `EFECTIVO`, `TARJETA`, `BIZUM`. This is manual/external payment registration, not PSP capture. Split tender, vouchers and gift cards remain unsupported unless code contract changes.
- Synthetic records use the shared explicit marker `PRUEBA-AAAAMMDD-0000XXX`; date is never the classifier.
- Do not expose personal data, tokens, API keys or secrets in code, logs, fixtures or public documentation.

## Validation
Run proportional offline tests and CI gates. Report exact commands/runs/SHA. CI PASS is not Wix Preview/Runtime PASS. Runtime claims require authenticated execution and read-back evidence. Inspect the final diff and workflows before merge.

## Documentation
Update STATE-NOW for state/evidence; PROJECT-DIRECTIVES only for approved cross-project rules; QA-TESTING-POLICY for test rules; contracts only when their actual behavior changes. Track every Gemini audit item in GEMINI-AUDIT-TRACKER before closing it.
