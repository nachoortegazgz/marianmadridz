import { Permissions, webMethod } from "wix-web-module";
import { requireTpvOperator } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { normalizeTpvError } from "backend/tpv/tpvError";

export const obtenerConfiguracionTPV = webMethod(
    Permissions.SiteMember,
    async () => {
        const traceId = makeTraceId("tpv-config");
        try {
            await requireTpvOperator(traceId);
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
