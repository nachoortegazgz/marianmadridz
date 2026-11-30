import { createHash } from "node:crypto";
import { normalizeIdempotencyKey, toMinorUnits } from "backend/tpv/tpvUtils";

const PAYMENT_OUTCOMES = Object.freeze({
    APPROVED: "AUTHORIZED",
    DECLINED: "DECLINED",
    REQUIRES_ACTION: "REQUIRES_ACTION",
    PENDING: "PENDING",
    TIMEOUT: "TIMEOUT",
});

function digest(value) {
    return createHash("sha256").update(value, "utf8").digest("hex");
}

/**
 * Deterministic payment-provider double.
 *
 * It models the PSP contract only. It never calls a provider, writes CMS,
 * creates Wix Orders/Payments, emits webhooks or changes the cash ledger.
 * The deterministic transaction reference is not proof of a real payment.
 */
export function simulateTpvGatewayPayment(input = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new Error("TPV_SIMULATOR_INVALID_INPUT");
    }

    const amountMinor = toMinorUnits(input.amount, "SIMULATED_PAYMENT");
    if (amountMinor <= 0) throw new Error("TPV_SIMULATOR_AMOUNT_INVALID");

    const currency = String(input.currency || "").trim().toUpperCase();
    if (currency !== "EUR") throw new Error("TPV_SIMULATOR_CURRENCY_UNSUPPORTED");

    const idempotencyKey = normalizeIdempotencyKey(input.idempotencyKey);
    const outcome = String(input.outcome || "APPROVED").trim().toUpperCase();
    const authorizationStatus = PAYMENT_OUTCOMES[outcome];
    if (!authorizationStatus) throw new Error("TPV_SIMULATOR_OUTCOME_UNSUPPORTED");

    if (typeof input.capture !== "boolean") {
        throw new Error("TPV_SIMULATOR_CAPTURE_FLAG_REQUIRED");
    }

    const fingerprint = digest(JSON.stringify({
        amountMinor,
        currency,
        idempotencyKey,
        outcome,
        capture: input.capture,
    }));
    const transactionId = "SIM_TPV_" + digest(idempotencyKey).slice(0, 32);
    const status = authorizationStatus === "AUTHORIZED" && input.capture
        ? "CAPTURED"
        : authorizationStatus;

    return Object.freeze({
        provider: "LOCAL_SIMULATOR",
        simulatorVersion: "TPV_QA_SIMULATOR_V1",
        environment: "SIMULATOR",
        dataPlane: "NO_CMS_ACCESS",
        transactionId,
        idempotencyKey,
        requestFingerprint: fingerprint,
        amountMinor,
        currency,
        authorizationStatus,
        status,
        capturedMinor: status === "CAPTURED" ? amountMinor : 0,
        retryable: status === "PENDING" || status === "TIMEOUT",
        providerCalled: false,
        realPayment: false,
        persisted: false,
        externalSideEffects: false,
    });
}
