import { TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { getTpvOperatorContext } from "backend/tpv/tpvOperatorContext";

/**
 * Builds attribution metadata for the TPV ledger.
 * The Wix page role filter remains native. WebMethods use Permissions.Anyone
 * with a mandatory active-token/subject/siteId guard in security.js. This
 * context adds attribution only; MapaStaff never grants operational access.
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
