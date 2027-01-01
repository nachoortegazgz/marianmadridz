import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

import { prepareTpvPendingSalePayment, sumConfirmedTpvPayments } from "backend/tpv/tpvSaleResolutionCore";
import { assertNoPendingTpvSales } from "backend/tpv/tpvCierresCore";
import { validateSaleDraft } from "backend/tpv/tpvValidation";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const source = (path) => readFile(resolve(root, path), "utf8");

const sale = {
    _id: "a1b2c3d4-e5f6-4789-8abc-0123456789ab",
    status: "PENDING_PAYMENT",
    totalVentaMinor: 1250,
    paymentSelection: [],
    requiresReconciliation: false,
};

const rawLine = {
    itemId: "a0a75e2a-e194-437b-b8b3-64225a29b6c3",
    appId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
    currency: "EUR",
    tipoLinea: "SERVICIO",
    concepto: "Servicio de prueba",
    cantidad: 1,
    precioUnitario: 10.33,
    descuentoImporte: 0,
    subtotalNeto: 10.33,
    impuestosImporte: 2.17,
    totalLinea: 12.5,
    taxIncludedInPrice: false,
    taxGroupId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
    profesionalId: null,
    stockAfectado: false,
};

function confirmed(payment, ledgerId) {
    return {
        ...payment,
        confirmed: true,
        writeStatus: "CONFIRMED",
        ledgerMovementId: "TPV_" + ledgerId.repeat(64),
    };
}

test("TPV-09: sequential cash, card and Bizum requests liquidate one sale without batch tender", () => {
    const first = prepareTpvPendingSalePayment(sale, {
        method: "EFECTIVO",
        paymentIntentId: "11111111-1111-4111-8111-111111111111",
        amount: 5,
        cashReceivedConfirmed: true,
    });
    assert.equal(first.payment.amountMinor, 500);
    let current = { ...sale, paymentSelection: [confirmed(first.payment, "a")] };
    assert.equal(sumConfirmedTpvPayments(current.paymentSelection), 500);

    const second = prepareTpvPendingSalePayment(current, {
        method: "TARJETA",
        paymentIntentId: "22222222-2222-4222-8222-222222222222",
        amount: 4,
        externalReference: "PRUEBA-TARJETA-01",
        externalPaymentConfirmed: true,
    });
    current = { ...current, paymentSelection: [...current.paymentSelection, confirmed(second.payment, "b")] };
    assert.equal(sumConfirmedTpvPayments(current.paymentSelection), 900);

    const third = prepareTpvPendingSalePayment(current, {
        method: "BIZUM",
        paymentIntentId: "33333333-3333-4333-8333-333333333333",
        amount: 3.5,
        externalReference: "PRUEBA-BIZUM-01",
        externalPaymentConfirmed: true,
    });
    current = { ...current, paymentSelection: [...current.paymentSelection, confirmed(third.payment, "c")] };

    assert.equal(current.paymentSelection.length, 3);
    assert.deepEqual(current.paymentSelection.map((payment) => payment.medioPago), ["EFECTIVO", "TARJETA", "BIZUM"]);
    assert.equal(sumConfirmedTpvPayments(current.paymentSelection), sale.totalVentaMinor);
    assert.equal(current.totalVentaMinor - sumConfirmedTpvPayments(current.paymentSelection), 0);
});

test("TPV-09: a single request with multiple tenders retains the explicit unsupported contract", () => {
    assert.throws(
        () => validateSaleDraft({
            lineas: [rawLine],
            pagos: [
                { medioPago: "EFECTIVO", importe: 5, importeCambio: 0 },
                { medioPago: "TARJETA", importe: 7.5, importeCambio: 0, externalReference: "PRUEBA-CARD", externalPaymentConfirmed: true },
            ],
        }),
        { message: "TPV_PAYMENT_BATCH_UNSUPPORTED" },
    );
});

