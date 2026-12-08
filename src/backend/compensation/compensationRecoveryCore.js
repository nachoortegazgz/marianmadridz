const PAID_ORDER_STATUSES = new Set(["PAID"]);

export function filterQaSyntheticDispositions(compensations, dispositions) {
    const excludedIds = new Set(
        (Array.isArray(dispositions) ? dispositions : [])
            .filter((row) =>
                row?.eventType === "QA_SYNTHETIC_DISPOSITION" &&
                row?.payload?.action === "QA_SYNTHETIC_DISPOSITION" &&
                row?.payload?.disposition === "EXCLUDE_FROM_AUTOMATIC_REPLAY"
            )
            .map((row) => String(row?.payload?.compensationId || row?.payload?.entityId || "").trim())
            .filter(Boolean)
    );
    const eligible = [];
    const excluded = [];
    for (const compensation of Array.isArray(compensations) ? compensations : []) {
        if (excludedIds.has(String(compensation?._id || "").trim())) excluded.push(compensation);
        else eligible.push(compensation);
    }
    return { eligible, excluded };
}

export function isOrderEligibleForOriginalSaleRecovery(paymentStatus) {
    return PAID_ORDER_STATUSES.has(String(paymentStatus || "").trim().toUpperCase());
}
