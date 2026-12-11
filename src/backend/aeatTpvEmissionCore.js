const MADRID_DATE_FORMAT = Object.freeze({
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

export function resolveAeatTpvInvoiceType({ totalMinor, fiscalRecipient } = {}) {
    if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
        return Object.freeze({ status: "DEFERRED", code: "AEAT_TPV_TOTAL_INVALID" });
    }
    if (fiscalRecipient) {
        return Object.freeze({ status: "READY", invoiceType: "F1" });
    }
    if (totalMinor > 300000) {
        return Object.freeze({ status: "DEFERRED", code: "AEAT_RECIPIENT_REQUIRED_F1" });
    }
    return Object.freeze({ status: "READY", invoiceType: "F2" });
}

export function resolveAeatMadridIssueDate(value) {
    if (value === null || value === undefined || value === "") {
        return Object.freeze({ status: "DEFERRED", code: "AEAT_CONFIRMED_AT_INVALID" });
    }
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        return Object.freeze({ status: "DEFERRED", code: "AEAT_CONFIRMED_AT_INVALID" });
    }
    const parts = new Intl.DateTimeFormat("en-GB", MADRID_DATE_FORMAT).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    if (!values.year || !values.month || !values.day) {
        return Object.freeze({ status: "DEFERRED", code: "AEAT_MADRID_DATE_RESOLUTION_FAILED" });
    }
    return Object.freeze({
        status: "READY",
        issueDate: values.day + "-" + values.month + "-" + values.year,
        seriesYear: Number(values.year),
    });
}
