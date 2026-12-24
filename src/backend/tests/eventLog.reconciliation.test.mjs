import test from "node:test";
import assert from "node:assert/strict";

import { __test__ as eventLogTest } from "backend/eventLog.js";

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
