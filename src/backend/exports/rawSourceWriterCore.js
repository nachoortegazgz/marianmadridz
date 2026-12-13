import { hashSHA256 } from "backend/securityEngine";
import { buildRawSourceEnvelope, buildRawSourceEventKey } from "backend/rawSource/rawEnvelope";
import { resolveRawSourceMonthPath } from "backend/exports/rawSharePointRouting";
import { uploadAndVerifyRawSourceArtifact } from "backend/exports/sharePointGraph";

/**
 * Writes one canonical RAW event through the dedicated atomic, append-only outbox.
 * No legacy findByEventId/appendPending adapter is accepted: production dispatch
 * requires deterministic reservation and immutable delivery receipts.
 */
export async function writeRawSourceEventCore(input, adapters = {}) {
    let envelope = null;
    let contentChecksum = null;
    let eventKey = null;
    try {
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
        const serialized = JSON.stringify(envelope);
        contentChecksum = await hashSHA256(serialized);
        const outbox = adapters.outbox;
        if (!outbox || typeof outbox.reserveEvent !== "function" ||
            typeof outbox.markDelivered !== "function") {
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
        // Always bind the artifact name to the unsanitized event identity.
        // Sanitization is lossy (e.g. "a/b" and "a?b" both become "a_b");
        // a suffix on every name prevents collisions from overwriting evidence.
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
            await outbox.markDelivered({
                ...pending,
                status: "DELIVERED",
                transport: delivered,
            });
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
