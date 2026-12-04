import test from "node:test";
import assert from "node:assert/strict";
import { prepareTpvPendingSalePayment } from "backend/tpv/tpvSaleResolutionCore";

const pendingSale = {
    _id: "a1b2c3d4-e5f6-4789-8abc-0123456789ab",
    status: "PENDING_PAYMENT",
    totalVentaMinor: 1250,
    paymentSelection: [],
    requiresReconciliation: false,
};

test("pending sale payment amount comes from the persisted sale total", () => {
    const result = prepareTpvPendingSalePayment(pendingSale, {
        method: "EFECTIVO",
        cashReceivedConfirmed: true,
        amount: 0.01,
    });

    assert.equal(result.isNew, true);
    assert.equal(result.payment.importe, 12.5);
    assert.equal(result.payment.importeAplicado, 12.5);
    assert.equal(result.payment.importeCambio, 0);
});

test("external payment requires operator confirmation and a bounded reference", () => {
    assert.throws(
        () => prepareTpvPendingSalePayment(pendingSale, {
            method: "TARJETA",
            externalReference: "terminal-123",
        }),
        { message: "TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED" },
    );
    assert.throws(
        () => prepareTpvPendingSalePayment(pendingSale, {
            method: "BIZUM",
            externalReference: "x",
            externalPaymentConfirmed: true,
        }),
        { message: "TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED" },
    );
});

test("cash payment requires explicit receipt confirmation", () => {
    assert.throws(
        () => prepareTpvPendingSalePayment(pendingSale, { method: "EFECTIVO" }),
        { message: "TPV_CASH_PAYMENT_CONFIRMATION_REQUIRED" },
    );
});

test("retries reuse the stored payment selection and reject tender changes", () => {
    const saleWithIntent = {
        ...pendingSale,
        paymentSelection: [{
            medioPago: "TARJETA",
            importe: 12.5,
            importeCambio: 0,
            importeAplicado: 12.5,
            externalReference: "terminal-123",
            externalPaymentConfirmed: true,
            confirmed: false,
            writeStatus: "STARTED",
        }],
    };

    const retry = prepareTpvPendingSalePayment(saleWithIntent);
    assert.equal(retry.isNew, false);
    assert.equal(retry.payment, saleWithIntent.paymentSelection[0]);
    assert.throws(
        () => prepareTpvPendingSalePayment(saleWithIntent, { method: "BIZUM" }),
        { message: "TPV_IDEMPOTENCY_CONFLICT" },
    );
});

test("new payment cannot bypass a prior reconciliation requirement", () => {
    assert.throws(
        () => prepareTpvPendingSalePayment({
            ...pendingSale,
            requiresReconciliation: true,
        }, {
            method: "EFECTIVO",
            cashReceivedConfirmed: true,
        }),
        { message: "TPV_SALE_RECONCILIATION_REQUIRED" },
    );
});
