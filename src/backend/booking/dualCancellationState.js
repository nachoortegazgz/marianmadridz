export function assessDualCancellationState({
    f1NativeStatus,
    f2NativeStatus,
    f1ProjectionStatus,
    f2ProjectionStatus,
}) {
    const normalize = (value) => String(value == null ? "" : value).trim().toUpperCase();
    const statuses = {
        f1NativeStatus: normalize(f1NativeStatus),
        f2NativeStatus: normalize(f2NativeStatus),
        f1ProjectionStatus: normalize(f1ProjectionStatus),
        f2ProjectionStatus: normalize(f2ProjectionStatus),
    };
    const verified = Object.values(statuses).every(Boolean);
    const isCanceled = (value) => value === "CANCELED" || value === "CANCELLED";
    const f1NativeCanceled = isCanceled(statuses.f1NativeStatus);
    const f2NativeCanceled = isCanceled(statuses.f2NativeStatus);
    const f1ProjectionCanceled = isCanceled(statuses.f1ProjectionStatus);
    const f2ProjectionCanceled = isCanceled(statuses.f2ProjectionStatus);

    return {
        ...statuses,
        verified,
        consistent: verified &&
            f1NativeCanceled === f1ProjectionCanceled &&
            f2NativeCanceled === f2ProjectionCanceled &&
            f1NativeCanceled === f2NativeCanceled,
    };
}
