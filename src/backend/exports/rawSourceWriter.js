import { hashSHA256 } from "backend/securityEngine";
import { buildRawSourceEnvelope, buildRawSourceEventKey } from "backend/rawSource/rawEnvelope";
import { resolveRawSourceMonthPath } from "backend/exports/rawSharePointRouting";
import { uploadAndVerifyRawSourceArtifact } from "backend/exports/sharePointGraph";

/**
 * The raw retry ledger is an injected append-only adapter. RegistroIntegracion
 * is C3-contract-bound and is intentionally not reused for raw payloads.
 */
export async function writeRawSourceEvent(input, adapters = {}) {
  let envelope = null, contentChecksum = null, eventKey = null;
  try {
    envelope = buildRawSourceEnvelope(input);
    if (input?.environment !== "synthetic-qa") throw Object.assign(new Error("RAW_WRITER_ENVIRONMENT_NOT_ALLOWED"), { code: "RAW_WRITER_ENVIRONMENT_NOT_ALLOWED" });
    eventKey = buildRawSourceEventKey({ sourceSystem: envelope.sourceSystem,
      sourceDomain: envelope.sourceDomain, eventId: envelope.eventId,
      sourceRevision: envelope.sourceRevision || "" });
    const serialized = JSON.stringify(envelope);
    contentChecksum = await hashSHA256(serialized);
    const outbox = adapters.outbox;
    if (!outbox || (typeof outbox.reserveEvent !== "function" &&
      (typeof outbox.findByEventId !== "function" || typeof outbox.appendPending !== "function"))) {
      throw Object.assign(new Error("RAW_OUTBOX_ADAPTER_REQUIRED"), { code: "RAW_OUTBOX_ADAPTER_REQUIRED" });
    }
    const relativePath = resolveRawSourceMonthPath({ sourceDomain: envelope.sourceDomain,
      occurredAt: envelope.occurredAt, timeZone: envelope.timeZone || undefined });
    const fileNameBase = [envelope.sourceDomain, envelope.eventType || "EVENT", envelope.eventId,
      ...(envelope.sourceRevision ? [envelope.sourceRevision] : [])]
      .map((part) => String(part).replace(/[^A-Za-z0-9._-]/g, "_")).join("_");
    const fileName = fileNameBase.length <= 180
      ? fileNameBase + ".json"
      : fileNameBase.slice(0, 110) + "_" + (await hashSHA256(eventKey)) + ".json";
    const pending = { eventId: envelope.eventId, eventKey,
      sourceDomain: envelope.sourceDomain, environment: input.environment, occurredAt: envelope.occurredAt,
      relativePath, fileName, contentChecksum, serialized, status: "PENDING" };
    if (typeof outbox.reserveEvent === "function") {
      const reservation = await outbox.reserveEvent(pending);
      if (!reservation?.created) return { status: "DUPLICATE", eventId: envelope.eventId,
        contentChecksum, existingStatus: reservation?.item?.status || "UNKNOWN" };
    } else {
      const existing = await outbox.findByEventId(envelope.eventId);
      if (existing) return { status: "DUPLICATE", eventId: envelope.eventId, contentChecksum,
        existingStatus: existing.status || "UNKNOWN" };
    }
    try {
      const transport = adapters.transport || uploadAndVerifyRawSourceArtifact;
      const delivered = await transport({ relativePath, fileName, serialized, contentChecksum,
        eventId: envelope.eventId, environment: input.environment });
      if (typeof outbox.markDelivered === "function") {
        await outbox.markDelivered({ ...pending, status: "DELIVERED", transport: delivered });
      }
      return { status: "DELIVERED", eventId: envelope.eventId, contentChecksum, ...delivered };
    } catch (error) {
      if (typeof outbox.reserveEvent !== "function") {
        await outbox.appendPending({ ...pending,
          errorCode: String(error?.code || "RAW_GRAPH_DELIVERY_FAILED") });
      }
      return { status: "QUEUED_OFFLINE", eventId: envelope.eventId, contentChecksum };
    }
  } catch (error) {
    if (envelope && contentChecksum && typeof adapters.outbox?.reserveEvent !== "function" && adapters.outbox?.appendPending) {
      try {
        await adapters.outbox.appendPending({ eventId: envelope.eventId, eventKey,
          contentChecksum, serialized: JSON.stringify(envelope), status: "PENDING",
          errorCode: String(error?.code || (/^RAW_[A-Z0-9_]+$/.test(error?.message || "") ? error.message : "RAW_WRITER_FAILURE")) });
        return { status: "QUEUED_OFFLINE", eventId: envelope.eventId, contentChecksum };
      } catch (_) { /* explicit not-queued result below */ }
    }
    return { status: "NOT_QUEUED", eventId: envelope?.eventId || input?.eventId || null,
      contentChecksum, errorCode: String(error?.code || (/^RAW_[A-Z0-9_]+$/.test(error?.message || "") ? error.message : "RAW_WRITER_FAILURE")) };
  }
}
