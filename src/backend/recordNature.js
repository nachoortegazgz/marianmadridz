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


/**
 * The development exception is deliberately narrow: only an existing,
 * explicitly SYNTHETIC_TEST record may be edited or removed while the single
 * lifecycle switch is FASE_DESARROLLO. It never applies to OPERATIONAL,
 * unclassified, invalid, or native Wix App records.
 */
export function isDevelopmentSyntheticMutationAllowed(item) {
    return DATA_LIFECYCLE_MODE === "FASE_DESARROLLO" && isSyntheticTestRecord(item);
}

export function assertSyntheticLifecycleMutationAllowed(item, operation) {
    const normalizedOperation = String(operation || "").toUpperCase();
    if (!["UPDATE", "REMOVE"].includes(normalizedOperation)) {
        throw Object.assign(new Error("LIFECYCLE_MUTATION_OPERATION_INVALID"), {
            code: "LIFECYCLE_MUTATION_OPERATION_INVALID",
        });
    }
    if (isDevelopmentSyntheticMutationAllowed(item)) return true;
    const code = normalizedOperation === "UPDATE"
        ? "LEDGER_APPEND_ONLY"
        : "CMS_DELETE_PROHIBITED";
    throw Object.assign(new Error(code), { code });
}

export function assertRecordNatureUnchanged(previous, next) {
    if (!previous || !next || previous.recordNature !== next.recordNature ||
        !VALID_NATURES.includes(previous.recordNature)) {
        throw Object.assign(new Error("RECORD_NATURE_IMMUTABLE"), {
            code: "RECORD_NATURE_IMMUTABLE",
        });
    }
    return next;
}
