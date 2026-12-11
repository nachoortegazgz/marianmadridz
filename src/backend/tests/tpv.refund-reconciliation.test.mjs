import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { findPendingTpvRefunds } from "../tpv/tpvRefundCore.js";
import { canonicalizeTpvRefundLineItems } from "../tpv/tpvRefundCore.js";
import { makeRequestFingerprint } from "../tpv/tpvUtils.js";

const sessionId = "TPV-SESSION-20261202";
const refundId = "11111111-1111-4111-8111-111111111111";

function intent(status = "PENDIENTE") {
    return {
        _id: "refund-intent",
        refundId,
        status,
        amountMinor: 1250,
        sequenceNumber: status === "CONFIRMADO" ? 2 : 1,
        recordTimestamp: new Date("2026-12-02T10:00:00.000Z"),
        payload: {
            sessionId,
            saleId: "22222222-2222-4222-8222-222222222222",
            allocations: [{ paymentMethod: "EFECTIVO", amountMinor: 1250 }],
        },
    };
}

function confirmed() {
    return { ...intent("CONFIRMADO"), _id: "refund-confirmed" };
}

function payment() {
    return {
        status: "REEMBOLSO_CONFIRMADO",
        paymentMethod: "EFECTIVO",
        amountMinor: -1250,
        payload: { sessionId, refundId },
    };
}

function movement() {
    return {
        status: "CONFIRMADO",
        movementType: "DEVOLUCION_EFECTIVO",
        amountMinor: 1250,
        payload: { sessionId, refundId },
    };
}

function reconcile(refundRecords, payments = [], movements = []) {
    return findPendingTpvRefunds({ refundRecords, payments, movements, sessionId });
}

test("pending refund intent blocks Z before compensating events are written", () => {
    assert.equal(reconcile([intent()]).length, 1);
});

test("Wix refund start and provider confirmation remain pending until TPV compensation is complete", () => {
    assert.equal(reconcile([intent("WIX_REFUND_STARTING")]).length, 1);
    assert.equal(reconcile([intent("WIX_REFUND_CONFIRMED")]).length, 1);
});

test("rejected refund intent is terminal only when it is the latest append-only event", () => {
    const rejected = {
        ...intent("RECHAZADO"),
        sequenceNumber: 2,
        recordTimestamp: new Date("2026-12-02T10:01:00.000Z"),
    };
    assert.equal(reconcile([intent(), rejected]).length, 0);
});

test("confirmed cash refund is reconciled only with matching negative payment and cash movement", () => {
    assert.equal(reconcile([confirmed()], [payment()], [movement()]).length, 0);
    assert.equal(reconcile([confirmed()], [payment()], []).length, 1);
});

test("refund with missing or mismatched compensation remains pending", () => {
    const wrongPayment = { ...payment(), amountMinor: -1249 };
    assert.equal(reconcile([confirmed()], [wrongPayment], [movement()]).length, 1);
});

test("ledger sequence orders same-timestamp append-only refund events", () => {
    const intentRecord = { ...intent(), sequenceNumber: 1 };
    const rejected = {
        ...intent("RECHAZADO"),
        sequenceNumber: 2,
        recordTimestamp: intentRecord.recordTimestamp,
    };
    assert.equal(reconcile([intentRecord, rejected]).length, 0);
});

test("missing append-only timestamps never make an intent look safely rejected", () => {
    const pendingWithoutSequence = { ...intent(), sequenceNumber: undefined };
    const rejectedWithoutTimestamp = {
        ...intent("RECHAZADO"),
        sequenceNumber: undefined,
        recordTimestamp: undefined,
    };
    assert.equal(reconcile([pendingWithoutSequence, rejectedWithoutTimestamp]).length, 1);
});

test("ambiguous duplicate latest refund sequence keeps reconciliation pending", () => {
    const pending = { ...intent(), sequenceNumber: 1 };
    const rejectedA = {
        ...intent("RECHAZADO"),
        _id: "refund-rejected-a",
        sequenceNumber: 2,
        recordTimestamp: new Date("2026-12-02T10:01:00.000Z"),
    };
    const rejectedB = {
        ...rejectedA,
        _id: "refund-rejected-b",
    };
    assert.equal(reconcile([pending, rejectedA, rejectedB]).length, 1);
});

test("ambiguous duplicate fallback timestamps keep refund reconciliation pending", () => {
    const pending = { ...intent(), sequenceNumber: undefined };
    const rejected = {
        ...intent("RECHAZADO"),
        sequenceNumber: undefined,
        recordTimestamp: pending.recordTimestamp,
    };
    assert.equal(reconcile([pending, rejected]).length, 1);
});

test("a later unknown event after confirmation keeps the refund pending", () => {
    const unknown = {
        ...intent("PENDIENTE_RECONCILIATION"),
        sequenceNumber: 3,
        _id: "refund-unknown-later",
        recordTimestamp: new Date("2026-12-02T10:02:00.000Z"),
    };
    assert.equal(reconcile([confirmed(), unknown], [payment()], [movement()]).length, 1);
});

