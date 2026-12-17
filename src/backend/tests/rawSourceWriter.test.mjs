import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeRawSourceEventCore } from "../exports/rawSourceWriterCore.js";
import { writeRawSourceEvent } from "../exports/rawSourceWriter.js";
import { buildRawSourceEventKey, buildRawSourceEnvelope, serializeRawSourceEnvelope } from "../rawSource/rawEnvelope.js";

const event = (overrides = {}) => ({
  eventId: "evt-raw-001", eventType: "ORDER_CREATED", sourceSystem: "WIX_STORES",
  sourceDomain: "orders", sourceRecordId: "order-001", occurredAt: "2026-12-13T10:00:00Z",
  environment: "synthetic-qa", rawPayload: { amount: "12.3400", status: "PAID" }, ...overrides,
});
const keyFor = (value) => buildRawSourceEventKey({
  sourceSystem: value.sourceSystem,
  sourceDomain: value.sourceDomain,
  eventId: value.eventId,
  sourceRevision: value.sourceRevision || "",
});
function makeOutbox() {
  const rows = new Map();
  return {
    rows,
    async reserveEvent(record) {
      const existing = rows.get(record.eventKey);
      if (existing) {
        if (existing.contentChecksum !== record.contentChecksum) {
          throw Object.assign(new Error("RAW_OUTBOX_IDEMPOTENCY_CONFLICT"), { code: "RAW_OUTBOX_IDEMPOTENCY_CONFLICT" });
        }
        return { created: false, item: existing };
      }
      rows.set(record.eventKey, record);
      return { created: true, item: record };
    },
    async markDelivered(record) {
      const receipt = { eventKey: record.eventKey, status: "DELIVERED", transportItemId: record.transport.itemId };
      rows.set(record.eventKey + "#receipt", receipt);
      return receipt;
    },
  };
}
const sha = (value) => createHash("sha256").update(value, "utf8").digest("hex");

test("dispatches canonical bytes and accepts a matching read-back checksum", async () => {
  const ledger = makeOutbox(); let sent;
  const result = await writeRawSourceEventCore(event(), { outbox: ledger, transport: async (artifact) => {
    sent = artifact; assert.equal(sha(artifact.serialized), artifact.contentChecksum);
    return { itemId: "qa-item-1", readBackVerified: true };
  }});
  assert.equal(result.status, "DELIVERED");
  assert.equal(sent.relativePath, "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12");
  assert.match(sent.fileName, /^orders_ORDER_CREATED_evt-raw-001_[a-f0-9]{64}\.json$/);
});

test("queues a controlled checksum mismatch from Graph transport", async () => {
  const ledger = makeOutbox();
  const result = await writeRawSourceEventCore(event(), { outbox: ledger,
    transport: async () => { throw Object.assign(new Error("mismatch"), { code: "CHECKSUM_MISMATCH" }); } });
  assert.equal(result.status, "QUEUED_OFFLINE");
  assert.equal(ledger.rows.get(keyFor(event())).status, "PENDING");
  assert.equal(result.errorCode, "CHECKSUM_MISMATCH");
});

test("deduplicates an existing event key before attempting transport", async () => {
  const ledger = makeOutbox(); let calls = 0;
  await writeRawSourceEventCore(event(), {
    outbox: ledger,
    transport: async () => { throw Object.assign(new Error("offline"), { code: "GRAPH_TIMEOUT" }); },
  });
  const result = await writeRawSourceEventCore(event(), { outbox: ledger,
    transport: async () => { calls++; return {}; } });
  assert.equal(result.status, "DUPLICATE"); assert.equal(calls, 0);
});

