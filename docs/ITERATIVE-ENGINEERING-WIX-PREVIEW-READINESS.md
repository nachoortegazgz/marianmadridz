# Iterative engineering and safe Wix Preview readiness

**Purpose:** advance the repository through small, independently reviewable iterations until the same production-intended code is ready for controlled Wix Editor Preview E2E. This document does not authorize publication, live customer operations, fiscal writes, or external delivery.

## 1. Non-negotiable invariants

- Wix remains the source of truth for native Bookings, Stores, Payments and site configuration; GitHub is the source of truth for versioned code; SharePoint is the evidence/archive destination.
- A dual service has one customer-facing/catalogue phase (F1) and one internal linked phase (F2).
- The customer selects and pays only F1. F2 is created automatically by the server, has a zero amount, uses the internal/offline payment option, and never starts a second checkout.
- F2 start = F1 end + `ServiciosCatalogo.exposureDuration`; the gap is not a bookable service interval.
- F1 and F2 must use the same available professional/resource and both native Bookings slots must pass availability validation.
- A partial saga must compensate native bookings or durably queue recovery; it must not report a successful dual booking with an orphaned phase.
- Preserve server-side identity/role checks, idempotency, CAS locks, strong reads, structured errors, trace IDs, compensation and audit history.
- Keep participant notifications, AEAT/fiscal writers, RAW capture/delivery and other external effects disabled unless their separate gates are explicitly approved.
- No real customer, payment, invoice, refund, email, SMS, fiscal submission or production SharePoint write is permitted in offline or read-only Preview gates.

## 2. Iteration loop

Each iteration is a bounded change set on a branch created from the current verified `main` SHA.

1. **Baseline:** read the current branch head, relevant code, contracts, workflows and docs. Record exact SHA and identify affected consumers.
2. **Trace:** follow the complete path from UI/message contract through WebMethod, saga/core, Wix SDK writer, CMS projection and any external connector. Identify source-of-truth and side-effect boundaries.
3. **Hypothesis:** state the reproducible defect or missing acceptance assertion. Do not remove a guard merely because it blocks a test; classify it as (a) artificial QA friction, (b) genuine security/integrity control, or (c) unresolved dependency.
4. **Minimal patch:** change only the responsible module and its tests/docs. No parallel test-only business logic. Tests must exercise the same domain rules as production code.
5. **Offline verification:** run syntax/lint, targeted tests, affected layer tests and full suite as applicable. Record literal command output and exact tested SHA. A contract/static test is not runtime evidence.
6. **PR verification:** open a PR, wait for required checks on its exact head SHA, inspect changed files and review findings. Correct failures and restart the loop.
7. **Merge:** merge only when all required checks are green, no unresolved review/security findings remain, the diff is scoped, and branch head has not moved. Re-read `main` after merge.
8. **Restart:** use the new main SHA as the next baseline. Never reuse test results from a different SHA.

If a required command or runtime cannot be executed from the available environment, mark it `NOT RUN` with the missing capability; do not infer PASS.

## 3. Test layers and acceptance gates

### Gate A — offline code

- `npm ci --no-audit --no-fund`
- `npm run test:layer1`
- `npm run test:layer2`
- `npm test`
- `npm run lint`
- SDK contract verifiers and secret scanning required by repository CI.
- Targeted dual-booking tests must cover: F1-only input, server-derived F2 interval, exact exposure gap, F2 amount zero, F2 offline payment option, same resource, idempotent replay, lock release, F2 writer failure, partial CMS persistence and compensation recovery.

### Gate B — Wix Preview read-only

- Run only against the exact Editor Preview URL with the repository's `rc=test-site` marker.
- Run anonymous and authenticated read-only workflows separately.
- Verify catalogue visibility, F1 service selection, availability discovery and the derived F2 slot/resource feasibility.
- Instrument and block booking-create POSTs and WebModule submit messages; prove zero business writes, cancellations, checkout/payment requests and notifications.
- Treat UI availability as partial evidence. It does not prove saga creation, CMS persistence or full dual lifecycle.

### Gate C — Wix Preview synthetic-write E2E

Only after Gate A and B pass, and only with explicitly isolated synthetic QA identity/data:
- Create F1 and F2 through the real saga/WebMethods, not direct fixture insertion.
- Assert one checkout/payment intent for F1 only; F2 is zero-valued and internal.
- Assert exact `exposureDuration`, same staff/resource, both Bookings IDs and matching pair token.
- Read back both native Bookings and CMS projections.
- Exercise idempotent replay, duplicate submission, concurrent slot contention, timeout/uncertain writer result, F2 failure and partial persistence.
- Verify compensation or durable recovery and confirm every acquired lock is released.
- Delete only the uniquely identified synthetic fixture if the test contract permits it; retain append-only audit evidence.

### Gate D — M365 / SharePoint

- Start with Graph GET-only inventory of site, library, canonical folders, list metadata, effective permissions and inheritance.
- Do not use the fiscal RAW library as a QA write target. Do not change ACL or create folders while effective permissions and inheritance are not proven.
- Power Automate PA-01…PA-05 inventory must be performed with an authorized Power Platform management capability; SharePoint access alone does not prove flow state.
- Any future synthetic write test requires a separately approved isolated QA destination, least-privilege app permissions, deterministic artifact identity, SHA-256 read-back, idempotency and cleanup evidence.
- Keep external integration read-only until those controls are independently verified.

