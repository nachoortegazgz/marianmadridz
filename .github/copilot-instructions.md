# Copilot instructions — Marian Madrid

Read [STATE-NOW](../docs/STATE-NOW.md), [PROJECT-DIRECTIVES](../docs/PROJECT-DIRECTIVES.md), [QA-TESTING-POLICY](../docs/QA-TESTING-POLICY.md), and the contract/README for the module being changed. Do not treat historical handoffs or audit recommendations as current facts.

## Project baseline
Wix Editor clásico + Velo + JavaScript SDK V2. Wix Apps own native domains; Wix CMS owns project entities/projections; GitHub owns versioned code, not Wix deployment state. Current release is NO-GO until authenticated Wix Runtime/E2E acceptance is evidenced.

## Engineering
- One business-logic path across QA and production. Fixtures/adapters replace external effects only, never domain rules.
- Backend owns domain validation, pricing, tax calculation, idempotency, locks and persistence; authorization uses the native Wix boundary for each domain. Never trust HTML for identity, prices, totals or capabilities. **TPV v3 exception:** page visibility is configured natively for any assigned site role; TPV WebMethods use `Permissions.SiteMember`; do not add role/MapaStaff checks in backend or widget. Wix does not propagate page roles to WebMethods, so any authenticated member can invoke a method directly if they know its contract.
- Use canonical DAL/hooks and writers. No direct CMS bypasses.
- Keep money in integer minor units/canonical helpers. Preserve append-only ledgers and finalized closes.
- Treat uncertain external writes as uncertain; use read-back and recovery, not blind retries.
- Validate `postMessage` origin and nonce; never use wildcard target origin.
- Current V1 payment methods in inspected code: `EFECTIVO`, `TARJETA`, `BIZUM`. This is manual/external payment registration, not PSP capture. Split tender, vouchers and gift cards remain unsupported unless code contract changes.
- Synthetic records use the shared explicit marker `PRUEBA-AAAAMMDD-0000XXX`; date is never the classifier.
- Do not expose personal data, tokens, API keys or secrets in code, logs, fixtures or public documentation.

## Validation
Run proportional offline tests and CI gates. Report exact commands/runs/SHA. CI PASS is not Wix Preview/Runtime PASS. Runtime claims require authenticated execution and read-back evidence. Inspect the final diff and workflows before merge.

## Documentation
Update STATE-NOW for state/evidence; PROJECT-DIRECTIVES only for approved cross-project rules; QA-TESTING-POLICY for test rules; contracts only when their actual behavior changes. Track every Gemini audit item in GEMINI-AUDIT-TRACKER before closing it.
