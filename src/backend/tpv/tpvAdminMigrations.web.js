import { Permissions, webMethod } from "wix-web-module";
import { getTpvIdentityContext, requireTpvStaffCollaboratorAccess, requireTpvMarianManager } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import {
    appendQaSyntheticCompensationDisposition,
} from "backend/tpv/tpvRepository";
import { normalizeTpvError } from "backend/tpv/tpvError";

function adminErrorResult(error, fallbackCode, traceId) {
    return {
        status: "ERROR",
        data: null,
        error: normalizeTpvError(error, fallbackCode),
        traceId,
        persisted: error?.persisted === true,
        recoverable: error?.requiresReconciliation === true,
    };
}

/**
 * Appends an immutable QA disposition. The original COMPENSATION row is never
 * updated; the cron consults the resulting event before automatic replay.
 */
export const registerQaSyntheticCompensationDispositionAdmin = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-admin-qa-compensation-disposition");
        try {
            await requireTpvStaffCollaboratorAccess(traceId);
            await requireTpvMarianManager(traceId);
            const operator = await getTpvIdentityContext(traceId);
            const result = await appendQaSyntheticCompensationDisposition(traceId, {
                actorId: operator.actorId,
                compensationId: input?.compensationId,
                expectedOrderId: input?.expectedOrderId,
                expectedOrderNumber: input?.expectedOrderNumber,
                expectedAmountMinor: Number(input?.expectedAmountMinor),
                reason: input?.reason,
                confirmSyntheticQa: input?.confirmSyntheticQa === true,
            });
            if (!result.persisted || !result.auditId) {
                throw new Error("TPV_QA_SYNTHETIC_DISPOSITION_AUDIT_NOT_CONFIRMED");
            }
            return { status: "SUCCESS", data: result, error: null, traceId, persisted: true };
        } catch (error) {
            return adminErrorResult(error, "TPV_QA_SYNTHETIC_DISPOSITION_FAILED", traceId);
        }
    }
);
