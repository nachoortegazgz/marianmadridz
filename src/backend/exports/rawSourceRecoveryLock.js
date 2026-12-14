import {
    acquireWebhookEventClaim,
    releaseWebhookEventClaim,
} from "backend/webhookEventClaims";

const LOCK_EVENT_ID = "RAW_SOURCE_RECOVERY_GLOBAL_V1";
const LOCK_EVENT_TYPE = "RAW_SOURCE_RECOVERY_LOCK";
const DEFAULT_LEASE_MS = 5 * 60 * 1000;
const MAX_LEASE_MS = 15 * 60 * 1000;

function fail(code) {
    const error = new Error(code);
    error.code = code;
    return error;
}

function normalizeOwnerToken(value) {
    const token = String(value ?? "").trim();
    if (!token || token.length > 200) throw fail("RAW_RECOVERY_LOCK_OWNER_INVALID");
    return token;
}

function normalizeLeaseMs(value) {
    const lease = Number(value ?? DEFAULT_LEASE_MS);
    if (!Number.isSafeInteger(lease) || lease < 1000 || lease > MAX_LEASE_MS) {
        throw fail("RAW_RECOVERY_LOCK_LEASE_INVALID");
    }
    return lease;
}

/**
 * Runs one bounded recovery pass under the existing ControlOperativo
 * WEBHOOK_CLAIM compare-and-swap/fencing contract. The stable lock identity
 * serializes all recovery workers; traceId is the owner token and version is
 * the fencing generation. Release is conditional on both.
 */
export async function runRawSourceRecoveryWithLock({
    outbox,
    transport,
    ownerToken,
    now,
    leaseMs = DEFAULT_LEASE_MS,
    limit = 25,
    offset = 0,
    maxPages = 10,
    acquire = acquireWebhookEventClaim,
    release = releaseWebhookEventClaim,
    recover,
} = {}) {
    const owner = normalizeOwnerToken(ownerToken);
    const lease = normalizeLeaseMs(leaseMs);
    if (typeof recover !== "function") throw fail("RAW_RECOVERY_RUNNER_REQUIRED");

    const acquisition = await acquire({
        eventId: LOCK_EVENT_ID,
        eventType: LOCK_EVENT_TYPE,
        traceId: owner,
        now,
        leaseMs: lease,
    });
    if (acquisition?.status !== "ACQUIRED" || !acquisition.claim) {
        return {
            status: acquisition?.status === "BUSY" ? "LOCKED" : "LOCK_UNAVAILABLE",
            attempted: 0,
            delivered: 0,
            pending: 0,
            failures: [],
        };
    }

    const claim = acquisition.claim;
    let result;
    let recoveryError = null;
    try {
        result = await recover({ outbox, transport, limit, offset, maxPages });
    } catch (error) {
        recoveryError = error;
    }

    let released = false;
    let releaseError = null;
    try {
        released = await release(
            claim,
            recoveryError || Object.assign(new Error("RAW_RECOVERY_PASS_FINISHED"), {
                code: "RAW_RECOVERY_PASS_FINISHED",
            }),
            now
        );
    } catch (error) {
        releaseError = error;
    }

    if (recoveryError) {
        if (!released || releaseError) {
            throw fail("RAW_RECOVERY_FAILED_AND_LOCK_RELEASE_UNCONFIRMED");
        }
        throw recoveryError;
    }
    if (!released || releaseError) {
        return {
            ...(result || {}),
            status: "LOCK_RELEASE_UNCONFIRMED",
            lockReleaseError: String(releaseError?.code || "RAW_RECOVERY_LOCK_LOST"),
        };
    }
    return { ...result, lockReleased: true };
}

export const RAW_SOURCE_RECOVERY_LOCK_POLICY = Object.freeze({
    eventId: LOCK_EVENT_ID,
    eventType: LOCK_EVENT_TYPE,
    defaultLeaseMs: DEFAULT_LEASE_MS,
    maxLeaseMs: MAX_LEASE_MS,
});
