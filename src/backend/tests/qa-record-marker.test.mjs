import test from "node:test";
import assert from "node:assert/strict";
import { getPruebaMarker, hasPruebaMarker, isPruebaRecordMarker, isQaMarker, withPruebaPrefix } from "../qaRecordMarker.js";
import { createQaRecordMarker, ensureQaRecordMarker } from "../../../scripts/qaRecordMarker.js";

const marker = "PRUEBA-20261204-00A1B2C";
const qaMarker = "QA-20261204-00A1B2C";

test("PRUEBA and QA canonical markers are the only synthetic-record classifiers", () => {
    assert.equal(getPruebaMarker(marker), marker);
    assert.equal(getPruebaMarker(qaMarker), qaMarker);
    assert.equal(isQaMarker(qaMarker), true);
    assert.equal(isQaMarker(marker), true);
    assert.equal(isPruebaRecordMarker(marker), true);
    assert.equal(isPruebaRecordMarker(qaMarker), false);
    assert.equal(getPruebaMarker("PRUEBA-20261204-00A1B2"), "");
    assert.equal(getPruebaMarker("QA-20261204-00A1B2"), "");
    assert.equal(getPruebaMarker("PRUEBA-20261204-00A1B2C-extra"), marker);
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
    assert.equal(withPruebaPrefix(qaMarker + " Corte y peinado", qaMarker), qaMarker + " Corte y peinado");
});

test("blank concepts use the supplied fallback only when a marker is supplied", () => {
    assert.equal(withPruebaPrefix("", qaMarker, "RESERVA"), qaMarker + " RESERVA");
    assert.equal(withPruebaPrefix("", "", "RESERVA"), "RESERVA");
});

test("invalid or conflicting markers fail with stable errors", () => {
    assert.equal(withPruebaPrefix("Reserva", marker), marker + " Reserva");
    assert.throws(() => withPruebaPrefix("Reserva", "PRUEBA-20261204-BAD"), /QA_RECORD_MARKER_INVALID/);
    assert.throws(() => withPruebaPrefix("Reserva", "QA-20261204-BAD"), /QA_RECORD_MARKER_INVALID/);
    assert.throws(() => withPruebaPrefix("QA-20261203-00A1B2C Reserva", qaMarker), /QA_RECORD_MARKER_CONFLICT/);
});

test("new PRUEBA markers are deterministic per operation and never classify by date", () => {
    const operation = {
        idempotencyKey: "TPV-TEST-SALE-0001",
        sessionId: "TPV-SESSION-2026-12-18",
    };
    const marker = createQaRecordMarker(operation);
    assert.match(marker, /^PRUEBA-20261218-[A-Z0-9]{7}$/);
    assert.equal(createQaRecordMarker(operation), marker);
    assert.notEqual(createQaRecordMarker({ ...operation, idempotencyKey: "TPV-TEST-SALE-0002" }), marker);
    assert.equal(ensureQaRecordMarker(marker, operation), marker);
    assert.equal(isQaMarker(marker), true);
    assert.equal(hasPruebaMarker({ recordMarker: marker }), true);
    assert.equal(hasPruebaMarker({ lineas: [{ concepto: marker + " venta" }] }), true);
    assert.equal(hasPruebaMarker({ payload: { recordMarker: marker } }), true);
    assert.equal(ensureQaRecordMarker("PRUEBA-20261218-00A1B2C", operation), "PRUEBA-20261218-00A1B2C");
    assert.equal(ensureQaRecordMarker("QA-20261218-00A1B2C", operation), "QA-20261218-00A1B2C");
    assert.throws(() => createQaRecordMarker({ sessionId: operation.sessionId }), /QA_RECORD_MARKER_IDEMPOTENCY_KEY_REQUIRED/);
});

test("PRUEBA marker fallback date uses the site's Europe/Madrid calendar day", () => {
    const marker = createQaRecordMarker({
        idempotencyKey: "TPV-TEST-TIMEZONE-0001",
        occurredAt: "2026-12-18T23:30:00.000Z",
    });
    assert.match(marker, /^PRUEBA-20261219-[A-Z0-9]{7}$/);
});
