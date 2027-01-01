import test from "node:test";
import assert from "node:assert/strict";
import {
    buildCanonicalUnverifiedCajaProjection,
    isLegacyUnverifiedCajaActualReconciliable,
    buildCanonicalSyntheticLegacyCajaProjection,
    isSyntheticLegacyCajaActualMigratable,
} from "../tpv/tpvCajaReconciliationCore.js";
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
        openingCardAmount: 0,
        openingBizumAmount: 0,
        openingOtherAmount: 0,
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

test("only the exact unverified legacy CajaActual singleton is exposed as openable", () => {
    const base = fixture();
    const scope = {
        singletonId: "SINGLE_ITEM_ID",
        singletonKey: "CAJA_PRINCIPAL",
    };

    assert.equal(isLegacyUnverifiedCajaActualReconciliable(base, scope), true);
    assert.equal(isLegacyUnverifiedCajaActualReconciliable({ ...base, conceptOperations: [] }, scope), true);
    const { recordNature: _recordNature, ...withoutRecordNature } = base;
    for (const candidate of [
        { ...base, recordNature: "REAL" },
        { ...base, recordNature: "PRUEBA" },
        withoutRecordNature,
    ]) {
        assert.equal(isLegacyUnverifiedCajaActualReconciliable(candidate, scope), true);
    }
    for (const candidate of [
        { ...base, _id: "OTHER_ITEM" },
        { ...base, singletonKey: "OTHER_REGISTER" },
        { ...base, cashRegisterStatus: "ABIERTA" },
        { ...base, snapshotSource: "TPV_LEDGER" },
        { ...base, openingAmount: 300 },
        { ...base, sessionId: "TPV-SESSION-20261204" },
        { ...base, conceptOperations: { tpvRuntime: { sessionId: "TPV-SESSION-20261204" } } },
        { ...base, sequenceCounters: [] },
    ]) {
        assert.equal(isLegacyUnverifiedCajaActualReconciliable(candidate, scope), false);
    }
    assert.equal(isLegacyUnverifiedCajaActualReconciliable(base, {
        ...scope,
        singletonId: "WRONG_SINGLETON",
    }), false);
    assert.equal(isLegacyUnverifiedCajaActualReconciliable({
        ...base,
        cashAmount: 1,
    }, scope), false);
    assert.throws(() => buildCanonicalUnverifiedCajaProjection({
        ...base,
        openingAmount: 300,
    }, {
        traceId: "trace-nonzero-caja",
        now: new Date(),
    }), {
        message: "TPV_CASH_REGISTER_RECONCILIATION_SCOPE_MISMATCH",
    });
});

test("unverified CajaActual transitions to a canonical closed bootstrap without legacy root fields", () => {
    const now = new Date("2026-12-04T13:00:00.000Z");
    const updated = buildCanonicalUnverifiedCajaProjection(fixture(), {
        traceId: "tpv-caja-reconcile-123",
        actorId: "MEMBER:qa-operator",
        now,
    });
    const runtime = getTpvRuntimeState(updated);
    assert.equal(updated.cashRegisterStatus, "CERRADA");
    assert.equal(updated.snapshotSource, TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE);
    assert.equal(updated.openingCashAmount, 0);
    assert.equal(updated.expectedCash, 0);
    assert.equal(updated.countedCash, 0);
    assert.equal(updated.lastOperationId, "SIN_OPERACION");
    assert.equal(updated.lastOperationType, "INITIAL_STATE");
    assert.equal(updated.lastOperationPaymentMethod, "NONE");
    assert.equal(updated.lastOperationStatus, "NONE");
    assert.equal(updated.lastOperationAmount, 0);
    assert.equal(updated.lastOperationAt.getTime(), now.getTime());
    assert.equal(updated.operationDateHour.getTime(), now.getTime());
    assert.equal(updated.recordTimestamp.getTime(), now.getTime());
    assert.equal(updated._updatedDate.getTime(), now.getTime());
    assert.equal(updated.cashMovementId, null);
    assert.equal(updated.differenceReason, null);
    assert.deepEqual(updated.sequenceCounters, { invoice: 12, ticket: 8 });
    assert.equal(runtime.legacyProjection.openingCashAmount, 0);
    assert.equal(runtime.legacyProjection.openingCardAmount, 0);
    assert.equal(runtime.legacyProjection.openingBizumAmount, 0);
    assert.equal(runtime.legacyProjection.openingOtherAmount, 0);
    assert.equal(runtime.legacyProjection.cashAmount, 0);
    assert.equal(runtime.legacyProjection.cardAmount, 0);
    assert.equal(runtime.legacyProjection.bizumAmount, 0);
    assert.equal(runtime.legacyProjection.otherAmount, 0);
    assert.equal(runtime.legacyProjection.expectedCash, 0);
    assert.equal(runtime.legacyProjection.countedCash, 0);
    assert.equal(runtime.legacyProjection.difference, 0);
    assert.equal(runtime.legacyProjection.salesCount, 0);
    assert.equal(runtime.legacyProjection.reconciliationActorId, "MEMBER:qa-operator");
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
    assert.equal(Object.hasOwn(runtime.legacyProjection, "recordNature"), false);
    assert.equal(runtime.legacyProjection.ownerTokenPresent, false);
    assert.equal(runtime.legacyProjection.ownerTokenFingerprint, null);
    assertTpvCajaIntegrity(updated, { allowBootstrap: true });
});