test("Graph network failure leaves the durable raw reservation PENDING", async () => {
  const ledger = makeOutbox();
  const result = await writeRawSourceEventCore(event(), { outbox: ledger,
    transport: async () => { throw Object.assign(new Error("offline"), { code: "GRAPH_TIMEOUT" }); } });
  assert.equal(result.status, "QUEUED_OFFLINE");
  assert.equal(ledger.rows.get(keyFor(event())).status, "PENDING");
  const reservation = ledger.rows.get(keyFor(event()));
  assert.equal(reservation.contentChecksum, sha(serializeRawSourceEnvelope(buildRawSourceEnvelope(event()))));
  assert.equal(reservation.contentChecksum, sha(reservation.serialized));
});

test("invalid domain is contained as a controlled fail-safe result", async () => {
  const result = await writeRawSourceEventCore(event({ sourceDomain: "invalid" }), { outbox: makeOutbox() });
  assert.equal(result.status, "NOT_QUEUED");
  assert.match(result.errorCode, /RAW_ENVELOPE_SOURCE_DOMAIN_INVALID/);
});


test("durable reservation is persisted before Graph transport and gets a delivery receipt", async () => {
  const calls = [];
  const outbox = {
    async reserveEvent(record) {
      calls.push("reserve");
      assert.equal(record.status, "PENDING");
      return { created: true, item: { status: "PENDING" } };
    },
    async markDelivered(record) {
      calls.push("receipt");
      assert.equal(record.status, "DELIVERED");
      return { recordType: "RAW_SOURCE_DELIVERY_RECEIPT" };
    },
  };
  const result = await writeRawSourceEventCore(event(), {
    outbox,
    transport: async () => {
      calls.push("transport");
      assert.deepEqual(calls, ["reserve", "transport"]);
      return { itemId: "qa-item-2", readBackVerified: true };
    },
  });
  assert.equal(result.status, "DELIVERED");
  assert.deepEqual(calls, ["reserve", "transport", "receipt"]);
});

test("a competing reservation is deduplicated without a second transport", async () => {
  let transportCalls = 0;
  const result = await writeRawSourceEventCore(event(), {
    outbox: {
      async reserveEvent() { return { created: false, item: { status: "PENDING" } }; },
      async markDelivered() {},
    },
    transport: async () => { transportCalls++; return {}; },
  });
  assert.equal(result.status, "DUPLICATE");
  assert.equal(result.existingStatus, "PENDING");
  assert.equal(transportCalls, 0);
});

test("transport failure leaves the pre-existing durable reservation pending", async () => {
  let reserved = false;
  const result = await writeRawSourceEventCore(event(), {
    outbox: {
      async reserveEvent() { reserved = true; return { created: true, item: { status: "PENDING" } }; },
      async markDelivered() {},
    },
    transport: async () => { throw Object.assign(new Error("offline"), { code: "GRAPH_TIMEOUT" }); },
  });
  assert.equal(result.status, "QUEUED_OFFLINE");
  assert.equal(reserved, true);
});

test("writer accepts the approved six-field envelope core with QA context kept outside required fields", async () => {
  let sent;
  const result = await writeRawSourceEventCore({
    eventId: "evt-core-only",
    sourceDomain: "orders",
    occurredAt: "2026-12-13T10:00:00Z",
    sourceSystem: "WIX_STORES",
    rawPayload: { status: "PAID" },
    environment: "synthetic-qa",
  }, {
    outbox: makeOutbox(),
    transport: async (artifact) => {
      sent = artifact;
      return { itemId: "qa-core-1", readBackVerified: true };
    },
  });
  assert.equal(result.status, "DELIVERED");
  assert.match(sent.fileName, /^orders_EVENT_evt-core-only_[a-f0-9]{64}\.json$/);
  const envelope = JSON.parse(sent.serialized);
  assert.deepEqual(Object.keys(envelope), [
    "environment", "eventId", "occurredAt", "rawPayload", "schemaVersion", "sourceDomain", "sourceSystem",
  ]);
  assert.equal(Object.hasOwn(envelope, "eventType"), false);
  assert.equal(Object.hasOwn(envelope, "sourceRecordId"), false);
});

