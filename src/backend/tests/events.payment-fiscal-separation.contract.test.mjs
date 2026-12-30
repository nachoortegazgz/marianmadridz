import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const events = await readFile(resolve(root, "src/backend/events.js"), "utf8");

function section(source, startToken, endToken) {
    const start = source.indexOf(startToken);
    assert.ok(start >= 0, "missing section: " + startToken);
    const end = source.indexOf(endToken, start + startToken.length);
    assert.ok(end > start, "missing section end: " + endToken);
    return source.slice(start, end);
}

test("BOOKING-PAYMENT-01 Wix payment status is independent from fiscal ledger status", () => {
    const paidProjection = section(
        events,
        "async function _markCitasPaidByBookingIds(",
        "/**\n * Repairs only the CitasF2 payment projection"
    );
    assert.match(paidProjection, /PAYMENT_STATUS\.PAID/);
    assert.match(paidProjection, /meta\.fiscalLedgerStatus === fiscalLedgerStatus/);
    assert.match(paidProjection, /fiscalLedgerStatus,/);
    assert.match(paidProjection, /fiscalLedgerUpdatedAt: new Date\(\)/);
    assert.match(paidProjection, /totalAmount: lineAmountCents \/ 100/);
    assert.match(events, /function _getBookingLineAmountMap\(order\)/);
    assert.match(events, /totalPriceAfterTax\?\.amount/);
    assert.doesNotMatch(events, /_markCitasPendingLedgerByBookingIds/);
});

