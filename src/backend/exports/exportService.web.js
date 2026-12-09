import { webMethod, Permissions } from "wix-web-module";

import { requireMarianManager, rateLimiter } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { _toPublicError } from "backend/responseUtils";
import { listC3IntegrationEvents } from "backend/exports/integrationOutbox";
import {
    getSharePointConfigurationStatus,
    verifySharePointAppOnlyConnection,
} from "backend/exports/sharePointGraph";
import {
    prepareExternalRegistryPackageInternal,
    deliverExternalRegistryPackageInternal,
} from "backend/exports/exportCore";

function errorResult(code, traceId, message) {
    return {
        status: "ERROR",
        data: null,
        error: { code, message, traceId },
    };
}

/** Admin-only Capa 3 preparation. The artifact manifest is appended to the
 * integration outbox; this does not upload to SharePoint or send email.
 */
export const prepareExternalRegistryPackage = webMethod(
    Permissions.SiteMember,
    async (period = {}) => {
        const traceId = makeTraceId("c3-export");
        try {
            await requireMarianManager(traceId);
            const rate = await rateLimiter({
                surface: "capa3.prepareExternalRegistryPackage",
                key: "admin",
            });
            if (!rate?.allowed) {
                return errorResult("C3_EXPORT_RATE_LIMITED", traceId, "Export preparation rate limit reached.");
            }

            const result = await prepareExternalRegistryPackageInternal({
                year: period.year,
                quarter: period.quarter,
                traceId,
            });
            return {
                status: "SUCCESS",
                data: {
                    manifest: result.manifest,
                    outbox: {
                        created: result.outbox.created === true,
                        duplicate: result.outbox.duplicate === true,
                        event: result.outbox.event,
                    },
                    delivery: {
                        status: "PENDING_DELIVERY",
                        message: "Evento persistido en RegistroIntegracion. La entrega se ejecuta mediante Graph y se verifica por lectura.",
                    },
                },
                error: null,
            };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: _toPublicError(error, "C3_EXPORT_PREPARATION_FAILED"),
                traceId,
            };
        }
    }
);

/** Admin-only read of the C3 append-only outbox. */
export const getExternalIntegrationEvents = webMethod(
    Permissions.SiteMember,
    async (options = {}) => {
        const traceId = makeTraceId("c3-outbox-list");
        try {
            await requireMarianManager(traceId);
            const rate = await rateLimiter({ surface: "capa3.getExternalIntegrationEvents", key: "admin" });
            if (!rate?.allowed) {
                return errorResult("C3_OUTBOX_RATE_LIMITED", traceId, "No se pudo consultar la cola en este momento.");
            }
            const limit = Number(options?.limit ?? 25);
            const [result, transport] = await Promise.all([
                listC3IntegrationEvents(limit),
                getSharePointConfigurationStatus(),
            ]);
            return { status: "SUCCESS", data: { ...result, transport }, error: null, traceId };
        } catch (error) {
            return { status: "ERROR", data: null, error: _toPublicError(error, "C3_OUTBOX_READ_FAILED"), traceId };
        }
    }
);

/** Admin-only direct retry, using the same idempotent backend core as cron. */
export const deliverExternalRegistryPackage = webMethod(
    Permissions.SiteMember,
    async (request = {}) => {
        const traceId = makeTraceId("c3-delivery");
        try {
            await requireMarianManager(traceId);
            const rate = await rateLimiter({ surface: "capa3.deliverExternalRegistryPackage", key: "admin" });
            if (!rate?.allowed) {
                return errorResult("C3_DELIVERY_RATE_LIMITED", traceId, "No se pudo enviar el paquete en este momento.");
            }

            const artifactId = String(request?.artifactId || "").trim();
            if (!/^[a-f0-9]{64}$/.test(artifactId)) {
                return errorResult("C3_DELIVERY_ARTIFACT_ID_INVALID", traceId, "El identificador del paquete no es válido.");
            }

            const result = await deliverExternalRegistryPackageInternal({ artifactId, traceId });
            if (result.alreadyVerified) {
                return { status: "SUCCESS", data: { alreadyVerified: true, event: result.event }, error: null, traceId };
            }
            return { status: "SUCCESS", data: result, error: null, traceId };
        } catch (error) {
            const code = error?.code || "C3_DELIVERY_FAILED";
            const message = code === "C3_GRAPH_CONFIGURATION_UNAVAILABLE"
                ? "Falta la configuración de Microsoft Graph en Wix Secrets Manager. No se ha enviado ningún archivo."
                : code === "C3_GRAPH_DELIVERY_OUTCOME_UNCERTAIN"
                  ? "El resultado de la carga no se ha podido confirmar. Actualiza la cola y reintenta; el nombre determinista y la verificación evitan sobrescribir otro archivo."
                  : code === "C3_DELIVERY_SOURCE_CHANGED"
                    ? "Los datos fiscales cambiaron desde la preparación. Prepara una nueva versión antes de enviarla."
                    : "No se pudo completar y verificar la entrega en SharePoint. Consulta el traceId antes de reintentar.";
            return { status: "ERROR", data: null, error: { code, message, traceId }, traceId };
        }
    }
);

/** Admin-only, read-only Graph app-only diagnostic. Never returns secrets or tokens. */
export const verifyExternalSharePointConnection = webMethod(
    Permissions.SiteMember,
    async () => {
        const traceId = makeTraceId("c3-graph-health");
        try {
            await requireMarianManager(traceId);
            const rate = await rateLimiter({ surface: "capa3.verifyExternalSharePointConnection", key: "admin" });
            if (!rate?.allowed) {
                return errorResult("C3_GRAPH_HEALTH_RATE_LIMITED", traceId, "No se pudo verificar la conexión en este momento.");
            }
            const result = await verifySharePointAppOnlyConnection();
            return { status: result.status, data: result, error: null, traceId };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: _toPublicError(error, "C3_GRAPH_HEALTH_CHECK_FAILED"),
                traceId,
            };
        }
    }
);
