const PAID_ORDER_STATUSES = new Set(["PAID"]);

export function isOrderEligibleForOriginalSaleRecovery(paymentStatus) {
    return PAID_ORDER_STATUSES.has(String(paymentStatus || "").trim().toUpperCase());
}
