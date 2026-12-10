import { assertAeatEnvironmentAllowed } from "./internalConfig.js";

const QR_ENDPOINTS = Object.freeze({
    VERIFACTU: Object.freeze({
        TEST_EXTERNAL: "https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR",
        PRODUCTION: "https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQR",
    }),
    NO_VERIFACTU: Object.freeze({
        TEST_EXTERNAL: "https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQRNoVerifactu",
        PRODUCTION: "https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQRNoVerifactu",
    }),
});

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

/**
 * Builds the AEAT QR URL for a final issued invoice.
 * The QA project defaults to the AEAT external test endpoint. Production URL
 * generation is deliberately disabled until a separate fiscal release gate.
 */
export function buildAeatQrUrl(input = {}) {
    const data = input && typeof input === "object" && !Array.isArray(input)
        ? input
        : {};
    const {
        issuerTaxId,
        invoiceNumber,
        issueDate,
        totalAmount,
        mode = "VERIFACTU",
        environment = "TEST_EXTERNAL",
    } = data;

    if (!Object.prototype.hasOwnProperty.call(QR_ENDPOINTS, mode)) {
        throw new Error("FISCAL_QR_MODE_INVALID");
    }
    try {
        assertAeatEnvironmentAllowed(environment);
    } catch {
        throw new Error(environment === "PRODUCTION"
            ? "FISCAL_QR_PRODUCTION_DISABLED"
            : "FISCAL_QR_ENVIRONMENT_INVALID");
    }

    const nif = _requiredAscii(issuerTaxId, 9)?.toUpperCase();
    const seriesNumber = _requiredAscii(invoiceNumber, 60);
    const formattedDate = _formatIssueDate(issueDate);
    const amountText = typeof totalAmount === "number" && Number.isFinite(totalAmount)
        ? String(totalAmount)
        : "";
    const amountMatch = /^(0|[1-9]\d{0,11})(?:\.(\d{1,2}))?$/.exec(amountText);
    if (!nif || !/^[A-Z0-9]{9}$/.test(nif) || !seriesNumber || !formattedDate || !amountMatch) {
        throw new Error("FISCAL_QR_INPUT_INVALID");
    }
    const amount = amountMatch[1] + "." + (amountMatch[2] || "").padEnd(2, "0");

    const params = [
        `nif=${encodeURIComponent(nif)}`,
        `numserie=${encodeURIComponent(seriesNumber)}`,
        `fecha=${encodeURIComponent(formattedDate)}`,
        `importe=${encodeURIComponent(amount)}`,
    ];
    return `${QR_ENDPOINTS[mode][environment]}?${params.join("&")}`;
}

/** Backward-compatible wrapper for the selected VERI*FACTU product mode. */
export function buildVerifactuQrUrl(input = {}) {
    return buildAeatQrUrl({ ...input, mode: "VERIFACTU" });
}
