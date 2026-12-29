/* global BigInt */
import { createHash } from "node:crypto";

const QA_MARKER_PATTERN = /^(?:PRUEBA|QA)-\d{8}-[A-Z0-9]{7}$/;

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
