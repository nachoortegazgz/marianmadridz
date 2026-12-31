import test from "node:test";
import assert from "node:assert/strict";
import { getPruebaMarker, hasPruebaMarker } from "../legacySyntheticClassification.js";

const marker = "PRUEBA-20261204-00A1B2C";
const legacyMarker = "QA-20261204-00A1B2C";

test("legacy PRUEBA and QA markers remain readable for historical classification", () => {
    assert.equal(getPruebaMarker(marker), marker);
    assert.equal(getPruebaMarker(legacyMarker), legacyMarker);
    assert.equal(getPruebaMarker("PRUEBA-20261204-00A1B2"), "");
    assert.equal(getPruebaMarker("QA-20261204-00A1B2"), "");
    assert.equal(getPruebaMarker(marker + " Corte y peinado"), marker);
    assert.equal(getPruebaMarker(legacyMarker + "-REF-01"), legacyMarker);
});

test("legacy classification scans known business fields and nested payloads without writing or generating markers", () => {
    assert.equal(hasPruebaMarker({ concept: marker + " Corte y peinado" }), true);
    assert.equal(hasPruebaMarker({ appointmentNote: legacyMarker + " Reserva" }), true);
    assert.equal(hasPruebaMarker({ referenceCode: legacyMarker + "-REF-01" }), true);
    assert.equal(hasPruebaMarker({ paymentReference: marker + "-PAY-01" }), true);
    assert.equal(hasPruebaMarker({ payload: { recordMarker: marker } }), true);
    assert.equal(hasPruebaMarker({ lineas: [{ concepto: marker + " venta" }] }), true);
    assert.equal(hasPruebaMarker({ operationDescription: "Venta real" }), false);
    assert.equal(hasPruebaMarker({ operationDescription: "Venta real", environment: "TEST" }), false);
});

test("legacy classifier bounds recursion depth and tolerates unsupported values", () => {
    let nested = { concept: marker };
    for (let i = 0; i < 20; i++) nested = { payload: nested };
    assert.equal(hasPruebaMarker(nested), false);
    assert.equal(hasPruebaMarker(null), false);
    assert.equal(hasPruebaMarker([]), false);
    assert.equal(hasPruebaMarker(""), false);
});
