function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

export function buildVerifiedBookingBalance({
    paymentStatus,
    orderTotalMinor,
    summary,
    paymentStatuses,
} = {}) {
    const status = String(paymentStatus || "").trim().toUpperCase();
    const count = Number(summary?.count);
    const paidAmountMinor = Number(summary?.totalMinor);
    if (!paymentStatuses || typeof paymentStatuses !== "object") {
        fail("TPV_BOOKING_BALANCE_PAYMENT_STATUS_CONFIG_INVALID");
    }
    if (!Number.isSafeInteger(orderTotalMinor) || orderTotalMinor <= 0) {
        fail("TPV_BOOKING_BALANCE_ORDER_TOTAL_INVALID");
    }
    if (!Number.isSafeInteger(count) || count < 0 ||
        !Number.isSafeInteger(paidAmountMinor) || paidAmountMinor < 0 ||
        paidAmountMinor > orderTotalMinor) {
        fail("TPV_BOOKING_BALANCE_PAYMENT_TOTAL_INVALID");
    }
    if (status === paymentStatuses.NOT_PAID) {
        if (count !== 0 || paidAmountMinor !== 0) {
            fail("TPV_BOOKING_BALANCE_NOT_PAID_STATE_MISMATCH");
        }
        return { paidAmountMinor: 0, pendingBalanceMinor: orderTotalMinor, status: "READY" };
    }
    if (status === paymentStatuses.PARTIALLY_PAID) {
        if (count <= 0 || paidAmountMinor <= 0 || paidAmountMinor >= orderTotalMinor) {
            fail("TPV_BOOKING_BALANCE_PARTIAL_STATE_MISMATCH");
        }
        return {
            paidAmountMinor,
            pendingBalanceMinor: orderTotalMinor - paidAmountMinor,
            status: "READY",
        };
    }
    if (status === paymentStatuses.PAID) {
        if (count <= 0 || paidAmountMinor !== orderTotalMinor) {
            fail("TPV_BOOKING_BALANCE_PAID_STATE_MISMATCH");
        }
        return { paidAmountMinor, pendingBalanceMinor: 0, status: "PAID_AWAITING_SYNC" };
    }
    fail("TPV_BOOKING_BALANCE_ORDER_PAYMENT_STATE_INVALID");
}
