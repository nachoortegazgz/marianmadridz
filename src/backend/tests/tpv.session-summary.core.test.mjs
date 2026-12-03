import test from "node:test";
import assert from "node:assert/strict";
import {
    assertNoPendingTpvSales,
    calculateTpvSessionSummary,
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

test("session summary reconciles cash/card tender and physical cash movements in integer cents", () => {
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
    assert.equal(summary.totalCollectedMinor, 15000);
    assert.equal(summary.cashInMinor, 1000);
    assert.equal(summary.cashOutMinor, 500);
    assert.equal(summary.expectedCashMinor, 40500);
    assert.equal(summary.reconciliationOk, true);
});

test("cash refund reduces cash and net collections once; refund movement is corroborating evidence", () => {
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
    assert.equal(summary.totalCollectedMinor, 12500);
    assert.equal(summary.expectedCashMinor, 37500);
    assert.equal(summary.reconciliationOk, true);
});

test("pending sale is disclosed but never counted as collected or committed sales", () => {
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

test("unpaid cash movement and non-cash movements do not change expected physical cash", () => {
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

test("session summary rejects malformed collections and sale-line totals", () => {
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
});

test("session summary rejects unsupported tender methods", () => {
    assert.throws(
        () => calculateTpvSessionSummary({
            session,
            payments: [{ paymentMethod: "CRIPTO", amountMinor: 1000 }],
        }),
        /TPV_PAYMENT_METHOD_CORRUPTED/
    );
});
