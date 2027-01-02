import test from "node:test";
import assert from "node:assert/strict";
import {
    acquireWebhookEventClaim,
    getWebhookEventClaimId,
    completeWebhookEventClaim,
    releaseWebhookEventClaim,
    runWithWebhookEventClaim,
} from "backend/webhookEventClaims";
import { BUSINESS_COLLECTIONS, WEBHOOK_CLAIM_STATUS } from "backend/internalConfig";
import { wixDataMock } from "./loader.mjs";

const EVENT_ID = "synthetic-wix-event-001";
const EVENT_TYPE = "BOOKING_CONFIRMED";
const BASE_TIME = new Date("2026-11-11T12:00:00.000Z");

function claimCount() {
    return (wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) || [])
        .filter((item) => item.controlType === "WEBHOOK_CLAIM").length;
}

test.beforeEach(() => wixDataMock._reset());


test("claim identity is deterministic and scoped by event type", async () => {
    const first = await getWebhookEventClaimId(EVENT_ID, "BOOKING_CONFIRMED");
    const replay = await getWebhookEventClaimId(EVENT_ID, "BOOKING_CONFIRMED");
    const otherType = await getWebhookEventClaimId(EVENT_ID, "BOOKING_CANCELED");

    assert.equal(first, replay);
    assert.notEqual(first, otherType);
});

test("concurrent deliveries acquire exactly one event claim", async () => {
    const [first, second] = await Promise.all([
        acquireWebhookEventClaim({
            eventId: EVENT_ID,
            eventType: EVENT_TYPE,
            traceId: "worker-one",
            now: BASE_TIME,
        }),
        acquireWebhookEventClaim({
            eventId: EVENT_ID,
            eventType: EVENT_TYPE,
            traceId: "worker-two",
            now: BASE_TIME,
        }),
    ]);

    assert.equal([first, second].filter((item) => item.status === "ACQUIRED").length, 1);
    assert.equal([first, second].filter((item) => item.status === "BUSY").length, 1);
    assert.equal(claimCount(), 1);

    const row = (wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) || [])
        .find((item) => item.controlType === "WEBHOOK_CLAIM");
    assert.equal(row.attempts, 1);
    assert.ok(row.expiresAt instanceof Date);
    assert.equal(Object.hasOwn(row.payload, "attempt"), false);
    assert.equal(Object.hasOwn(row.payload, "leaseExpiresAt"), false);
});

test("completed event replay is rejected before the handler runs", async () => {
    let sideEffects = 0;
    const first = await runWithWebhookEventClaim({
        eventId: EVENT_ID,
        eventType: EVENT_TYPE,
        traceId: "worker-one",
        handler: async () => {
            sideEffects += 1;
            return { status: "OK" };
        },
    });
    const replay = await runWithWebhookEventClaim({
        eventId: EVENT_ID,
        eventType: EVENT_TYPE,
        traceId: "worker-two",
        handler: async () => {
            sideEffects += 1;
            return { status: "UNEXPECTED" };
        },
    });

    assert.deepEqual(first, { status: "OK" });
    assert.deepEqual(replay, { status: "OK", duplicate: true });
    assert.equal(sideEffects, 1);
});

test("expired lease recovery fences the previous owner", async () => {
    const first = await acquireWebhookEventClaim({
        eventId: EVENT_ID,
        eventType: EVENT_TYPE,
        traceId: "worker-one",
        now: BASE_TIME,
        leaseMs: 1000,
    });
    const recovered = await acquireWebhookEventClaim({
        eventId: EVENT_ID,
        eventType: EVENT_TYPE,
        traceId: "worker-two",
        now: new Date(BASE_TIME.getTime() + 1001),
        leaseMs: 1000,
    });

    assert.equal(recovered.status, "ACQUIRED");
    assert.equal(recovered.claim.version, first.claim.version + 1);
    assert.equal(recovered.claim.traceId, "worker-two");
    await assert.rejects(
        completeWebhookEventClaim(first.claim, new Date(BASE_TIME.getTime() + 1002)),
        { code: "WEBHOOK_CLAIM_LOST" }
    );
    await completeWebhookEventClaim(
        recovered.claim,
        new Date(BASE_TIME.getTime() + 1003)
    );
    const rows = wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO);
    assert.equal(rows[0].status, WEBHOOK_CLAIM_STATUS.COMPLETED);
    assert.equal(rows[0].expiresAt.getTime(), BASE_TIME.getTime() + 1003);
    assert.equal(rows[0].attempts, 2);
});

test("failed claim can be retried with a new fencing token", async () => {
    const first = await acquireWebhookEventClaim({
        eventId: EVENT_ID,
        eventType: EVENT_TYPE,
        traceId: "worker-one",
        now: BASE_TIME,
    });
    assert.equal(await releaseWebhookEventClaim(first.claim, { code: "SYNTHETIC_FAILURE" }, BASE_TIME), true);

    const retry = await acquireWebhookEventClaim({
        eventId: EVENT_ID,
        eventType: EVENT_TYPE,
        traceId: "worker-two",
        now: new Date(BASE_TIME.getTime() + 1),
    });

    assert.equal(retry.status, "ACQUIRED");
    assert.equal(retry.claim.traceId, "worker-two");
    assert.equal(retry.claim.version, first.claim.version + 2);
    assert.equal(retry.claim.attempts, 2);
    const row = (wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) || [])[0];
    assert.equal(row.attempts, 2);
    assert.ok(row.expiresAt instanceof Date);
});

