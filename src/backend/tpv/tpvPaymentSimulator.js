import { createHash } from "node:crypto";
import { normalizeIdempotencyKey, toMinorUnits } from "backend/tpv/tpvUtils";

const PAYMENT_METHODS = Object.freeze({
    TARJETA: Object.freeze({
        productionProvider: "WIX_PAYMENTS",
        referencePrefix: "PRUEBA-WIXP-",
        productionAvailability: "WIX_PAYMENTS",
    }),
    BIZUM: Object.freeze({
        productionProvider: null,
        referencePrefix: "PRUEBA-BIZUM-",
        productionAvailability: "QA_ONLY_NOT_SUPPORTED_BY_WIX_PAYMENTS",
    }),
});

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
 * Deterministic provider-boundary simulator.
 *
 * The sales, amount, validation, idempotency and ledger algorithms remain
 * shared with the production flow. Only the external provider response is
 * replaced by this pure test double.
 *
 * This module never calls Wix Payments, creates Wix Orders/Payments, writes
 * CMS, emits webhooks, moves funds or changes the cash ledger. A CAPTURED
 * status here is simulated and is never evidence of a real payment.
 *
 * TARJETA models the selected production provider (Wix Payments).
 * BIZUM is deliberately QA-only until Wix Payments supports it for this site.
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
    const paymentMethod = String(input.paymentMethod || "TARJETA").trim().toUpperCase();
    const methodConfig = PAYMENT_METHODS[paymentMethod];
    if (!methodConfig) throw new Error("TPV_SIMULATOR_PAYMENT_METHOD_UNSUPPORTED");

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
        paymentMethod,
        outcome,
        capture: input.capture,
    }));
    const transactionDigest = digest(paymentMethod + ":" + idempotencyKey).slice(0, 32);
    const transactionId = methodConfig.referencePrefix + transactionDigest;
    const status = authorizationStatus === "AUTHORIZED" && input.capture
        ? "CAPTURED"
        : authorizationStatus;

    return Object.freeze({
        provider: "PAYMENT_SIMULATOR",
        providerContract: methodConfig.productionProvider || "BIZUM_QA_ONLY",
        simulatorVersion: "TPV_QA_SIMULATOR_V2",
        environment: "SIMULATOR",
        dataPlane: "NO_CMS_ACCESS",
        paymentMethod,
        productionProvider: methodConfig.productionProvider,
        productionAvailability: methodConfig.productionAvailability,
        transactionId,
        externalReference: transactionId,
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
