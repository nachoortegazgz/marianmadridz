/*
=============================================================================
MODULE: backend/qa/webhookClaimConcurrencyProbe.web.js
VERSION: v1.0-QA-SYNTHETIC-CLAIM-PROBE
RESPONSIBILITY: Admin-only Runtime QA entry point to exercise the real
webhook-claim fencing primitives (backend/webhookEventClaims.js) against a
synthetic, non-reproducible event identity. It never touches a production
event namespace and never invokes any of the 8 Bookings/eCommerce webhook
handlers in backend/events.js.
STANDARDS: G10 ASCII Strict; Permissions.Admin; no business logic reimplemented
(delegates to the canonical claim module); server-side namespace enforcement.
CHANGELOG:
- v1.0: initial QA probe, added to support a Runtime concurrency harness for
  H3 (webhook claims) without exposing claim primitives to site members and
  without duplicating acquireWebhookEventClaim/completeWebhookEventClaim/
  releaseWebhookEventClaim.
=============================================================================

SCOPE AND NON-GOALS
- This module is QA-only. It is not referenced by any production flow, page,
  or scheduled job, and must not be wired into one.
- It does not import backend/events.js and must never be changed to do so:
  that would risk firing real Bookings/eCommerce side effects from a QA probe.
- It writes to the same ControlOperativo collection used by real webhook
  claims (acquireWebhookEventClaim hardcodes controlType=WEBHOOK_CLAIM; this
  probe cannot and does not change that). Isolation from real traffic is
  achieved ONLY through the mandatory QA_SYNTHETIC_ identity prefix below,
  not through a separate collection or controlType. Do not invoke this
  WebMethod against a site/environment where that namespace cannot be kept
  out of real event delivery.
*/

import { Permissions, webMethod } from "wix-web-module";
import {
    acquireWebhookEventClaim,
    completeWebhookEventClaim,
    releaseWebhookEventClaim,
} from "backend/webhookEventClaims";
import { makeTraceId } from "public/mmUtils";

// Hard-enforced synthetic namespace. Real Wix Bookings/eCommerce event ids
// are provider-issued UUIDs/opaque strings that do not carry this prefix,
// and real event types are the 8 literal values consumed in backend/events.js
// (none of which starts with this prefix either). Both checks are mandatory
// and independent: an eventId or eventType outside this namespace is refused
// before any read or write reaches ControlOperativo.
const SYNTHETIC_PREFIX = "QA_SYNTHETIC_";
const MAX_IDENTITY_LENGTH = 200;

function assertSyntheticIdentity(value, label) {
    const trimmed = String(value ?? "").trim();
    if (!trimmed.startsWith(SYNTHETIC_PREFIX) || trimmed.length > MAX_IDENTITY_LENGTH) {
        const error = new Error("QA_PROBE_NAMESPACE_REQUIRED");
        error.code = "QA_PROBE_NAMESPACE_REQUIRED";
        error.detail = label + " must start with " + SYNTHETIC_PREFIX + " and be <= " + MAX_IDENTITY_LENGTH + " chars";
        throw error;
    }
    return trimmed;
}

function envelope(status, data, error, traceId) {
    return Object.freeze({ status, data: data ?? null, error: error ?? null, traceId });
}

/**
 * Acquires one synthetic webhook claim. Two concurrent calls with the same
 * eventId/eventType are expected to resolve to exactly one ACQUIRED and one
 * BUSY (or a fenced recovery), exercising the same compare-and-swap path a
 * real duplicate/replayed webhook delivery would hit.
 */
export const qaAcquireSyntheticWebhookClaim = webMethod(
    Permissions.Admin,
    async (input = {}) => {
        const traceId = makeTraceId("qa-webhook-claim-probe");
        try {
            const eventId = assertSyntheticIdentity(input.eventId, "eventId");
            const eventType = assertSyntheticIdentity(input.eventType, "eventType");
            const result = await acquireWebhookEventClaim({
                eventId,
                eventType,
                traceId: String(input.callerTraceId ?? traceId).slice(0, 200),
            });
            return envelope("SUCCESS", result, null, traceId);
        } catch (error) {
            return envelope("ERROR", null, {
                code: error?.code || "QA_PROBE_ACQUIRE_FAILED",
                message: String(error?.message || error),
            }, traceId);
        }
    }
);

/**
 * Resolves a synthetic claim to a terminal state (COMPLETED) so it becomes
 * eligible for the existing ControlOperativo purge policy instead of lingering
 * as IN_PROGRESS. Takes the exact claim object returned by the ACQUIRED branch
 * of qaAcquireSyntheticWebhookClaim; never reconstructs or guesses one.
 */
export const qaCompleteSyntheticWebhookClaim = webMethod(
    Permissions.Admin,
    async (input = {}) => {
        const traceId = makeTraceId("qa-webhook-claim-probe");
        try {
            const claim = input?.claim;
            if (!claim || typeof claim !== "object") {
                throw Object.assign(new Error("QA_PROBE_CLAIM_REQUIRED"), { code: "QA_PROBE_CLAIM_REQUIRED" });
            }
            assertSyntheticIdentity(claim.eventId, "claim.eventId");
            assertSyntheticIdentity(claim.eventType, "claim.eventType");
            await completeWebhookEventClaim(claim);
            return envelope("SUCCESS", { completed: true }, null, traceId);
        } catch (error) {
            return envelope("ERROR", null, {
                code: error?.code || "QA_PROBE_COMPLETE_FAILED",
                message: String(error?.message || error),
            }, traceId);
        }
    }
);

/**
 * Releases a synthetic claim back to FAILED_RETRYABLE. Provided so the
 * Runtime harness can also exercise and clean up the failure path without
 * leaving an IN_PROGRESS synthetic lease outstanding.
 */
export const qaReleaseSyntheticWebhookClaim = webMethod(
    Permissions.Admin,
    async (input = {}) => {
        const traceId = makeTraceId("qa-webhook-claim-probe");
        try {
            const claim = input?.claim;
            if (!claim || typeof claim !== "object") {
                throw Object.assign(new Error("QA_PROBE_CLAIM_REQUIRED"), { code: "QA_PROBE_CLAIM_REQUIRED" });
            }
            assertSyntheticIdentity(claim.eventId, "claim.eventId");
            assertSyntheticIdentity(claim.eventType, "claim.eventType");
            const released = await releaseWebhookEventClaim(
                claim,
                Object.assign(new Error("QA_PROBE_SYNTHETIC_RELEASE"), { code: "QA_PROBE_SYNTHETIC_RELEASE" })
            );
            return envelope("SUCCESS", { released }, null, traceId);
        } catch (error) {
            return envelope("ERROR", null, {
                code: error?.code || "QA_PROBE_RELEASE_FAILED",
                message: String(error?.message || error),
            }, traceId);
        }
    }
);
