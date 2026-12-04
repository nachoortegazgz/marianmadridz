import test from "node:test";
import assert from "node:assert/strict";
import { buildCanonicalPruebaCajaProjection } from "../tpv/tpvCajaReconciliationCore.js";
import { assertTpvCajaIntegrity, getTpvRuntimeState } from "../tpv/tpvUtils.js";
import { TPV_RUNTIME_POLICY } from "../internalConfig.js";

function fixture() {
    return {
        _id: "SINGLE_ITEM_ID",
        singletonKey: "CAJA_PRINCIPAL",
        recordNature: "PRUEBA",
        cashRegisterStatus: "OPEN",
        snapshotSource: "ONLINE",
        sessionId: null,
        openingCashAmount: 0,
        expectedCash: 0,
        countedCash: 0,
        cashAmount: 0,
        cardAmount: 0,
        bizumAmount: 0,
        otherAmount: 0,
        difference: 0,
        salesCount: 0,
        differenceReason: "SIN_DIFERENCIA",
        cashMovementId: "SIN_MOVIMIENTOS",
        lastMovementAt: new Date("2026-12-01T10:00:00.000Z"),
        lastOperationId: "SIN_OPERACION",
        lastOperationType: "INITIAL_STATE",
        lastOperationAmount: 0,
        lastOperationPaymentMethod: "NONE",
        lastOperationAt: new Date("2026-12-01T10:00:00.000Z"),
        lastOperationStatus: "NONE",
        sequenceCounters: { invoice: 12, ticket: 8 },
        snapshotUpdatedAt: [],
        traceId: "INITIAL_STATE",
        conceptOperations: {},
    };
}

test("unverified PRUEBA CajaActual transitions to a canonical closed bootstrap without legacy root fields", () => {
    const now = new Date("2026-12-04T13:00:00.000Z");
    const updated = buildCanonicalPruebaCajaProjection(fixture(), {
        traceId: "tpv-caja-reconcile-123",
        now,
    });
    const runtime = getTpvRuntimeState(updated);
    assert.equal(updated.cashRegisterStatus, "CERRADA");
    assert.equal(updated.snapshotSource, TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE);
    assert.equal(updated.openingCashAmount, 0);
    assert.equal(updated.expectedCash, 0);
    assert.equal(updated.countedCash, 0);
    assert.equal(updated.lastOperationId, null);
    assert.equal(updated.lastOperationType, null);
    assert.equal(updated.lastOperationStatus, null);
    assert.equal(updated.cashMovementId, null);
    assert.equal(updated.differenceReason, null);
    assert.deepEqual(updated.sequenceCounters, { invoice: 12, ticket: 8 });
    assert.equal(updated.canStartSession, undefined);
    assert.equal(updated.projectionStatus, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(updated, "recordNature"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(updated, "ownerToken"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(updated, "sessionId"), false);
    assert.equal(runtime.sourceType, TPV_RUNTIME_POLICY.SOURCE_TYPE);
    assert.equal(runtime.siteId, TPV_RUNTIME_POLICY.SITE_ID);
    assert.equal(runtime.ledgerVersion, TPV_RUNTIME_POLICY.LEDGER_VERSION);
    assert.equal(runtime.schemaVersion, TPV_RUNTIME_POLICY.SCHEMA_VERSION);
    assert.equal(runtime.sessionId, null);
    assert.equal(runtime.legacyProjection.recordNature, "PRUEBA");
    assert.equal(runtime.legacyProjection.ownerTokenPresent, false);
    assert.equal(runtime.legacyProjection.ownerTokenFingerprint, null);
    assertTpvCajaIntegrity(updated, { allowBootstrap: true });
});

test("CajaActual reconciliation rejects a different record nature, state or canonical session", () => {
    const base = fixture();
    assert.throws(() => buildCanonicalPruebaCajaProjection({
        ...base,
        recordNature: "REAL",
    }, { traceId: "trace-123", now: new Date() }), {
        message: "TPV_CASH_REGISTER_RECONCILIATION_SCOPE_MISMATCH",
    });
    assert.throws(() => buildCanonicalPruebaCajaProjection({
        ...base,
        sessionId: "TPV-SESSION-20261204",
    }, { traceId: "trace-123", now: new Date() }), {
        message: "TPV_CASH_REGISTER_CANONICAL_SESSION_EXISTS",
    });
});