test("CajaActual reconciliation ignores recordNature and still rejects invalid state or canonical session", () => {
    const base = fixture();
    for (const candidate of [
        { ...base, recordNature: "REAL" },
        { ...base, recordNature: "PRUEBA" },
        (() => { const { recordNature, ...withoutRecordNature } = base; return withoutRecordNature; })(),
    ]) {
        assert.doesNotThrow(() => buildCanonicalUnverifiedCajaProjection(candidate, {
            traceId: "trace-123",
            now: new Date(),
        }));
    }
    assert.throws(() => buildCanonicalUnverifiedCajaProjection({
        ...base,
        sessionId: "TPV-SESSION-20261204",
    }, { traceId: "trace-123", now: new Date() }), {
        message: "TPV_CASH_REGISTER_CANONICAL_SESSION_EXISTS",
    });
});

test("legacy CajaActual CMS placeholders are cleared into the same canonical bootstrap shape", () => {
    const createdDate = new Date("2026-12-04T00:10:34.654Z");
    const legacy = {
        ...fixture(),
        _owner: "site-owner",
        _createdDate: createdDate,
        conceptOperations: [],
        openedAt: new Date("2026-12-04T00:11:34.665Z"),
        closedAt: new Date("2026-12-04T00:11:34.665Z"),
        openedBy: "SISTEMA",
        closedBy: "SISTEMA",
        cierreZReference: "PENDIENTE",
        ticketNumber: "NONE",
        ticketXControlReference: "PRUEBA-20261204-000001-TICKETXCONTROLREFERENCE",
        verifactuReference: "PENDIENTE",
        orderId: "PRUEBA-20261204-000001-ORDERID",
        paymentId: "PRUEBA-20261204-000001-PAYMENTID",
        transactionId: "PRUEBA-20261204-000001-TRANSACTIONID",
        paymentReference: "PRUEBA-20261204-000001-PAYMENTREFERENCE",
        customerName: "SIN_CLIENTE",
        customerTaxId: "NONE",
        customerAddress: "NONE",
        paymentStatus: "NOT_APPLICABLE",
        paymentMethod: "NONE",
        paymentBreakdown: { cash: 0, card: 0 },
        posIntegrationStatus: "NOT_CONFIGURED",
        ticketSyncStatus: "NOT_APPLICABLE",
        lineItems: [],
        conceptQuantities: [],
    };
    const updated = buildCanonicalUnverifiedCajaProjection(legacy, {
        traceId: "tpv-caja-live-shape-416",
        now: new Date("2026-12-04T18:00:00.000Z"),
    });

    assert.equal(updated._id, legacy._id);
    assert.equal(updated._owner, legacy._owner);
    assert.equal(updated._createdDate, createdDate);
    assert.equal(updated.openedAt, null);
    assert.equal(updated.closedAt, null);
    assert.equal(updated.openedBy, null);
    assert.equal(updated.closedBy, null);
    assert.equal(updated.cierreZReference, null);
    assert.equal(updated.ticketNumber, null);
    assert.equal(updated.ticketXControlReference, null);
    assert.equal(updated.verifactuReference, null);
    assert.equal(updated.orderId, null);
    assert.equal(updated.paymentId, null);
    assert.equal(updated.transactionId, null);
    assert.equal(updated.paymentReference, null);
    assert.equal(updated.customerName, null);
    assert.equal(updated.customerTaxId, null);
    assert.equal(updated.customerAddress, null);
    assert.equal(updated.paymentStatus, "NOT_APPLICABLE");
    assert.equal(updated.paymentMethod, null);
    assert.deepEqual(updated.paymentBreakdown, {});
    assert.equal(updated.posIntegrationStatus, "NO_ENVIADO");
    assert.equal(updated.ticketSyncStatus, "NO_ENVIADO");
    assert.deepEqual(updated.lineItems, {});
    assert.deepEqual(updated.conceptQuantities, {});
    assert.equal(updated.ticketSequence, 0);
    assert.deepEqual(updated.sequenceCounters, legacy.sequenceCounters);
    assert.deepEqual(updated.conceptOperations.tpvRuntime.legacyProjection.openedAt, legacy.openedAt);
    assert.deepEqual(updated.conceptOperations.tpvRuntime.legacyProjection.closedAt, legacy.closedAt);
    assert.equal(updated.conceptOperations.tpvRuntime.legacyProjection.ticketMarkersPresent, true);
    assertTpvCajaIntegrity(updated, { allowBootstrap: true });
});


