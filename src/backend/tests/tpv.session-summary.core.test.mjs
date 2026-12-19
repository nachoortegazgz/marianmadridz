import test from "node:test";
import assert from "node:assert/strict";
import {
    assertNoPendingTpvSales,
    calculateTpvSessionSummary,
    reconcileTpvCajaProjection,
} from "../tpv/tpvCierresCore.js";

const session = {
    sessionId: "TPV-SESSION-20261203",
    openingCashMinor: 30000,
};

function sale(totalMinor, lineType = "SERVICIO") {
    return {
        totalMinor,
        discountMinor: 0,
        taxMinor: 0,
        lineas: [{ tipoLinea: lineType, totalMinor }],
    };
}

test("session summary reconciles cash/card tender and confirmed physical cash movements", () => {
    const summary = calculateTpvSessionSummary({
        session,
        sales: [sale(15000)],
        payments: [
            { paymentMethod: "EFECTIVO", amountMinor: 10000 },
            { paymentMethod: "TARJETA", amountMinor: 5000 },
        ],
        movements: [
            { status: "CONFIRMADO", movementType: "ENTRADA", amountMinor: 1000 },
            { status: "CONFIRMADO", movementType: "SALIDA", amountMinor: 500 },
            { status: "PENDIENTE", movementType: "ENTRADA", amountMinor: 9000 },
        ],
    });

    assert.equal(summary.grossSalesMinor, 15000);
    assert.equal(summary.cashMinor, 10000);
    assert.equal(summary.cardMinor, 5000);
    assert.equal(summary.paymentCountByMethod.EFECTIVO, 1);
    assert.equal(summary.paymentCountByMethod.TARJETA, 1);
    assert.equal(summary.totalCollectedMinor, 15000);
    assert.equal(summary.cashInMinor, 1000);
    assert.equal(summary.cashOutMinor, 500);
    assert.equal(summary.expectedCashMinor, 40500);
    assert.equal(summary.reconciliationOk, true);
});

test("confirmed cash refund reduces tender and expected cash exactly once", () => {
    const summary = calculateTpvSessionSummary({
        session,
        sales: [sale(15000)],
        payments: [
            { paymentMethod: "EFECTIVO", amountMinor: 10000 },
            { paymentMethod: "TARJETA", amountMinor: 5000 },
            { paymentMethod: "EFECTIVO", amountMinor: -2500, status: "REEMBOLSO_CONFIRMADO" },
        ],
        refunds: [{ amountMinor: 2500 }],
        movements: [
            { status: "CONFIRMADO", movementType: "DEVOLUCION_EFECTIVO", amountMinor: 2500 },
        ],
    });

    assert.equal(summary.totalRefundsMinor, 2500);
    assert.equal(summary.netSalesMinor, 12500);
    assert.equal(summary.cashMinor, 7500);
    assert.equal(summary.cardMinor, 5000);
    assert.equal(summary.paymentCountByMethod.EFECTIVO, 2);
    assert.equal(summary.paymentCountByMethod.TARJETA, 1);
    assert.equal(summary.totalCollectedMinor, 12500);
    assert.equal(summary.expectedCashMinor, 37500);
    assert.equal(summary.reconciliationOk, true);
});

test("pending sale is disclosed and blocks close without being counted as collected", () => {
    const summary = calculateTpvSessionSummary({
        session,
        sales: [sale(10000)],
        pendingSales: [{ totalVentaMinor: 7500 }],
        payments: [{ paymentMethod: "EFECTIVO", amountMinor: 10000 }],
    });

    assert.equal(summary.ticketCount, 1);
    assert.equal(summary.pendingSalesCount, 1);
    assert.equal(summary.pendingSalesGrossMinor, 7500);
    assert.equal(summary.grossSalesMinor, 10000);
    assert.equal(summary.totalCollectedMinor, 10000);
    assert.equal(summary.reconciliationOk, true);
    assert.throws(() => assertNoPendingTpvSales(summary), /TPV_PENDING_SALES_PREVENT_CLOSE/);
});