test("writer rejects a production environment with 403 and records an operational alert", async () => {
  let reservations = 0;
  let transports = 0;
  const alerts = [];
  const result = await writeRawSourceEventCore(event({ environment: "production" }), {
    outbox: { async reserveEvent() { reservations++; return { created: true }; } },
    transport: async () => { transports++; return {}; },
    notifyOperationalAlert: async (alert) => {
      alerts.push(alert);
      return { created: true, duplicate: false };
    },
  });
  assert.equal(result.status, "NOT_QUEUED");
  assert.equal(result.errorCode, "RAW_EXPORT_TARGET_MODE_FORBIDDEN");
  assert.equal(result.httpStatus, 403);
  assert.equal(result.alertPersisted, true);
  assert.equal(alerts.length, 1);
  assert.equal(reservations, 0);
  assert.equal(transports, 0);
});

test("source revisions get distinct immutable artifact names without changing the source value", async () => {
  let sent;
  const result = await writeRawSourceEventCore(event({ sourceRevision: "revision/2" }), {
    outbox: makeOutbox(),
    transport: async (artifact) => {
      sent = artifact;
      return { itemId: "qa-revision-2", readBackVerified: true };
    },
  });
  assert.equal(result.status, "DELIVERED");
  assert.match(sent.fileName, /^orders_ORDER_CREATED_evt-raw-001_revision_2_[a-f0-9]{64}\.json$/);
  assert.equal(JSON.parse(sent.serialized).sourceRevision, "revision/2");
});

test("long source identifiers use a bounded deterministic filename while preserving envelope values", async () => {
  const longEventId = "event-" + "x".repeat(300);
  const longRevision = "revision-" + "y".repeat(120);
  let sent;
  const result = await writeRawSourceEventCore(event({
    eventId: longEventId,
    sourceRevision: longRevision,
  }), {
    outbox: makeOutbox(),
    transport: async (artifact) => {
      sent = artifact;
      return { itemId: "qa-long-id", readBackVerified: true };
    },
  });
  assert.equal(result.status, "DELIVERED");
  assert.ok(sent.fileName.length <= 180);
  assert.match(sent.fileName, /_[a-f0-9]{64}\.json$/);
  const envelope = JSON.parse(sent.serialized);
  assert.equal(envelope.eventId, longEventId);
  assert.equal(envelope.sourceRevision, longRevision);
});

test("sanitized event identifiers cannot collide or overwrite raw evidence", async () => {
  const artifactsByName = new Map();
  for (const eventId of ["same/name", "same?name"]) {
    const result = await writeRawSourceEventCore(event({ eventId }), {
      outbox: makeOutbox(),
      transport: async (artifact) => {
        artifactsByName.set(artifact.fileName, artifact.serialized);
        return { itemId: "qa-" + artifactsByName.size, readBackVerified: true };
      },
    });
    assert.equal(result.status, "DELIVERED");
  }
  assert.equal(artifactsByName.size, 2, "distinct source events must not overwrite one artifact path");
  const artifactNames = [...artifactsByName.keys()];
  assert.notEqual(artifactNames[0], artifactNames[1]);
  for (const [fileName, serialized] of artifactsByName) {
    assert.match(fileName, /^orders_ORDER_CREATED_same_name_[a-f0-9]{64}\.json$/);
    assert.ok(JSON.parse(serialized).eventId === "same/name" ||
      JSON.parse(serialized).eventId === "same?name");
  }
});

test("reports verified delivery separately when the immutable receipt write fails", async () => {
  const calls = [];
  const result = await writeRawSourceEventCore(event(), {
    outbox: {
      async reserveEvent(record) { calls.push("reserve"); return { created: true, item: record }; },
      async markDelivered() { calls.push("receipt"); throw Object.assign(new Error("CMS write timeout"), { code: "CMS_TIMEOUT" }); },
    },
    transport: async () => {
      calls.push("transport");
      return { itemId: "sp-verified-item", readBackVerified: true };
    },
  });
  assert.equal(result.status, "DELIVERED_RECEIPT_UNCONFIRMED");
  assert.equal(result.deliveryVerified, true);
  assert.equal(result.receiptConfirmed, false);
  assert.equal(result.transportItemId, "sp-verified-item");
  assert.equal(result.errorCode, "RAW_OUTBOX_DELIVERY_RECEIPT_UNCONFIRMED");
  assert.equal(result.causeCode, "CMS_TIMEOUT");
  assert.deepEqual(calls, ["reserve", "transport", "receipt"]);
});

