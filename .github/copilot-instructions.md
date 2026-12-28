# Copilot instructions — Marian Madrid

Read [STATE-NOW](../docs/STATE-NOW.md), [PROJECT-DIRECTIVES](../docs/PROJECT-DIRECTIVES.md), [QA-TESTING-POLICY](../docs/QA-TESTING-POLICY.md), and the contract/README for the module being changed. Do not treat historical handoffs or audit recommendations as current facts.

## Project baseline
Wix Editor clásico + Velo + JavaScript SDK V2. Wix Apps own native domains; Wix CMS owns project entities/projections; GitHub owns versioned code, not Wix deployment state. Current release is NO-GO until authenticated Wix Runtime/E2E acceptance is evidenced.

## Engineering
- One business-logic path across QA and production. Fixtures/adapters replace external effects only, never domain rules.
- Backend owns domain validation, pricing, tax calculation, idempotency, locks and persistence. **TPV v3 access contract (verified at main SHA `b1cadecbfc35a41b76e8c0ca172152fa6cd38b46`):** every TPV WebMethod uses `Permissions.Anyone` as the Wix transport permission, then requires server-side `requireTpvStaffCollaboratorAccess()` directly or through `resolveTpvContext()`. That guard binds an active Wix USER/MEMBER identity to a connected Bookings Staff identity and an allowed website role. Cierre Z and administrative migrations additionally require `requireTpvMarianManager()` (ADMIN role). `getTpvIdentityContext()` is attribution/rate-limit context, not authorization. Do not replace these with `Permissions.SiteMember` or legacy `requireStaffCollaboratorAccess`/`requireMarianManager`. Native page visibility remains separate and does not replace the backend guard. Member/non-Member outcomes still require Wix Runtime evidence.
- Use canonical DAL/hooks and writers. No direct CMS bypasses.
- Keep money in integer minor units/canonical helpers. Preserve append-only ledgers and finalized closes.
- Treat uncertain external writes as uncertain; use read-back and recovery, not blind retries.
- Validate `postMessage` source, allowlisted origin where the transport exposes it, protocol version, peer bridgeId, cryptographic 256-bit nonce and message/request correlation; never use wildcard target origin. The Wix `widget.onMessage` wrapper currently exposes `event.data`, not an authenticatable `event.origin`, so do not claim strict origin validation at that boundary. The iframe validates the parent origin/source on the reverse direction. The TPV handshake nonce must use `crypto.getRandomValues` and fail closed if unavailable. Runtime verification remains required. Never automatically retry a write with an unknown outcome; preserve idempotency and require read-back/reconciliation.
- Current V1 payment methods in inspected code: `EFECTIVO`, `TARJETA`, `BIZUM`. This is manual/external payment registration, not PSP capture. Split tender, vouchers and gift cards remain unsupported unless code contract changes.
- Every new synthetic business write must carry the shared explicit marker `PRUEBA-AAAAMMDD-XXXXXXX` generated/validated through `backend/qaRecordMarker.js`. Legacy `QA-...` markers remain readable for reconciliation. Do not prefix native GUIDs/IDs; store the marker in business record/description fields. The date inside the marker is traceability only, never the classifier. Automatic marker generation remains disabled.
- Do not expose personal data, tokens, API keys or secrets in code, logs, fixtures or public documentation.

## Validation
Run proportional offline tests and CI gates. Report exact commands/runs/SHA. CI PASS is not Wix Preview/Runtime PASS. Runtime claims require authenticated execution and read-back evidence. Inspect the final diff and workflows before merge.

## Documentation
Update STATE-NOW for state/evidence; PROJECT-DIRECTIVES only for approved cross-project rules; QA-TESTING-POLICY for test rules; contracts only when their actual behavior changes. Track every Gemini audit item in GEMINI-AUDIT-TRACKER before closing it.
