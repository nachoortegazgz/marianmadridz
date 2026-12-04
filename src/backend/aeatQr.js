const VERIFACTU_QR_BASE_URL =
    "https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQR";

function _requiredAscii(value, maxLength) {
    if (typeof value !== "string") return null;
    const text = value.trim();
    return /^[\x20-\x7E]+$/.test(text) && text.length <= maxLength
        ? text
        : null;
}

function _formatIssueDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? "").trim());
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysInMonth = [
        31, leapYear ? 29 : 28, 31, 30, 31, 30,
        31, 31, 30, 31, 30, 31,
    ];
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) {
        return null;
    }

    return `${match[3]}-${match[2]}-${match[1]}`;
}

export function buildVerifactuQrUrl(input = {}) {
    const data = input && typeof input === "object" && !Array.isArray(input)
        ? input
        : {};
    const { issuerTaxId, invoiceNumber, issueDate, totalAmount } = data;
    const nif = _requiredAscii(issuerTaxId, 20)?.toUpperCase();
    const seriesNumber = _requiredAscii(invoiceNumber, 60);
    const formattedDate = _formatIssueDate(issueDate);
    const cents = typeof totalAmount === "number"
        ? Math.round(totalAmount * 100)
        : Number.NaN;

    if (!nif || !seriesNumber || !formattedDate ||
        !Number.isSafeInteger(cents) || cents < 0) {
        throw new Error("FISCAL_QR_INPUT_INVALID");
    }

    const params = [
        `nif=${encodeURIComponent(nif)}`,
        `numserie=${encodeURIComponent(seriesNumber)}`,
        `fecha=${encodeURIComponent(formattedDate)}`,
        `importe=${encodeURIComponent((cents / 100).toFixed(2))}`,
    ];
    return `${VERIFACTU_QR_BASE_URL}?${params.join("&")}`;
}
