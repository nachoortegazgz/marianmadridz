/**
 * Compatibility facade for the AEAT snapshot reader.
 * Marker recognition is read-only and applies only to legacy historical rows.
 * New runtime writes must not generate, require, or prefix QA markers.
 */
export { getPruebaMarker, hasPruebaMarker } from "./legacySyntheticClassification.js";