test("active concurrent delivery returns retryable busy without duplicate side effects", async () => {
    let sideEffects = 0;
    let startedResolve;
    let finishResolve;
    const started = new Promise((resolve) => { startedResolve = resolve; });
    const finish = new Promise((resolve) => { finishResolve = resolve; });

    const first = runWithWebhookEventClaim({
        eventId: EVENT_ID,
        eventType: EVENT_TYPE,
        traceId: "worker-one",
        handler: async () => {
            sideEffects += 1;
            startedResolve();
            await finish;
            return { status: "OK" };
        },
    });
    await started;

    await assert.rejects(
        runWithWebhookEventClaim({
            eventId: EVENT_ID,
            eventType: EVENT_TYPE,
            traceId: "worker-two",
            handler: async () => {
                sideEffects += 1;
                return { status: "UNEXPECTED" };
            },
        }),
        { code: "WEBHOOK_EVENT_CLAIM_BUSY" }
    );

    finishResolve();
    await first;
    assert.equal(sideEffects, 1);
});

test("claim recovery rejects legacy nested lease and attempt fields", async () => {
    const claimId = await getWebhookEventClaimId(EVENT_ID, EVENT_TYPE);
    wixDataMock._seed(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO, [{
        _id: claimId,
        controlType: "WEBHOOK_CLAIM",
        dedupeKey: claimId,
        eventId: EVENT_ID,
        eventType: EVENT_TYPE,
        status: WEBHOOK_CLAIM_STATUS.IN_PROGRESS,
        version: 4,
        attempts: "",
        expiresAt: "",
        traceId: "worker-old",
        payload: {
            eventType: EVENT_TYPE,
            attempt: 3,
            leaseExpiresAt: new Date(BASE_TIME.getTime() + 60_000),
        },
    }]);

    await assert.rejects(
        acquireWebhookEventClaim({
            eventId: EVENT_ID,
            eventType: EVENT_TYPE,
            traceId: "worker-new",
            now: BASE_TIME,
        }),
        { code: "WEBHOOK_CLAIM_ATTEMPTS_INVALID" }
    );

    const row = (wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) || [])[0];
    assert.equal(row.attempts, "");
    assert.equal(row.expiresAt, "");
    assert.equal(row.payload.attempt, 3);
    assert.ok(row.payload.leaseExpiresAt instanceof Date);
});
test("claim persists only allowlisted related booking/order IDs for failure recovery", async () => {
    const acquired = await acquireWebhookEventClaim({
        eventId: "synthetic-correlated-event",
        eventType: EVENT_TYPE,
        traceId: "worker-correlated",
        now: BASE_TIME,
        relatedEntityIds: {
            bookingId: "booking-test-123",
            orderId: "order-test-456",
            entityId: "entity-test-789",
            customerEmail: "must-not-be-stored@example.invalid",
            displayName: "Must not be stored",
        },
    });
    assert.equal(acquired.status, "ACQUIRED");
    const row = (wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) || [])
        .find((item) => item.controlType === "WEBHOOK_CLAIM");
    assert.deepEqual(row.payload, {
        eventType: EVENT_TYPE,
        receivedAt: BASE_TIME,
        bookingId: "booking-test-123",
        orderId: "order-test-456",
        entityId: "entity-test-789",
    });
    assert.equal(JSON.stringify(row.payload).includes("@"), false);
});

test("claim requires a stable event identity and traceId fencing token", async () => {
    await assert.rejects(
        acquireWebhookEventClaim({ eventId: "", eventType: EVENT_TYPE, traceId: "worker" }),
        { code: "WEBHOOK_CLAIM_IDENTITY_INVALID" }
    );
});


test("release stores only a stable safe error code, never an arbitrary message", async () => {
    const safeMessageEvent = await acquireWebhookEventClaim({
        eventId: "synthetic-safe-error-code",
        eventType: EVENT_TYPE,
        traceId: "worker-safe-code",
        now: BASE_TIME,
    });
    assert.equal(
        await releaseWebhookEventClaim(
            safeMessageEvent.claim,
            { message: "SYNTHETIC_BOOKING_HANDLER_FAILED" },
            BASE_TIME
        ),
        true
    );

    const unsafeMessageEvent = await acquireWebhookEventClaim({
        eventId: "synthetic-unsafe-error-message",
        eventType: EVENT_TYPE,
        traceId: "worker-unsafe-message",
        now: BASE_TIME,
    });
    assert.equal(
        await releaseWebhookEventClaim(
            unsafeMessageEvent.claim,
            { message: "Failed for customer marian@example.com" },
            BASE_TIME
        ),
        true
    );

    const rows = wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) || [];
    const safeRow = rows.find((row) => row.eventId === "synthetic-safe-error-code");
    const unsafeRow = rows.find((row) => row.eventId === "synthetic-unsafe-error-message");
    assert.equal(safeRow.payload.lastErrorCode, "SYNTHETIC_BOOKING_HANDLER_FAILED");
    assert.equal(unsafeRow.payload.lastErrorCode, "HANDLER_FAILED");
    assert.equal(JSON.stringify(rows).includes("marian@example.com"), false);
});
