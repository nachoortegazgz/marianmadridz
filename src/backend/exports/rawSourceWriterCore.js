import { hashSHA256 } from "backend/securityEngine";
import { buildRawSourceEnvelope, buildRawSourceEventKey, serializeRawSourceEnvelope } from "backend/rawSource/rawEnvelope";
import { resolveRawSourceMonthPath } from "backend/exports/rawSharePointRouting";
import { uploadAndVerifyRawSourceArtifact } from "backend/exports/sharePointGraph";
import { EXPORT_TARGET_MODE } from "backend/internalConfig";
import { notifyOperationalAlert } from "backend/audit";

/**
 * Writes one canonical RAW event through the dedicated atomic, append-only outbox.
 * No legacy findByEventId/appendPending adapter is accepted: production dispatch
 * requires deterministic reservation and immutable delivery receipts.
 */
export async function writeRawSourceEventCore(input, adapters = {}, { captureOnly = false } = {}) {
    let envelope = null;
    let contentChecksum = null;
    let eventKey = null;
    try {
        const requestedTargetMode = String(input?.targetMode || "").trim().toUpperCase();
        const productionRequested = requestedTargetMode === "PRODUCTION" ||
            String(input?.environment || "").trim().toLowerCase() === "production";
        if (productionRequested && EXPORT_TARGET_MODE !== "PRODUCTION") {
            let alertPersisted = false;
            let alertErrorCode = null;
            try {
                const notify = adapters.notifyOperationalAlert || notifyOperationalAlert;
                const alert = await notify({
                    alertType: "RAW_EXPORT_PRODUCTION_BLOCKED_BY_QA_MODE",
                    severity: "ERROR",
                    message: "Producción RAW bloqueada: EXPORT_TARGET_MODE permanece en QA_SINTETICO.",
                    data: { requestedTargetMode: "PRODUCTION", configuredTargetMode: EXPORT_TARGET_MODE },
                    traceId: input?.traceId || null,
                    entityId: input?.eventId || "RAW_EXPORT",
                    source: "backend/exports/rawSourceWriterCore.js",
                    dedupeKey: "RAW_EXPORT_PRODUCTION_BLOCKED_BY_QA_MODE_" +
                        String(input?.eventId || "UNIDENTIFIED").slice(0, 100),
                });
                alertPersisted = alert?.created === true || alert?.duplicate === true;
                if (!alertPersisted) alertErrorCode = "RAW_EXPORT_BLOCK_ALERT_NOT_PERSISTED";
            } catch (alertError) {
                alertErrorCode = String(alertError?.code || "RAW_EXPORT_BLOCK_ALERT_FAILED");
            }
            return {
                status: "NOT_QUEUED",
                eventId: input?.eventId || null,
                errorCode: "RAW_EXPORT_TARGET_MODE_FORBIDDEN",
                httpStatus: 403,
                alertPersisted,
                ...(alertErrorCode ? { alertErrorCode } : {}),
            };
        }
        envelope = buildRawSourceEnvelope(input);
        if (input?.environment !== "synthetic-qa") {
            throw Object.assign(new Error("RAW_WRITER_ENVIRONMENT_NOT_ALLOWED"), {
                code: "RAW_WRITER_ENVIRONMENT_NOT_ALLOWED",
            });
        }
        eventKey = buildRawSourceEventKey({
            sourceSystem: envelope.sourceSystem,
            sourceDomain: envelope.sourceDomain,
            eventId: envelope.eventId,
            sourceRevision: envelope.sourceRevision || "",
        });
        const serialized = serializeRawSourceEnvelope(envelope);
        contentChecksum = await hashSHA256(serialized);
        const outbox = adapters.outbox;
        if (!outbox || typeof outbox.reserveEvent !== "function" ||
            (!captureOnly && typeof outbox.markDelivered !== "function")) {
            throw Object.assign(new Error("RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED"), {
                code: "RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED",
            });
        }

        const relativePath = resolveRawSourceMonthPath({
            sourceDomain: envelope.sourceDomain,
            occurredAt: envelope.occurredAt,
            timeZone: envelope.timeZone || undefined,
        });
        const fileNameBase = [
            envelope.sourceDomain,
            envelope.eventType || "EVENT",
            envelope.eventId,
            ...(envelope.sourceRevision ? [envelope.sourceRevision] : []),
        ].map((part) => String(part).replace(/[^A-Za-z0-9._-]/g, "_")).join("_");
        // Sanitization is lossy: distinct source IDs can collapse to the same
        // visible filename. Always bind the artifact name to the original event key.
        const fileName = fileNameBase.slice(0, 110) + "_" +
            (await hashSHA256(eventKey)) + ".json";
        const pending = {
            eventId: envelope.eventId,
            eventKey,
            sourceDomain: envelope.sourceDomain,
            environment: input.environment,
            occurredAt: envelope.occurredAt,
            relativePath,
            fileName,
            contentChecksum,
            serialized,
            status: "PENDING",
        };

        const reservation = await outbox.reserveEvent(pending);
        if (!reservation?.created) {
            return {
                status: "DUPLICATE",
                eventId: envelope.eventId,
                contentChecksum,
                existingStatus: reservation?.item?.status || "UNKNOWN",
            };
        }

        if (captureOnly) {
            return { status: "CAPTURED_LOCAL", eventId: envelope.eventId, contentChecksum,
                deliveryStatus: "PENDING", externalDelivery: "BLOCKED_BY_READ_ONLY" };
        }

        try {
            const transport = adapters.transport || uploadAndVerifyRawSourceArtifact;
            const delivered = await transport({
                relativePath,
                fileName,
                serialized,
                contentChecksum,
                eventId: envelope.eventId,
                environment: input.environment,
            });
            if (!delivered?.itemId || delivered.readBackVerified !== true) {
                throw Object.assign(new Error("RAW_GRAPH_DELIVERY_UNVERIFIED"), {
                    code: "RAW_GRAPH_DELIVERY_UNVERIFIED",
                });
            }
            try {
                await outbox.markDelivered({
                    ...pending,
                    status: "DELIVERED",
                    transport: delivered,
                });
            } catch (error) {
                // Graph has verified the artifact; only the immutable CMS receipt failed.
                // Keep the reservation PENDING so the recovery worker can replay create-only
                // and verify the existing bytes before retrying the idempotent receipt.
                return {
                    status: "DELIVERED_RECEIPT_UNCONFIRMED",
                    eventId: envelope.eventId,
                    contentChecksum,
                    deliveryVerified: true,
                    receiptConfirmed: false,
                    transportItemId: delivered.itemId,
                    errorCode: "RAW_OUTBOX_DELIVERY_RECEIPT_UNCONFIRMED",
                    causeCode: String(error?.code || "RAW_OUTBOX_DELIVERY_RECEIPT_UNCONFIRMED"),
                };
            }
            return {
                status: "DELIVERED",
                eventId: envelope.eventId,
                contentChecksum,
                ...delivered,
            };
        } catch (error) {
            return {
                status: "QUEUED_OFFLINE",
                eventId: envelope.eventId,
                contentChecksum,
                errorCode: String(error?.code || "RAW_GRAPH_DELIVERY_FAILED"),
            };
        }
    } catch (error) {
        return {
            status: "NOT_QUEUED",
            eventId: envelope?.eventId || input?.eventId || null,
            contentChecksum,
            errorCode: String(error?.code ||
                (/^RAW_[A-Z0-9_]+$/.test(error?.message || "") ? error.message : "RAW_WRITER_FAILURE")),
        };
    }
}
