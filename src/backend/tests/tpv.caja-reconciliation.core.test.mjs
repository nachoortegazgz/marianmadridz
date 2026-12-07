import test from "node:test";
import assert from "node:assert/strict";
import { buildCanonicalUnverifiedCajaProjection, isLegacyUnverifiedCajaActualReconciliable } from "../tpv/tpvCajaReconciliationCore.js";
import { assertTpvCajaIntegrity, getTpvRuntimeState } from "../tpv/tpvUtils.js";
import { TPV_RUNTIME_POLICY, BUSINESS_COLLECTIONS, OPERATIONAL_COLLECTIONS, SINGLETONS, CONTROL_TYPE } from "../internalConfig.js";
import { reconcileUnverifiedCajaActual } from "../tpv/tpvRepository.js";
import { wixDataMock } from "./loader.mjs";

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
    assert.equal(updated.lastOperationId, null);
    assert.equal(updated.lastOperationType, null);
    assert.equal(updated.lastOperationStatus, null);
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


test.beforeEach(() => {
    wixDataMock._reset();
});

function controlRows() {
    return wixDataMock._store.get(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
}

function auditRows() {
    return controlRows().filter((row) => row.controlType === CONTROL_TYPE.TPV_AUDIT_EVENT);
}

function releasedFiscalLock() {
    return controlRows().find((row) =>
        row.controlType === CONTROL_TYPE.SLOT_LOCK &&
        row.dedupeKey === "FISCAL_LEDGER_HASH_SEQUENCE"
    );
}

test("repository writer reconciles the exact legacy singleton, confirms read-back and appends one stable audit", async () => {
    const legacy = fixture();
    wixDataMock._seed(BUSINESS_COLLECTIONS.CAJA_ACTUAL, [legacy]);

    const first = await reconcileUnverifiedCajaActual("trace-416-repository-writer-001", {
        actorId: "MEMBER:qa-reconciliation-operator",
    });

    assert.equal(first.created, true);
    assert.equal(first.replayed, false);
    assert.equal(first.auditPersisted, true);
    assert.ok(first.auditId);
    assert.equal(first.snapshot.projectionStatus, "CANONICAL_BOOTSTRAP");
    assert.equal(first.snapshot.cashRegisterStatus, "CERRADA");
    assert.equal(first.snapshot.canStartSession, true);

    const saved = wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL)[0];
    assert.equal(saved._id, SINGLETONS.CAJA_ACTUAL_ITEM_ID);
    assert.equal(saved.singletonKey, SINGLETONS.CAJA_PRINCIPAL);
    assert.equal(saved.cashRegisterStatus, "CERRADA");
    assert.equal(saved.snapshotSource, TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE);
    assert.equal(saved.conceptOperations.tpvRuntime.legacyProjection.reconciliationActorId, "MEMBER:qa-reconciliation-operator");
    assert.equal(Object.hasOwn(saved, "recordNature"), false);
    assert.equal(Object.hasOwn(saved, "sessionId"), false);

    assert.equal(auditRows().length, 1);
    const audit = auditRows()[0];
    assert.equal(audit._id, first.auditId);
    assert.equal(audit.operationDescription, "CAJA_LEGACY_PROJECTION_RECONCILED");
    assert.equal(audit.payload.action, "CAJA_LEGACY_PROJECTION_RECONCILED");
    assert.equal(audit.payload.actorId, "MEMBER:qa-reconciliation-operator");
    assert.equal(audit.payload.entityType, "CAJA_ACTUAL");
    assert.equal(audit.payload.entityId, SINGLETONS.CAJA_ACTUAL_ITEM_ID);
    assert.equal(audit.payload.source, "TPV_WEB_METHOD");
    assert.equal(audit.payload.legacySnapshot.cashRegisterStatus, "OPEN");
    assert.equal(audit.payload.destination.cashRegisterStatus, "CERRADA");
    assert.deepEqual(audit.payload.ledgerPrecondition, {
        unmarkedMovements: 0,
        unmarkedTransactions: 0,
    });
    assert.equal((wixDataMock._store.get(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
    assert.equal((wixDataMock._store.get(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV) || []).length, 0);
    assert.equal(releasedFiscalLock()?.payload?.lockStatus, "RELEASED");

    const replay = await reconcileUnverifiedCajaActual("trace-416-repository-writer-replay", {
        actorId: "MEMBER:different-operator-must-not-replace-original",
    });

    assert.equal(replay.created, false);
    assert.equal(replay.replayed, true);
    assert.equal(replay.auditPersisted, true);
    assert.equal(replay.auditId, first.auditId);
    assert.equal(auditRows().length, 1);
    assert.equal(auditRows()[0].payload.actorId, "MEMBER:qa-reconciliation-operator");
    assert.equal(releasedFiscalLock()?.payload?.lockStatus, "RELEASED");
});

test("repository writer refuses an unmarked movement or transaction ledger and releases its lock", async () => {
    const ledgerCollections = [
        BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
        BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
    ];

    for (const collection of ledgerCollections) {
        wixDataMock._reset();
        const legacy = fixture();
        wixDataMock._seed(BUSINESS_COLLECTIONS.CAJA_ACTUAL, [legacy]);
        wixDataMock._seed(collection, [{
            _id: "legacy-unmarked-ledger-row",
            operationDescription: "legacy row without a QA marker",
            amount: 1,
        }]);

        await assert.rejects(
            () => reconcileUnverifiedCajaActual("trace-416-ledger-gate-" + collection, {
                actorId: "MEMBER:qa-reconciliation-operator",
            }),
            (error) => error?.message === "TPV_CASH_REGISTER_RECONCILIATION_LEDGER_NOT_EMPTY"
        );

        assert.deepEqual(wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL)[0], legacy);
        assert.equal(auditRows().length, 0);
        assert.equal(releasedFiscalLock()?.payload?.lockStatus, "RELEASED");
    }
});
