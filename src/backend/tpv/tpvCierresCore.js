import { SDK_CONFIG, TPV_PAYMENT_METHOD } from "backend/internalConfig";
import { parseFiniteNumber } from "public/mmUtils";
import { toMinorUnits } from "backend/tpv/tpvUtils";
import {
    getCommittedTpvSales,
    getPendingTpvSales,
    getTpvCashMovements,
    getTpvPayments,
    getTpvRefunds,
} from "backend/tpv/tpvRepository";

export function assertNoPendingTpvSales(totals) {
    const pendingSalesCount = totals?.pendingSalesCount;
    if (!Number.isSafeInteger(pendingSalesCount) || pendingSalesCount < 0) {
        throw new Error("TPV_PENDING_SALES_COUNT_INVALID");
    }
    if (pendingSalesCount > 0) {
        throw new Error("TPV_PENDING_SALES_PREVENT_CLOSE");
    }
    // A payment may be persisted independently from its sale. Never close while
    // either ledger reports an unresolved payment outcome.
    const pendingPaymentsCount = totals?.pendingPaymentsCount ?? 0;
    if (!Number.isSafeInteger(pendingPaymentsCount) || pendingPaymentsCount < 0) {
        throw new Error("TPV_PENDING_SALES_COUNT_INVALID");
    }
    if (pendingPaymentsCount > 0) {
        throw new Error("TPV_PENDING_SALES_PREVENT_CLOSE");
    }
}

function readMinorAmount(value, errorCode, { defaultValue, allowNegative = false } = {}) {
    const raw = value === undefined || value === null || value === ""
        ? defaultValue
        : value;
    if (raw === undefined) throw new Error(errorCode);
    const amount = parseFiniteNumber(raw);
    if (amount === null || !Number.isSafeInteger(amount) || (!allowNegative && amount < 0)) {
        throw new Error(errorCode);
    }
    return amount;
}

function addMinorAmount(total, amount, errorCode) {
    const result = total + amount;
    if (!Number.isSafeInteger(result)) throw new Error(errorCode);
    return result;
}

/**
 * Pure session accounting calculation.
 * A confirmed refund is represented by a negative payment tender and a
 * positive refund record. DEVOLUCION_EFECTIVO is correlated evidence only:
 * subtracting it again would double-count the cash refund.
 */
