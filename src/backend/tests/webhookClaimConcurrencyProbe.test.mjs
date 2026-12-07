import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
    qaAcquireSyntheticWebhookClaim,
    qaCompleteSyntheticWebhookClaim,
    qaReleaseSyntheticWebhookClaim,
} from "backend/qa/webhookClaimConcurrencyProbe.web";
import { BUSINESS_COLLECTIONS } from "backend/internalConfig";
import { wixDataMock } from "./loader.mjs";

const SYNTHETIC_EVENT_ID = "QA_SYNTHETIC_WEBHOOK_CLAIM_PROBE_offline-run";
const SYNTHETIC_EVENT_TYPE = "QA_SYNTHETIC_WEBHOOK_PROBE";

function claimRows() {
    return (wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) || [])
        .filter((item) => item.controlType === "WEBHOOK_CLAIM");
}

test.beforeEach(() => wixDataMock._reset());

test("refuses an eventId outside the QA_SYNTHETIC_ namespace and writes nothing", async () => {
    const result = await qaAcquireSyntheticWebhookClaim({
        eventId: "real-looking-event-id-001",
        eventType: SYNTHETIC_EVENT_TYPE,
    });

    assert.equal(result.status, "ERROR");
    assert.equal(result.error.code, "QA_PROBE_NAMESPACE_REQUIRED");
    assert.equal(claimRows().length, 0);
});

test("refuses an eventType outside the QA_SYNTHETIC_ namespace and writes nothing", async () => {
    const result = await qaAcquireSyntheticWebhookClaim({
        eventId: SYNTHETIC_EVENT_ID,
        eventType: "BOOKING_CONFIRMED",
    });

    assert.equal(result.status, "ERROR");
    assert.equal(result.error.code, "QA_PROBE_NAMESPACE_REQUIRED");
    assert.equal(claimRows().length, 0);
});

test("refuses a real Bookings/eCommerce eventType even with a synthetic eventId", async () => {
    const realEventTypes = [
        "BOOKING_CONFIRMED",
        "BOOKING_CREATED",
        "BOOKING_RESCHEDULED",
        "BOOKING_CANCELED",
        "ORDER_CREATED",
        "ORDER_PAYMENT_STATUS_UPDATED",
        "ORDER_UPDATED",
        "ORDER_CANCELED",
    ];
    for (const eventType of realEventTypes) {
        const result = await qaAcquireSyntheticWebhookClaim({ eventId: SYNTHETIC_EVENT_ID, eventType });
        assert.equal(result.status, "ERROR", eventType + " must be refused");
        assert.equal(result.error.code, "QA_PROBE_NAMESPACE_REQUIRED");
    }
    assert.equal(claimRows().length, 0);
});

test("concurrent synthetic acquisitions resolve to exactly one ACQUIRED and one BUSY", async () => {
    const [first, second] = await Promise.all([
        qaAcquireSyntheticWebhookClaim({ eventId: SYNTHETIC_EVENT_ID, eventType: SYNTHETIC_EVENT_TYPE, callerTraceId: "worker-one" }),
        qaAcquireSyntheticWebhookClaim({ eventId: SYNTHETIC_EVENT_ID, eventType: SYNTHETIC_EVENT_TYPE, callerTraceId: "worker-two" }),
    ]);

    assert.equal(first.status, "SUCCESS");
    assert.equal(second.status, "SUCCESS");

    const statuses = [first.data.status, second.data.status];
    assert.equal(statuses.filter((s) => s === "ACQUIRED").length, 1);
    assert.equal(statuses.filter((s) => s === "BUSY").length, 1);
    assert.equal(claimRows().length, 1);
});

test("completing the winning claim resolves it to a terminal COMPLETED state", async () => {
    const acquired = await qaAcquireSyntheticWebhookClaim({ eventId: SYNTHETIC_EVENT_ID, eventType: SYNTHETIC_EVENT_TYPE });
    assert.equal(acquired.status, "SUCCESS");
    assert.equal(acquired.data.status, "ACQUIRED");

    const completed = await qaCompleteSyntheticWebhookClaim({ claim: acquired.data.claim });
    assert.equal(completed.status, "SUCCESS");
    assert.equal(completed.data.completed, true);

    const row = claimRows()[0];
    assert.equal(row.status, "COMPLETED");
});

