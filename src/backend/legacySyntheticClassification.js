const MAX_NESTING_DEPTH = 12;

/**
 * Read-only compatibility classifier for records explicitly marked by older
 * QA tooling. New business writes do not generate, require, or interpret
 * markers; the operator remains responsible for any human annotation.
 */
export function getPruebaMarker(value) {
    if (typeof value !== "string") return "";
    const match = value.trim().match(/^((?:PRUEBA|QA)-\d{8}-[A-Z0-9]{7})(?=$|\s|[-_/])/i);
    return match ? match[1].toUpperCase() : "";
}

/** Read-only legacy classification used to keep historic synthetic rows out of business exports. */
export function hasPruebaMarker(value, depth = 0) {
    if (depth > MAX_NESTING_DEPTH) return false;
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
        if (typeof value[field] === "string" && hasPruebaMarker(value[field], depth + 1)) return true;
    }

    return [
        value.lineas, value.lineItems, value.items, value.payload, value.payloadFiscal, value.references,
    ].some((entry) => {
        if (Array.isArray(entry)) return entry.some((item) => hasPruebaMarker(item, depth + 1));
        return entry && typeof entry === "object" ? hasPruebaMarker(entry, depth + 1) : false;
    });
}
