import { Permissions, webMethod } from "wix-web-module";
import { enforceTpvRateLimit, getTpvIdentityContext, requireStaffCollaboratorAccess } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { normalizeTpvError } from "backend/tpv/tpvError";

export const obtenerConfiguracionTPV = webMethod(
    Permissions.SiteMember,
    async () => {
        const traceId = makeTraceId("tpv-config");
        try {
            await requireStaffCollaboratorAccess(traceId);
            const operator = await getTpvIdentityContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            return {
                status: "SUCCESS",
                data: {
                    currency: "EUR",
                    timeZone: "Europe/Madrid",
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
