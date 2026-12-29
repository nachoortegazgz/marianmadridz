import test from "node:test";
import assert from "node:assert/strict";
import { readMovementField } from "../movimientosCajaFields.js";

test("MovimientosCaja reader resolves declared physical aliases", () => {
    const item = {
        NIFEmisor: "B12345674",
        NIFDestinatario: "12345678Z",
        IRPFWithholdingRate: 0.15,
        IRPFWithholdingAmount: 15,
    };
    assert.equal(readMovementField(item, "nifEmisor"), "B12345674");
    assert.equal(readMovementField(item, "nifDestinatario"), "12345678Z");
    assert.equal(readMovementField(item, "irpfWithholdingRate"), 0.15);
    assert.equal(readMovementField(item, "irpfWithholdingAmount"), 15);
});

test("MovimientosCaja reader preserves explicit non-applicable tax nulls", () => {
    const item = {
        taxValuesNotApplicable: true,
        IRPFWithholdingRate: 0.15,
        IRPFWithholdingAmount: 15,
    };
    assert.equal(readMovementField(item, "irpfWithholdingRate"), null);
    assert.equal(readMovementField(item, "irpfWithholdingAmount"), null);
});
