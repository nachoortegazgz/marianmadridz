import { webMethod, Permissions } from "wix-web-module";

import { requireMarianManager, requireStaffCollaboratorAccess, rateLimiter } from "backend/security";
import { EXTERNAL_INTEGRATION_READ_ONLY, BUSINESS_COLLECTIONS } from "backend/internalConfig";
import { countItems, queryItems, wql } from "backend/dataAccess";
import { createRawSourceOutboxAdapter } from "backend/exports/rawSourceOutbox";
import { recoverPendingRawSourceEvents } from "backend/exports/rawSourceRecovery";
import { runRawSourceRecoveryWithLock } from "backend/exports/rawSourceRecoveryLock";
import { makeTraceId } from "public/mmUtils";
import { _toPublicError } from "backend/responseUtils";
import { listC3IntegrationEvents } from "backend/exports/integrationOutbox";
import { getSharePointConfigurationStatus } from "backend/exports/sharePointGraph";
import { verifySharePointDriveItemParity } from "backend/exports/sharePointGraph";
import { notifyOperationalAlert } from "backend/audit";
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

/** DI core for a bounded, read-only SharePoint parity inspection. */
export async function verifyRawSourceParityCore(payload = {}, deps = {}) {
    const traceId = deps.traceId || makeTraceId("raw-source-parity-core");
    const limitValue = Number(payload?.limit ?? 25);
    const limit = Number.isFinite(limitValue)
        ? Math.max(1, Math.min(25, Math.trunc(limitValue)))
        : 25;
    const listReceipts = deps.listRecentDeliveredReceipts ||
        ((options) => createRawSourceOutboxAdapter().listRecentDeliveredReceipts(options));
    const verifyItem = deps.verifyItem || verifySharePointDriveItemParity;
    const notify = deps.notifyOperationalAlert || notifyOperationalAlert;
    const receipts = await listReceipts({ limit });
    const results = [];
    for (const receipt of Array.isArray(receipts) ? receipts : []) {
        const relativePath = [receipt.relativePath, receipt.fileName].filter(Boolean).join("/");
        const parity = await verifyItem({
            itemId: receipt.itemId,
            relativePath,
            expectedSha256: receipt.contentChecksum,
        }, deps.graphDeps || {});
        const result = {
            eventId: receipt.eventId || null,
            eventKey: receipt.eventKey || null,
            sourceDomain: receipt.sourceDomain || null,
            matched: parity.matched === true,
            reason: parity.reason,
            actualSha256: parity.actualSha256 || null,
            expectedSha256: parity.expectedSha256 || receipt.contentChecksum || null,
        };
        results.push(result);
        if (!parity.matched) {
            const alert = await notify({
                alertType: "RAW_SOURCE_SHAREPOINT_PARITY_MISMATCH",
                severity: "ERROR",
                message: "La verificación de un artefacto RAW entregado no coincide con SharePoint.",
                data: {
                    eventId: result.eventId,
                    eventKey: result.eventKey,
                    sourceDomain: result.sourceDomain,
                    reason: result.reason,
                },
                traceId,
                entityId: result.eventId || result.eventKey || "RAW_SOURCE_PARITY",
                source: "backend/exports/exportService.web.js",
                dedupeKey: "RAW_SOURCE_PARITY_" + String(result.eventKey || result.eventId || "UNKNOWN"),
            });
            if (alert?.failed) {
                const error = new Error("RAW_SOURCE_PARITY_ALERT_PERSISTENCE_FAILED");
                error.code = "RAW_SOURCE_PARITY_ALERT_PERSISTENCE_FAILED";
                throw error;
            }
        }
    }
    const mismatches = results.filter((item) => !item.matched).length;
    return {
        checked: results.length,
        matched: results.length - mismatches,
        mismatches,
        results,
        traceId,
    };
}

/** Staff-manager-only SharePoint parity check. Graph access inside the verifier is GET-only. */
export const verifyRawSourceParity = webMethod(
    Permissions.SiteMember,
    async (payload = {}) => {
        const traceId = makeTraceId("raw-source-parity");
        try {
            await requireMarianStaffManager(traceId);
            const rate = await rateLimiter({
                surface: "capa3.verifyRawSourceParity",
                key: "admin",
            });
            if (!rate?.allowed) {
                return errorResult("RAW_SOURCE_PARITY_RATE_LIMITED", traceId, "Consulta temporalmente limitada.");
            }
            const data = await verifyRawSourceParityCore(payload, { traceId });
            return { status: "SUCCESS", data, error: null, traceId };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: _toPublicError(error, "RAW_SOURCE_PARITY_FAILED"),
                traceId,
            };
        }
    }
);


/** Admin-only Capa 3 preparation. The artifact manifest is appended to the
 * integration outbox; this does not upload to SharePoint or send email.
 */
