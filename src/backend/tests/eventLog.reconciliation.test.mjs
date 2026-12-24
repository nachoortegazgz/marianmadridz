import test from "node:test";
import assert from "node:assert/strict";

import { __test__ as eventLogTest } from "backend/eventLog.js";
import { updateCajaActualFromMovement } from "backend/cajas.web";
import { BUSINESS_COLLECTIONS, OPERATIONAL_COLLECTIONS } from "backend/internalConfig";
import { wixDataMock } from "./loader.mjs";

test("EVENTLOG-SIGN-01 refund amounts are always negative regardless of input sign", () => {
  assert.equal(eventLogTest.normalizeAccountingAmount({
    movementType: "REEMBOLSO",
    totalAmount: -125.5,
  }), -125.5);
  assert.equal(eventLogTest.normalizeAccountingAmount({
    movementType: "REEMBOLSO",
    totalAmount: 125.5,
  }), -125.5);
  assert.equal(eventLogTest.normalizeAccountingAmount({
    movementType: "DEVOLUCION_SERVICIO",
    accountingAmount: 40,
  }), -40);
  assert.equal(eventLogTest.normalizeAccountingAmount({
    movementType: "VENTA",
    totalAmount: 125.5,
  }), 125.5);
});

test("EVENTLOG-AMOUNT-01 missing, null, blank and non-numeric amounts are rejected; explicit zero is preserved", () => {
  for (const value of [undefined, null, "", "not-a-number", true]) {
    assert.throws(
      () => eventLogTest.normalizeAccountingAmount({ movementType: "VENTA", totalAmount: value }),
      (error) => error.code === "ACCOUNTING_AMOUNT_INVALID"
    );
  }
  assert.equal(eventLogTest.normalizeAccountingAmount({ movementType: "VENTA", totalAmount: 0 }), 0);
});

test("EVENTLOG-LINK-01 booking references are normalized to a unique array", () => {
  assert.deepEqual(
    eventLogTest.normalizeLinkedBookingIds("booking-a, booking-b,booking-a"),
    ["booking-a", "booking-b"],
  );
  assert.deepEqual(
    eventLogTest.normalizeLinkedBookingIds(["booking-a", "booking-b", "booking-a"]),
    ["booking-a", "booking-b"],
  );
  assert.deepEqual(eventLogTest.normalizeLinkedBookingIds(null), []);
});


test("EVENTLOG-RECT-01 only referenced RECT cancellation records bypass eCommerce refund identity", () => {
  assert.equal(eventLogTest.isCancellationRectification({
    movementType: "REEMBOLSO",
    eventType: "RECTIFICATIVA",
    transactionId: "RECT-BOOKING-123",
    previousInvoiceId: "F2-2026-000123",
  }), true);
  assert.equal(eventLogTest.isCancellationRectification({
    movementType: "REEMBOLSO",
    eventType: "RECTIFICATIVA",
    transactionId: "REFUND-ORDER-1-REFUND-1",
    previousInvoiceId: "F2-2026-000123",
  }), false);
  assert.equal(eventLogTest.isCancellationRectification({
    movementType: "REEMBOLSO",
    eventType: "VENTA",
    transactionId: "RECT-BOOKING-123",
    previousInvoiceId: "F2-2026-000123",
  }), false);
  assert.equal(eventLogTest.isCancellationRectification({
    movementType: "REEMBOLSO",
    eventType: "RECTIFICATIVA",
    transactionId: "RECT-BOOKING-123",
  }), false);
});


test("EVENTLOG-FISCAL-CONFIG-01 maps only validated canonical SIF secret data", () => {
  const config = eventLogTest.buildFiscalSystemConfig({
    source: "WIX_SECRETS_MANAGER",
    sistemaInformaticoNombre: "SIF de prueba",
    idSistemaInformatico: "MM",
    verifactuVersion: "1.0.0",
    numeroInstalacion: "1",
    tipoUsoPosibleSoloVerifactu: false,
    tipoUsoPosibleMultiOT: true,
    indicadorMultiplesOT: true,
    taxId: "B12345674",
    legalName: "Titular de prueba",
    fechaInicioVerifactu: "2027-07-01",
  });
  assert.deepEqual(config, {
    sistemaInformaticoNombre: "SIF de prueba",
    idSistemaInformatico: "MM",
    version: "1.0.0",
    numeroInstalacion: "1",
    tipoUsoPosibleSoloVerifactu: "N",
    tipoUsoPosibleMultiOT: "S",
    indicadorMultiplesOT: "S",
    nifProductor: "B12345674",
    nombreRazonProductor: "Titular de prueba",
    fechaInicioVerifactu: "2027-07-01",
  });
  assert.equal(Object.isFrozen(config), true);
  assert.throws(() => eventLogTest.buildFiscalSystemConfig(null), /FISCAL_CONFIG_MISSING/);
  assert.throws(() => eventLogTest.buildFiscalSystemConfig({ source: "MAPA_STAFF" }), /FISCAL_CONFIG_MISSING/);
});

