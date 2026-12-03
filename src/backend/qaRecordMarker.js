const QA_TEST_CUTOFF_MS = Date.parse("2027-01-01T00:00:00.000Z");
const PRUEBA_PREFIX = "PRUEBA-";

export function withPruebaPrefix(value, timestamp = new Date(), fallback = "OPERACION") {
    const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
    if (!Number.isFinite(date.getTime())) {
        throw new Error("QA_RECORD_TIMESTAMP_INVALID");
    }

    const raw = String(value ?? "").trim().replace(/^PRUEBA-/i, "").trim();
    if (!raw && date.getTime() >= QA_TEST_CUTOFF_MS) return "";

    const label = (raw || String(fallback || "OPERACION").trim()).slice(0, 190);
    if (!label) throw new Error("QA_RECORD_CONCEPT_REQUIRED");

    return date.getTime() < QA_TEST_CUTOFF_MS
        ? (PRUEBA_PREFIX + label).slice(0, 200)
        : label;
}
