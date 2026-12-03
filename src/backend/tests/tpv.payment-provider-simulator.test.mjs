import test from "node:test";
import assert from "node:assert/strict";
import { simulateTpvGatewayPayment } from "backend/tpv/tpvPaymentSimulator";

function payment(overrides = {}) {
    return {
        amount: 24.9,
        currency: "EUR",
        idempotencyKey: "qa-payment-2026-001",
        paymentMethod: "TARJETA",
        outcome: "APPROVED",
        capture: true,
        ...overrides,
    };
}

test("simulates Wix Payments card approval without contacting or persisting a payment", () => {
    const result = simulateTpvGatewayPayment(payment());

    assert.equal(result.paymentMethod, "TARJETA");
    assert.equal(result.productionProvider, "WIX_PAYMENTS");
    assert.equal(result.productionAvailability, "WIX_PAYMENTS");
    assert.equal(result.status, "CAPTURED");
    assert.equal(result.amountMinor, 2490);
    assert.match(result.externalReference, /^PRUEBA-WIXP-[a-f0-9]{32}$/);
    assert.equal(result.environment, "SIMULATOR");
    assert.equal(result.providerCalled, false);
    assert.equal(result.realPayment, false);
    assert.equal(result.persisted, false);
    assert.equal(result.externalSideEffects, false);
});

test("Bizum is accepted by the simulator and explicitly remains QA-only", () => {
    const result = simulateTpvGatewayPayment(payment({
        paymentMethod: "BIZUM",
        idempotencyKey: "qa-bizum-2026-001",
    }));

    assert.equal(result.paymentMethod, "BIZUM");
    assert.equal(result.productionProvider, null);
    assert.equal(result.productionAvailability, "QA_ONLY_NOT_SUPPORTED_BY_WIX_PAYMENTS");
    assert.equal(result.status, "CAPTURED");
    assert.match(result.externalReference, /^PRUEBA-BIZUM-[a-f0-9]{32}$/);
    assert.equal(result.providerCalled, false);
    assert.equal(result.realPayment, false);
    assert.equal(result.persisted, false);
    assert.equal(result.externalSideEffects, false);
});

test("payment method participates in deterministic identity and request fingerprint", () => {
    const card = simulateTpvGatewayPayment(payment());
    const bizum = simulateTpvGatewayPayment(payment({ paymentMethod: "BIZUM" }));

    assert.notEqual(card.transactionId, bizum.transactionId);
    assert.notEqual(card.requestFingerprint, bizum.requestFingerprint);
    assert.equal(card.transactionId, simulateTpvGatewayPayment(payment()).transactionId);
});

test("preserves authorization, decline, action-required, pending and timeout outcomes", () => {
    assert.equal(simulateTpvGatewayPayment(payment({ capture: false })).status, "AUTHORIZED");
    assert.equal(simulateTpvGatewayPayment(payment({ outcome: "DECLINED" })).status, "DECLINED");
    assert.equal(simulateTpvGatewayPayment(payment({ outcome: "REQUIRES_ACTION" })).status, "REQUIRES_ACTION");
    assert.equal(simulateTpvGatewayPayment(payment({ outcome: "PENDING" })).status, "PENDING");
    assert.equal(simulateTpvGatewayPayment(payment({ outcome: "TIMEOUT" })).status, "TIMEOUT");
});

test("rejects unsupported tender, invalid amount, currency, outcome and missing capture flag", () => {
    assert.throws(() => simulateTpvGatewayPayment(payment({ paymentMethod: "EFECTIVO" })),
        { message: "TPV_SIMULATOR_PAYMENT_METHOD_UNSUPPORTED" });
    assert.throws(() => simulateTpvGatewayPayment(payment({ paymentMethod: "TRANSFERENCIA" })),
        { message: "TPV_SIMULATOR_PAYMENT_METHOD_UNSUPPORTED" });
    assert.throws(() => simulateTpvGatewayPayment(payment({ amount: 0 })),
        { message: "TPV_SIMULATOR_AMOUNT_INVALID" });
    assert.throws(() => simulateTpvGatewayPayment(payment({ currency: "USD" })),
        { message: "TPV_SIMULATOR_CURRENCY_UNSUPPORTED" });
    assert.throws(() => simulateTpvGatewayPayment(payment({ outcome: "UNKNOWN" })),
        { message: "TPV_SIMULATOR_OUTCOME_UNSUPPORTED" });
    assert.throws(() => simulateTpvGatewayPayment(payment({ capture: undefined })),
        { message: "TPV_SIMULATOR_CAPTURE_FLAG_REQUIRED" });
});
