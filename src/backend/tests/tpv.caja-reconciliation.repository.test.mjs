import test from "node:test";
import assert from "node:assert/strict";
import { wixDataMock } from "./loader.mjs";
import {
    reconcileUnverifiedCajaActual,
    initializeTpvCaja,
    readTpvCajaSnapshot,
    migrateSyntheticLegacyCajaActual,
    appendQaSyntheticCompensationDisposition,
} from "../tpv/tpvRepository.js";
import {
    BUSINESS_COLLECTIONS,
    CONTROL_TYPE,
    FISCAL_LEDGER_LOCK_CONFIG,
    SINGLETONS,
} from "../internalConfig.js";
import { getTpvRuntimeState } from "../tpv/tpvUtils.js";

function legacyCajaFixture() {
    const sourceDate = new Date("2026-12-07T10:15:00.000Z");
    return {
        _id: SINGLETONS.CAJA_ACTUAL_ITEM_ID,
        singletonKey: SINGLETONS.CAJA_PRINCIPAL,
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
        lastMovementAt: sourceDate,
        lastOperationId: "SIN_OPERACION",
        lastOperationType: "INITIAL_STATE",
        lastOperationAmount: 0,
        lastOperationPaymentMethod: "NONE",
        lastOperationAt: sourceDate,
        lastOperationStatus: "NONE",
        sequenceCounters: { invoice: 12, ticket: 8 },
        snapshotUpdatedAt: [],
        traceId: "INITIAL_STATE",
        conceptOperations: {},
        _createdDate: new Date("2026-12-01T10:00:00.000Z"),
        _updatedDate: sourceDate,
    };
}

function seedEmptyLedgers() {
    wixDataMock._reset();
    wixDataMock._seed(BUSINESS_COLLECTIONS.CAJA_ACTUAL, [legacyCajaFixture()]);
    wixDataMock._seed(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO, []);
    wixDataMock._seed(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, []);
    wixDataMock._seed(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, []);
}

test("missing CajaActual bootstraps a canonical singleton without a legacy reconciliation audit", async () => {
    wixDataMock._reset();
    wixDataMock._seed(BUSINESS_COLLECTIONS.CAJA_ACTUAL, []);
    wixDataMock._seed(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO, []);
    wixDataMock._seed(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, []);
    wixDataMock._seed(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, []);

    const initialized = await initializeTpvCaja("trace-empty-caja-bootstrap");
    assert.equal(initialized.created, true);
    assert.equal(initialized.item.cashRegisterStatus, "CERRADA");

    const snapshot = await readTpvCajaSnapshot();
    assert.equal(snapshot.projectionStatus, "CANONICAL_BOOTSTRAP");
    assert.equal(snapshot.cashRegisterStatus, "CERRADA");
    assert.equal(snapshot.canStartSession, true);
    assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA).length, 0);
    assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV).length, 0);
    assert.equal(
        wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO)
            .some((row) => row.controlType === CONTROL_TYPE.TPV_AUDIT_EVENT &&
                row.payload?.action === "CAJA_LEGACY_PROJECTION_RECONCILED"),
        false
    );
});

test("concurrent CajaActual bootstrap calls serialize to one closed singleton", async () => {
    wixDataMock._reset();
    wixDataMock._seed(BUSINESS_COLLECTIONS.CAJA_ACTUAL, []);
    wixDataMock._seed(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO, []);
    wixDataMock._seed(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, []);
    wixDataMock._seed(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, []);

    const results = await Promise.all([
        initializeTpvCaja("trace-concurrent-bootstrap-a"),
        initializeTpvCaja("trace-concurrent-bootstrap-b"),
    ]);

    const rows = wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL) || [];
    assert.equal(rows.length, 1);
    assert.equal(rows[0]._id, SINGLETONS.CAJA_ACTUAL_ITEM_ID);
    assert.equal(rows[0].singletonKey, SINGLETONS.CAJA_PRINCIPAL);
    assert.equal(rows[0].cashRegisterStatus, "CERRADA");
    assert.deepEqual(results.map((result) => result.created).sort(), [false, true]);
    assert.equal(
        wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO)
            .filter((row) => row._id === FISCAL_LEDGER_LOCK_CONFIG.ID).length,
        1
    );
    assert.equal(
        wixDataMock._store.get(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA).length,
        0
    );
    assert.equal(
        wixDataMock._store.get(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV).length,
        0
    );
});

