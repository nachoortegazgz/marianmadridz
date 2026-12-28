import { Permissions, webMethod } from "wix-web-module";
import { enforceTpvRateLimit, getTpvIdentityContext, requireTpvStaffCollaboratorAccess, getTpvAccessCapabilitiesFromContext } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { normalizeTpvError } from "backend/tpv/tpvError";

export const obtenerConfiguracionTPV = webMethod(
    Permissions.Anyone,
    async () => {
        const traceId = makeTraceId("tpv-config");
        try {
            const accessContext = await requireTpvStaffCollaboratorAccess(traceId);
            const capabilities = getTpvAccessCapabilitiesFromContext(accessContext);
            const operator = await getTpvIdentityContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            return {
                status: "SUCCESS",
                data: {
                    currency: "EUR",
                    timeZone: "Europe/Madrid",
                    isMarianManager: capabilities.isManager === true,
                },
                error: null,
                traceId,
            };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: normalizeTpvError(error, "TPV_CONFIG_READ_FAILED"),
                traceId,
            };
        }
    }
);