test("qaCompleteSyntheticWebhookClaim refuses a non-synthetic claim object", async () => {
    const result = await qaCompleteSyntheticWebhookClaim({
        claim: { eventId: "real-event", eventType: "BOOKING_CONFIRMED", status: "IN_PROGRESS" },
    });
    assert.equal(result.status, "ERROR");
    assert.equal(result.error.code, "QA_PROBE_NAMESPACE_REQUIRED");
});

test("releasing a synthetic claim returns it to FAILED_RETRYABLE", async () => {
    const acquired = await qaAcquireSyntheticWebhookClaim({ eventId: SYNTHETIC_EVENT_ID, eventType: SYNTHETIC_EVENT_TYPE });
    const released = await qaReleaseSyntheticWebhookClaim({ claim: acquired.data.claim });

    assert.equal(released.status, "SUCCESS");
    assert.equal(released.data.released, true);
    assert.equal(claimRows()[0].status, "FAILED_RETRYABLE");
});

test("the probe module never imports backend/events (static safety guard)", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const probePath = join(here, "..", "qa", "webhookClaimConcurrencyProbe.web.js");
    const source = readFileSync(probePath, "utf8");
    assert.doesNotMatch(source, /backend\/events(\.js)?["'`]/, "must never import backend/events handlers");
});


import { runWebhookClaimConcurrencyRuntimeTest } from "../../../tests/runtime/webhook-claim-concurrency.harness.js";

test("runtime harness releases acquired claims when the concurrency invariant fails", async () => {
    const claim = { eventId: SYNTHETIC_EVENT_ID, eventType: SYNTHETIC_EVENT_TYPE };
    const releases = [];
    const result = await runWebhookClaimConcurrencyRuntimeTest({
        acquire: async () => ({ status: "SUCCESS", data: { status: "ACQUIRED", claim } }),
        complete: async () => ({ status: "SUCCESS", data: { completed: true } }),
        release: async ({ claim: releasedClaim }) => {
            releases.push(releasedClaim);
            return { status: "SUCCESS", data: { released: true } };
        },
    });

    assert.equal(result.result, "FAIL");
    assert.equal(result.reason, "EXPECTED_EXACTLY_ONE_ACQUIRED_AND_ONE_BUSY");
    assert.equal(releases.length, 2);
    assert.equal(result.cleanupComplete, true);
});

test("runtime harness releases the winner when completion fails", async () => {
    const claim = { eventId: SYNTHETIC_EVENT_ID, eventType: SYNTHETIC_EVENT_TYPE };
    const releases = [];
    let call = 0;
    const result = await runWebhookClaimConcurrencyRuntimeTest({
        acquire: async () => {
            call += 1;
            return {
                status: "SUCCESS",
                data: call === 1 ? { status: "ACQUIRED", claim } : { status: "BUSY" },
            };
        },
        complete: async () => ({ status: "ERROR", error: { code: "COMPLETE_FAILED" } }),
        release: async ({ claim: releasedClaim }) => {
            releases.push(releasedClaim);
            return { status: "SUCCESS", data: { released: true } };
        },
    });

    assert.equal(result.result, "FAIL");
    assert.equal(result.reason, "PROBE_EXECUTION_FAILED");
    assert.equal(releases.length, 1);
    assert.equal(result.cleanupComplete, true);
});

test("runtime harness reports cleanup failure instead of hiding it", async () => {
    const claim = { eventId: SYNTHETIC_EVENT_ID, eventType: SYNTHETIC_EVENT_TYPE };
    let call = 0;
    const result = await runWebhookClaimConcurrencyRuntimeTest({
        acquire: async () => {
            call += 1;
            return {
                status: "SUCCESS",
                data: call === 1 ? { status: "ACQUIRED", claim } : { status: "BUSY" },
            };
        },
        complete: async () => ({ status: "ERROR", error: { code: "COMPLETE_FAILED" } }),
        release: async () => ({ status: "ERROR", error: { code: "RELEASE_FAILED" } }),
    });

    assert.equal(result.result, "FAIL");
    assert.equal(result.cleanupComplete, false);
    assert.equal(result.cleanupErrors.length, 1);
    assert.match(result.cleanupErrors[0], /RELEASE_CLAIM_FAILED/);
});