test("TPV-416 repository writer persists closed CajaActual bootstrap and operator-attributed audit, then replays idempotently", async () => {
    seedEmptyLedgers();

    const first = await reconcileUnverifiedCajaActual("trace-tpv-416-first", {
        actorId: "MEMBER:qa-operator",
    });

    assert.equal(first.created, true);
    assert.equal(first.replayed, false);
    assert.equal(first.auditPersisted, true);
    assert.ok(first.auditId);
    assert.equal(first.snapshot.projectionStatus, "CANONICAL_BOOTSTRAP");
    assert.equal(first.snapshot.cashRegisterStatus, "CERRADA");
    assert.equal(first.snapshot.sessionId, null);
    assert.equal(first.snapshot.canStartSession, true);

    const caja = wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL)[0];
    const runtime = getTpvRuntimeState(caja);
    assert.equal(caja.cashRegisterStatus, "CERRADA");
    assert.equal(runtime.sessionId, null);
    assert.equal(runtime.legacyProjection.cashRegisterStatus, "OPEN");
    assert.equal(runtime.legacyProjection.snapshotSource, "ONLINE");
    assert.equal(runtime.legacyProjection.reconciliationActorId, "MEMBER:qa-operator");

    const controlRows = wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO);
    const audits = controlRows.filter((row) =>
        row.controlType === CONTROL_TYPE.TPV_AUDIT_EVENT &&
        row.payload?.action === "CAJA_LEGACY_PROJECTION_RECONCILED"
    );
    assert.equal(audits.length, 1);
    assert.equal(audits[0]._id, first.auditId);
    assert.equal(audits[0].payload.actorId, "MEMBER:qa-operator");
    assert.equal(audits[0].payload.source, "TPV_WEB_METHOD");
    assert.equal(audits[0].payload.traceId, "trace-tpv-416-first");
    assert.equal(audits[0].payload.legacySource.cashRegisterStatus, "OPEN");
    assert.equal(audits[0].payload.legacySource.snapshotSource, "ONLINE");
    assert.equal(audits[0].payload.destination.cashRegisterStatus, "CERRADA");
    assert.equal(audits[0].payload.destination.projectionStatus, "CANONICAL_BOOTSTRAP");
    assert.deepEqual(audits[0].payload.ledgerPrecondition, {
        unmarkedMovements: 0,
        unmarkedTransactions: 0,
    });
    assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA).length, 0);
    assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV).length, 0);

    const lock = controlRows.find((row) => row._id === FISCAL_LEDGER_LOCK_CONFIG.ID);
    assert.equal(lock.payload.lockStatus, "RELEASED");

    const replay = await reconcileUnverifiedCajaActual("trace-tpv-416-replay", {
        actorId: "MEMBER:qa-operator",
    });
    assert.equal(replay.created, false);
    assert.equal(replay.replayed, true);
    assert.equal(replay.auditPersisted, true);
    assert.equal(replay.auditId, first.auditId);
    assert.equal(
        wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO)
            .filter((row) => row.controlType === CONTROL_TYPE.TPV_AUDIT_EVENT &&
                row.payload?.action === "CAJA_LEGACY_PROJECTION_RECONCILED").length,
        1
    );
    assert.equal(
        wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO)
            .find((row) => row._id === FISCAL_LEDGER_LOCK_CONFIG.ID).payload.lockStatus,
        "RELEASED"
    );
});

test("CajaActual reconciliation compare-and-set rejects a concurrent legacy snapshot change", async () => {
    seedEmptyLedgers();
    wixDataMock._beforeConditionalUpdate = async ({ collection, item }) => {
        const row = wixDataMock._store.get(collection).find((entry) => entry._id === item._id);
        row.lastOperationType = "CONCURRENT_OPERATION";
        row._updatedDate = new Date("2026-12-28T11:00:00.000Z");
    };

    await assert.rejects(
        () => reconcileUnverifiedCajaActual("trace-tpv-cas-stale", {
            actorId: "MEMBER:qa-operator",
        }),
        (error) => error?.code === "TPV_CASH_REGISTER_RECONCILIATION_CONFLICT"
    );

    const caja = wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL)[0];
    assert.equal(caja.cashRegisterStatus, "OPEN");
    assert.equal(caja.lastOperationType, "CONCURRENT_OPERATION");
    assert.equal(
        wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO)
            .some((row) => row.controlType === CONTROL_TYPE.TPV_AUDIT_EVENT &&
                row.payload?.action === "CAJA_LEGACY_PROJECTION_RECONCILED"),
        false
    );
    assert.equal(
        wixDataMock._calls.some((call) => call.op === "update" &&
            call.collection === BUSINESS_COLLECTIONS.CAJA_ACTUAL && call.conditional === true),
        true
    );
});

