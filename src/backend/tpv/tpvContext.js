import { TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { getTpvOperatorContext } from "backend/tpv/tpvOperatorContext";

/**
 * Builds attribution metadata for the TPV ledger.
 * The Wix SiteMember WebMethod permission is the native access gate. This
 * context adds verified token/site attribution only. Missing staff mappings
 * do not add a second role-based authorization layer.
 */
export async function resolveTpvContext(traceId = null) {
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