test("TPV-09: Ticket Z blocks pending sales and unresolved payment outcomes, then allows a fully reconciled close", () => {
    assert.throws(
        () => assertNoPendingTpvSales({ pendingSalesCount: 1, pendingPaymentsCount: 0 }),
        { message: "TPV_PENDING_SALES_PREVENT_CLOSE" },
    );
    assert.throws(
        () => assertNoPendingTpvSales({ pendingSalesCount: 0, pendingPaymentsCount: 1 }),
        { message: "TPV_PENDING_SALES_PREVENT_CLOSE" },
    );
    assert.doesNotThrow(() => assertNoPendingTpvSales({ pendingSalesCount: 0, pendingPaymentsCount: 0 }));
});

test("TPV-09: close summary counts pending and reconciliation-required payments and guards finalization", async () => {
    const core = await source("src/backend/tpv/tpvCierresCore.js");
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");
    assert.match(core, /payment\?\.status === "PENDING" \|\| payment\?\.status === "RECONCILIATION_REQUIRED"/);
    assert.match(core, /pendingPaymentsCount/);
    const finalizeStart = cierres.indexOf("async function finalizeTpvZClose(");
    const finalizeEnd = cierres.indexOf("\n}\n", finalizeStart);
    assert.ok(finalizeStart >= 0 && finalizeEnd > finalizeStart);
    const finalize = cierres.slice(finalizeStart, finalizeEnd);
    assert.ok(finalize.indexOf("assertNoPendingTpvSales(totals)") >= 0);
    assert.ok(finalize.indexOf("assertNoPendingTpvSales(totals)") < finalize.indexOf("persistTpvSessionClose("));
    assert.match(cierres, /const totals = await buildTpvSessionSummary\(activeSession\)/);
});

test("BOOKINGS-1204: Cart V2 identity and lifecycle are persisted, but expiry/late-payment cancellation remains fail-closed", async () => {
    const core = await source("src/backend/booking/bookingCore.js");
    const saga = await source("src/backend/booking/bookingSaga.js");
    const events = await source("src/backend/events.js");

    assert.match(core, /notifyLifecycle\("onCartCreated"/);
    assert.match(core, /notifyLifecycle\("onCheckoutReady"/);
    assert.match(core, /deleteCartV2\(cartId\)/);
    assert.match(saga, /checkoutState: "CART_CREATED"/);
    assert.match(saga, /checkoutState: "CHECKOUT_READY"/);
    assert.match(saga, /checkoutState: "CLEANUP_REQUIRED"/);
    assert.match(events, /async function _handleWixEcom_onOrderCreated/);
    assert.match(events, /ORDER_CREATED_CITAS_ORDER_ID_CONFLICT/);
    assert.match(events, /async function _readApprovedOrderPaymentTotals/);
    assert.match(events, /BOOKING_PARTIAL_PAYMENT_TERMINAL_STATE_CONFLICT/);

    // No automatic 10-minute cancellation is implemented: Wix does not guarantee
    // deleteCart invalidates an in-flight payment. Keep ambiguous pairs blocked
    // for operator reconciliation rather than claiming the late-payment race solved.
    assert.doesNotMatch(saga, /CART_V2_EXPIRED_AUTO_CANCEL|expireCartAutomatically|autoCancelExpiredCart/);
    assert.doesNotMatch(events, /CART_V2_EXPIRED_AUTO_CANCEL|cancelBookingElevated\([^)]*latePayment/);
});

test("BOOKINGS-522: exposed payment flags are derived from native Bookings V2 payment.options", async () => {
    const catalog = await source("src/backend/reservas.web.js");
    const saga = await source("src/backend/booking/bookingSaga.js");
    assert.match(catalog, /const nativePaymentOptions = nativeService\?\.payment\?\.options \|\| \{\}/);
    assert.match(catalog, /const onlinePayment = nativePaymentOptions\.online === true/);
    assert.match(catalog, /const inPersonPayment = [\s\S]*?nativePaymentOptions\.inPerson === true/);
    assert.match(catalog, /nativeOnlineBookingEnabled: nativeService\.onlineBooking\?\.enabled === true/);
    assert.match(saga, /serviceConfig\.onlinePayment !== false/);
    assert.match(saga, /serviceConfig\.inPersonPayment !== false/);
    assert.match(saga, /requestedChannel === CHANNEL_ONLINE && !onlinePaymentAllowed/);
    assert.match(saga, /requestedChannel === CHANNEL_PRESENCIAL && !inPersonPaymentAllowed/);
});