test("EventLog recovers a failed CajaActual projection and marks OK only after idempotent success", async () => {
  const movement = { _id: "movement-recovery-1", projectionStatus: "PENDIENTE" };
  const applied = new Set();
  let balance = 0;
  let failFirst = true;
  const failures = [];
  const deps = {
    updateCajaActualFromMovement: async (event) => {
      if (failFirst) { failFirst = false; return { status: "PENDING_RECONCILIATION" }; }
      if (applied.has(event._id)) return { status: "SUCCESS", idempotent: true };
      balance += 12.34;
      applied.add(event._id);
      return { status: "SUCCESS", idempotent: false };
    },
    bulkPatchItems: async (_collection, ids, groups, options) => {
      assert.deepEqual(ids, [movement._id]);
      assert.equal(options.condition.filter.projectionStatus.$eq, "PENDIENTE");
      movement.projectionStatus = groups[0][0].value;
      return { updatedItemIds: ids };
    },
    getItem: async () => movement,
  };
  await assert.rejects(eventLogTest.projectMovementAndMarkComplete(movement, "trace-recovery", deps), /CAJA_PROJECTION_PENDING/);
  assert.equal(movement.projectionStatus, "PENDIENTE");
  assert.equal(balance, 0);
  assert.deepEqual(await eventLogTest.reconcilePendingEvents([movement], "trace-recovery", deps), { processed: 1, failed: 0 });
  assert.equal(movement.projectionStatus, "OK");
  assert.equal(balance, 12.34);
  await eventLogTest.projectMovementAndMarkComplete(movement, "trace-recovery", deps);
  assert.equal(balance, 12.34);
  assert.equal(applied.size, 1);
});

test("EventLog recovery applies the real CajaActual projection once after the first projection fails", async () => {
  wixDataMock._reset();
  wixDataMock._seed(BUSINESS_COLLECTIONS.CAJA_ACTUAL, [{
    _id: "SINGLE_ITEM_ID",
    singletonKey: "CAJA_PRINCIPAL",
    cashRegisterStatus: "ABIERTA",
    openedAt: new Date(Date.now() - 60000),
    openedBy: "qa-operator",
    openingCashAmount: 300,
    cashAmount: 300,
    netAmount: 300,
    totalInAmount: 300,
    expectedCash: 300,
    countedCash: 300,
    cardAmount: 0,
    otherAmount: 0,
    salesCount: 0,
    sequenceCounters: {},
  }]);
  wixDataMock._seed(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, []);
  const movement = {
    _id: "movement-real-recovery-1",
    transactionId: "cash-real-recovery-1",
    projectionStatus: "PENDIENTE",
    sequenceNumber: 1,
    recordSource: "LIVE",
    accountingAmount: 35,
    paymentMethod: "EFECTIVO",
    channelType: "PRESENCIAL",
    movementType: "VENTA",
    recordTimestamp: new Date(),
    staffResourceId: "qa-operator",
    resourceId: "qa-operator",
    operationDescription: "Venta presencial de prueba",
    totalAmount: 35,
    currency: "EUR",
    traceId: "trace-real-recovery",
  };
  wixDataMock._seed(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [movement]);

  let failFirst = true;
  const failures = [];
  const deps = {
    updateCajaActualFromMovement: async (...args) => {
      if (failFirst) {
        failFirst = false;
        return { status: "PENDING_RECONCILIATION" };
      }
      const result = await updateCajaActualFromMovement(...args);
      if (result?.status !== "SUCCESS") throw new Error(result?.error || result?.status || "CAJA_PROJECTION_FAILED");
      return result;
    },
    bulkPatchItems: async (collection, ids, groups, options) => {
      assert.equal(collection, BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA);
      assert.deepEqual(ids, [movement._id]);
      assert.equal(options.condition.filter.projectionStatus.$eq, "PENDIENTE");
      const persisted = wixDataMock._store.get(collection).find((item) => item._id === movement._id);
      persisted.projectionStatus = groups[0][0].value;
      return { updatedItemIds: ids };
    },
    logger: { warn: (_message, details) => failures.push(details?.message || "unknown") },
  };
  await assert.rejects(
    eventLogTest.projectMovementAndMarkComplete(movement, "trace-real-recovery", deps),
    /CAJA_PROJECTION_PENDING/
  );
  assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA)[0].projectionStatus, "PENDIENTE");
  assert.equal(wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL)[0].cashAmount, 300);

  const reconciled = await eventLogTest.reconcilePendingEvents([movement], "trace-real-recovery", deps);
  assert.deepEqual(reconciled, { processed: 1, failed: 0 }, failures.join("; "));
  const persistedMovement = wixDataMock._store.get(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA)[0];
  const caja = wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL)[0];
  assert.equal(persistedMovement.projectionStatus, "OK");
  assert.equal(caja.cashAmount, 335);
  assert.equal(caja.expectedCash, 335);
  assert.equal(caja.salesCount, 1);
  assert.deepEqual(caja.sequenceCounters.appliedMovementIds, [movement._id]);

  await eventLogTest.projectMovementAndMarkComplete(persistedMovement, "trace-real-recovery", deps);
  assert.equal(caja.cashAmount, 335);
  assert.equal(caja.salesCount, 1);
});
