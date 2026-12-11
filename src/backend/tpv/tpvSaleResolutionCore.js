import { createHash } from "node:crypto";
import { validateSaleDraft } from "backend/tpv/tpvValidation";
import { normalizeTpvSaleLineRequests } from "backend/tpv/tpvSalePreparationCore";
import { stableSerialize } from "backend/tpv/tpvUtils";

const SUPPORTED_PAYMENT_METHODS = new Set(["EFECTIVO", "TARJETA", "BIZUM"]);
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertTpvSaleReplayMatches(existing, {
    sessionId,
    lineas,
    pagos,
    operatorResourceId,
    customerContactId,
    fiscalRecipient,
    sourceType,
} = {}) {
    if (!existing || typeof existing !== "object" ||
        String(existing.sessionId || "") !== String(sessionId || "") ||
        !Array.isArray(existing.lineas) ||
        typeof existing.requestFingerprint !== "string" ||
        !existing.requestFingerprint) {
        throw new Error("TPV_IDEMPOTENCY_CONFLICT");
    }

    const requestedLines = normalizeTpvSaleLineRequests(lineas);
    const persistedLines = normalizeTpvSaleLineRequests(existing.lineas);
    if (stableSerialize(requestedLines) !== stableSerialize(persistedLines)) {
        throw new Error("TPV_IDEMPOTENCY_CONFLICT");
    }

    const validated = validateSaleDraft({
        lineas: existing.lineas,
        pagos,
    });
    const expectedFingerprint = createHash("sha256").update(JSON.stringify({
        sessionId,
        lineas: existing.lineas,
        pagos: validated.pagos,
        operatorResourceId,
        customerContactId,
        ...(fiscalRecipient ? { fiscalRecipient } : {}),
        sourceType,
    })).digest("hex");

    if (expectedFingerprint !== existing.requestFingerprint) {
        throw new Error("TPV_IDEMPOTENCY_CONFLICT");
    }
    return true;
}

function paymentAmountMinor(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const minor = Math.round(amount * 100);
    return Number.isSafeInteger(minor) && Math.abs(amount * 100 - minor) <= 1e-7
        ? minor
        : null;
}

function appliedMinorOf(payment) {
    const stored = Number(payment?.amountMinor);
    if (Number.isSafeInteger(stored) && stored > 0) return stored;
    return paymentAmountMinor(payment?.importeAplicado);
}

export function sumConfirmedTpvPayments(paymentSelection) {
    if (!Array.isArray(paymentSelection)) return 0;
    return paymentSelection.reduce((sum, payment) => {
        if (payment?.confirmed !== true || !payment?.ledgerMovementId) return sum;
        const amountMinor = appliedMinorOf(payment);
        if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
            throw new Error("TPV_SALE_PAYMENT_LEDGER_INVALID");
        }
        return sum + amountMinor;
    }, 0);
}

/**
 * Prepares exactly one new partial payment for an existing unpaid/partially-paid
 * sale. One intent is persisted before Wix Add Payments is called. Retries must
 * reuse its paymentIntentId; a different intent cannot bypass reconciliation.
 */
