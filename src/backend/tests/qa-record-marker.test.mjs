import test from "node:test";
import assert from "node:assert/strict";
import { withPruebaPrefix } from "../qaRecordMarker.js";

test("QA labels use PRUEBA before the UTC 2027 cutoff and preserve production absence", () => {
    assert.equal(
        withPruebaPrefix("Corte y peinado", new Date("2026-12-31T23:59:59.999Z")),
        "PRUEBA-Corte y peinado"
    );
    assert.equal(
        withPruebaPrefix("", new Date("2026-12-31T23:59:59.999Z"), "RESERVA"),
        "PRUEBA-RESERVA"
    );
    assert.equal(
        withPruebaPrefix("", new Date("2027-01-01T00:00:00.000Z"), "RESERVA"),
        ""
    );
    assert.equal(
        withPruebaPrefix("PRUEBA-Corte y peinado", new Date("2027-01-01T00:00:00.000Z")),
        "Corte y peinado"
    );
    assert.throws(
        () => withPruebaPrefix("Reserva", "fecha-invalida"),
        /QA_RECORD_TIMESTAMP_INVALID/
    );
});
