import { Permissions, webMethod } from "wix-web-module";
import { getTpvIdentityContext, requireTpvStaffCollaboratorAccess, requireTpvMarianManager } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import {
    migrateSyntheticLegacyCajaActual,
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
 * Admin-only, explicit migration of the synthetic QA opening fund.
 * Not called by the cashier page and never writes an economic movement.
 */
export const migrateSyntheticLegacyCajaActualAdmin = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-admin-synthetic-caja-migration");
        try {
            if (input?.confirmSyntheticQa !== true || Number(input?.expectedOpeningCash) !== 300) {
                throw new Error("TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_CONFIRMATION_REQUIRED");
            }
            await requireTpvStaffCollaboratorAccess(traceId);
            await requireTpvMarianManager(traceId);
            const operator = await getTpvIdentityContext(traceId);
            const result = await migrateSyntheticLegacyCajaActual(traceId, {
                actorId: operator.actorId,
                expectedOpeningCash: 300,
            });
            return {
                status: "SUCCESS",
                data: {
                    created: result.created,
                    replayed: result.replayed,
                    auditPersisted: result.auditPersisted,
                    auditId: result.auditId,
                    snapshot: result.snapshot,
                    economicEntriesCreated: 0,
                },
                error: null,
                traceId,
                persisted: true,
            };
        } catch (error) {
            return adminErrorResult(error, "TPV_CASH_REGISTER_SYNTHETIC_MIGRATION_FAILED", traceId);
        }
    }
);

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
