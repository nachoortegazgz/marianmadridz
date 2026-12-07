import { TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { getTpvOperatorContext } from "backend/tpv/tpvOperatorContext";

/**
 * Builds TPV ledger attribution after getMyCajeroContext has enforced an
 * active Wix identity and, for MEMBER callers, a verified staff identity
 * with an authorized operational role. Wix page visibility remains native.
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