test("duplicate confirmed refund intents are reported as inconsistent", () => {
    assert.equal(reconcile([confirmed(), { ...confirmed(), _id: "refund-confirmed-duplicate" }], [payment()], [movement()]).length, 1);
});

test("refund with no allocations or unsupported payment method remains pending", () => {
    const noAllocations = { ...confirmed(), payload: { sessionId } };
    const unsupported = {
        ...confirmed(),
        payload: { sessionId, allocations: [{ paymentMethod: "CRYPTO", amountMinor: 1250 }] },
    };
    assert.equal(reconcile([noAllocations]).length, 1);
    assert.equal(reconcile([unsupported]).length, 1);
});


test("refund request fingerprint is stable when lineItems arrive in a different order", () => {
    const first = [
        { lineItemId: "33333333-3333-4333-8333-333333333333", quantity: 1 },
        { lineItemId: "11111111-1111-4111-8111-111111111111", quantity: 2 },
    ];
    const replay = [
        { lineItemId: "11111111-1111-4111-8111-111111111111", quantity: 2 },
        { lineItemId: "33333333-3333-4333-8333-333333333333", quantity: 1 },
    ];
    const firstCanonical = canonicalizeTpvRefundLineItems(first);
    const replayCanonical = canonicalizeTpvRefundLineItems(replay);
    assert.deepEqual(replayCanonical, firstCanonical);
    assert.equal(
        makeRequestFingerprint({ saleId: "sale-1", sessionId, lineItems: replayCanonical, expectedAmountMinor: 1250 }),
        makeRequestFingerprint({ saleId: "sale-1", sessionId, lineItems: firstCanonical, expectedAmountMinor: 1250 }),
    );
});


test("V1 refund reconciliation rejects a non-cash refund even when matching compensation rows exist", () => {
    const cardRefund = {
        ...confirmed(),
        payload: {
            sessionId,
            allocations: [{ paymentMethod: "TARJETA", amountMinor: 1250 }],
        },
    };
    const cardPayment = { ...payment(), paymentMethod: "TARJETA" };
    const cardMovement = { ...movement(), movementType: "DEVOLUCION_TARJETA" };
    assert.equal(reconcile([cardRefund], [cardPayment], [cardMovement]).length, 1);
});

test("refund writer explicitly rejects external refund confirmation and persists cash-only movements", async () => {
    const source = await readFile(new URL("../tpv/tpvRefunds.web.js", import.meta.url), "utf8");
    assert.match(source, /paymentMethod !== TPV_PAYMENT_METHOD\.EFECTIVO/);
    assert.match(source, /TPV_REFUND_EXTERNAL_METHOD_UNSUPPORTED/);
    assert.match(source, /movementType: "DEVOLUCION_EFECTIVO"/);
    assert.doesNotMatch(source, /if \(paymentMethod === TPV_PAYMENT_METHOD\.EFECTIVO\)/);
    assert.doesNotMatch(source, /paymentMethod === TPV_PAYMENT_METHOD\.EFECTIVO \?/);
});


test("refund writer passes its active session into the sale-lock wrapper", async () => {
    const source = await readFile(new URL("../tpv/tpvRefunds.web.js", import.meta.url), "utf8");
    const start = source.indexOf("withTpvSaleLock(saleId, traceId, async () => {");
    const end = source.indexOf("}, sessionId);", start);
    assert.ok(start >= 0 && end > start);
    assert.ok(source.slice(start, end).includes("insertTpvEvent("));
});

test("partial cash refund keeps the original Wix payment ID in every persisted refund stage", async () => {
    const source = await readFile(new URL("../tpv/tpvRefunds.web.js", import.meta.url), "utf8");
    const writerStart = source.indexOf("withTpvSaleLock(saleId, traceId, async () => {");
    const writerEnd = source.indexOf("}, sessionId);", writerStart);
    assert.ok(writerStart >= 0 && writerEnd > writerStart);
    const writer = source.slice(writerStart, writerEnd);
    assert.match(writer, /originalPaymentId: payment\.paymentId/);
    assert.match(writer, /lineItems: calculated\.lineItems/);
    assert.match(writer, /allocations: \[\{ paymentMethod, amountMinor \}\]/);
    assert.match(writer, /payment\.paymentId/);
    assert.match(writer, /calculateRefund\(sale, payment, lineItems\)/);
    assert.match(writer, /TPV_REFUND_AMOUNT_MISMATCH/);
});

test("published-site Runtime runner requests a quantity-limited cash refund and reads back the original tender", async () => {
    const runner = await readFile(new URL("../../../scripts/wix-published-site-tpv-e2e.mjs", import.meta.url), "utf8");
    assert.match(runner, /const refundLineItems = \[\{[\s\S]*?quantity: 1/);
    assert.match(runner, /cashSaleReadback\.paymentSelection\[0\]\.paymentId/);
    assert.match(runner, /phase = "cash-refund-ledger-readback"/);
    assert.match(runner, /refundLedgerRecords\.length, 1/);
    assert.match(runner, /refundCashMovements\.length, 1/);
});