export function prepareTpvPendingSalePayment(record, input = {}) {
    const totalMinor = Number(record?.totalVentaMinor);
    if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
        throw new Error("TPV_SALE_TOTAL_INVALID");
    }

    const paymentSelection = Array.isArray(record.paymentSelection) ? record.paymentSelection : [];
    const requestedIntentId = String(input.paymentIntentId || "").trim();
    const matchingIntents = requestedIntentId
        ? paymentSelection.filter((payment) =>
            String(payment?.paymentIntentId || "").trim() === requestedIntentId
        )
        : [];

    if (matchingIntents.length > 1) {
        throw new Error("TPV_SALE_PAYMENT_INTENT_DUPLICATE");
    }
    if (matchingIntents.length === 1) {
        const existingPayment = matchingIntents[0];
        const requestedMethod = String(input.method || "").trim().toUpperCase();
        const requestedReference = String(input.externalReference || "").trim();
        const hasRequestedAmount = input.amount !== undefined && input.amount !== null;
        const requestedAmountMinor = hasRequestedAmount ? paymentAmountMinor(input.amount) : null;
        const persistedAmountMinor = paymentAmountMinor(
            existingPayment.importe ?? existingPayment.importeAplicado
        );
        if (hasRequestedAmount && requestedAmountMinor === null) {
            throw new Error("TPV_INVALID_PAYMENT_AMOUNT");
        }
        if ((requestedMethod && requestedMethod !== String(existingPayment.medioPago || "").toUpperCase()) ||
            (requestedReference && requestedReference !== String(existingPayment.externalReference || "")) ||
            (hasRequestedAmount && requestedAmountMinor !== persistedAmountMinor)) {
            throw new Error("TPV_IDEMPOTENCY_CONFLICT");
        }
        return { payment: existingPayment, isNew: false };
    }

    const pendingIntent = paymentSelection.find((payment) =>
        payment?.confirmed !== true || !payment?.ledgerMovementId
    );

    if (pendingIntent) {
        const requestedIntentId = String(input.paymentIntentId || "").trim();
        const storedIntentId = String(pendingIntent.paymentIntentId || "").trim();
        const legacyIntentCanBeRecovered = !storedIntentId &&
            ["", "NOT_STARTED"].includes(String(pendingIntent.writeStatus || "").toUpperCase()) &&
            requestedIntentId === String(record._id || "");
        if (!requestedIntentId ||
            (storedIntentId ? requestedIntentId !== storedIntentId : !legacyIntentCanBeRecovered)) {
            throw new Error("TPV_SALE_PAYMENT_RECONCILIATION_REQUIRED");
        }
        const requestedMethod = String(input.method || "").trim().toUpperCase();
        const requestedReference = String(input.externalReference || "").trim();
        const requestedAmountMinor = input.amount === undefined || input.amount === null
            ? null
            : paymentAmountMinor(input.amount);
        const persistedAmountMinor = paymentAmountMinor(
            pendingIntent.importe ?? pendingIntent.importeAplicado
        );
        if ((requestedMethod && requestedMethod !== String(pendingIntent.medioPago || "").toUpperCase()) ||
            (requestedReference && requestedReference !== String(pendingIntent.externalReference || "")) ||
            (requestedAmountMinor !== null && requestedAmountMinor !== persistedAmountMinor)) {
            throw new Error("TPV_IDEMPOTENCY_CONFLICT");
        }
        return { payment: pendingIntent, isNew: false };
    }

    if (record.status !== "PENDING_PAYMENT") throw new Error("TPV_SALE_NOT_PENDING_PAYMENT");
    if (record.requiresReconciliation === true) throw new Error("TPV_SALE_RECONCILIATION_REQUIRED");

    const paidMinor = sumConfirmedTpvPayments(paymentSelection);
    const remainingMinor = totalMinor - paidMinor;
    if (!Number.isSafeInteger(remainingMinor) || remainingMinor <= 0) {
        throw new Error("TPV_SALE_ALREADY_PAID");
    }

    const method = String(input.method || "").trim().toUpperCase();
    if (!SUPPORTED_PAYMENT_METHODS.has(method)) throw new Error("TPV_PAYMENT_METHOD_UNSUPPORTED");

    const paymentIntentId = String(input.paymentIntentId || "").trim();
    if (!UUID_V4.test(paymentIntentId)) throw new Error("TPV_PAYMENT_IDEMPOTENCY_KEY_INVALID");

    const tenderedMinor = paymentAmountMinor(input.amount);
    if (!Number.isSafeInteger(tenderedMinor) || tenderedMinor <= 0) {
        throw new Error("TPV_INVALID_PAYMENT_AMOUNT");
    }

    const reference = String(input.externalReference || "").trim();
    let appliedMinor = tenderedMinor;
    let changeMinor = 0;
    if (method === "EFECTIVO") {
        if (input.cashReceivedConfirmed !== true) throw new Error("TPV_CASH_PAYMENT_CONFIRMATION_REQUIRED");
        if (reference) throw new Error("TPV_EXTERNAL_PAYMENT_REFERENCE_UNSUPPORTED");
        appliedMinor = Math.min(tenderedMinor, remainingMinor);
        changeMinor = tenderedMinor - appliedMinor;
    } else {
        if (input.externalPaymentConfirmed !== true) {
            throw new Error("TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED");
        }
        if (reference.length < 4 || reference.length > 100) {
            throw new Error("TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED");
        }
        if (tenderedMinor > remainingMinor) throw new Error("TPV_OVERPAYMENT");
    }

    return {
        isNew: true,
        payment: {
            paymentIntentId,
            createdDate: new Date().toISOString(),
            medioPago: method,
            importe: tenderedMinor / 100,
            importeCambio: changeMinor / 100,
            importeAplicado: appliedMinor / 100,
            amountMinor: appliedMinor,
            externalReference: method === "EFECTIVO" ? null : reference,
            externalPaymentConfirmed: method === "EFECTIVO" ? null : true,
            confirmed: false,
            writeStatus: "NOT_STARTED",
        },
    };
}