test("global read-only latch rejects before any outbox reservation or transport", async () => {
  let reservations = 0;
  let transports = 0;
  const result = await writeRawSourceEvent(event(), {
    outbox: {
      async reserveEvent() { reservations++; return { created: true, item: { status: "PENDING" } }; },
      async markDelivered() {},
    },
    transport: async () => { transports++; return { itemId: "must-not-upload", readBackVerified: true }; },
  });
  assert.equal(result.status, "NOT_QUEUED");
  assert.equal(result.errorCode, "RAW_CALLER_ENVIRONMENT_FORBIDDEN");
  assert.equal(reservations, 0);
  assert.equal(transports, 0);
});

test("global read-only latch cannot be overridden by caller adapters", async () => {
  const calls = [];
  const result = await writeRawSourceEvent(event(), {
    readOnly: false,
    allowWrites: true,
    outbox: { async reserveEvent() { calls.push("reserve"); return { created: true }; } },
    transport: async () => { calls.push("transport"); return { itemId: "blocked", readBackVerified: true }; },
  });
  assert.equal(result.status, "NOT_QUEUED");
  assert.deepEqual(calls, []);
});


test("capture-only mode reserves locally without calling Graph or writing a delivery receipt", async () => {
  const calls = [];
  const outbox = {
    async reserveEvent(record) {
      calls.push("reserve");
      assert.equal(record.status, "PENDING");
      return { created: true, item: record };
    },
  };
  const result = await writeRawSourceEventCore(event(), outbox ? { outbox, transport: async () => {
    calls.push("transport");
    throw new Error("transport must not be called");
  }} : {}, { captureOnly: true });
  assert.equal(result.status, "CAPTURED_LOCAL");
  assert.equal(result.deliveryStatus, "PENDING");
  assert.equal(result.externalDelivery, "BLOCKED_BY_READ_ONLY");
  assert.deepEqual(calls, ["reserve"]);
});


test("public writer accepts a server-side capture resolver through adapters only", async () => {
  const reserved = [];
  const result = await writeRawSourceEvent({
    eventId: "evt-server-di-001",
    eventType: "BOOKING_CREATED",
    sourceSystem: "wix-bookings-v2",
    sourceDomain: "bookings",
    sourceRecordId: "booking-001",
    occurredAt: "2026-12-14T12:00:00Z",
    correlationId: "corr-001",
    traceId: "trace-001",
    rawPayload: { bookingId: "booking-001", status: "CONFIRMED" },
  }, {
    resolveCaptureContext: async (input, adapters) => {
      assert.equal(input.eventId, "evt-server-di-001");
      assert.ok(adapters && typeof adapters === "object");
      return { authorized: true, environment: "synthetic-qa" };
    },
    outbox: {
      async reserveEvent(record) {
        reserved.push(record);
        return { created: true, item: record };
      },
    },
  });
  assert.equal(result.status, "CAPTURED_LOCAL");
  assert.equal(reserved.length, 1);
  assert.equal(reserved[0].environment, "synthetic-qa");
  assert.equal(reserved[0].eventKey, keyFor({
    eventId: "evt-server-di-001",
    sourceSystem: "wix-bookings-v2",
    sourceDomain: "bookings",
  }));
  assert.equal(JSON.parse(reserved[0].serialized).schemaVersion, "1.0.0");
  assert.deepEqual(JSON.parse(reserved[0].serialized).rawPayload, {
    bookingId: "booking-001", status: "CONFIRMED",
  });
});
