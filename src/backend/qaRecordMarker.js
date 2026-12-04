const PRUEBA_MARKER_PATTERN = /^PRUEBA-\d{8}-[A-Z0-9]{7}$/;
const MAX_CONCEPT_LENGTH = 200;

export function isPruebaMarker(value) {
    return typeof value === "string" && PRUEBA_MARKER_PATTERN.test(value.trim().toUpperCase());
}

export function hasPruebaMarker(value) {
    if (typeof value === "string") {
        return /(?:^|\s)PRUEBA-\d{8}-[A-Z0-9]{7}(?=$|\s)/i.test(value);
    }
    if (!value || typeof value !== "object") return false;

    const fields = [
        "concept",
        "concepto",
        "appointmentNote",
        "operationDescription",
        "description",
        "notes",
        "externalId",
        "reference",
    ];
    for (const field of fields) {
        const candidate = value[field];
        if (typeof candidate === "string" && hasPruebaMarker(candidate)) return true;
    }

    const nested = [value.lineItems, value.items, value.payloadFiscal];
    return nested.some((entry) => {
        if (Array.isArray(entry)) return entry.some(hasPruebaMarker);
        return entry && typeof entry === "object" ? hasPruebaMarker(entry) : false;
    });
}

export function withPruebaPrefix(value, marker = "", fallback = "OPERACION") {
    const raw = String(value ?? "").trim();
    const label = (raw || String(fallback || "").trim()).slice(0, MAX_CONCEPT_LENGTH);
    const normalizedMarker = String(marker ?? "").trim().toUpperCase();

    if (!normalizedMarker) return label;
    if (!isPruebaMarker(normalizedMarker)) {
        throw new Error("QA_RECORD_MARKER_INVALID");
    }

    const existing = label.match(/^PRUEBA-\d{8}-[A-Z0-9]{7}(?=\s|$)/i);
    if (existing) {
        if (existing[0].toUpperCase() !== normalizedMarker) {
            throw new Error("QA_RECORD_MARKER_CONFLICT");
        }
        return label;
    }

    const result = normalizedMarker + (label ? " " + label : "");
    if (result.length > MAX_CONCEPT_LENGTH) {
        throw new Error("QA_RECORD_CONCEPT_TOO_LONG");
    }
    return result;
}
