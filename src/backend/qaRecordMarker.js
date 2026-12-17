const PRUEBA_MARKER_PATTERN = /^(?:PRUEBA|QA)-\d{8}-[A-Z0-9]{7}$/;
const QA_MARKER_PATTERN = /^QA-\d{8}-[A-Z0-9]{7}$/;
const MAX_CONCEPT_LENGTH = 200;

export function isPruebaMarker(value) {
    return typeof value === "string" && PRUEBA_MARKER_PATTERN.test(value.trim().toUpperCase());
}

export function isQaMarker(value) {
    return typeof value === "string" && QA_MARKER_PATTERN.test(value.trim().toUpperCase());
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
        "concept", "concepto", "appointmentNote", "operationDescription",
        "description", "notes", "externalId", "reference", "referenceCode",
        "paymentReference", "bookingReference", "orderReference",
        "transactionReference", "externalReference", "referenceId",
        "invoiceNumber", "numSerieFactura",
    ];
    for (const field of fields) {
        if (typeof value[field] === "string" && hasPruebaMarker(value[field])) return true;
    }

    return [
        value.lineItems, value.items, value.payloadFiscal, value.references,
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
