import { Permissions, webMethod } from "wix-web-module";
import { makeTraceId } from "public/mmUtils";
import { createRawSourceOutboxAdapter } from "backend/exports/rawSourceOutbox";
import { recoverPendingRawSourceEvents } from "backend/exports/rawSourceRecovery";
import { runRawSourceRecoveryWithLock } from "backend/exports/rawSourceRecoveryLock";

function response(status, data = null, error = null, traceId) {
    return Object.freeze({ status, data, error, traceId });
}

/**
 * Admin-only manual recovery entry point. Batch size is capped and the shared
 * fenced lock prevents overlapping workers.
 */
export const runManualRawSourceRecovery = webMethod(
    Permissions.Admin,
    async (input = {}) => {
        const traceId = makeTraceId("raw-source-manual-recovery");
        const requestedLimit = Number(input.limit ?? 10);
        const limit = Number.isSafeInteger(requestedLimit)
            ? Math.max(1, Math.min(25, requestedLimit))
            : 10;
        try {
            const result = await runRawSourceRecoveryWithLock({
                ownerToken: traceId,
                outbox: createRawSourceOutboxAdapter(),
                limit,
                maxPages: 5,
                recover: recoverPendingRawSourceEvents,
            });
            return response(result.status === "COMPLETED" ? "SUCCESS" : "PARTIAL",
                result, null, traceId);
        } catch (error) {
            return response("ERROR", null, {
                code: String(error?.code || "RAW_RECOVERY_FAILED"),
            }, traceId);
        }
    }
);
