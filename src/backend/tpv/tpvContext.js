import { TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { getTpvOperatorContext } from "backend/tpv/tpvOperatorContext";
import { requireTpvStaffCollaboratorAccess } from "backend/security";

/**
 * Builds TPV ledger attribution after the shared backend authorization boundary.
 * MEMBER identities are authorized by Wix member roles; USER collaborators by
 * the exact developer allowlist or exact Bookings Staff identity mapping.
 */
export async function resolveTpvContext(traceId = null) {
    await requireTpvStaffCollaboratorAccess(traceId);
    const operator = await getTpvOperatorContext(traceId);

    return Object.freeze({
        actorId: operator.actorId,
        operatorId: operator.operatorId,
        operatorDisplayName: operator.operatorDisplayName || null,
        operatorResourceId: null,
        rolWebsite: null,
        contactId: null,
        siteId: String(TPV_RUNTIME_POLICY.SITE_ID || "").trim() || null,
        sourceType: String(TPV_RUNTIME_POLICY.SOURCE_TYPE || "").trim() || "TPV",
        ledgerVersion: String(TPV_RUNTIME_POLICY.LEDGER_VERSION || "").trim() || null,
    });
}