test("synthetic QA opening fund migrates only under the explicit 300 EUR predicate and preserves the full source snapshot", () => {
    const legacy = {
        ...fixture(),
        recordNature: "PRUEBA",
        openingCashAmount: 300,
        cashAmount: 300,
        expectedCash: 300,
        openedAt: new Date("2026-12-01T10:00:00.000Z"),
        closedAt: new Date("2026-12-01T10:00:00.000Z"),
        openedBy: "SISTEMA",
        closedBy: "SISTEMA",
    };
    const scope = {
        singletonId: legacy._id,
        singletonKey: legacy.singletonKey,
        expectedOpeningCash: 300,
    };
    assert.equal(isSyntheticLegacyCajaActualMigratable(legacy, scope), true);
    assert.equal(isSyntheticLegacyCajaActualMigratable(legacy, { ...scope, expectedOpeningCash: 500 }), false);
    assert.equal(isSyntheticLegacyCajaActualMigratable({ ...legacy, salesCount: 1 }, scope), false);
    assert.equal(isSyntheticLegacyCajaActualMigratable({ ...legacy, recordNature: "REAL" }, scope), false);

    const migrated = buildCanonicalSyntheticLegacyCajaProjection(legacy, {
        traceId: "trace-synthetic-caja",
        actorId: "WIX_USER:admin",
        expectedOpeningCash: 300,
        now: new Date("2026-12-08T10:00:00.000Z"),
    });
    const runtime = getTpvRuntimeState(migrated);
    assert.equal(migrated.cashRegisterStatus, "CERRADA");
    assert.equal(migrated.openingCashAmount, 0);
    assert.equal(migrated.cashAmount, 0);
    assert.equal(migrated.expectedCash, 0);
    assert.equal(runtime.legacyProjection.migrationType, "SYNTHETIC_QA_OPENING_FUND");
    assert.equal(runtime.legacyProjection.legacySource.openingCashAmount, 300);
    assert.equal(runtime.legacyProjection.legacySource.cashAmount, 300);
    assert.equal(runtime.legacyProjection.legacySource.expectedCash, 300);
    assert.equal(new Date(runtime.legacyProjection.legacySource.openedAt).getTime(), legacy.openedAt.getTime());
    assertTpvCajaIntegrity(migrated, { allowBootstrap: true });
});


test("legacy CajaActual reconciliation rejects malformed numeric zero markers", () => {
    const base = fixture();
    assert.equal(isLegacyUnverifiedCajaActualReconciliable(base, {
        singletonId: "SINGLE_ITEM_ID",
        singletonKey: "CAJA_PRINCIPAL",
    }), true);
    assert.equal(isLegacyUnverifiedCajaActualReconciliable({
        ...base,
        openingCashAmount: "0x0",
    }, {
        singletonId: "SINGLE_ITEM_ID",
        singletonKey: "CAJA_PRINCIPAL",
    }), false);
});