## 4. Release boundary

The output of this process is **Preview E2E ready**, not production ready. Production remains NO-GO until business acceptance, legal/fiscal review, operational reconciliation, rollback and monitoring are separately evidenced. A green offline suite or read-only Preview run cannot authorize production.

## 5. Iteration log

### Iteration 1 — automatic F2 derivation and exact gap

- Baseline: `main` at `983bf9c782e9e261697105d709a6bd7eeea1493b`.
- Scope: `src/backend/tests/qa.dual-booking.writer.offline.test.mjs`.
- Added offline regression assertions for a request containing F1 only (server derives F2 from F1 end + `exposureDuration`) and for rejection of a supplied F2 start that violates the exact configured gap.
- Initial CI run found a real P1 defect: the saga rejected requests with both F2 dates absent before reaching its existing server-derivation branch. The apparent automatic-derivation implementation was unreachable for an F1-only request.
- Corrected `bookingSaga.js`: accept either both F2 boundaries or neither; reject partial F2 input with a structured `INVALID_PAYLOAD`; when neither is supplied, continue to derive the complete F2 interval from F1 end + `exposureDuration` and linked F2 duration.
- Added regression coverage for F1-only automatic F2, exact-gap rejection and incomplete F2-boundary rejection.
- Initial CI evidence: Layer 1 failed exactly on QA-DUAL-BOOKING-05 with `Dual booking requires F2 slot dates`; the other five tests in this suite passed. Gitleaks and Markdown local-links checks passed. This failure is the reason for the production-code correction above.
- Branch: `work/dual-booking-auto-f2-gap-20261217`.
- Updated PR head `ccac188ae4a58dff3d842842caacf2057d1027a7`: GitHub Actions completed successfully. Literal results: Layer 1 `suites=55 pass=721 fail=0`; Layer 2 `suites=63 pass=555 fail=0`; complete offline suite `suites=191 pass=1606 fail=0 failedSuites=0`; targeted dual-booking suite `tests=7 pass=7 fail=0`; SDK cart/transactions/TPV verifiers SUCCESS; ESLint and npx ESLint SUCCESS; Gitleaks SUCCESS; Markdown local links SUCCESS.
- CI run: `50070238662` (backend), `50070238674` (Gitleaks), `50070238656` (documentation). These results belong to the exact SHA above. This is offline/contract evidence only, not Wix Preview Runtime evidence.
- Iteration 1 offline gate: PASS. Preview read-only and synthetic-write gates remain NOT RUN.

### Iteration 2 — UI response alignment for server-derived F2

- Baseline: `main` at `a77cbebbf73a2a77768b146edf0f781a588cfebd`.
- Trace finding: the booking page classified the expected result as dual only when `requestPayload.slotF2` existed. After the server-side F1-only derivation, a valid dual result could therefore be rejected by the confirmation layer as incomplete even though both Bookings records had been created.
- Correction: the page now derives the expected dual/single contract from the selected catalog service's `allowCombine` flag. The saga returns its authoritative resolved `f2Start`/`f2End`; the confirmation lightbox uses those values when the client did not send F2 boundaries.
- Added `calendar.dual-booking-response.contract.test.mjs` to Layer 1 to guard classification, server response fields and confirmation display fallback.
- Safety: no booking, checkout, CMS or external side effect is invoked by these contract tests. CI for SHA `13933dff900c8946cc6eed77106c5d7dd864cff6` passed: Layer 1 `56 suites / 724 PASS / 0 FAIL`; Layer 2 `63 suites / 555 PASS / 0 FAIL`; full suite `192 suites / 1609 PASS / 0 FAIL`; new UI contract `3/3 PASS`; SDK verifiers, ESLint, Gitleaks and Markdown local links SUCCESS. Wix Preview remains a separate gate and is NOT RUN.

### Iteration 3 — authenticated Preview evidence path

- Baseline: `main` at `1f96edf51339859a84547350434e21960a90f84f`.
- Trace finding: the authenticated read-only workflow wrote and uploaded `marian-runtime-booking-readonly-report.json`, but its summary step tested/read `wix-booking-preview-authenticated-readonly-report.json`. The runtime evidence could be present while the summary incorrectly reported `NOT_REACHED`.
- Correction: align the summary existence check and JSON read with the single report path already configured in `WIX_BOOKING_READONLY_REPORT` and artifact upload.
- Added assertions to `wix.booking.preview.readonly.contract.test.mjs` so report-path parity is enforced in Layer 2.
- Verification `[CI offline ejecutado]`: PR #1459 head `32d57ba6dec322529f229e582666c2ffa06b8834` passed Layer 1 (`56 suites / 724 PASS / 0 FAIL`), Layer 2 (`63 suites / 555 PASS / 0 FAIL`), full offline suite (`192 suites / 1609 PASS / 0 FAIL`), SDK contract verifiers, ESLint, Gitleaks and Markdown local links. The report-path contract assertions are included in Layer 2. Wix Preview online was NOT RUN; no browser session or booking/payment mutation was started.