test("unconfirmed and refund-corroboration movements do not change expected cash twice", () => {
    const summary = calculateTpvSessionSummary({
        session,
        sales: [sale(1000)],
        payments: [{ paymentMethod: "EFECTIVO", amountMinor: 1000 }],
        movements: [
            { status: "PENDIENTE", movementType: "ENTRADA", amountMinor: 8000 },
            { status: "CONFIRMADO", movementType: "DEVOLUCION_EFECTIVO", amountMinor: 1000 },
            { status: "CONFIRMADO", movementType: "ENTRADA", amountMinor: 200 },
        ],
    });

    assert.equal(summary.cashInMinor, 200);
    assert.equal(summary.cashOutMinor, 0);
    assert.equal(summary.expectedCashMinor, 31200);
});

test("service and product lines are accumulated independently", () => {
    const summary = calculateTpvSessionSummary({
        session,
        sales: [{
            totalMinor: 3000,
            discountMinor: 200,
            taxMinor: 500,
            lineas: [
                { tipoLinea: "SERVICIO", totalMinor: 2000 },
                { tipoLinea: "PRODUCTO", totalMinor: 1000 },
            ],
        }],
        payments: [{ paymentMethod: "EFECTIVO", amountMinor: 3000 }],
    });

    assert.equal(summary.serviceSalesMinor, 2000);
    assert.equal(summary.productSalesMinor, 1000);
    assert.equal(summary.discountsMinor, 200);
    assert.equal(summary.taxMinor, 500);
});

test("session summary rejects malformed collections and fractional monetary amounts", () => {
    assert.throws(
        () => calculateTpvSessionSummary({ session, sales: {} }),
        /TPV_SESSION_SUMMARY_INPUT_INVALID/
    );
    assert.throws(
        () => calculateTpvSessionSummary({
            session,
            sales: [{ totalMinor: 1000, lineas: [{ tipoLinea: "SERVICIO", totalMinor: 10.5 }] }],
        }),
        /TPV_SALE_LINE_AMOUNT_INVALID/
    );
    assert.throws(
        () => calculateTpvSessionSummary({
            session,
            sales: [{ totalMinor: 10.5, lineas: [] }],
        }),
        /TPV_SALE_AMOUNT_INVALID/
    );
});

test("session summary rejects invalid refund signs and negative non-refund payments", () => {
    assert.throws(
        () => calculateTpvSessionSummary({
            session,
            payments: [{ paymentMethod: "EFECTIVO", amountMinor: 100, status: "REEMBOLSO_CONFIRMADO" }],
        }),
        /TPV_PAYMENT_SIGN_INVALID/
    );
    assert.throws(
        () => calculateTpvSessionSummary({
            session,
            payments: [{ paymentMethod: "EFECTIVO", amountMinor: -100, status: "PENDIENTE" }],
        }),
        /TPV_PAYMENT_SIGN_INVALID/
    );
    assert.throws(
        () => calculateTpvSessionSummary({
            session,
            refunds: [{ amountMinor: -100 }],
        }),
        /TPV_REFUND_AMOUNT_INVALID/
    );
});

test("session summary rejects unsupported tender methods and integer overflow", () => {
    assert.throws(
        () => calculateTpvSessionSummary({
            session,
            payments: [{ paymentMethod: "CRIPTO", amountMinor: 1000 }],
        }),
        /TPV_PAYMENT_METHOD_CORRUPTED/
    );
    assert.throws(
        () => calculateTpvSessionSummary({
            session,
            sales: [sale(Number.MAX_SAFE_INTEGER), sale(1)],
        }),
        /TPV_SALE_TOTAL_OVERFLOW/
    );
});


test("session summary rejects zero-value confirmed refunds", () => {
    assert.throws(
        () => calculateTpvSessionSummary({
            session,
            payments: [{ paymentMethod: "EFECTIVO", amountMinor: 0, status: "REEMBOLSO_CONFIRMADO" }],
        }),
        /TPV_PAYMENT_SIGN_INVALID/
    );
});

