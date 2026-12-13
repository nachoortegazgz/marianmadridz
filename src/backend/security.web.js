/*
=============================================================================
MODULE: backend/security.web.js
RESPONSIBILITY: webMethod de consulta de identidad/rol para la zona de
administración. No implementa ni controla el acceso a la página TPV.
CONSUMER: src/pages/ZONA MARIAN.gn7mx.js
=============================================================================
*/
import { webMethod, Permissions } from "wix-web-module";
import { members } from "@wix/members";
import { makeTraceId } from "public/mmUtils";
import {
    isAdmin,
    isCajero,
    getStaffCollaboratorAccessContext,
} from "backend/security";
import { findMarianStaff } from "backend/staff";
import {
    successResponse,
    errorResponse,
} from "backend/responseUtils";

// =============================================================================
// BLOQUE 1 - HELPERS INTERNOS
// =============================================================================

function _resolveTraceId(options, prefix) {
    const suppliedTraceId =
        options &&
        typeof options === "object" &&
        typeof options.traceId === "string" ?
            options.traceId.trim() :
            "";

    return suppliedTraceId || makeTraceId(prefix);
}

function _handleSecurityError(error, fallbackCode, traceId) {
    return errorResponse(
        error?.code || fallbackCode,
        error?.message || "No se pudo verificar el acceso.",
        { traceId: error?.traceId || traceId || null }
    );
}

// =============================================================================
// CHECK STAFF COLLABORATOR ACCESS (CONTRATO ZONA MARIAN)
// Mantiene el DTO histórico { isMarianManager, isAdmin, isCajero }.
// La autorización efectiva procede exclusivamente del guard compartido
// requireStaffCollaboratorAccess; isCajero es un indicador legacy informativo.
// =============================================================================

/* La identidad de Marian se resuelve en backend/staff.js. */
async function _isMarianManagerIdentity(traceId) {
    let member;
    try {
        member = await members.getCurrentMember();
    } catch (cause) {
        const error = new Error("MEMBER_IDENTITY_PROVIDER_UNAVAILABLE");
        error.code = "MEMBER_IDENTITY_PROVIDER_UNAVAILABLE";
        error.traceId = traceId;
        error.cause = cause;
        throw error;
    }
    if (member?.status === "ERROR") {
        const error = new Error("MEMBER_IDENTITY_RESPONSE_INVALID");
        error.code = "MEMBER_IDENTITY_RESPONSE_INVALID";
        error.traceId = traceId;
        throw error;
    }
    const memberId = String(member?._id || member?.id || member?.memberId || "").trim();
    const contactId = String(member?.contactId || "").trim();
    if (!memberId || !contactId) return false;

    const marian = await findMarianStaff(traceId);
    if (!marian) return false;
    const marianMemberId = String(marian.memberId || "").trim();
    const marianContactId = String(marian.contactId || "").trim();
    return Boolean(
        marianMemberId &&
        marianMemberId === memberId &&
        marianContactId &&
        marianContactId === contactId
    );
}

export const checkStaffCollaboratorAccess = webMethod(
    Permissions.SiteMember,
    async (options = {}) => {
        const traceId = _resolveTraceId(options, "sec-staff");

        try {
            const access = await getStaffCollaboratorAccessContext(traceId);
            const collaborator = access.authorized === true;
            const [admin, cashier] = collaborator
                ? await Promise.all([isAdmin(traceId), isCajero(traceId)])
                : [false, false];
            const marianManager = collaborator
                ? await _isMarianManagerIdentity(traceId)
                : false;

            return successResponse({
                // Contrato consumido por ZONA MARIAN.gn7mx.js (C-02):
                isMarianManager: marianManager === true,
                isAdmin: admin === true,
                isCajero: cashier === true,
                // Campos informativos retrocompatibles:
                isStaffCollaborator: collaborator,
                authorized: collaborator,
                role: collaborator
                    ? (marianManager ? "ADMIN" : (cashier ? "GESTION" : "ESTILISTA"))
                    : null,
            }, { traceId });
        } catch (error) {
            return _handleSecurityError(error, "SEC_STAFF_FAIL", traceId);
        }
    }
);
