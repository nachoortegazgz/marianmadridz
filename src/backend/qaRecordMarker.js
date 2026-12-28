/* global BigInt */
import { createHash } from "node:crypto";

const QA_MARKER_PATTERN = /^(?:PRUEBA|QA)-\d{8}-[A-Z0-9]{7}$/;
const MAX_CONCEPT_LENGTH = 200;

export function isPruebaRecordMarker(value) {
    const candidate = typeof value === "string" ? value.trim().toUpperCase() : "";
    return candidate.startsWith("PRUEBA-") && QA_MARKER_PATTERN.test(candidate);
}

export function isQaMarker(value) {
    return typeof value === "string" && QA_MARKER_PATTERN.test(value.trim().toUpperCase());
}

export function createQaRecordMarker({ idempotencyKey, sessionId = "", occurredAt = null } = {}) {
    const key = String(idempotencyKey || "").trim();
    if (!key) throw new Error("QA_RECORD_MARKER_IDEMPOTENCY_KEY_REQUIRED");
    const sessionDate = String(sessionId).match(/(\d{4})-?(\d{2})-?(\d{2})$/);
    const date = sessionDate
        ? sessionDate.slice(1).join("")
        : (() => {
            const parsed = occurredAt ? new Date(occurredAt) : new Date();
            const validDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
            return new Intl.DateTimeFormat("en-CA", {
                timeZone: "Europe/Madrid",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
            }).format(validDate).replace(/-/g, "");
        })();
    const digest = createHash("sha256").update(key).digest("hex").slice(0, 16);
    const suffix = (BigInt("0x" + digest) % (36n ** 7n)).toString(36).toUpperCase().padStart(7, "0");
    return "PRUEBA-" + date + "-" + suffix;
}

export function ensureQaRecordMarker(value, options = {}) {
    const candidate = String(value || "").trim().toUpperCase();
    if (!candidate) return createQaRecordMarker(options);
    if (!isQaMarker(candidate)) throw new Error("QA_RECORD_MARKER_INVALID");
    return candidate;
}

export function getPruebaMarker(value) {
    if (typeof value !== "string") return "";
    const match = value.trim().match(/^((?:PRUEBA|QA)-\d{8}-[A-Z0-9]{7})(?=$|\s|[-_/])/i);
    return match ? match[1].toUpperCase() : "";
}

export function hasPruebaMarker(value) {
    if (typeof value === "string") return Boolean(getPruebaMarker(value));
    if (!value || typeof value !== "object") return false;

    const fields = [
        "recordMarker", "concept", "concepto", "appointmentNote", "operationDescription",
        "description", "notes", "externalId", "reference", "referenceCode",
        "paymentReference", "bookingReference", "orderReference",
        "transactionReference", "externalReference", "referenceId",
        "invoiceNumber", "numSerieFactura",
    ];
    for (const field of fields) {
        if (typeof value[field] === "string" && hasPruebaMarker(value[field])) return true;
    }

    return [
        value.lineas, value.lineItems, value.items, value.payload, value.payloadFiscal, value.references,
    ].some((entry) => {
        if (Array.isArray(entry)) return entry.some(hasPruebaMarker);
        return entry && typeof entry === "object" ? hasPruebaMarker(entry) : false;
    });
}

export function withPruebaPrefix(value, marker = "", fallback = "OPERACION") {
    const raw = String(value ?? "").trim();
    const label = (raw || String(fallback || "").trim()).slice(0, MAX_CONCEPT_LENGTH);
    const normalizedMarker = String(marker ?? "").trim().toUpperCase();

    if (!normalizedMarker) return label;
    if (!isQaMarker(normalizedMarker)) throw new Error("QA_RECORD_MARKER_INVALID");

    const existing = getPruebaMarker(label);
    if (existing) {
        if (existing !== normalizedMarker) throw new Error("QA_RECORD_MARKER_CONFLICT");
        return label;
    }

    const result = normalizedMarker + (label ? " " + label : "");
    if (result.length > MAX_CONCEPT_LENGTH) throw new Error("QA_RECORD_CONCEPT_TOO_LONG");
    return result;
}


/** Resolve explicit QA markers first; synthesize only when the feature gate is enabled. */
export function resolveQaRecordMarker(recordMarker, { enabled = false, ...options } = {}) {
    if (recordMarker !== undefined && recordMarker !== null) {
        const candidate = String(recordMarker).trim().toUpperCase();
        if (!isPruebaRecordMarker(candidate)) throw new Error("QA_RECORD_MARKER_INVALID");
        return ensureQaRecordMarker(candidate, options);
    }
    if (enabled !== true) return null;
    return ensureQaRecordMarker("", options);
}
