/*
PUBLISHED SITE RUNTIME HARNESS — Webhook claim concurrency / H3
Purpose: invoke the real webhook-claim fencing WebMethods concurrently.
This harness never invokes production event handlers and uses only synthetic
event identities through the Admin-gated QA probe.

MANDATORY PRECONDITION:
- Run only against the published QA site with an ADMIN-authenticated session.
- Before any write, accredit ControlOperativo isolation in Wix CMS (Sandbox
  enabled) or use a disposable QA site with no real claims. The probe writes
  to the shared ControlOperativo collection and cannot select another one.
- The server-side QA_SYNTHETIC_ namespace guard is mandatory but is not a
  substitute for environment isolation.

Execution:
  await runWebhookClaimConcurrencyRuntimeTest({
    acquire: qaAcquireSyntheticWebhookClaim,
    complete: qaCompleteSyntheticWebhookClaim,
    release: qaReleaseSyntheticWebhookClaim,
  });

Cleanup contract:
- Every claim returned as ACQUIRED is tracked immediately.
- Any acquisition, assertion, or completion failure triggers a release
  attempt for every tracked claim that has not been confirmed COMPLETED.
- Cleanup failures are included in the returned report and never hidden.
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

async function releaseOutstanding(release, claims, report) {
    const cleanupErrors = [];
    for (const claim of claims) {
        try {
            const envelope = await release({ claim });
            const data = unwrap(envelope, "RELEASE_CLAIM");
            if (data?.released !== true) {
                cleanupErrors.push("RELEASE_NOT_CONFIRMED:" + String(claim?.eventId || "unknown"));
            }
        } catch (error) {
            cleanupErrors.push(String(error?.message || error));
        }
    }
    report.cleanupAttempted = claims.length;
    report.cleanupErrors = cleanupErrors;
    report.cleanupComplete = cleanupErrors.length === 0;
    return report;
}

export async function runWebhookClaimConcurrencyRuntimeTest({ acquire, complete, release } = {}) {
    if (typeof acquire !== "function" || typeof complete !== "function" || typeof release !== "function") {
        throw new Error("WEBHOOK_CLAIM_PROBE_DEPS_MISSING");
    }

    const runId = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
    const eventId = syntheticEventId(runId);
    const eventType = SYNTHETIC_EVENT_TYPE;
    const report = {
        result: "FAIL",
        environment: "PUBLISHED_SITE_RUNTIME",
        harness: "WEBHOOK_CLAIM_CONCURRENCY",
        runId,
        eventId,
        eventType,
        acquiredCount: 0,
        busyCount: 0,
        cleanupAttempted: 0,
        cleanupErrors: [],
        cleanupComplete: true,
        timestamp: new Date().toISOString(),
    };
    const outstandingClaims = [];
    let completedClaimId = null;

    try {
        const settled = await Promise.allSettled([
            acquire({ eventId, eventType, callerTraceId: "qa-probe-worker-one-" + runId }),
            acquire({ eventId, eventType, callerTraceId: "qa-probe-worker-two-" + runId }),
        ]);

        const acquisitionErrors = [];
        const results = [];
        for (let index = 0; index < settled.length; index += 1) {
            const item = settled[index];
            if (item.status === "rejected") {
                acquisitionErrors.push("ACQUIRE_" + (index + 1) + ":" + String(item.reason?.message || item.reason));
                continue;
            }
            try {
                const data = unwrap(item.value, "ACQUIRE_" + (index + 1));
                results.push(data);
                if (data?.status === "ACQUIRED" && data.claim) {
                    outstandingClaims.push(data.claim);
                }
            } catch (error) {
                acquisitionErrors.push(String(error?.message || error));
            }
        }

        report.acquiredCount = outstandingClaims.length;
        report.busyCount = results.filter((item) => item?.status === "BUSY").length;

        if (acquisitionErrors.length) {
            report.reason = "ACQUISITION_FAILED";
            report.errors = acquisitionErrors;
            return await releaseOutstanding(release, outstandingClaims, report);
        }

        if (report.acquiredCount !== 1 || report.busyCount !== 1 || results.length !== 2) {
            report.reason = "EXPECTED_EXACTLY_ONE_ACQUIRED_AND_ONE_BUSY";
            return await releaseOutstanding(release, outstandingClaims, report);
        }

        const winningClaim = outstandingClaims[0];
        const completeEnvelope = await complete({ claim: winningClaim });
        const completed = unwrap(completeEnvelope, "COMPLETE_WINNER");
        if (completed?.completed !== true) {
            report.reason = "WINNER_NOT_CONFIRMED_COMPLETED";
            return await releaseOutstanding(release, outstandingClaims, report);
        }

        completedClaimId = winningClaim.eventId;
        report.result = "PASS";
        report.completed = true;
        report.cleanupComplete = true;
        return report;
    } catch (error) {
        report.reason = "PROBE_EXECUTION_FAILED";
        report.errors = [String(error?.message || error)];
        const claimsToRelease = outstandingClaims.filter((claim) => claim?.eventId !== completedClaimId);
        return await releaseOutstanding(release, claimsToRelease, report);
    }
}
