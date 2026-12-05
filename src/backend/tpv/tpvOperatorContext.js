import { getMyCajeroContext } from "backend/security";

/**
 * Resolves audit and rate-limit attribution for TPV operations.
 * Wix Permissions.SiteMember is the native WebMethod access gate. security.js
 * verifies the active token and site binding for attribution; this module does not
 * inspect MapaStaff, member roles or Bookings staff.
 */
export async function getTpvOperatorContext(traceId = null) {
    const identity = await getMyCajeroContext(traceId);
    const actorId = String(identity?.actorId || "").trim();
    const operatorId = String(identity?.operatorId || "").trim();
    if (!actorId || !operatorId) {
        const error = new Error("TPV_OPERATOR_CONTEXT_UNAVAILABLE");
        error.code = "TPV_OPERATOR_CONTEXT_UNAVAILABLE";
        throw error;
    }

    return Object.freeze({
        actorId,
        operatorId,
        operatorResourceId: null,
        profesionalId: null,
        operatorDisplayName: null,
        rolWebsite: null,
        contactId: null,
        memberId: null,
        staffRecordId: null,
        isCollaborator: identity?.isCollaborator ?? null,
        identityKind: identity?.identityKind || null,
        identityResolved: identity?.identityResolved === true,
    });
}
