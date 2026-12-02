import { getMyCajeroContext } from "backend/security";
import { createActionableError } from "backend/errors/actionableError";

/**
 * Resolve the authenticated TPV operator. A Bookings resource is optional:
 * cash and retail operations do not require an appointment professional.
 */
export async function getTpvOperatorContext(traceId = null) {
    const staff = await getMyCajeroContext(traceId);
    const actorId = String(staff?.actorId || "").trim();
    const operatorId = String(staff?.operatorId || "").trim();
    const operatorResourceId = String(staff?.profesionalId || "").trim() || null;

    if (!actorId || !operatorId) {
        throw createActionableError({
            code: "IDENTITY_MISMATCH",
            userMessage: "No se pudo identificar al operador TPV autenticado.",
            technicalDetail: "getMyCajeroContext no devolvió actorId y operatorId.",
            remediation: [
                "Comprobar la sesión Wix autenticada.",
                "Verificar que el miembro tiene un rol TPV activo en MapaStaff.",
                "Cerrar sesión, volver a entrar y reintentar.",
            ],
            contextSnapshot: { traceId, identityResolution: "INCOMPLETE_TPV_OPERATOR" },
            retryable: false,
        });
    }

    return Object.freeze({
        ...staff,
        actorId,
        operatorId,
        operatorResourceId,
        profesionalId: operatorResourceId,
        isCollaborator: staff.isCollaborator === true,
        operatorDisplayName: String(staff?.operatorDisplayName || "").trim() || null,
        rolWebsite: staff.rolWebsite || null,
        contactId: String(staff?.contactId || "").trim() || null,
    });
}
