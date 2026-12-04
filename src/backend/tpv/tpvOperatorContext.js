import { getMyCajeroContext } from "backend/security";

/**
 * Resolves audit and rate-limit attribution for TPV operations.
 * Authorization is native Wix webMethod(Permissions.SiteMember); this module does
 * not inspect MapaStaff, member roles, collaborator status or Bookings staff.
 */
export async function getTpvOperatorContext(traceId = null) {
    const identity = await getMyCajeroContext(traceId);
    const actorId = String(identity?.actorId || "WIX_SITE_MEMBER").trim() || "WIX_SITE_MEMBER";
    const operatorId = String(identity?.operatorId || actorId).trim() || actorId;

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
        isCollaborator: false,
        identityResolved: identity?.identityResolved === true,
    });
}
