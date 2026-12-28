/*
=============================================================================
MODULE: backend/security.web.js
RESPONSIBILITY: webMethod de consulta de identidad/rol para la zona de
administración. No implementa ni controla el acceso a la página TPV.
CONSUMER: src/pages/ZONA MARIAN.gn7mx.js
=============================================================================
*/
import { webMethod, Permissions } from "wix-web-module";
import { makeTraceId } from "public/mmUtils";
import {
    getStaffCollaboratorAccessContext,
} from "backend/security";
import { findMarianStaff } from "backend/staff";
import {
    successResponse,
    errorResponse,
    _toPublicError,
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
    const publicError = _toPublicError(
        error,
        fallbackCode,
        "No se pudo verificar el acceso."
    );
    return errorResponse(
        publicError.code,
        publicError.message,
        { traceId: error?.traceId || traceId || null }
    );
}

// =============================================================================
// CHECK STAFF COLLABORATOR ACCESS (CONTRATO ZONA MARIAN)
// Mantiene el DTO histórico { isMarianManager, isAdmin, isCajero }.
// El contexto compartido resuelve identidad y rol; este DTO solo informa a la UI.
// Cada operación de negocio conserva su propio guard server-side.
// isCajero es un indicador legacy informativo.
// =============================================================================

/* La identidad de Marian se resuelve en backend/staff.js. */
async function _isMarianManagerIdentity(access, traceId) {
    // Reuse the exact identity already resolved by the shared staff context.
    // Never perform a second current-member lookup for the same request.
    const memberId = String(access?.memberId || "").trim();
    const contactId = String(access?.contactId || "").trim();
    if (!memberId || !contactId) return false;

    const marian = await findMarianStaff(traceId);
    if (!marian) return false;
    return Boolean(
        marian.memberId &&
        marian.memberId === memberId &&
        marian.contactId &&
        marian.contactId === contactId
    );
}

export const checkStaffCollaboratorAccess = webMethod(
    Permissions.SiteMember,
    async (options = {}) => {
        const traceId = _resolveTraceId(options, "sec-staff");

        try {
            const access = await getStaffCollaboratorAccessContext(traceId);
            const collaborator = access.authorized === true;
            // Role flags are derived from the same authenticated identity and
            // Bookings Staff record; no parallel role-resolution calls.
            const admin = collaborator && access.isAdmin === true;
            const cashier = collaborator && access.isCajero === true;
            const marianManager = collaborator
                ? await _isMarianManagerIdentity(access, traceId)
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
