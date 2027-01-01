import test from "node:test";
import assert from "node:assert/strict";

import { updateCajaActualFromMovement } from "backend/cajas.web";
import { BUSINESS_COLLECTIONS, SINGLETONS } from "backend/internalConfig";
import { wixDataMock } from "./loader.mjs";

test.beforeEach(() => wixDataMock._reset());

test("CajaActual serializes concurrent legacy movement projections without lost updates", async () => {
    const openedAt = new Date("2026-12-01T09:00:00.000Z");
    wixDataMock._seed(BUSINESS_COLLECTIONS.CAJA_ACTUAL, [{
        _id: "CAJA_ACTUAL_CONCURRENT_TEST",
        singletonKey: SINGLETONS.CAJA_PRINCIPAL,
        cashRegisterStatus: "ABIERTA",
        openedAt,
        closedAt: null,
        cashAmount: 0,
        cardAmount: 0,
        bizumAmount: 0,
        otherAmount: 0,
        netAmount: 0,
        expectedCash: 0,
        salesCount: 0,
        sequenceCounters: { appliedMovementIds: [] },
    }]);

    const movement = (id, amount, minute) => ({
        _id: id,
        recordSource: "EVENT_LOG",
        channelType: "PRESENCIAL",
        paymentMethod: "EFECTIVO",
        movementType: "VENTA",
        accountingAmount: amount,
        recordTimestamp: new Date(`2026-12-01T09:${String(minute).padStart(2, "0")}:00.000Z`),
        traceId: `trace-${id}`,
    });

    const results = await Promise.all([
        updateCajaActualFromMovement(movement("PRUEBA-CAJA-CONCURRENT-01", 10, 1), "trace-concurrent-01"),
        updateCajaActualFromMovement(movement("PRUEBA-CAJA-CONCURRENT-02", 15, 2), "trace-concurrent-02"),
    ]);

    assert.deepEqual(results.map((result) => result.status), ["SUCCESS", "SUCCESS"]);
    const rows = wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL) || [];
    assert.equal(rows.length, 1, "CajaActual must remain a singleton");
    const caja = rows[0];
    assert.equal(caja.cashAmount, 25, "both concurrent movements must be applied");
    assert.equal(caja.netAmount, 25, "cash projection must not lose an update");
    assert.equal(caja.expectedCash, 25);
    assert.equal(caja.salesCount, 2);
    assert.deepEqual(
        [...caja.sequenceCounters.appliedMovementIds].sort(),
        ["PRUEBA-CAJA-CONCURRENT-01", "PRUEBA-CAJA-CONCURRENT-02"],
    );
});
