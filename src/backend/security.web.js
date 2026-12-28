/*
=============================================================================
MODULE: backend/security.web.js
RESPONSIBILITY: webMethods de consulta de identidad/rol para administración
y capacidades TPV de presentación. No implementa la ACL nativa de página TPV.
CONSUMER: src/pages/ZONA MARIAN.gn7mx.js
=============================================================================
*/
import { webMethod, Permissions } from "wix-web-module";
import { makeTraceId } from "public/mmUtils";
import {
    getStaffCollaboratorAccessContext,
    getTpvAccessCapabilities,
    isMarianManagerIdentity,
    requireAdminPortalAccess,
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
    const response = errorResponse(
        publicError.code,
        publicError.message,
        { traceId: error?.traceId || traceId || null }
    );
    return {
        ...response,
        data: null,
        requiresReconciliation: false,
        error: {
            ...response.error,
            requiresReconciliation: false,
        },
    };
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
    // Reuse the canonical identity predicate shared with protected web methods.
    const marian = await findMarianStaff(traceId);
    return isMarianManagerIdentity(access, marian);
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


/**
 * Private administration-page gate. Permissions.Anyone is transport only;
 * the backend admits only Marian's exact MEMBER identity or the allowlisted
 * developer USER identity for this Wix site.
 */
export const checkAdminPortalAccess = webMethod(
    Permissions.Anyone,
    async () => {
        const traceId = makeTraceId("admin-portal-access");
        try {
            const access = await requireAdminPortalAccess(traceId);
            return successResponse({
                authorized: access.authorized === true,
                role: access.role,
                roleLabel: access.roleLabel,
            }, { traceId });
        } catch (error) {
            return _handleSecurityError(error, "ADMIN_PORTAL_ACCESS_FAILED", traceId);
        }
    }
);

/**
 * Read-only role capabilities for TPV presentation.
 * Permissions.Anyone is transport only; getTpvAccessCapabilities resolves the
 * active Wix USER/MEMBER identity and configured TPV role on the server.
 */
export const getTpvAccessContext = webMethod(
    Permissions.Anyone,
    async () => {
        const traceId = _resolveTraceId({}, "tpv-access-context");
        try {
            const access = await getTpvAccessCapabilities(traceId);
            return successResponse(access, { traceId });
        } catch (error) {
            return _handleSecurityError(error, "TPV_ACCESS_CONTEXT_FAILED", traceId);
        }
    }
);
