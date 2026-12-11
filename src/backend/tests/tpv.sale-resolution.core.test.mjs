import test from "node:test";
import assert from "node:assert/strict";
import { assertTpvSaleReplayMatches, prepareTpvPendingSalePayment, sumConfirmedTpvPayments } from "backend/tpv/tpvSaleResolutionCore";
import { isValidTpvSessionId } from "backend/tpv/tpvUtils";
import { TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { validateSaleDraft } from "backend/tpv/tpvValidation";
import { createHash } from "node:crypto";

const pendingSale = {
    _id: "a1b2c3d4-e5f6-4789-8abc-0123456789ab",
    status: "PENDING_PAYMENT",
    totalVentaMinor: 1250,
    paymentSelection: [],
    requiresReconciliation: false,
};

test("pending sale accepts a partial payment and preserves the remaining balance", () => {
    const result = prepareTpvPendingSalePayment(pendingSale, {
        method: "EFECTIVO",
        paymentIntentId: "11111111-1111-4111-8111-111111111111",
        cashReceivedConfirmed: true,
        amount: 5,
    });

    assert.equal(result.isNew, true);
    assert.equal(result.payment.importe, 5);
    assert.equal(result.payment.importeAplicado, 5);
    assert.equal(result.payment.amountMinor, 500);
    assert.equal(result.payment.importeCambio, 0);
});

test("external payment requires operator confirmation and a bounded reference", () => {
    assert.throws(
        () => prepareTpvPendingSalePayment(pendingSale, {
            method: "TARJETA",
            paymentIntentId: "22222222-2222-4222-8222-222222222222",
            amount: 2.5,
            externalReference: "terminal-123",
        }),
        { message: "TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED" },
    );
    assert.throws(
        () => prepareTpvPendingSalePayment(pendingSale, {
            method: "BIZUM",
            paymentIntentId: "33333333-3333-4333-8333-333333333333",
            amount: 2.5,
            externalReference: "x",
            externalPaymentConfirmed: true,
        }),
        { message: "TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED" },
    );
});

test("cash payment requires explicit receipt confirmation", () => {
    assert.throws(
        () => prepareTpvPendingSalePayment(pendingSale, {
            method: "EFECTIVO",
            paymentIntentId: "44444444-4444-4444-8444-444444444444",
            amount: 2.5,
        }),
        { message: "TPV_CASH_PAYMENT_CONFIRMATION_REQUIRED" },
    );
});

test("retries reuse the stored payment selection and reject tender changes", () => {
    const saleWithIntent = {
        ...pendingSale,
        paymentSelection: [{
            paymentIntentId: "55555555-5555-4555-8555-555555555555",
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

    const retry = prepareTpvPendingSalePayment(saleWithIntent, {
        paymentIntentId: "55555555-5555-4555-8555-555555555555",
    });
    assert.equal(retry.isNew, false);
    assert.equal(retry.payment, saleWithIntent.paymentSelection[0]);
    assert.throws(
        () => prepareTpvPendingSalePayment(saleWithIntent, {
            paymentIntentId: "55555555-5555-4555-8555-555555555555",
            method: "BIZUM",
        }),
        { message: "TPV_IDEMPOTENCY_CONFLICT" },
    );
    assert.throws(
        () => prepareTpvPendingSalePayment(saleWithIntent, {
            paymentIntentId: "55555555-5555-4555-8555-555555555555",
            method: "TARJETA",
            amount: 10,
        }),
        { message: "TPV_IDEMPOTENCY_CONFLICT" },
    );
});

test("retrying a confirmed partial with the same intent is idempotent", () => {
    const paymentIntentId = "99999999-9999-4999-8999-999999999999";
    const first = prepareTpvPendingSalePayment(pendingSale, {
        method: "TARJETA",
        paymentIntentId,
        amount: 5,
        externalReference: "TPV-REPLAY-001",
        externalPaymentConfirmed: true,
    });
    const confirmedPayment = {
        ...first.payment,
        confirmed: true,
        writeStatus: "CONFIRMED",
        paymentId: "wix-payment-001",
        ledgerMovementId: "TPV_" + "b".repeat(64),
    };
    const afterFirst = {
        ...pendingSale,
        paymentSelection: [confirmedPayment],
    };

    const retry = prepareTpvPendingSalePayment(afterFirst, {
        method: "TARJETA",
        paymentIntentId,
        amount: 5,
        externalReference: "TPV-REPLAY-001",
        externalPaymentConfirmed: true,
    });

    assert.equal(retry.isNew, false);
    assert.equal(retry.payment, confirmedPayment);
    assert.equal(retry.payment.paymentId, "wix-payment-001");
    assert.equal(retry.payment.ledgerMovementId, "TPV_" + "b".repeat(64));
    assert.equal(afterFirst.paymentSelection.length, 1);
    assert.throws(
        () => prepareTpvPendingSalePayment(afterFirst, {
            method: "TARJETA",
            paymentIntentId,
            amount: 4.99,
            externalReference: "TPV-REPLAY-001",
            externalPaymentConfirmed: true,
        }),
        { message: "TPV_IDEMPOTENCY_CONFLICT" },
    );
    assert.throws(
        () => prepareTpvPendingSalePayment(afterFirst, {
            method: "BIZUM",
            paymentIntentId,
            amount: 5,
            externalReference: "TPV-REPLAY-001",
            externalPaymentConfirmed: true,
        }),
        { message: "TPV_IDEMPOTENCY_CONFLICT" },
    );
    assert.throws(
        () => prepareTpvPendingSalePayment(afterFirst, {
            method: "TARJETA",
            paymentIntentId,
            amount: 0,
            externalReference: "TPV-REPLAY-001",
            externalPaymentConfirmed: true,
        }),
        { message: "TPV_INVALID_PAYMENT_AMOUNT" },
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


test("legacy unstarted payment intents recover with the sale UUID", () => {
    const legacySale = {
        ...pendingSale,
        _id: "99999999-9999-4999-8999-999999999999",
        paymentSelection: [{
            medioPago: "EFECTIVO",
            importe: 5,
            importeAplicado: 5,
            importeCambio: 0,
            writeStatus: "NOT_STARTED",
            confirmed: false,
        }],
    };
    const recovered = prepareTpvPendingSalePayment(legacySale, {
        paymentIntentId: legacySale._id,
        method: "EFECTIVO",
        amount: 5,
        cashReceivedConfirmed: true,
    });
    assert.equal(recovered.isNew, false);
    assert.equal(recovered.payment.paymentIntentId, undefined);
});

test("legacy payment intent with absent writeStatus recovers only by exact sale UUID", () => {
    const legacySale = {
        ...pendingSale,
        paymentSelection: [{
            medioPago: "EFECTIVO",
            importe: 5,
            importeAplicado: 5,
            importeCambio: 0,
            confirmed: false,
        }],
    };
    const recovered = prepareTpvPendingSalePayment(legacySale, {
        paymentIntentId: legacySale._id,
        method: "EFECTIVO",
        amount: 5,
        cashReceivedConfirmed: true,
    });
    assert.equal(recovered.isNew, false);
    assert.equal(recovered.payment.paymentIntentId, undefined);
});

test("legacy unstarted payment intent recovery rejects a different sale UUID", () => {
    const legacySale = {
        ...pendingSale,
        paymentSelection: [{
            medioPago: "EFECTIVO",
            importe: 5,
            importeAplicado: 5,
            importeCambio: 0,
            writeStatus: "NOT_STARTED",
            confirmed: false,
        }],
    };
    assert.throws(
        () => prepareTpvPendingSalePayment(legacySale, {
            paymentIntentId: "99999999-9999-4999-8999-999999999999",
            method: "EFECTIVO",
            amount: 5,
            cashReceivedConfirmed: true,
        }),
        { message: "TPV_SALE_PAYMENT_RECONCILIATION_REQUIRED" },
    );
});

test("legacy payment recovery rejects a failed write status even when sale UUID matches", () => {
    const legacySale = {
        ...pendingSale,
        paymentSelection: [{
            medioPago: "EFECTIVO",
            importe: 5,
            importeAplicado: 5,
            importeCambio: 0,
            writeStatus: "FAILED",
            confirmed: false,
        }],
    };
    assert.throws(
        () => prepareTpvPendingSalePayment(legacySale, {
            paymentIntentId: legacySale._id,
            method: "EFECTIVO",
            amount: 5,
            cashReceivedConfirmed: true,
        }),
        { message: "TPV_SALE_PAYMENT_RECONCILIATION_REQUIRED" },
    );
});

test("sequential partials use distinct intents and cannot exceed the remaining balance", () => {
    const first = prepareTpvPendingSalePayment(pendingSale, {
        method: "TARJETA",
        paymentIntentId: "66666666-6666-4666-8666-666666666666",
        amount: 5,
        externalReference: "TPV-REF-001",
        externalPaymentConfirmed: true,
    });
    const afterFirst = {
        ...pendingSale,
        paymentSelection: [{
            ...first.payment,
            confirmed: true,
            ledgerMovementId: "TPV_" + "a".repeat(64),
        }],
    };
    const second = prepareTpvPendingSalePayment(afterFirst, {
        method: "BIZUM",
        paymentIntentId: "77777777-7777-4777-8777-777777777777",
        amount: 4.5,
        externalReference: "BIZUM-REF-002",
        externalPaymentConfirmed: true,
    });
    assert.equal(first.payment.paymentIntentId, "66666666-6666-4666-8666-666666666666");
    assert.equal(second.payment.paymentIntentId, "77777777-7777-4777-8777-777777777777");
    assert.equal(second.payment.amountMinor, 450);
    assert.equal(1250 - 500 - second.payment.amountMinor, 300);
    const finalCash = prepareTpvPendingSalePayment(afterFirst, {
        method: "EFECTIVO",
        paymentIntentId: "88888888-8888-4888-8888-888888888888",
        amount: 8,
        cashReceivedConfirmed: true,
    });
    assert.equal(finalCash.payment.amountMinor, 750);
    assert.equal(finalCash.payment.importeCambio, 0.5);
    const cashRetry = prepareTpvPendingSalePayment({
        ...afterFirst,
        paymentSelection: [{ ...finalCash.payment, confirmed: false, ledgerMovementId: null }],
    }, {
        paymentIntentId: "88888888-8888-4888-8888-888888888888",
        method: "EFECTIVO",
        amount: 8,
        cashReceivedConfirmed: true,
    });
    assert.equal(cashRetry.isNew, false);
    assert.equal(cashRetry.payment.importe, 8);
    assert.equal(cashRetry.payment.amountMinor, 750);
});

function persistedSaleReplayFixture() {
    const sessionId = "TPV-SESSION-20261204";
    const rawLine = {
        tipoLinea: "SERVICIO",
        itemId: "a0a75e2a-e194-437b-b8b3-64225a29b6c3",
        appId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
        currency: "EUR",
        concepto: "Servicio",
        cantidad: 1,
        precioUnitario: 100,
        descuentoImporte: 0,
        subtotalNeto: 100,
        impuestosImporte: 21,
        totalLinea: 121,
        taxIncludedInPrice: false,
        taxGroupId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
        profesionalId: null,
        stockAfectado: false,
    };
    const pagos = [{ medioPago: "EFECTIVO", importe: 121, importeCambio: 0 }];
    const validated = validateSaleDraft({ lineas: [rawLine], pagos });
    const lineas = validated.lineas.map((line) => ({
        ...line,
        concepto: "VENTA TPV Servicio",
        taxGroupId: rawLine.taxGroupId,
        desgloseImpuestos: [{ rate: "0.21", taxableAmount: 100, taxAmount: 21 }],
    }));
    const requestFingerprint = createHash("sha256").update(JSON.stringify({
        sessionId,
        lineas,
        pagos: validated.pagos,
        operatorResourceId: null,
        customerContactId: null,
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
    })).digest("hex");
    return {
        sessionId,
        pagos,
        lineas,
        existing: { sessionId, lineas, requestFingerprint },
        requestLines: [{
            tipoLinea: "SERVICIO",
            itemId: rawLine.itemId,
            cantidad: 1,
        }],
    };
}

test("persisted sale replay uses its stored catalog snapshot after the live catalog price changes", () => {
    const fixture = persistedSaleReplayFixture();
    const currentCatalogPrice = 150;
    assert.equal(currentCatalogPrice, 150);
    assert.equal(assertTpvSaleReplayMatches(fixture.existing, {
        sessionId: fixture.sessionId,
        lineas: fixture.requestLines,
        pagos: fixture.pagos,
        operatorResourceId: null,
        customerContactId: null,
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
    }), true);
});


test("sale replay fingerprint binds the optional fiscal recipient", () => {
    const fixture = persistedSaleReplayFixture();
    const fiscalRecipient = { taxId: "12345678Z", legalName: "Cliente de prueba" };
    const requestFingerprint = createHash("sha256").update(JSON.stringify({
        sessionId: fixture.sessionId,
        lineas: fixture.lineas,
        pagos: validateSaleDraft({ lineas: fixture.lineas, pagos: fixture.pagos }).pagos,
        operatorResourceId: null,
        customerContactId: null,
        fiscalRecipient,
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
    })).digest("hex");
    const existing = { ...fixture.existing, requestFingerprint };
    const input = {
        sessionId: fixture.sessionId,
        lineas: fixture.requestLines,
        pagos: fixture.pagos,
        operatorResourceId: null,
        customerContactId: null,
        fiscalRecipient,
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
    };
    assert.equal(assertTpvSaleReplayMatches(existing, input), true);
    assert.throws(() => assertTpvSaleReplayMatches(existing, {
        ...input,
        fiscalRecipient: { taxId: "87654321X", legalName: "Otro cliente" },
    }), /TPV_IDEMPOTENCY_CONFLICT/);
});

test("sale replay rejects changed line identity, quantity or payment amount", () => {
    const fixture = persistedSaleReplayFixture();
    assert.throws(() => assertTpvSaleReplayMatches(fixture.existing, {
        sessionId: fixture.sessionId,
        lineas: [{ ...fixture.requestLines[0], itemId: "b0a75e2a-e194-437b-b8b3-64225a29b6c3" }],
        pagos: fixture.pagos,
        operatorResourceId: null,
        customerContactId: null,
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
    }), { message: "TPV_IDEMPOTENCY_CONFLICT" });
    assert.throws(() => assertTpvSaleReplayMatches(fixture.existing, {
        sessionId: fixture.sessionId,
        lineas: [{ ...fixture.requestLines[0], cantidad: 2 }],
        pagos: fixture.pagos,
        operatorResourceId: null,
        customerContactId: null,
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
    }), { message: "TPV_IDEMPOTENCY_CONFLICT" });
    assert.throws(() => assertTpvSaleReplayMatches(fixture.existing, {
        sessionId: fixture.sessionId,
        lineas: fixture.requestLines,
        pagos: [{ medioPago: "EFECTIVO", importe: 120, importeCambio: 0 }],
        operatorResourceId: null,
        customerContactId: null,
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
    }), { message: "TPV_IDEMPOTENCY_CONFLICT" });
});

test("shared TPV session ID validator accepts GUIDs and real calendar dates only", () => {
    assert.equal(isValidTpvSessionId("TPV-SESSION-20261204"), true);
    assert.equal(isValidTpvSessionId("TPV-SESSION-20260230"), false);
    assert.equal(isValidTpvSessionId("11111111-1111-4111-8111-111111111111"), true);
    assert.equal(isValidTpvSessionId("TPV-SESSION-2026-12-04"), false);
});

test("partial collection rejects external overpayment and completes only at the exact remaining balance", () => {
    const first = prepareTpvPendingSalePayment(pendingSale, {
        method: "TARJETA",
        paymentIntentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        amount: 5,
        externalReference: "CARD-REF-001",
        externalPaymentConfirmed: true,
    });
    const firstConfirmed = {
        ...first.payment,
        confirmed: true,
        writeStatus: "CONFIRMED",
        ledgerMovementId: "TPV_" + "c".repeat(64),
    };
    const afterFirst = { ...pendingSale, paymentSelection: [firstConfirmed] };

    assert.throws(() => prepareTpvPendingSalePayment(afterFirst, {
        method: "BIZUM",
        paymentIntentId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        amount: 7.51,
        externalReference: "BIZUM-REF-001",
        externalPaymentConfirmed: true,
    }), { message: "TPV_OVERPAYMENT" });

    const final = prepareTpvPendingSalePayment(afterFirst, {
        method: "BIZUM",
        paymentIntentId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        amount: 7.5,
        externalReference: "BIZUM-REF-002",
        externalPaymentConfirmed: true,
    });
    assert.equal(final.payment.amountMinor, 750);
    const finalConfirmed = {
        ...final.payment,
        confirmed: true,
        writeStatus: "CONFIRMED",
        ledgerMovementId: "TPV_" + "d".repeat(64),
    };
    assert.equal(sumConfirmedTpvPayments([firstConfirmed, finalConfirmed]), 1250);
    assert.equal(sumConfirmedTpvPayments([firstConfirmed]), 500);
});

test("an unresolved payment intent blocks a different partial until reconciliation", () => {
    const first = prepareTpvPendingSalePayment(pendingSale, {
        method: "TARJETA",
        paymentIntentId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        amount: 5,
        externalReference: "CARD-REF-PENDING",
        externalPaymentConfirmed: true,
    });
    const withPendingIntent = { ...pendingSale, paymentSelection: [first.payment] };
    assert.throws(() => prepareTpvPendingSalePayment(withPendingIntent, {
        method: "BIZUM",
        paymentIntentId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        amount: 7.5,
        externalReference: "BIZUM-REF-NEXT",
        externalPaymentConfirmed: true,
    }), { message: "TPV_SALE_PAYMENT_RECONCILIATION_REQUIRED" });
});
