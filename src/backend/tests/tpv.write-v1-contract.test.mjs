import test from "node:test";
import assert from "node:assert/strict";
import { getTpvWriteV1Blockers } from "backend/tpv/tpvWriteV1Contract";

const validLine = (rate = "0.210000") => ({
    desgloseImpuestos: [{ rate, taxableAmount: "100.00", taxAmount: "21.00" }],
});
const validPayment = (medioPago = "EFECTIVO", importeAplicado = 121) => ({
    medioPago,
    importeAplicado,
});

test("accepts one tender fully covering a single-rate sale", () => {
    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [validLine(), validLine("0.21")],
        pagos: [validPayment("EFECTIVO", 242)],
        totalVenta: 242,
    }), []);
});

test("rejects multiple tax rates without inventing a representative rate", () => {
    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [validLine("0.21"), validLine("0.10")],
        pagos: [validPayment("EFECTIVO", 131)],
        totalVenta: 131,
    }), ["TPV_WRITE_V1_MULTI_VAT_UNSUPPORTED"]);
});

test("rejects tax lines without a verifiable Wix tax rate", () => {
    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [{ desgloseImpuestos: [{ taxableAmount: "100", taxAmount: "21" }] }],
        pagos: [validPayment()],
        totalVenta: 121,
    }), ["TPV_WRITE_V1_TAX_RATE_UNVERIFIABLE"]);
});

test("allows an unpaid commercial intent without confirming a payment", () => {
    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [validLine()],
        pagos: [],
        totalVenta: 121,
    }), []);
});

test("accepts card and Bizum only with external reference and operator confirmation", () => {
    for (const medioPago of ["TARJETA", "BIZUM"]) {
        assert.deepEqual(getTpvWriteV1Blockers({
            lineas: [validLine()],
            pagos: [{
                ...validPayment(medioPago),
                externalReference: medioPago + "-84721",
                externalPaymentConfirmed: true,
            }],
            totalVenta: 121,
        }), []);
    }
    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [validLine()],
        pagos: [validPayment("TARJETA")],
        totalVenta: 121,
    }), ["TPV_WRITE_V1_EXTERNAL_PAYMENT_REFERENCE_REQUIRED", "TPV_WRITE_V1_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED"]);
    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [validLine()],
        pagos: [{
            ...validPayment("BIZUM"),
            externalReference: "BIZUM-84721",
            externalPaymentConfirmed: true,
            importeCambio: 1,
        }],
        totalVenta: 121,
    }), ["TPV_WRITE_V1_EXTERNAL_PAYMENT_CHANGE_UNSUPPORTED"]);
});

test("rejects multi-tender batches while allowing sequential partial payments", () => {
    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [validLine()],
        pagos: [validPayment("EFECTIVO"), validPayment("TARJETA")],
        totalVenta: 121,
    }), ["TPV_WRITE_V1_PAYMENT_BATCH_UNSUPPORTED"]);
});



test("blocks unverified voucher, gift-card and other tenders", () => {
    for (const method of ["BONO", "TARJETA_REGALO", "OTROS"]) {
        assert.deepEqual(getTpvWriteV1Blockers({
            lineas: [validLine()],
            pagos: [validPayment(method, 121)],
            totalVenta: 121,
        }), ["TPV_WRITE_V1_PAYMENT_METHOD_UNSUPPORTED"]);
    }
});

test("requires a supported physical tender and permits partial applied amounts", () => {
    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [validLine()],
        pagos: [validPayment("WIX_PAYMENTS", 121)],
        totalVenta: 121,
    }), ["TPV_WRITE_V1_PAYMENT_METHOD_UNSUPPORTED"]);

    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [validLine()],
        pagos: [validPayment("EFECTIVO", 120)],
        totalVenta: 121,
    }), []);

    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [validLine()],
        pagos: [validPayment("EFECTIVO", 122)],
        totalVenta: 121,
    }), ["TPV_WRITE_V1_PAYMENT_TOTAL_MISMATCH"]);
});

test("cash tender may include change but the applied amount must equal the sale", () => {
    assert.deepEqual(getTpvWriteV1Blockers({
        lineas: [validLine()],
        pagos: [{ medioPago: "EFECTIVO", importe: 130, importeCambio: 9, importeAplicado: 121 }],
        totalVenta: 121,
    }), []);
});
