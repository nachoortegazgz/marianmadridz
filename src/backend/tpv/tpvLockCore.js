export function assertTpvSessionLockOwnership(lock, {
    sessionId,
    traceId,
    controlType,
    now,
} = {}) {
    const expectedSessionId = String(sessionId || "").trim();
    const expectedTraceId = String(traceId || "").trim();
    const expectedControlType = String(controlType || "").trim();
    const expiry = lock?.expiresAt instanceof Date
        ? lock.expiresAt.getTime()
        : new Date(lock?.expiresAt).getTime();

    if (!expectedSessionId || !expectedTraceId || !expectedControlType ||
        !Number.isFinite(now) || !Number.isFinite(expiry) || expiry <= now ||
        lock?.status !== "ACTIVE" ||
        lock?.controlType !== expectedControlType ||
        String(lock?.traceId || "").trim() !== expectedTraceId ||
        String(lock?.payload?.sessionId || "").trim() !== expectedSessionId) {
        throw new Error("TPV_SESSION_LOCK_REQUIRED");
    }
    return true;
}

const SAFE_RELEASE_REASONS = new Set([
    "INVALID_OWNER",
    "RELEASE_READ_FAILED",
    "OWNERSHIP_CHANGED",
    "RELEASE_FAILED",
]);

function normalizeReleaseReason(releaseResult, releaseError) {
    const errorCode = String(releaseError?.code || "").toUpperCase();
    if (/^[A-Z0-9_]{1,80}$/.test(errorCode)) return errorCode;

    const resultReason = String(releaseResult?.reason || "").toUpperCase();
    if (SAFE_RELEASE_REASONS.has(resultReason)) return resultReason;

    return releaseError ? "RELEASE_THROWN" : "UNKNOWN";
}

export function createTpvCajaProjectionLockReleaseError({
    operationError = null,
    releaseResult = null,
    releaseError = null,
    traceId = "",
} = {}) {
    if (!releaseError && releaseResult?.released === true) return null;

    const operationFailed = Boolean(operationError);
    const code = operationFailed
        ? "TPV_CASH_REGISTER_OPERATION_AND_LOCK_RELEASE_FAILED"
        : "TPV_CASH_REGISTER_LOCK_RELEASE_FAILED";
    const error = new Error(code);
    error.code = code;
    error.traceId = String(traceId || "");
    error.releaseError = normalizeReleaseReason(releaseResult, releaseError);

    if (operationError) error.cause = operationError;

    return error;
}
