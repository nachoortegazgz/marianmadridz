/*
WIX PREVIEW RUNTIME TEST — Webhook claim concurrency / H3
Purpose: invoke the real webhook-claim fencing WebMethods concurrently to
verify exactly one concurrent delivery acquires a claim, the same way two
duplicate/replayed native webhook deliveries would race in production. This
harness never invokes a production event handler and never uses a real
event id/type: it only exercises backend/webhookEventClaims.js through the
Admin-gated QA probe (backend/qa/webhookClaimConcurrencyProbe.web.js).

This file contains no business logic and imports no production module.
It mirrors tests/runtime/caja-concurrency.spec.js and
tests/runtime/runtime-all.spec.js: a thin orchestration shell over injected,
already-approved Preview functions.

MANDATORY PRECONDITION (do not skip):
- Accredit, in Wix CMS, that ControlOperativo is isolated for this execution
  (Sandbox enabled for ControlOperativo on this site, or execution against a
  disposable QA site where ControlOperativo carries no real claims). The Wix
  Data Collections management API does not expose the Sandbox/Live toggle
  programmatically (verified against the Get/List Data Collection response
  schema); it must be confirmed in CMS -> Manage collections -> More Actions
  -> Advanced Settings before this harness is authorized to run writes.
- acquireWebhookEventClaim hardcodes controlType=WEBHOOK_CLAIM on the shared
  ControlOperativo collection; it cannot be pointed at a separate collection
  without changing production code, which this harness must not do. The
  QA_SYNTHETIC_ identity prefix (enforced server-side by the probe) is the
  ONLY isolation between a run of this harness and real claims when Sandbox
  is not confirmed enabled.
- Preview member authenticated with the ADMIN website role (required by
  Permissions.Admin on the probe WebMethods).

Wix Preview execution:
1. In a temporary QA-only page's code, import:
   import {
       qaAcquireSyntheticWebhookClaim,
       qaCompleteSyntheticWebhookClaim,
       qaReleaseSyntheticWebhookClaim,
   } from "backend/qa/webhookClaimConcurrencyProbe.web";
2. Paste/import this module's exported runWebhookClaimConcurrencyPreviewTest
   function into that QA page code.
3. Execute exactly:
   await runWebhookClaimConcurrencyPreviewTest({
       acquire: qaAcquireSyntheticWebhookClaim,
       complete: qaCompleteSyntheticWebhookClaim,
       release: qaReleaseSyntheticWebhookClaim,
   });

Expected invariant:
- Exactly one of the two concurrent acquisitions returns status "ACQUIRED";
  the other returns "BUSY" (or, if the lease already expired between the two
  calls, a fenced "ACQUIRED" recovery is also acceptable, matching the same
  contract the offline suite already asserts for acquireWebhookEventClaim).
- After the probe run, the synthetic claim is left COMPLETED (terminal),
  never IN_PROGRESS, so it is eligible for the existing 24h ControlOperativo
  purge instead of lingering.
- No call in this file ever reaches backend/events.js or any Bookings/
  eCommerce webhook handler; the probe WebMethods it depends on enforce the
  QA_SYNTHETIC_ namespace server-side and refuse anything else.
*/

const SYNTHETIC_PREFIX = "QA_SYNTHETIC_";

function syntheticEventId(runId) {
    return SYNTHETIC_PREFIX + "WEBHOOK_CLAIM_PROBE_" + runId;
}

const SYNTHETIC_EVENT_TYPE = SYNTHETIC_PREFIX + "WEBHOOK_PROBE";

function unwrap(envelope, label) {
    if (!envelope || envelope.status !== "SUCCESS") {
        const code = envelope?.error?.code || "UNKNOWN";
        throw new Error(label + "_FAILED:" + code);
    }
    return envelope.data;
}

export async function runWebhookClaimConcurrencyPreviewTest({ acquire, complete, release } = {}) {
    if (typeof acquire !== "function" || typeof complete !== "function" || typeof release !== "function") {
        throw new Error("WEBHOOK_CLAIM_PROBE_DEPS_MISSING");
    }

    const runId = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
    const eventId = syntheticEventId(runId);
    const eventType = SYNTHETIC_EVENT_TYPE;

    const [firstEnvelope, secondEnvelope] = await Promise.all([
        acquire({ eventId, eventType, callerTraceId: "qa-probe-worker-one-" + runId }),
        acquire({ eventId, eventType, callerTraceId: "qa-probe-worker-two-" + runId }),
    ]);

    const first = unwrap(firstEnvelope, "ACQUIRE_FIRST");
    const second = unwrap(secondEnvelope, "ACQUIRE_SECOND");
    const results = [first, second];

    const acquired = results.filter((r) => r.status === "ACQUIRED");
    const busy = results.filter((r) => r.status === "BUSY");

    const report = {
        result: "FAIL",
        environment: "WIX_EDITOR_PREVIEW",
        harness: "WEBHOOK_CLAIM_CONCURRENCY",
        runId,
        eventId,
        eventType,
        acquiredCount: acquired.length,
        busyCount: busy.length,
        timestamp: new Date().toISOString(),
    };

    if (acquired.length !== 1 || busy.length !== 1) {
        report.result = "FAIL";
        report.reason = "EXPECTED_EXACTLY_ONE_ACQUIRED_AND_ONE_BUSY";
        return report;
    }

    const winningClaim = acquired[0].claim;
    const completeEnvelope = await complete({ claim: winningClaim });
    const completed = unwrap(completeEnvelope, "COMPLETE_WINNER");

    report.result = completed?.completed === true ? "PASS" : "FAIL";
    report.completed = completed?.completed === true;
    if (report.result !== "PASS") report.reason = "WINNER_NOT_COMPLETED";

    void release; // Exposed for the failure-path scenario; not exercised on the PASS path.

    return report;
}
