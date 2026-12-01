import { getMyCajeroContext } from "backend/security";
import { createActionableError } from "backend/errors/actionableError";

/**
 * Resolve the authenticated TPV operator from the Wix member session.
 * The security module verifies the member-to-Bookings identity link and
 * the configured TPV role. Client-supplied actor/operator identifiers are
 * never accepted.
 */
export async function getTpvOperatorContext(traceId = null) {
    const operator = await getMyCajeroContext(traceId);
    const actorId = String(operator?.actorId || "").trim();
    const operatorId = String(operator?.operatorId || "").trim();
    const operatorResourceId = String(operator?.operatorResourceId || "").trim();

    if (!actorId || !operatorId || !operatorResourceId) {
        throw createActionableError({
            code: "IDENTITY_MISMATCH",
            userMessage: "No se pudo identificar al operador TPV autenticado.",
            technicalDetail: "getMyCajeroContext no devolvió actorId, operatorId y operatorResourceId completos.",
            remediation: [
                "Comprobar el vínculo associatedWixIdentity del miembro con el staff de Bookings.",
                "Verificar que el staff tiene un rol TPV activo.",
                "Cerrar sesión, volver a entrar y reintentar.",
            ],
            contextSnapshot: { traceId, identityResolution: "INCOMPLETE_TPV_OPERATOR" },
            retryable: false,
        });
    }

    return Object.freeze({
        actorId,
        operatorId,
        operatorResourceId,
        operatorDisplayName: String(operator?.operatorDisplayName || "").trim() || null,
        rolWebsite: operator.rolWebsite || null,
        contactId: String(operator?.contactId || "").trim() || null,
    });
}
