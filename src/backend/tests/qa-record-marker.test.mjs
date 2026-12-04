import test from "node:test";
import assert from "node:assert/strict";
import { getPruebaMarker, hasPruebaMarker, isPruebaMarker, withPruebaPrefix } from "../qaRecordMarker.js";

const marker = "PRUEBA-20261204-00A1B2C";

test("the canonical marker is the only synthetic-record classifier", () => {
    assert.equal(isPruebaMarker(marker), true);
    assert.equal(isPruebaMarker("PRUEBA-20261204-00A1B2"), false);
    assert.equal(isPruebaMarker("PRUEBA-20261204-00A1B2C-extra"), false);
    assert.equal(getPruebaMarker(marker + " Corte y peinado"), marker);
    assert.equal(hasPruebaMarker({ concept: marker + " Corte y peinado" }), true);
    assert.equal(hasPruebaMarker({ appointmentNote: marker + " Reserva" }), true);
    assert.equal(hasPruebaMarker({ operationDescription: "Venta real" }), false);
});

test("marker application depends on explicit input data, never on a timestamp", () => {
    assert.equal(withPruebaPrefix("Corte y peinado", marker), marker + " Corte y peinado");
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
    assert.throws(() => withPruebaPrefix("PRUEBA-20261203-00A1B2C Reserva", marker), /QA_RECORD_MARKER_CONFLICT/);
});
