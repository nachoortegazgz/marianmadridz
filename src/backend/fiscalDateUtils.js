import { _safeTrim } from "public/mmUtils";

/**
 * Formats an ISO calendar date as the DD-MM-YYYY value used by AEAT payloads.
 * Non-ISO values are returned trimmed, preserving the historical contract.
 */
export function formatAEATDate(value) {
    const clean = _safeTrim(value);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (!match) return clean;
    return `${match[3]}-${match[2]}-${match[1]}`;
}
