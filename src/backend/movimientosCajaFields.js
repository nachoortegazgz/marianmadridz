const MOVIMIENTOS_CAJA_PHYSICAL_FIELDS = Object.freeze({
    nifEmisor: "NIFEmisor",
    nifDestinatario: "NIFDestinatario",
    irpfWithholdingRate: "IRPFWithholdingRate",
    irpfWithholdingAmount: "IRPFWithholdingAmount",
});

const NON_APPLICABLE_TAX_FIELDS = Object.freeze([
    "taxBase",
    "taxAmount",
    "taxRate",
    "tipoImpositivo",
    "vatAmount",
    "irpfWithholdingRate",
    "irpfWithholdingAmount",
]);

export { MOVIMIENTOS_CAJA_PHYSICAL_FIELDS };

export function readMovementField(item, canonicalKey) {
    if (!item || typeof item !== "object") return null;
    if (item.taxValuesNotApplicable === true && NON_APPLICABLE_TAX_FIELDS.includes(canonicalKey)) {
        return null;
    }
    const value = item[canonicalKey];
    if (value !== undefined && value !== null && value !== "") return value;
    const physicalField = MOVIMIENTOS_CAJA_PHYSICAL_FIELDS[canonicalKey];
    return physicalField ? item[physicalField] ?? null : null;
}
