import { logger } from "backend/logger";
import { writeRawSourceEvent } from "backend/exports/rawSourceWriter";

function safeErrorCode(error) {
    const candidate = typeof error?.code === "string" ? error.code : "";
    return /^[A-Z0-9_]{1,100}$/.test(candidate)
        ? candidate
        : "RAW_SOURCE_DISPATCH_FAILED";
}

function safeTraceId(value) {
    return typeof value === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(value)
        ? value
        : "";
}

/**
 * Best-effort boundary for future domain producers.
 * Never propagates writer or logging failures into the business transaction.
 * Callers must pass a reviewed, minimized canonical event; this helper does not
 * infer event identity, source revision, timestamp, or payload fields.
 */
export async function dispatchRawSourceBestEffort(input, {
    writeEvent = writeRawSourceEvent,
    log = logger,
} = {}) {
    const traceId = safeTraceId(input?.traceId);
    try {
        return await writeEvent(input);
    } catch (error) {
        const errorCode = safeErrorCode(error);
        try {
            log?.warn?.("RAW_SOURCE_DISPATCH_NON_BLOCKING_ERROR", {
                errorCode,
                traceId,
            });
        } catch {
            // Diagnostics must not become a business-path failure.
        }
        return {
            status: "DISPATCH_FAILED",
            errorCode,
        };
    }
}