test("BOOKING-PAYMENT-02 verified Wix PAID projection is persisted before fiscal/SIF write", () => {
    const payment = section(
        events,
        "async function _handleWixEcom_onOrderPaymentStatusUpdated",
        "// WIX ECOMMERCE TRANSACTION PROCESSORS"
    );
    const paidProjectionIndex = payment.indexOf('_markCitasPaidByBookingIds(\n                    bookingIds,\n                    orderId,\n                    traceId,\n                    "PENDING"');
    const fiscalWriteIndex = payment.indexOf("registrarEventoEconomico(fiscalPayload)");
    assert.ok(paidProjectionIndex >= 0, "Wix paid state must be persisted independently");
    assert.ok(fiscalWriteIndex > paidProjectionIndex, "fiscal write must follow operational payment projection");
    assert.match(payment, /"MANUAL_REVIEW_REQUIRED"/);
    assert.match(payment, /"RECORDED"/);
    assert.match(payment, /"PENDING_RECOVERY"/);
    assert.match(payment, /queueFiscalRecovery\(/);
});

test("BOOKING-PAYMENT-08 partial Wix deposit projects the original order and balance without fiscal writes", () => {
    const partialProjection = section(
        events,
        "async function _markCitasPartiallyPaidByBookingIds(",
        "/**\n * Repairs only the CitasF2 payment projection"
    );
    assert.match(partialProjection, /PAYMENT_STATUS\.PARTIALLY_PAID/);
    assert.match(partialProjection, /PAYMENT_STATUS\.EXEMPT/);
    assert.match(partialProjection, /amountPaidMinor: paidAmountMinor/);
    assert.match(partialProjection, /balanceDueMinor/);
    assert.match(partialProjection, /BOOKING_PARTIAL_PAYMENT_PAID_ORDER_CONFLICT/);
    assert.match(partialProjection, /BOOKING_PARTIAL_PAYMENT_ORDER_CONFLICT/);
    assert.match(partialProjection, /BOOKING_PARTIAL_PAYMENT_TERMINAL_STATE_CONFLICT/);

    const payment = section(
        events,
        "async function _handleWixEcom_onOrderPaymentStatusUpdated",
        "// WIX ECOMMERCE TRANSACTION PROCESSORS"
    );
    const partialStart = payment.indexOf('if (paymentStatus === "PARTIALLY_PAID")');
    const partialEnd = payment.indexOf("if (isRefundedStatus)", partialStart);
    const paidGuard = payment.indexOf("if (!isPaidStatus) return");
    assert.ok(partialStart >= 0 && partialEnd > partialStart);
    assert.ok(paidGuard > partialEnd, "partial booking projection must run before the legacy non-paid early return");
    const partialBranch = payment.slice(partialStart, partialEnd);
    assert.match(partialBranch, /_readApprovedOrderPaymentTotals\(orderId, totalMinor, traceId\)/);
    assert.match(partialBranch, /_markCitasPartiallyPaidByBookingIds\(/);
    assert.match(partialBranch, /PARTIAL_PAYMENT_STATE_UPDATE_INCOMPLETE/);
    assert.doesNotMatch(partialBranch, /registrarEventoEconomico|queueFiscalRecovery|resolveOrderFiscalTaxData/);

    const paymentReader = section(
        events,
        "async function _readApprovedOrderPaymentTotals(",
        "/**\n * Repairs only the CitasF2 payment projection"
    );
    assert.match(paymentReader, /status !== "APPROVED"/);
    assert.match(paymentReader, /typeof details\.offlinePayment !== "boolean"/);
    assert.match(paymentReader, /DECLINED.*CANCELED.*VOIDED/);
});

test("BOOKING-PAYMENT-07 Wix eCommerce checkout never calls the restricted F2 confirmation APIs", () => {
    const lifecycleReview = section(
        events,
        "async function _flagDualF2NativeLifecycleReview(",
        "// Canonical booking/payment identifiers live on CitasF2 root keyfields."
    );
    const paidProjection = section(
        events,
        "async function _markCitasPaidByBookingIds(",
        "/**\\n * Repairs only the CitasF2 payment projection"
    );
    assert.match(lifecycleReview, /BOOKING_TYPE\\.DUAL_F2/);
    assert.match(lifecycleReview, /DUAL_F2_NATIVE_LIFECYCLE_REVIEW_REQUIRED/);
    assert.match(lifecycleReview, /ECOMMERCE_CHECKOUT_CONFIRMATION_API_RESTRICTED/);
    assert.match(lifecycleReview, /dedupeKey/);
    assert.doesNotMatch(lifecycleReview, /confirmOrDeclineBookingElevated|confirmBookingElevated/);
    assert.match(paidProjection, /isFreeDualF2 \\? PAYMENT_STATUS\\.EXEMPT/);
    assert.match(paidProjection, /_flagDualF2NativeLifecycleReview\\(directIds, traceId\\)/);
    assert.doesNotMatch(paidProjection, /confirmOrDeclineBookingElevated|confirmBookingElevated/);
    assert.doesNotMatch(events, /confirmOrDeclineBookingElevated/);
});

test("BOOKING-PAYMENT-04 cron repairs historical pending projections from authoritative Wix Orders", async () => {
    const crons = await readFile(resolve(root, "src/backend/crons.js"), "utf8");
    const reconciliation = section(
        events,
        "export async function reconcilePendingCitasPaymentProjectionInternal",
        "// WEBHOOK: BOOKING CONFIRMED"
    );
    assert.match(reconciliation, /PAYMENT_STATUS\.PENDING_PAYMENT/);
    assert.match(reconciliation, /PAYMENT_STATUS\.PENDING_LEDGER/);
    assert.match(reconciliation, /_resolveVerifiedOrderChannel/);
    assert.match(reconciliation, /checkout can race the Wix payment webhook/i);
    assert.match(reconciliation, /_getBookingLineAmountMap/);
    assert.match(reconciliation, /"PENDING_RECOVERY"/);
    assert.match(reconciliation, /"MANUAL_REVIEW_REQUIRED"/);
    assert.match(crons, /reconcilePendingCitasPaymentProjectionInternal/);
    assert.match(crons, /BUSINESS_COLLECTIONS\.CITAS_F2/);
    assert.match(crons, /PAYMENT_STATUS\.PENDING_LEDGER/);
});

test("BOOKING-PAYMENT-03 Wix refund projection is persisted before fiscal rectification", () => {
    const payment = section(
        events,
        "async function _handleWixEcom_onOrderPaymentStatusUpdated",
        "// WIX ECOMMERCE TRANSACTION PROCESSORS"
    );
    const refundProjectionIndex = payment.indexOf('_markCitasRefundedByBookingIds(\n                        refundBookingIds');
    const fiscalProcessorIndex = payment.lastIndexOf("const refundResult = await processOrderRefundTransactions(");
    assert.ok(refundProjectionIndex >= 0);
    assert.ok(fiscalProcessorIndex > refundProjectionIndex);
    const refundProcessor = section(
        events,
        "async function processOrderRefundTransactions",
        "// Stable Velo order-updated fallback"
    );
    assert.match(refundProcessor, /"PENDING_RECOVERY"/);
    assert.match(refundProcessor, /"MANUAL_REVIEW_REQUIRED"/);
    assert.match(refundProcessor, /"RECORDED"/);
    assert.match(refundProcessor, /REFUND_PAYMENT_STATE_UPDATE_INCOMPLETE/);
    assert.match(payment, /refundBookingLineAmounts/);
    assert.match(payment, /"PENDING"/);
    const orderUpdated = section(
        events,
        "async function _handleWixEcom_onOrderUpdated",
        "// WEBHOOK: ORDER CANCELED"
    );
    assert.match(orderUpdated, /_markCitasRefundedByBookingIds/);
    assert.match(orderUpdated, /refundBookingLineAmounts/);
});

test("BOOKING-PAYMENT-05 verified non-WEB orders repair operational payment state without automatic fiscal recovery", () => {
    const reconciliation = section(
        events,
        "export async function reconcilePendingCitasPaymentProjectionInternal",
        "// WEBHOOK: BOOKING CONFIRMED"
    );
    assert.match(reconciliation, /channelType === "UNVERIFIED"/);
    assert.match(reconciliation, /const webFiscalEligible = channelType === "WEB"/);
    assert.doesNotMatch(reconciliation, /channelResolution\.channelType !== "WEB"/);

    const paidBranch = section(
        reconciliation,
        'if (["PAID", "FULLY_PAID", "PAID_FULL"].includes(paymentStatus))',
        '} else if (paymentStatus === "FULLY_REFUNDED"'
    );
    assert.match(paidBranch, /if \(webFiscalEligible\)/);
    assert.match(paidBranch, /_markCitasPaidByBookingIds\(/);

    const refundBranch = section(
        reconciliation,
        '} else if (paymentStatus === "FULLY_REFUNDED"',
        '} else {\n        throw new Error("CITAS_PAYMENT_PROJECTION_ORDER_NOT_PAID_OR_REFUNDED")'
    );
    assert.match(refundBranch, /webFiscalEligible && refundRecovery/);
    assert.match(refundBranch, /_markCitasRefundedByBookingIds\(/);
});

test("BOOKING-PAYMENT-06 fiscal recovery never downgrades the operational paid state", () => {
    const paidProjection = section(
        events,
        "async function _markCitasPaidByBookingIds(",
        " * Repairs only the CitasF2 payment projection"
    );
    assert.ok(
        paidProjection.includes("isFreeDualF2 ? PAYMENT_STATUS.EXEMPT : PAYMENT_STATUS.PAID"),
        "F1 remains PAID while the free internal F2 remains EXEMPT"
    );

    const payment = section(
        events,
        "async function _handleWixEcom_onOrderPaymentStatusUpdated",
        "// WIX ECOMMERCE TRANSACTION PROCESSORS"
    );
    const fiscalQueueIndex = payment.indexOf("const fiscalRecovery = await queueFiscalRecovery({");
    const fiscalStatusIndex = payment.indexOf('"PENDING_RECOVERY"', fiscalQueueIndex);
    assert.ok(fiscalQueueIndex >= 0, "fiscal recovery is queued independently");
    assert.ok(fiscalStatusIndex > fiscalQueueIndex, "fiscal recovery metadata is written after queue acknowledgement");
    assert.ok(payment.includes("if (!fiscalRecovery?.queued)"));
    assert.ok(payment.includes('throw new Error("FISCAL_RECOVERY_QUEUE_FAILED")'));
    assert.ok(
        !payment.includes('[BOOKING_FIELDS.PAYMENT_STATUS]: "PENDING_RECOVERY"'),
        "fiscal recovery state must not replace the Wix paid state"
    );
});