export const prepareExternalRegistryPackage = webMethod(
    Permissions.SiteMember,
    async (period = {}) => {
        const traceId = makeTraceId("c3-export");
        try {
            await requireMarianStaffManager(traceId);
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
            await requireMarianStaffManager(traceId);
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
            await requireMarianStaffManager(traceId);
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


async function requireMarianStaffManager(traceId) {
    const staff = await requireStaffCollaboratorAccess(traceId);
    if (!staff?.resourceId || !["ADMIN", "GESTION"].includes(staff.rolWebsite || staff.roleWebsite)) {
        const error = new Error("RAW_OUTBOX_STAFF_ACCESS_DENIED");
        error.code = "RAW_OUTBOX_STAFF_ACCESS_DENIED";
        throw error;
    }
    await requireMarianManager(traceId);
    return staff;
}

/** Read-only operational metrics for the synthetic RAW outbox. */
export const getRawSourceOutboxMetrics = webMethod(
    Permissions.SiteMember,
    async (options = {}) => {
        const traceId = makeTraceId("raw-outbox-metrics");
        try {
            await requireMarianStaffManager(traceId);
            const rate = await rateLimiter({ surface: "capa3.getRawSourceOutboxMetrics", key: "admin" });
            if (!rate?.allowed) return errorResult("RAW_OUTBOX_RATE_LIMITED", traceId, "Consulta temporalmente limitada.");
            const collection = BUSINESS_COLLECTIONS.RAW_SOURCE_OUTBOX;
            const base = wql.eq("environment", "synthetic-qa");
            const [pending, delivered, quarantined, quarantineRows] = await Promise.all([
                countItems(collection, wql.and(base, wql.eq("recordType", "RAW_SOURCE_EVENT"), wql.eq("status", "PENDING"))),
                countItems(collection, wql.and(base, wql.eq("recordType", "RAW_SOURCE_DELIVERY_RECEIPT"), wql.eq("status", "DELIVERED"))),
                countItems(collection, wql.and(base, wql.eq("recordType", "RAW_SOURCE_EVENT"), wql.eq("status", "RECOVERY_EVENT"), wql.eq("eventType", "RAW_SOURCE_RECOVERY_QUARANTINED"))),
                queryItems({
                    dataCollectionId: collection,
                    filter: wql.and(base, wql.eq("recordType", "RAW_SOURCE_EVENT"), wql.eq("status", "RECOVERY_EVENT"), wql.eq("eventType", "RAW_SOURCE_RECOVERY_QUARANTINED")),
                    sort: [{ fieldName: "createdAt", order: "DESC" }],
                    limit: Math.min(25, Math.max(1, Number(options?.limit) || 25)),
                    offset: 0,
                }),
            ]);
            return {
                status: "SUCCESS",
                data: {
                    pending, delivered, quarantined,
                    quarantine: (quarantineRows.items || []).map((row) => ({
                        eventId: row.eventId || null,
                        eventKey: row.correlationId || null,
                        createdAt: row.createdAt || null,
                        errorCode: (() => { try { return JSON.parse(row.serialized || "{}")?.rawPayload?.errorCode || null; } catch (_) { return null; } })(),
                    })),
                    externalReadOnly: EXTERNAL_INTEGRATION_READ_ONLY === true,
                },
                error: null,
                traceId,
            };
        } catch (error) {
            return { status: "ERROR", data: null, error: _toPublicError(error, "RAW_OUTBOX_METRICS_FAILED"), traceId };
        }
    }
);

/** Manual synthetic-QA recovery; the global read-only gate precedes all outbox/Graph access. */
export const runRawSourceRecoveryFromConsole = webMethod(
    Permissions.SiteMember,
    async (request = {}) => {
        const traceId = makeTraceId("raw-outbox-manual-recovery");
        if (EXTERNAL_INTEGRATION_READ_ONLY === true) {
            return { status: "BLOCKED", data: { attempted: 0, delivered: 0, pending: 0 }, error: { code: "RAW_RECOVERY_EXTERNAL_READ_ONLY" }, traceId };
        }
        try {
            await requireMarianStaffManager(traceId);
            const rate = await rateLimiter({ surface: "capa3.runRawSourceRecoveryFromConsole", key: "admin" });
            if (!rate?.allowed) return errorResult("RAW_RECOVERY_RATE_LIMITED", traceId, "Recuperación temporalmente limitada.");
            const result = await runRawSourceRecoveryWithLock({
                ownerToken: traceId,
                outbox: createRawSourceOutboxAdapter(),
                limit: Math.min(25, Math.max(1, Number(request?.limit) || 10)),
                maxPages: 5,
                recover: recoverPendingRawSourceEvents,
            });
            return { status: result.status === "COMPLETED" ? "SUCCESS" : "PARTIAL", data: result, error: null, traceId };
        } catch (error) {
            return { status: "ERROR", data: null, error: _toPublicError(error, "RAW_RECOVERY_FAILED"), traceId };
        }
    }
);
