# AI-ENTRYPOINT — Marian Madrid

**Purpose:** punto único de entrada para asistentes IA, agentes de desarrollo y revisores técnicos.  
**Repository:** `nachoortegazgz/marianmadridz` · **Default branch:** `main`  
**Platform:** Wix Editor clásico + Velo · **Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Last audit baseline inspected:** 2026-12-02 · **main HEAD:** `4aaf317b49c2ef4590daaa7cfe2c63e085c29c38`  
**Release:** NO-GO comercial; Runtime actual no acreditado en la auditoría. Preview anónimo del sitio ejecutado (2026-12-02); Runtime autenticado no acreditado.  
**Status:** ACTIVE. This document is an index and operating guide, not a substitute for contracts or evidence.

> **Continuity override 2026-12-02:** leer primero [NEXT-SESSION 2026-12-02](NEXT-SESSION-2026-12-02.md) y el bloque autoritativo superior de [STATE-NOW](STATE-NOW.md). El [addendum 2026-12-01](STATE-NOW-ADDENDUM-2026-12-01.md) y la [auditoría global 2026-12-01](audits/2026-12-01-global-audit-and-handoff.md) quedan como contexto histórico. Las cabeceras de snapshots anteriores no prevalecen sobre esas referencias. Consultar GitHub antes de actuar porque main/PR pueden haber avanzado.

## 1. Start here — mandatory reading order