test("TPV-416 repository writer fails closed when either physical ledger contains an unmarked row", async () => {
    for (const collection of [
        BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
        BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
    ]) {
        seedEmptyLedgers();
        wixDataMock._seed(collection, [{
            _id: "UNMARKED-LIVE-LEDGER-ROW",
            recordNature: "REAL",
            amountMinor: 1250,
            traceId: "trace-unmarked-ledger",
        }]);

        await assert.rejects(
            () => reconcileUnverifiedCajaActual("trace-tpv-416-ledger-gate", {
                actorId: "MEMBER:qa-operator",
            }),
            (error) => error?.message === "TPV_CASH_REGISTER_RECONCILIATION_LEDGER_NOT_EMPTY"
        );

        const caja = wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL)[0];
        assert.equal(caja.cashRegisterStatus, "OPEN");
        assert.equal(caja.snapshotSource, "ONLINE");
        assert.equal(caja.conceptOperations.tpvRuntime, undefined);
        assert.equal(
            wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO)
                .some((row) => row.controlType === CONTROL_TYPE.TPV_AUDIT_EVENT),
            false
        );
        assert.equal(
            wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO)
                .find((row) => row._id === FISCAL_LEDGER_LOCK_CONFIG.ID).payload.lockStatus,
            "RELEASED"
        );
    }
});


test("synthetic 300 EUR legacy CajaActual migration preserves snapshot and never writes an economic movement", async () => {
    seedEmptyLedgers();
    const caja = {
        ...legacyCajaFixture(),
        openingCashAmount: 300,
        cashAmount: 300,
        expectedCash: 300,
        openedAt: new Date("2026-12-01T10:00:00.000Z"),
        closedAt: new Date("2026-12-01T10:00:00.000Z"),
        openedBy: "SISTEMA",
        closedBy: "SISTEMA",
    };
    wixDataMock._seed(BUSINESS_COLLECTIONS.CAJA_ACTUAL, [caja]);
    wixDataMock._seed(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [{
        _id: "SIMULACRO-MOV-99",
        recordNature: "SIMULACRO",
        schemaVersion: "SIMULACRO-1",
        amount: 99,
        traceId: "SIM-20261208-NACHO-001",
    }]);
    wixDataMock._seed(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, [{
        _id: "SIMULACRO-TX-99",
        recordNature: "SIMULACRO",
        schemaVersion: "SIMULACRO-1",
        totalVenta: 99,
        traceId: "SIM-20261208-NACHO-001",
    }]);

    const result = await migrateSyntheticLegacyCajaActual("trace-synthetic-migration", {
        actorId: "WIX_USER:admin",
        expectedOpeningCash: 300,
    });
    assert.equal(result.created, true);
    assert.equal(result.auditPersisted, true);
    assert.equal(result.snapshot.projectionStatus, "CANONICAL_BOOTSTRAP");
    assert.equal(result.snapshot.cashRegisterStatus, "CERRADA");
    assert.equal(result.snapshot.canStartSession, true);
    const saved = wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL)[0];
    const runtime = getTpvRuntimeState(saved);
    assert.equal(saved.cashAmount, 0);
    assert.equal(saved.openingCashAmount, 0);
    assert.equal(runtime.legacyProjection.legacySource.openingCashAmount, 300);
    assert.equal(runtime.legacyProjection.legacySource.cashAmount, 300);
    assert.equal(runtime.legacyProjection.legacySource.expectedCash, 300);
    assert.equal(runtime.legacyProjection.migrationType, "SYNTHETIC_QA_OPENING_FUND");
    const audits = (wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) || [])
        .filter((row) => row.controlType === CONTROL_TYPE.TPV_AUDIT_EVENT &&
            row.payload?.action === "CAJA_SYNTHETIC_LEGACY_MIGRATED");
    assert.equal(audits.length, 1);
    assert.equal(audits[0].payload.legacySource.openingCashAmount, 300);
    assert.equal(audits[0].payload.economicEntriesCreated, 0);
    assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA).length, 1);
    assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV).length, 1);
});