export function calculateTpvSessionSummary({
    session,
    sales = [],
    pendingSales = [],
    payments = [],
    refunds = [],
    movements = [],
} = {}) {
    if (typeof session?.sessionId !== "string" || !session.sessionId.trim() ||
        ![sales, pendingSales, payments, refunds, movements].every(Array.isArray)) {
        throw new Error("TPV_SESSION_SUMMARY_INPUT_INVALID");
    }

    const totals = {
        sessionId: session.sessionId,
        currency: SDK_CONFIG.CURRENCY_CODE,
        ticketCount: sales.length,
        pendingSalesCount: pendingSales.length,
        pendingPaymentsCount: payments.filter((payment) =>
            payment?.status === "PENDING" || payment?.status === "RECONCILIATION_REQUIRED"
        ).length,
        pendingSalesGrossMinor: 0,
        refundCount: refunds.length,
        grossSalesMinor: 0,
        discountsMinor: 0,
        taxMinor: 0,
        totalRefundsMinor: 0,
        cashMinor: 0,
        cardMinor: 0,
        bizumMinor: 0,
        bonoMinor: 0,
        giftCardMinor: 0,
        otherMinor: 0,
        paymentCountByMethod: {
            EFECTIVO: 0,
            TARJETA: 0,
            BIZUM: 0,
            BONO: 0,
            TARJETA_REGALO: 0,
            OTROS: 0,
        },
        cashInMinor: 0,
        cashOutMinor: 0,
        serviceSalesMinor: 0,
        productSalesMinor: 0,
        openingCashMinor: readMinorAmount(
            session.openingCashMinor,
            "TPV_OPENING_CASH_AMOUNT_INVALID",
            { defaultValue: 0 }
        ),
        movementCount: movements.length,
        expectedCashMinor: 0,
    };

    for (const sale of sales) {
        if (!sale || typeof sale !== "object" || Array.isArray(sale)) {
            throw new Error("TPV_SALE_RECORD_INVALID");
        }
        totals.grossSalesMinor = addMinorAmount(
            totals.grossSalesMinor,
            readMinorAmount(sale.totalMinor, "TPV_SALE_AMOUNT_INVALID"),
            "TPV_SALE_TOTAL_OVERFLOW"
        );
        totals.discountsMinor = addMinorAmount(
            totals.discountsMinor,
            readMinorAmount(sale.discountMinor, "TPV_SALE_DISCOUNT_INVALID", { defaultValue: 0 }),
            "TPV_SALE_TOTAL_OVERFLOW"
        );
        totals.taxMinor = addMinorAmount(
            totals.taxMinor,
            readMinorAmount(sale.taxMinor, "TPV_SALE_TAX_INVALID", { defaultValue: 0 }),
            "TPV_SALE_TOTAL_OVERFLOW"
        );

        for (const line of Array.isArray(sale.lineas) ? sale.lineas : []) {
            if (!line || typeof line !== "object" || Array.isArray(line)) {
                throw new Error("TPV_SALE_LINE_INVALID");
            }
            const amountMinor = readMinorAmount(line.totalMinor, "TPV_SALE_LINE_AMOUNT_INVALID");
            if (line.tipoLinea === "SERVICIO") {
                totals.serviceSalesMinor = addMinorAmount(
                    totals.serviceSalesMinor,
                    amountMinor,
                    "TPV_SALE_LINE_TOTAL_OVERFLOW"
                );
            } else if (line.tipoLinea === "PRODUCTO") {
                totals.productSalesMinor = addMinorAmount(
                    totals.productSalesMinor,
                    amountMinor,
                    "TPV_SALE_LINE_TOTAL_OVERFLOW"
                );
            } else {
                throw new Error("TPV_SALE_LINE_TYPE_INVALID");
            }
        }
    }

    for (const sale of pendingSales) {
        if (!sale || typeof sale !== "object" || Array.isArray(sale)) {
            throw new Error("TPV_PENDING_SALE_RECORD_INVALID");
        }
        totals.pendingSalesGrossMinor = addMinorAmount(
            totals.pendingSalesGrossMinor,
            readMinorAmount(sale.totalVentaMinor, "TPV_PENDING_SALE_AMOUNT_INVALID"),
            "TPV_PENDING_SALE_TOTAL_OVERFLOW"
        );
    }

    for (const refund of refunds) {
        if (!refund || typeof refund !== "object" || Array.isArray(refund)) {
            throw new Error("TPV_REFUND_RECORD_INVALID");
        }
        totals.totalRefundsMinor = addMinorAmount(
            totals.totalRefundsMinor,
            readMinorAmount(refund.amountMinor, "TPV_REFUND_AMOUNT_INVALID"),
            "TPV_REFUND_TOTAL_OVERFLOW"
        );
    }

    for (const payment of payments) {
        if (!payment || typeof payment !== "object" || Array.isArray(payment)) {
            throw new Error("TPV_PAYMENT_RECORD_INVALID");
        }
        const amount = readMinorAmount(
            payment.amountMinor,
            "TPV_PAYMENT_AMOUNT_INVALID",
            { allowNegative: true }
        );
        const isRefund = payment.status === "REEMBOLSO_CONFIRMADO";
        if ((isRefund && amount >= 0) || (!isRefund && amount < 0)) {
            throw new Error("TPV_PAYMENT_SIGN_INVALID");
        }

        switch (payment.paymentMethod) {
        case TPV_PAYMENT_METHOD.EFECTIVO:
            totals.cashMinor = addMinorAmount(totals.cashMinor, amount, "TPV_PAYMENT_TOTAL_OVERFLOW");
            totals.paymentCountByMethod.EFECTIVO += 1;
            break;
        case TPV_PAYMENT_METHOD.TARJETA:
            totals.cardMinor = addMinorAmount(totals.cardMinor, amount, "TPV_PAYMENT_TOTAL_OVERFLOW");
            totals.paymentCountByMethod.TARJETA += 1;
            break;
        case TPV_PAYMENT_METHOD.BIZUM:
            totals.bizumMinor = addMinorAmount(totals.bizumMinor, amount, "TPV_PAYMENT_TOTAL_OVERFLOW");
            totals.paymentCountByMethod.BIZUM += 1;
            break;
        case TPV_PAYMENT_METHOD.BONO:
            totals.bonoMinor = addMinorAmount(totals.bonoMinor, amount, "TPV_PAYMENT_TOTAL_OVERFLOW");
            totals.paymentCountByMethod.BONO += 1;
            break;
        case TPV_PAYMENT_METHOD.TARJETA_REGALO:
            totals.giftCardMinor = addMinorAmount(totals.giftCardMinor, amount, "TPV_PAYMENT_TOTAL_OVERFLOW");
            totals.paymentCountByMethod.TARJETA_REGALO += 1;
            break;
        case TPV_PAYMENT_METHOD.OTROS:
            totals.otherMinor = addMinorAmount(totals.otherMinor, amount, "TPV_PAYMENT_TOTAL_OVERFLOW");
            totals.paymentCountByMethod.OTROS += 1;
            break;
        default:
            throw new Error("TPV_PAYMENT_METHOD_CORRUPTED");
        }
    }

    for (const movement of movements) {
        if (!movement || typeof movement !== "object" || Array.isArray(movement)) {
            throw new Error("TPV_CASH_MOVEMENT_RECORD_INVALID");
        }
        if (movement.status !== "CONFIRMADO") continue;
        if (movement.movementType !== "ENTRADA" &&
            movement.movementType !== "SALIDA" &&
            movement.movementType !== "RETIRADA") continue;
        const amount = readMinorAmount(movement.amountMinor, "TPV_CASH_MOVEMENT_AMOUNT_INVALID");
        if (movement.movementType === "ENTRADA") {
            totals.cashInMinor = addMinorAmount(totals.cashInMinor, amount, "TPV_CASH_MOVEMENT_TOTAL_OVERFLOW");
        } else {
            totals.cashOutMinor = addMinorAmount(totals.cashOutMinor, amount, "TPV_CASH_MOVEMENT_TOTAL_OVERFLOW");
        }
    }

    totals.netSalesMinor = totals.grossSalesMinor - totals.totalRefundsMinor;
    if (!Number.isSafeInteger(totals.netSalesMinor)) throw new Error("TPV_NET_SALES_TOTAL_INVALID");
    totals.totalCollectedMinor = [
        totals.cashMinor,
        totals.cardMinor,
        totals.bizumMinor,
        totals.bonoMinor,
        totals.giftCardMinor,
        totals.otherMinor,
    ].reduce((sum, amount) => addMinorAmount(sum, amount, "TPV_COLLECTION_TOTAL_OVERFLOW"), 0);
    totals.expectedCashMinor = [
        totals.openingCashMinor,
        totals.cashMinor,
        totals.cashInMinor,
        -totals.cashOutMinor,
    ].reduce((sum, amount) => addMinorAmount(sum, amount, "TPV_EXPECTED_CASH_TOTAL_OVERFLOW"), 0);
    totals.reconciliationOk = totals.totalCollectedMinor === totals.netSalesMinor;

    return totals;
}