1. [NEXT-SESSION 2026-12-02](NEXT-SESSION-2026-12-02.md) — acciones concretas para reanudar el trabajo.
2. [STATE-NOW](STATE-NOW.md) — bloque autoritativo más reciente; el resto es historial.
3. [STATE-NOW addendum 2026-12-01](STATE-NOW-ADDENDUM-2026-12-01.md) — snapshot histórico, no estado live.
4. [Auditoría global 2026-12-01](audits/2026-12-01-global-audit-and-handoff.md) — contexto técnico y hoja de ruta.
5. [PROJECT-CANON](PROJECT-CANON.md) — arquitectura, autoridad e invariantes.
6. [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — contrato funcional TPV.
7. [RELEASE-READINESS](RELEASE-READINESS.md) — gates de aceptación y release.
8. [ESQUEMA_CMS](ESQUEMA_CMS.md) — snapshot físico Wix, no lectura live.
9. [INDEX](INDEX.md) — documentación especializada y archivo.

## 2. Authority — resolve conflicts by domain

- Business objectives, priorities, acceptance criteria and authorization: latest explicit project-owner instructions.
- Wix API/SDK/Velo/Bookings/CMS/Payments contracts: current official Wix documentation.
- External integrations: current official provider documentation.
- Architecture and invariants: PROJECT-CANON, subject to later explicit owner decisions.
- TPV-specific contracts: TPV-UNIFIED-FLOW.
- Physical CMS schema: ESQUEMA_CMS, only for its recorded Wix read-back date.
- Current code: inspected Git commit.
- Behavior: tests/runtime evidence actually executed for that commit/environment.
- Historical dossiers and handoffs: context only; never override newer evidence.

If sources conflict, record exact statements, dates, domains and evidence. Do not silently choose one.

## 3. Architecture — canonical layers

- **Capa 0:** configuration, security, validation, normalization, error contracts, data access, logging and persistence primitives.
- **Capa 1:** Wix Bookings V2 is authoritative for native bookings, services, staff/resources, availability and booking state. Custom CMS is correlation/projection/reconciliation.
- **Capa 2:** TPV, checkout, payments, cash movements, closures, accounting, fiscal records and working-time records. Keep commercial intent, verified payment, physical cash movement and fiscal/accounting evidence distinct.
- **Capa 3:** audit, reconciliation visibility, evidence preparation and controlled export. It does not govern Layers 1 or 2.

Wix Apps govern native domains. Wix CMS is SSOT for custom project entities. GitHub is SSOT for versioned code, not proof of what is installed in Wix. SharePoint is document/evidence custody, not transaction authority.

## 4. Non-negotiable engineering rules

- Preserve and improve existing code; prefer root-cause fixes over broad refactors.
- Frontend is presentation. Business logic, authorization, validation and persistence belong in backend/WebMethods.
- Enforce authorization server-side. Never trust client-supplied identity, role, prices, taxes, totals or permissions.
- Canonical constants belong in `internalConfig.js`; shared validation/normalization in `validation.js`.
- One domain code path across development, tests and production. Fixtures/adapters replace external effects, not business rules.
- Validate transaction identity and protect economic writers against duplicate/replayed writes. Never fabricate transaction IDs.
- Async handlers, webhooks, jobs and retries must be idempotent and recoverable. Treat uncertain persistence as uncertain.
- Fiscal, accounting, labor and finalized cash-close records are append-only; rectify with new traceable records/events.
- No silent fallback turning invalid input/provider failure into success, empty data or zero when that masks a fault.
- Do not delete records, purge evidence or remove code without proving non-use and preserving traceability.
- Synthetic records are identified only by the canonical shared marker `PRUEBA-AAAAMMDD-0000XXX`; date is never a classification rule.
- During tests: use the canonical marker and one shared classifier; adapters/fixtures replace external effects, not domain logic. Never reuse open CajaActual singleton or historical ledgers as fixtures.\n- Golden rule: pause once for a concrete obstacle, explain its effect and alternative, then after owner confirmation continue through a compliant alternative. Never repeat the same block or abandon the task; preserve real authorization, integrity and external-effect controls inside the alternative.

## 5. Evidence vocabulary

- **DOCUMENTED:** a document states it; not independently verified.
- **VERIFIED — STATIC:** inspected source/contracts on a named commit.
- **VERIFIED — CI:** named workflow/run and SHA passed.
- **VERIFIED — PREVIEW/RUNTIME:** actual Wix Preview/Runtime flow ran and produced evidence.
- **VERIFIED — PRODUCTION:** behavior checked on published production site.
- **INFERRED:** reasoned from evidence but not directly tested.
- **PENDING / NOT CHECKED:** not demonstrated.

CI PASS is not Runtime PASS. Runtime PASS is not production verification. Site Context read-back is not proof of Git-to-Wix code synchronization. Always report commit, environment, scope and evidence.

## 6. Baseline known at 2026-12-02

- Main HEAD inspected: `50b10a6585b8faf1316113330f985138da1b4b24`.
- PR #866 (`477f636`), #865 (`57fc696`) and #867 (`50b10a6`) are merged. #867 aligned `ESPECIFICACIÓN TÉCNICA TPV.md` with real code nomenclature.
- CI post-merge in `50b10a6`: Backend offline quality gates SUCCESS (run `46907130430`) and Secret scanning SUCCESS (run `46907130908`).
- The older CI run `46673291137` (2026-12-01) failed four workflow contracts and is superseded.
- Latest Runtime H1 evidence remains historical: run `46600048745` with `authenticatedBrowser=false`, `iframeCount=0`, `TPV_WIDGET_FRAME_NOT_FOUND`; no business WebMethods were invoked. No newer authenticated run exists.
- Verified in code: `CASHIER_STATE` never creates `CajaActual`; bootstrap is explicit in `SESSION_OPEN`; the widget does not emit `CASHIER_BOOTSTRAP`. Runtime confirmation is still pending.
- Cash flow is integrated in code but not accepted in Runtime. Card/Bizum are manual registration only; native refund, integrated receipt printing and hardware are not accredited.
- Bookings profiles Marian/Andrea/Alba remain `DISCONNECTED` (inherited, not re-audited in this session).
- Bookings/CitasF2 discrepancies, financial compensations and SharePoint transport are historical pending items; revalidate live before any mutation.
- Wix Site Context was not queried in this session.
- Commercial release remains NO-GO.

## 7. How to work a task

1. Read NEXT-SESSION 2026-12-02 and the top authoritative block of STATE-NOW; query current GitHub HEAD, PRs and checks.
2. Read the relevant specialist contract and inspect code, tests, imports/exports and consumers.
3. Check current official Wix/provider docs for relevant APIs.
4. Classify findings: confirmed bug, contract mismatch, risk, duplication, historical note or unproven suspicion.
5. Make the smallest root-cause change on a feature branch.
6. Add/update tests reproducing the defect and protecting consumers.
7. Run relevant tests/CI and report exact SHA and results.
8. Update state/evidence documents when facts change; update canon only when an invariant/decision changes.
9. Review complete diff and open PR. Do not merge while required checks fail or remain pending.
10. No publishing, irreversible data changes or real economic/external effects without explicit authorization.

## 8. Documentation maintenance

- AI-INDEX maps documentation and retrieval routes.
- INDEX is the human-facing specialist index.
- ARCHIVE-MANIFEST governs historical documents.
- One canonical home per fact: state in STATE-NOW, architecture in PROJECT-CANON, TPV contract in TPV-UNIFIED-FLOW, schema in ESQUEMA_CMS, release gates in RELEASE-READINESS.
- Keep dates, commit SHAs, workflow IDs and test counts attached to exact evidence.
- Preserve historical evidence; mark superseded material rather than deleting it.

## 9. External technical references

- [Wix API Reference](https://dev.wix.com/docs/api-reference)
- [Velo documentation](https://dev.wix.com/docs/velo)
- [Wix Git Integration / Local Editor](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/about-the-local-editor)

Open current method-specific documentation before relying on signatures, permissions, errors, paging limits or runtime behavior.
