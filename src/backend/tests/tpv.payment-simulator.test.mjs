import test from "node:test";
import assert from "node:assert/strict";
import { simulateTpvGatewayPayment } from "../tpv/tpvPaymentSimulator.js";

const base = {
    amount: "12.34",
    currency: "EUR",
    idempotencyKey: "H1_SIMULATOR_0001",
    outcome: "APPROVED",
    capture: true,
};

test("TPV simulator captures an approved EUR payment in integer minor units without side effects", () => {
    const result = simulateTpvGatewayPayment(base);
    assert.equal(result.status, "CAPTURED");
    assert.equal(result.authorizationStatus, "AUTHORIZED");
    assert.equal(result.amountMinor, 1234);
    assert.equal(result.capturedMinor, 1234);
    assert.equal(result.provider, "LOCAL_SIMULATOR");
    assert.equal(result.environment, "SIMULATOR");
    assert.equal(result.dataPlane, "NO_CMS_ACCESS");
    assert.equal(result.providerCalled, false);
    assert.equal(result.realPayment, false);
    assert.equal(result.persisted, false);
    assert.equal(result.externalSideEffects, false);
});

test("TPV simulator deterministically reproduces transaction reference and fingerprint", () => {
    const first = simulateTpvGatewayPayment(base);
    const replay = simulateTpvGatewayPayment(base);
    assert.equal(replay.transactionId, first.transactionId);
    assert.equal(replay.requestFingerprint, first.requestFingerprint);
});

test("TPV simulator reports declined, action-required, pending and timeout outcomes", () => {
    assert.equal(simulateTpvGatewayPayment({ ...base, outcome: "DECLINED" }).status, "DECLINED");
    assert.equal(simulateTpvGatewayPayment({ ...base, outcome: "REQUIRES_ACTION" }).status, "REQUIRES_ACTION");
    assert.equal(simulateTpvGatewayPayment({ ...base, outcome: "PENDING" }).status, "PENDING");
    assert.equal(simulateTpvGatewayPayment({ ...base, outcome: "TIMEOUT" }).status, "TIMEOUT");
});

test("TPV simulator can authorize without capture", () => {
    const result = simulateTpvGatewayPayment({ ...base, capture: false });
    assert.equal(result.status, "AUTHORIZED");
    assert.equal(result.capturedMinor, 0);
});

test("TPV simulator rejects invalid amount, currency, idempotency key, outcome and capture flag", () => {
    assert.throws(() => simulateTpvGatewayPayment({ ...base, amount: 0 }), { message: "TPV_INVALID_SIMULATED_PAYMENT" });
    assert.throws(() => simulateTpvGatewayPayment({ ...base, amount: "1.001" }), { message: "TPV_INVALID_PRECISION_SIMULATED_PAYMENT" });
    assert.throws(() => simulateTpvGatewayPayment({ ...base, currency: "USD" }), { message: "TPV_SIMULATOR_CURRENCY_UNSUPPORTED" });
    assert.throws(() => simulateTpvGatewayPayment({ ...base, idempotencyKey: "x" }), { message: "TPV_IDEMPOTENCY_KEY_INVALID" });
    assert.throws(() => simulateTpvGatewayPayment({ ...base, outcome: "UNKNOWN" }), { message: "TPV_SIMULATOR_OUTCOME_UNSUPPORTED" });
    assert.throws(() => simulateTpvGatewayPayment({ ...base, capture: undefined }), { message: "TPV_SIMULATOR_CAPTURE_FLAG_REQUIRED" });
});