export function reconcileTpvCajaProjection(cajaActual, summary) {
    if (!cajaActual || cajaActual.projectionStatus !== "CANONICAL" || !summary) {
        return { status: "NOT_COMPARABLE", matches: false, consistency: "NON_ATOMIC_READ", discrepancies: [] };
    }
    const moneyChecks = [
        ["cashAmount", summary.expectedCashMinor],
        ["expectedCash", summary.expectedCashMinor],
        ["cardAmount", summary.cardMinor],
        ["bizumAmount", summary.bizumMinor],
        ["otherAmount", summary.bonoMinor + summary.giftCardMinor + summary.otherMinor],
    ];
    const discrepancies = [];
    for (const [field, ledgerMinor] of moneyChecks) {
        let projectionMinor;
        try {
            projectionMinor = toMinorUnits(cajaActual[field], field.toUpperCase());
        } catch {
            throw new Error("TPV_CAJA_PROJECTION_AMOUNT_INVALID_" + field.toUpperCase());
        }
        if (projectionMinor !== ledgerMinor) {
            discrepancies.push({
                field,
                projectionMinor,
                ledgerMinor,
                differenceMinor: projectionMinor - ledgerMinor,
            });
        }
    }
    const projectionSalesCount = Number(cajaActual.salesCount);
    if (!Number.isSafeInteger(projectionSalesCount) || projectionSalesCount < 0) {
        throw new Error("TPV_CAJA_PROJECTION_SALES_COUNT_INVALID");
    }
    if (projectionSalesCount !== summary.ticketCount) {
        discrepancies.push({
            field: "salesCount",
            projectionValue: projectionSalesCount,
            ledgerValue: summary.ticketCount,
            difference: projectionSalesCount - summary.ticketCount,
        });
    }
    return {
        status: discrepancies.length === 0 ? "MATCH" : "MISMATCH",
        matches: discrepancies.length === 0,
        consistency: "NON_ATOMIC_READ",
        discrepancies,
    };
}

