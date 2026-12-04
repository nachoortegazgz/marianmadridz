import { createHash } from "node:crypto";
import { validateSaleDraft } from "backend/tpv/tpvValidation";
import { normalizeTpvSaleLineRequests } from "backend/tpv/tpvSalePreparationCore";
import { stableSerialize } from "backend/tpv/tpvUtils";

const SUPPORTED_PAYMENT_METHODS = new Set(["EFECTIVO", "TARJETA", "BIZUM"]);

export function assertTpvSaleReplayMatches(existing, {
    sessionId,
    lineas,
    pagos,
    operatorResourceId,
    customerContactId,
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

export function prepareTpvPendingSalePayment(record, input = {}) {
    const totalMinor = Number(record?.totalVentaMinor);
    if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
        throw new Error("TPV_SALE_TOTAL_INVALID");
    }

    const paymentSelection = Array.isArray(record.paymentSelection) ? record.paymentSelection : [];
    if (paymentSelection.length > 1) throw new Error("TPV_SPLIT_TENDER_UNSUPPORTED");

    if (paymentSelection.length === 1) {
        const payment = paymentSelection[0];
        const method = String(payment?.medioPago || payment?.paymentMethod || "").trim().toUpperCase();
        const appliedMinor = paymentAmountMinor(payment?.importeAplicado);
        const reference = String(payment?.externalReference || "").trim();
        if (!SUPPORTED_PAYMENT_METHODS.has(method) || appliedMinor !== totalMinor) {
            throw new Error("TPV_SALE_PAYMENT_SELECTION_INVALID");
        }
        if (method !== "EFECTIVO" &&
            (payment.externalPaymentConfirmed !== true || reference.length < 4 || reference.length > 100)) {
            throw new Error("TPV_SALE_PAYMENT_SELECTION_INVALID");
        }

        const requestedMethod = String(input.method || "").trim().toUpperCase();
        const requestedReference = String(input.externalReference || "").trim();
        if ((requestedMethod && requestedMethod !== method) ||
            (requestedReference && requestedReference !== reference)) {
            throw new Error("TPV_IDEMPOTENCY_CONFLICT");
        }
        if (input.externalPaymentConfirmed === false && method !== "EFECTIVO") {
            throw new Error("TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED");
        }
        return { payment, isNew: false };
    }

    if (record.status !== "PENDING_PAYMENT") throw new Error("TPV_SALE_NOT_PENDING_PAYMENT");
    if (record.requiresReconciliation === true) throw new Error("TPV_SALE_RECONCILIATION_REQUIRED");

    const method = String(input.method || "").trim().toUpperCase();
    if (!SUPPORTED_PAYMENT_METHODS.has(method)) throw new Error("TPV_PAYMENT_METHOD_UNSUPPORTED");

    const reference = String(input.externalReference || "").trim();
    if (method === "EFECTIVO") {
        if (input.cashReceivedConfirmed !== true) throw new Error("TPV_CASH_PAYMENT_CONFIRMATION_REQUIRED");
        if (reference) throw new Error("TPV_EXTERNAL_PAYMENT_REFERENCE_UNSUPPORTED");
    } else {
        if (input.externalPaymentConfirmed !== true) {
            throw new Error("TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED");
        }
        if (reference.length < 4 || reference.length > 100) {
            throw new Error("TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED");
        }
    }

    const amount = totalMinor / 100;
    return {
        isNew: true,
        payment: {
            medioPago: method,
            importe: amount,
            importeCambio: 0,
            importeAplicado: amount,
            externalReference: method === "EFECTIVO" ? null : reference,
            externalPaymentConfirmed: method === "EFECTIVO" ? null : true,
            confirmed: false,
            writeStatus: "NOT_STARTED",
        },
    };
}