test("session summary rejects invalid opening cash and unsupported sale line types", () => {
    assert.throws(
        () => calculateTpvSessionSummary({
            session: { ...session, openingCashMinor: 1.25 },
        }),
        /TPV_OPENING_CASH_AMOUNT_INVALID/
    );
    assert.throws(
        () => calculateTpvSessionSummary({
            session,
            sales: [{ totalMinor: 100, lineas: [{ tipoLinea: "DESCONOCIDO", totalMinor: 100 }] }],
        }),
        /TPV_SALE_LINE_TYPE_INVALID/
    );
});

test("confirmed cash outflows affect expected cash; pending outflows do not", () => {
    const summary = calculateTpvSessionSummary({
        session,
        sales: [sale(1000)],
        payments: [{ paymentMethod: "EFECTIVO", amountMinor: 1000 }],
        movements: [
            { status: "CONFIRMADO", movementType: "RETIRADA", amountMinor: 300 },
            { status: "PENDIENTE", movementType: "SALIDA", amountMinor: 700 },
        ],
    });

    assert.equal(summary.cashOutMinor, 300);
    assert.equal(summary.expectedCashMinor, 30700);
});


test("session summary rejects malformed ledger records", () => {
    assert.throws(
        () => calculateTpvSessionSummary({ session, sales: [null] }),
        /TPV_SALE_RECORD_INVALID/
    );
    assert.throws(
        () => calculateTpvSessionSummary({ session, payments: [null] }),
        /TPV_PAYMENT_RECORD_INVALID/
    );
});

test("refunds from prior sessions may exceed current-session gross sales and still reconcile", () => {
    const summary = calculateTpvSessionSummary({
        session,
        sales: [sale(1000)],
        payments: [
            { paymentMethod: "EFECTIVO", amountMinor: 1000 },
            { paymentMethod: "EFECTIVO", amountMinor: -1500, status: "REEMBOLSO_CONFIRMADO" },
        ],
        refunds: [{ amountMinor: 1500 }],
    });

    assert.equal(summary.netSalesMinor, -500);
    assert.equal(summary.totalCollectedMinor, -500);
    assert.equal(summary.expectedCashMinor, 29500);
    assert.equal(summary.reconciliationOk, true);
});

test("CajaActual projection reconciliation compares cash, tenders, other tenders and sales count", () => {
    const summary = calculateTpvSessionSummary({
        session,
        sales: [sale(15000)],
        payments: [
            { paymentMethod: "EFECTIVO", amountMinor: 10000 },
            { paymentMethod: "TARJETA", amountMinor: 2000 },
            { paymentMethod: "BONO", amountMinor: 1000 },
            { paymentMethod: "TARJETA_REGALO", amountMinor: 500 },
            { paymentMethod: "OTROS", amountMinor: 1500 },
        ],
        movements: [{ status: "CONFIRMADO", movementType: "ENTRADA", amountMinor: 500 }],
    });
    const cajaActual = {
        projectionStatus: "CANONICAL",
        cashAmount: 405,
        expectedCash: 405,
        cardAmount: 20,
        bizumAmount: 0,
        otherAmount: 30,
        salesCount: 1,
    };
    assert.deepEqual(reconcileTpvCajaProjection(cajaActual, summary), {
        status: "MATCH",
        matches: true,
        consistency: "NON_ATOMIC_READ",
        discrepancies: [],
    });
    const mismatch = reconcileTpvCajaProjection({
        ...cajaActual,
        cashAmount: 404,
        otherAmount: 25,
        salesCount: 2,
    }, summary);
    assert.equal(mismatch.status, "MISMATCH");
    assert.deepEqual(mismatch.discrepancies.map(({ field }) => field), [
        "cashAmount", "otherAmount", "salesCount",
    ]);
});