test("QA synthetic compensation disposition appends an event and leaves the original compensation untouched", async () => {
    wixDataMock._reset();
    const original = {
        _id: "REC_QA_SYNTHETIC_10033",
        controlType: CONTROL_TYPE.COMPENSATION,
        dedupeKey: "COMPENSATION:REC_QA_SYNTHETIC_10033",
        traceId: "trace-original-comp",
        status: "PENDING_RECOVERY",
        attempts: 0,
        orderId: "order-10033-guid",
        totalAmount: 18.15,
        payload: { compensationKind: "FISCAL_LEDGER", orderId: "order-10033-guid", attempts: 0 },
    };
    wixDataMock._seed(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO, [original]);
    const result = await appendQaSyntheticCompensationDisposition("trace-qa-disposition", {
        actorId: "WIX_USER:admin",
        compensationId: original._id,
        expectedOrderId: "order-10033-guid",
        expectedOrderNumber: "#10033",
        expectedAmountMinor: 1815,
        reason: "Pedido sintético QA confirmado por administración",
        confirmSyntheticQa: true,
    });
    assert.equal(result.persisted, true);
    assert.ok(result.auditId);
    const rows = wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO);
    const unchanged = rows.find((row) => row._id === original._id);
    assert.equal(unchanged.status, "PENDING_RECOVERY");
    assert.equal(unchanged.attempts, 0);
    const disposition = rows.find((row) => row._id === result.auditId);
    assert.equal(disposition.eventType, "QA_SYNTHETIC_DISPOSITION");
    assert.equal(disposition.payload.action, "QA_SYNTHETIC_DISPOSITION");
    assert.equal(disposition.payload.compensationId, original._id);
    assert.equal(disposition.payload.disposition, "EXCLUDE_FROM_AUTOMATIC_REPLAY");
});

test("TPV reconciliation and synthetic migration share the explicit ledger classifier", async () => {
    const acceptedSyntheticRows = [
        { _id: "SIM-SCHEMA", schemaVersion: "SIMULACRO-1" },
        { _id: "SIM-TYPE", recordType: "SIMULATED" },
        { _id: "SIM-MARKER", concept: "QA-20261225-ABCDEFG venta sintética" },
        { _id: "SIM-LEGACY-SANDBOX", recordNature: "PRUEBA", sourceType: "SANDBOX", status: "SIMULATED" },
    ];

    for (const [index, row] of acceptedSyntheticRows.entries()) {
        seedEmptyLedgers();
        wixDataMock._seed(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [row]);

        const result = await reconcileUnverifiedCajaActual("trace-synthetic-classifier-" + index, {
            actorId: "MEMBER:qa-operator",
        });

        assert.equal(result.created, true);
        assert.equal(result.snapshot.projectionStatus, "CANONICAL_BOOTSTRAP");
        assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA).length, 1);
    }

    const untrustedMetadataRows = [
        { _id: "META-RECORD-NATURE", recordNature: "PRUEBA" },
        { _id: "META-SOURCE-TYPE", sourceType: "SANDBOX" },
        { _id: "META-STATUS", status: "SIMULATED" },
        { _id: "META-NATURE-STATUS", recordNature: "PRUEBA", status: "SIMULATED" },
        { _id: "META-NATURE-SOURCE", recordNature: "PRUEBA", sourceType: "SANDBOX" },
        { _id: "META-SOURCE-STATUS", sourceType: "SANDBOX", status: "SIMULATED" },
    ];

    for (const [index, row] of untrustedMetadataRows.entries()) {
        seedEmptyLedgers();
        wixDataMock._seed(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, [row]);

        await assert.rejects(
            () => reconcileUnverifiedCajaActual("trace-untrusted-classifier-" + index, {
                actorId: "MEMBER:qa-operator",
            }),
            /TPV_CASH_REGISTER_RECONCILIATION_LEDGER_NOT_EMPTY/
        );

        assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV).length, 1);
        assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL)[0].cashRegisterStatus, "OPEN");
    }
});



test("TPV-REPOSITORY-READERS-01 delegates physical movement field reads to the canonical reader", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8");
    assert.match(source, /import \{ readMovementField \} from "backend\/movimientosCajaFields"/);
    assert.match(source, /cmsMovementType: readMovementField\(item, "movementType"\)/);
    assert.match(source, /irpfWithholdingRate: taxValuesNotApplicable \? null/);
    assert.match(source, /nifEmisor: readMovementField\(record, "nifEmisor"\)/);
});
