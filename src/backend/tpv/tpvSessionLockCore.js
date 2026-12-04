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