test("CajaActual projection reconciliation handles decimal euro values without floating-point cent errors", () => {
    const summary = calculateTpvSessionSummary({
        session: { ...session, openingCashMinor: 29 },
        payments: [{ paymentMethod: "EFECTIVO", amountMinor: 1 }],
    });
    const result = reconcileTpvCajaProjection({
        projectionStatus: "CANONICAL",
        cashAmount: 0.30,
        expectedCash: 0.30,
        cardAmount: 0,
        bizumAmount: 0,
        otherAmount: 0,
        salesCount: 0,
    }, summary);
    assert.equal(result.status, "MATCH");
});

test("CajaActual projection reconciliation does not compare an uninitialized or legacy snapshot", () => {
    assert.deepEqual(reconcileTpvCajaProjection({
        projectionStatus: "NOT_INITIALIZED",
    }, {}), {
        status: "NOT_COMPARABLE",
        matches: false,
        consistency: "NON_ATOMIC_READ",
        discrepancies: [],
    });
});

test("Ticket Z reconciles each declared payment method independently", async () => {
    const {
        calculateTpvZCountReconciliation,
        TPV_Z_PAYMENT_METHODS,
    } = await import("../tpv/tpvCierresCore.js");
    const result = calculateTpvZCountReconciliation({
        totals: {
            expectedCashMinor: 30000,
            cardMinor: 10000,
            bizumMinor: 2000,
            bonoMinor: 1000,
            giftCardMinor: 500,
            otherMinor: 300,
        },
        countedByPaymentMethodMinor: {
            EFECTIVO: 31000,
            TARJETA: 9000,
            BIZUM: 2000,
            BONO: 1000,
            TARJETA_REGALO: 500,
            OTROS: 300,
        },
    });

    assert.deepEqual(TPV_Z_PAYMENT_METHODS, [
        "EFECTIVO", "TARJETA", "BIZUM", "BONO", "TARJETA_REGALO", "OTROS",
    ]);
    assert.equal(result.countedTotalMinor, 43800);
    assert.deepEqual(result.differenceByPaymentMethodMinor, {
        EFECTIVO: 1000,
        TARJETA: -1000,
        BIZUM: 0,
        BONO: 0,
        TARJETA_REGALO: 0,
        OTROS: 0,
    });
    assert.equal(result.matched, false);
});

test("Ticket Z count reconciliation rejects missing, extra and invalid method amounts", async () => {
    const { calculateTpvZCountReconciliation } = await import("../tpv/tpvCierresCore.js");
    const totals = {
        expectedCashMinor: 0,
        cardMinor: 0,
        bizumMinor: 0,
        bonoMinor: 0,
        giftCardMinor: 0,
        otherMinor: 0,
    };
    const valid = {
        EFECTIVO: 0, TARJETA: 0, BIZUM: 0, BONO: 0, TARJETA_REGALO: 0, OTROS: 0,
    };

    assert.throws(
        () => calculateTpvZCountReconciliation({ totals, countedByPaymentMethodMinor: { ...valid, OTROS: undefined } }),
        /TPV_Z_COUNTED_OTROS_INVALID/
    );
    const missing = { ...valid };
    delete missing.BIZUM;
    assert.throws(
        () => calculateTpvZCountReconciliation({ totals, countedByPaymentMethodMinor: missing }),
        /TPV_Z_COUNT_METHODS_INVALID/
    );
    assert.throws(
        () => calculateTpvZCountReconciliation({
            totals,
            countedByPaymentMethodMinor: { ...valid, EXTRA: 0 },
        }),
        /TPV_Z_COUNT_METHODS_INVALID/
    );
    assert.throws(
        () => calculateTpvZCountReconciliation({
            totals,
            countedByPaymentMethodMinor: { ...valid, EFECTIVO: -1 },
        }),
        /TPV_Z_COUNTED_EFECTIVO_INVALID/
    );
    assert.throws(
        () => calculateTpvZCountReconciliation({
            totals,
            countedByPaymentMethodMinor: { ...valid, TARJETA: 1.5 },
        }),
        /TPV_Z_COUNTED_TARJETA_INVALID/
    );
});
