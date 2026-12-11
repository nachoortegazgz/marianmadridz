/**
 * Clasificacion transversal de datos de prueba.
 *
 * recordNature es un campo de dominio, no un permiso ni una prueba de entorno.
 * Solo el valor exacto SYNTHETIC_TEST identifica datos sintéticos.
 * El marcador nunca convierte un registro en documento fiscal real.
 */
export const RECORD_NATURE = Object.freeze({
    SYNTHETIC_TEST: "SYNTHETIC_TEST",
    OPERATIONAL: "OPERATIONAL",
});

export function isSyntheticTestRecord(item) {
    return item !== null &&
        typeof item === "object" &&
        !Array.isArray(item) &&
        item.recordNature === RECORD_NATURE.SYNTHETIC_TEST;
}

export function normalizeRecordNature(item, defaultNature = RECORD_NATURE.OPERATIONAL) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    if (item.recordNature === undefined || item.recordNature === null || item.recordNature === "") {
        item.recordNature = defaultNature;
    }
    if (![RECORD_NATURE.SYNTHETIC_TEST, RECORD_NATURE.OPERATIONAL].includes(item.recordNature)) {
        const error = new Error("RECORD_NATURE_INVALID");
        error.code = "RECORD_NATURE_INVALID";
        throw error;
    }
    return item;
}

/**
 * Los datos sintéticos solo omiten validaciones fiscales de contenido real.
 * Se mantienen validaciones de tipo CMS, integridad estructural, límites,
 * permisos, autorización y controles de seguridad.
 */
export function shouldApplyFiscalDomainValidation(item) {
    return !isSyntheticTestRecord(item);
}