export async function buildTpvSessionSummary(session) {
    if (!session?.sessionId) throw new Error("TPV_SESSION_REQUIRED");
    const [sales, pendingSales, payments, refunds, movements] = await Promise.all([
        getCommittedTpvSales(session.sessionId),
        getPendingTpvSales(session.sessionId),
        getTpvPayments(session.sessionId),
        getTpvRefunds(session.sessionId),
        getTpvCashMovements(session.sessionId),
    ]);

    return calculateTpvSessionSummary({
        session,
        sales,
        pendingSales,
        payments,
        refunds,
        movements,
    });
}

export const TPV_Z_PAYMENT_METHODS = Object.freeze([
    "EFECTIVO",
    "TARJETA",
    "BIZUM",
    "BONO",
    "TARJETA_REGALO",
    "OTROS",
]);

const TPV_Z_EXPECTED_TOTAL_FIELD = Object.freeze({
    EFECTIVO: "expectedCashMinor",
    TARJETA: "cardMinor",
    BIZUM: "bizumMinor",
    BONO: "bonoMinor",
    TARJETA_REGALO: "giftCardMinor",
    OTROS: "otherMinor",
});

export function calculateTpvZCountReconciliation({ totals, countedByPaymentMethodMinor } = {}) {
    if (!totals || typeof totals !== "object" || Array.isArray(totals) ||
        !countedByPaymentMethodMinor || typeof countedByPaymentMethodMinor !== "object" ||
        Array.isArray(countedByPaymentMethodMinor)) {
        throw new Error("TPV_Z_COUNT_INPUT_INVALID");
    }

    const suppliedMethods = Object.keys(countedByPaymentMethodMinor).sort();
    const expectedMethods = [...TPV_Z_PAYMENT_METHODS].sort();
    if (suppliedMethods.length !== expectedMethods.length ||
        suppliedMethods.some((method, index) => method !== expectedMethods[index])) {
        throw new Error("TPV_Z_COUNT_METHODS_INVALID");
    }

    const expectedByPaymentMethodMinor = {};
    const normalizedCountedByPaymentMethodMinor = {};
    const differenceByPaymentMethodMinor = {};

    for (const method of TPV_Z_PAYMENT_METHODS) {
        const expectedField = TPV_Z_EXPECTED_TOTAL_FIELD[method];
        const expectedMinor = readMinorAmount(
            totals[expectedField],
            "TPV_Z_EXPECTED_" + method + "_INVALID",
            { allowNegative: true }
        );
        const countedMinor = readMinorAmount(
            countedByPaymentMethodMinor[method],
            "TPV_Z_COUNTED_" + method + "_INVALID"
        );
        const differenceMinor = countedMinor - expectedMinor;
        if (!Number.isSafeInteger(differenceMinor)) {
            throw new Error("TPV_Z_DIFFERENCE_" + method + "_INVALID");
        }
        expectedByPaymentMethodMinor[method] = expectedMinor;
        normalizedCountedByPaymentMethodMinor[method] = countedMinor;
        differenceByPaymentMethodMinor[method] = differenceMinor;
    }

    const countedTotalMinor = TPV_Z_PAYMENT_METHODS.reduce(
        (sum, method) => addMinorAmount(
            sum,
            normalizedCountedByPaymentMethodMinor[method],
            "TPV_Z_COUNT_TOTAL_OVERFLOW"
        ),
        0
    );

    return {
        expectedByPaymentMethodMinor,
        countedByPaymentMethodMinor: normalizedCountedByPaymentMethodMinor,
        differenceByPaymentMethodMinor,
        countedTotalMinor,
        matched: TPV_Z_PAYMENT_METHODS.every(
            (method) => differenceByPaymentMethodMinor[method] === 0
        ),
    };
}
