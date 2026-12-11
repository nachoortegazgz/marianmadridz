/**
 * Clasificación única y transversal de naturaleza del registro.
 * No confundir con recordSource (origen técnico), environment (destino AEAT)
 * ni con el estado del entorno Wix (Preview/Live).
 */
import { DATA_LIFECYCLE_MODE } from "backend/internalConfig";

export const RECORD_NATURE = Object.freeze({
    SYNTHETIC_TEST: "SYNTHETIC_TEST",
    OPERATIONAL: "OPERATIONAL",
});

const VALID_NATURES = Object.freeze(Object.values(RECORD_NATURE));

export function getLifecycleRecordNature() {
    if (DATA_LIFECYCLE_MODE === "FASE_DESARROLLO") return RECORD_NATURE.SYNTHETIC_TEST;
    if (DATA_LIFECYCLE_MODE === "ACTIVIDAD_REAL") return RECORD_NATURE.OPERATIONAL;
    throw Object.assign(new Error("DATA_LIFECYCLE_MODE_INVALID"), { code: "DATA_LIFECYCLE_MODE_INVALID" });
}

export function stampRecordNatureForLifecycle(item) {
    const nature = getLifecycleRecordNature();
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw Object.assign(new Error("RECORD_NATURE_ITEM_INVALID"), { code: "RECORD_NATURE_ITEM_INVALID" });
    }
    if (item.recordNature && item.recordNature !== nature) {
        throw Object.assign(new Error("RECORD_NATURE_CLIENT_OVERRIDE_DENIED"), { code: "RECORD_NATURE_CLIENT_OVERRIDE_DENIED" });
    }
    item.recordNature = nature;
    return item;
}

export function isSyntheticTestRecord(item) {
    return item !== null &&
        typeof item === "object" &&
        !Array.isArray(item) &&
        item.recordNature === RECORD_NATURE.SYNTHETIC_TEST;
}

export function isOperationalRecord(item) {
    return item !== null &&
        typeof item === "object" &&
        !Array.isArray(item) &&
        item.recordNature === RECORD_NATURE.OPERATIONAL;
}

/** Stamp only when the trusted backend caller supplies an explicit nature. */
export function stampRecordNature(item, nature) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw Object.assign(new Error("RECORD_NATURE_ITEM_INVALID"), { code: "RECORD_NATURE_ITEM_INVALID" });
    }
    if (!VALID_NATURES.includes(nature)) {
        throw Object.assign(new Error("RECORD_NATURE_INVALID"), { code: "RECORD_NATURE_INVALID" });
    }
    if (item.recordNature && item.recordNature !== nature) {
        throw Object.assign(new Error("RECORD_NATURE_CONFLICT"), { code: "RECORD_NATURE_CONFLICT" });
    }
    item.recordNature = nature;
    return item;
}

/** Missing/legacy values remain unclassified; never infer test status. */
export function normalizeRecordNature(item) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw Object.assign(new Error("RECORD_NATURE_ITEM_INVALID"), { code: "RECORD_NATURE_ITEM_INVALID" });
    }
    if (item.recordNature === undefined || item.recordNature === null || item.recordNature === "") {
        throw Object.assign(new Error("RECORD_NATURE_REQUIRED"), { code: "RECORD_NATURE_REQUIRED" });
    }
    if (!VALID_NATURES.includes(item.recordNature)) {
        throw Object.assign(new Error("RECORD_NATURE_INVALID"), { code: "RECORD_NATURE_INVALID" });
    }
    return item;
}

export function shouldApplyFiscalDomainValidation(item) {
    return !isSyntheticTestRecord(item);
}
