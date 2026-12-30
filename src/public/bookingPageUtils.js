import { _safeTrim, _safeSlugOrId, BOOKINGS_ADDON_CONFIG } from "public/mmUtils";

export const DEFAULT_MAX_ADDONS = BOOKINGS_ADDON_CONFIG.MAX_POR_RESERVA;

export function decodeUrlValue(value) {
    const raw = _safeTrim(value || "");
    if (!raw) return "";
    try {
        return decodeURIComponent(raw).normalize("NFC");
    } catch (error) {
        console.warn("[booking-page] Valor URL inválido", {
            message: error?.message
        });
        return raw.normalize("NFC");
    }
}

export function normalizeLookupValue(value) {
    return _safeSlugOrId(decodeUrlValue(value));
}

export function normalizeAddOnIds(value, maxAddons = DEFAULT_MAX_ADDONS) {
    if (!Array.isArray(value)) return [];
    const normalized = Array.from(new Set(value.map((item) => {
        if (typeof item === "string") return _safeTrim(item);
        if (item && typeof item === "object") return _safeTrim(item.addonId || item.addOnId || item.id || "");
        return "";
    }).filter(Boolean)));
    if (normalized.length > maxAddons) {
        const error = new Error("Se ha superado el número máximo de complementos.");
        error.code = "TOO_MANY_ADDONS";
        throw error;
    }
    return normalized;
}

export async function ensureBookingMemberSession({ getMember, promptLogin }) {
    let member = await getMember().catch(() => null);
    if (member?._id) return true;
    try {
        await promptLogin();
    } catch (_) {
        return false;
    }
    member = await getMember().catch(() => null);
    return Boolean(member?._id);
}
