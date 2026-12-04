const PAID_ORDER_STATUSES = new Set(["PAID", "FULLY_PAID", "PAID_FULL"]);

export function isOrderEligibleForOriginalSaleRecovery(paymentStatus) {
    return PAID_ORDER_STATUSES.has(String(paymentStatus || "").trim().toUpperCase());
}
