import { EXTERNAL_INTEGRATION_READ_ONLY } from "backend/internalConfig";
import { resolveRawSourceCaptureContext } from "backend/exports/rawCaptureContext";
import { writeRawSourceEventCore } from "backend/exports/rawSourceWriterCore";

/**
 * Public RAW boundary. The environment label is generated only after a server
 * policy + Secrets Manager + unexpired ControlOperativo window decision.
 * Caller-supplied environment/Preview flags are rejected by the resolver.
 */
export async function writeRawSourceEvent(input, adapters = {}) {
    // Resolver injection is accepted only through this server-side adapter argument;
    // caller input can never select or override authorization policy.
    const resolveContext = typeof adapters?.resolveCaptureContext === "function"
        ? adapters.resolveCaptureContext
        : resolveRawSourceCaptureContext;
    const context = await resolveContext(input, adapters);
    if (!context.authorized) {
        return {
            status: "NOT_QUEUED",
            eventId: input?.eventId || null,
            contentChecksum: null,
            errorCode: context.errorCode || "RAW_ENVIRONMENT_UNVERIFIED",
        };
    }
    // Read-only means local CMS reservation only; it never grants Graph delivery.
    return writeRawSourceEventCore(
        { ...input, environment: context.environment },
        adapters,
        { captureOnly: EXTERNAL_INTEGRATION_READ_ONLY }
    );
}
