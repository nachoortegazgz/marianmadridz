import test from "node:test";
import assert from "node:assert/strict";
import { getPruebaMarker, hasPruebaMarker, isPruebaMarker, withPruebaPrefix } from "../qaRecordMarker.js";

const marker = "PRUEBA-20261204-00A1B2C";
const qaMarker = "QA-20261204-00A1B2C";

test("PRUEBA and QA canonical markers are the only synthetic-record classifiers", () => {
    assert.equal(isPruebaMarker(marker), true);
    assert.equal(isPruebaMarker(qaMarker), true);
    assert.equal(isPruebaMarker("PRUEBA-20261204-00A1B2"), false);
    assert.equal(isPruebaMarker("QA-20261204-00A1B2"), false);
    assert.equal(isPruebaMarker("PRUEBA-20261204-00A1B2C-extra"), false);
    assert.equal(getPruebaMarker(marker + " Corte y peinado"), marker);
    assert.equal(getPruebaMarker(qaMarker + " Corte y peinado"), qaMarker);
    assert.equal(hasPruebaMarker({ concept: marker + " Corte y peinado" }), true);
    assert.equal(hasPruebaMarker({ appointmentNote: qaMarker + " Reserva" }), true);
    assert.equal(hasPruebaMarker({ referenceCode: qaMarker + "-REF-01" }), true);
    assert.equal(hasPruebaMarker({ paymentReference: marker + "-PAY-01" }), true);
    assert.equal(hasPruebaMarker({ operationDescription: "Venta real" }), false);
});

test("marker application depends on explicit input data, never on a timestamp", () => {
    assert.equal(withPruebaPrefix("Corte y peinado", marker), marker + " Corte y peinado");
    assert.equal(withPruebaPrefix("Corte y peinado", qaMarker), qaMarker + " Corte y peinado");
    assert.equal(withPruebaPrefix("Corte y peinado", ""), "Corte y peinado");
    assert.equal(withPruebaPrefix("Corte y peinado", undefined), "Corte y peinado");
    assert.equal(withPruebaPrefix(marker + " Corte y peinado", marker), marker + " Corte y peinado");
});

test("blank concepts use the supplied fallback only when a marker is supplied", () => {
    assert.equal(withPruebaPrefix("", marker, "RESERVA"), marker + " RESERVA");
    assert.equal(withPruebaPrefix("", "", "RESERVA"), "RESERVA");
});

test("invalid or conflicting markers fail with stable errors", () => {
    assert.throws(() => withPruebaPrefix("Reserva", "PRUEBA-20261204-BAD"), /QA_RECORD_MARKER_INVALID/);
    assert.throws(() => withPruebaPrefix("Reserva", "QA-20261204-BAD"), /QA_RECORD_MARKER_INVALID/);
    assert.throws(() => withPruebaPrefix("PRUEBA-20261203-00A1B2C Reserva", marker), /QA_RECORD_MARKER_CONFLICT/);
});
