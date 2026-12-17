import test from "node:test";
import assert from "node:assert/strict";
import { dispatchRawSourceBestEffort } from "../exports/rawSourceDispatch.js";
import { writeRawSourceEventCore } from "../exports/rawSourceWriterCore.js";

const event = (overrides = {}) => ({
  eventId: "evt-route-parity-001",
  eventType: "TPV_SALE_RECORDED",
  environment: "synthetic-qa",
  sourceSystem: "WIX_TPV",
  sourceDomain: "tpv",
  sourceRecordId: "tpv-001",
  occurredAt: "2026-12-15T10:00:00Z",
  rawPayload: { saleId: "tpv-001", status: "RECORDED" },
  ...overrides,
});

test("dispatch uses the approved router path for tpv in 2026/12", async () => {
  const reserved = [];
  const input = event();
  const result = await dispatchRawSourceBestEffort(input, {
    writeEvent: (record) => writeRawSourceEventCore(record, {
      outbox: {
        async reserveEvent(recordToReserve) {
          reserved.push(recordToReserve);
          return { created: true, item: recordToReserve };
        },
      },
    }, { captureOnly: true }),
    log: { warn() {} },
  });

  assert.equal(result.status, "CAPTURED_LOCAL");
  assert.equal(reserved.length, 1);
  assert.equal(
    reserved[0].relativePath,
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/2026/12"
  );
  assert.equal(JSON.parse(reserved[0].serialized).rawPayload.saleId, "tpv-001");
});

test("unknown route domain fails closed before reservation and preserves the source event", async () => {
  const input = event({ sourceDomain: "tpv_legacy_folder_name" });
  const original = structuredClone(input);
  let reservations = 0;
  const result = await dispatchRawSourceBestEffort(input, {
    writeEvent: (record) => writeRawSourceEventCore(record, {
      outbox: {
        async reserveEvent() {
          reservations += 1;
          return { created: true };
        },
      },
    }, { captureOnly: true }),
    log: { warn() {} },
  });

  assert.equal(result.status, "NOT_QUEUED");
  assert.equal(result.errorCode, "RAW_ENVELOPE_SOURCE_DOMAIN_INVALID");
  assert.equal(reservations, 0);
  assert.deepEqual(input, original);
  assert.equal(input.rawPayload.saleId, "tpv-001");
});
