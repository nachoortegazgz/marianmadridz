import {
    acquireWebhookEventClaim,
    releaseWebhookEventClaim,
} from "backend/webhookEventClaims";
import { bulkPatchItems } from "backend/dataAccess";
import { OPERATIONAL_COLLECTIONS, CONTROL_TYPE } from "backend/internalConfig";

const LOCK_EVENT_ID = "RAW_SOURCE_RECOVERY_GLOBAL_V1";
const LOCK_EVENT_TYPE = "RAW_SOURCE_RECOVERY_LOCK";
const DEFAULT_LEASE_MS = 5 * 60 * 1000;
const MAX_LEASE_MS = 15 * 60 * 1000;
const CONTROL_COLLECTION = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;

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
 * Renews the lease with the same owner/version CAS fence. A stale worker
 * cannot extend a lease after another worker has taken it over.
 */
export async function renewRawSourceRecoveryLock(claim, { now, leaseMs = DEFAULT_LEASE_MS } = {}) {
    if (!claim || claim.status !== "IN_PROGRESS" ||
        typeof claim._id !== "string" || !claim._id ||
        typeof claim.traceId !== "string" || !claim.traceId ||
        !Number.isSafeInteger(claim.version) || claim.version < 1) {
        throw fail("RAW_RECOVERY_LOCK_HANDLE_INVALID");
    }
    const clock = now instanceof Date ? new Date(now.getTime()) : new Date(now ?? Date.now());
    if (!Number.isFinite(clock.getTime())) throw fail("RAW_RECOVERY_LOCK_CLOCK_INVALID");
    const lease = normalizeLeaseMs(leaseMs);
    const expiresAt = new Date(clock.getTime() + lease);
    const result = await bulkPatchItems(
        CONTROL_COLLECTION,
        [claim._id],
        [
            { fieldPath: "expiresAt", action: "SET_FIELD", value: expiresAt },
            { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
        ],
        {
            condition: {
                filter: {
                    controlType: { $eq: CONTROL_TYPE.WEBHOOK_CLAIM },
                    status: { $eq: claim.status },
                    traceId: { $eq: claim.traceId },
                    version: { $eq: claim.version },
                },
            },
        }
    );
    if (!Array.isArray(result?.updatedItemIds) || !result.updatedItemIds.includes(claim._id)) {
        return null;
    }
    return { ...claim, version: claim.version + 1, expiresAt };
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
    let activeClaim = claim;
    const beforeAttempt = async () => {
        const renewed = await renewRawSourceRecoveryLock(activeClaim, { leaseMs, now });
        if (!renewed) throw fail("RAW_RECOVERY_LOCK_LOST");
        activeClaim = renewed;
    };
    try {
        result = await recover({ outbox, transport, limit, offset, maxPages, beforeAttempt, recoveryRunId: owner });
    } catch (error) {
        recoveryError = error;
    }

    let released = false;
    let releaseError = null;
    try {
        released = await release(
            activeClaim,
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
