import { Permissions, webMethod } from "wix-web-module";
import { requireTpvOperator } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { ok } from "backend/tpv/tpvEnvelope";
import { errorResult } from "backend/tpv/tpvError";
import { simulateTpvGatewayPayment } from "backend/tpv/tpvPaymentSimulator";

/**
 * Runs a deterministic PSP contract simulation without provider, CMS,
 * Wix Orders/Payments or ledger side effects.
 */
export const simularPasarelaPago = webMethod(
    Permissions.SiteMember,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-payment-simulator");
        try {
            await requireTpvOperator(traceId);
            const data = simulateTpvGatewayPayment(input);
            return ok(data, { traceId });
        } catch (error) {
            return errorResult(error, "TPV_SIMULATOR_FAILED", traceId);
        }
    }
);
