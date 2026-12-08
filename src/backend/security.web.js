/*
=============================================================================
MODULE: backend/security.web.js
RESPONSIBILITY: webMethod de consulta de identidad/rol para la zona de
administración. No implementa ni controla el acceso a la página TPV.
CONSUMER: src/pages/ADMINISTRACION.gn7mx.js
=============================================================================
*/
import { webMethod, Permissions } from "wix-web-module";
import { members } from "@wix/members";
import { makeTraceId } from "public/mmUtils";
import {
    isAdmin,
    isCajero,
    isStaffCollaborator,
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

function _handleSecurityError(error, fallbackCode) {
    return errorResponse(
        error?.code || fallbackCode,
        error?.message || "No se pudo verificar el acceso."
    );
}

// =============================================================================
// CHECK STAFF COLLABORATOR ACCESS (CONTRATO ADMINISTRACION)
// Devuelve { isMarianManager, isAdmin, isCajero }.
// isMarianManager: miembro autenticado cuyo contactId coincide con la
// identidad Wix conectada del recurso Marian en Bookings Staff API.
// Fail-closed: cualquier duda deniega.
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
    const contactId = String(member?.contactId || "").trim();
    if (!contactId) return false;

    const marian = await findMarianStaff(traceId);
    if (!marian) return false;
    const marianContactId = String(marian.contactId || "").trim();
    return Boolean(marianContactId && marianContactId === contactId);
}

export const checkStaffCollaboratorAccess = webMethod(
    Permissions.SiteMember,
    async (options = {}) => {
        const traceId = _resolveTraceId(options, "sec-staff");

        try {
            const [collaborator, admin, cashier] = await Promise.all([
                isStaffCollaborator(traceId),
                isAdmin(traceId),
                isCajero(traceId),
            ]);

            const marianManager = collaborator === true
                ? await _isMarianManagerIdentity(traceId)
                : false;

            return successResponse({
                // Contrato consumido por ADMINISTRACION.gn7mx.js (C-02):
                isMarianManager: marianManager === true,
                isAdmin: admin === true,
                isCajero: cashier === true,
                // Campos informativos retrocompatibles:
                isStaffCollaborator: collaborator === true,
                authorized: collaborator === true,
                role: collaborator === true
                    ? (marianManager ? "ADMIN" : (cashier ? "GESTION" : "ESTILISTA"))
                    : null,
            });
        } catch (error) {
            return _handleSecurityError(error, "SEC_STAFF_FAIL");
        }
    }
);
