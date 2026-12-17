import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRawSourceOutboxAdapter } from "../exports/rawSourceOutbox.js";
import { serializeRawSourceEnvelope } from "../rawSource/rawEnvelope.js";
import { assertInsertAllowed } from "../dataAccessPolicy.js";
import { BUSINESS_COLLECTIONS } from "../internalConfig.js";

function memoryStore() {
    const rows = new Map();
    return {
        rows,
        async getItem(_collection, id) { return rows.get(id) || null; },
        async insertItem(_collection, item) {
            if (rows.has(item._id)) throw Object.assign(new Error("duplicate"), { code: "WDE0009" });
            rows.set(item._id, structuredClone(item));
            return item;
        },
    };
}

// Required fields captured from the live Wix RawSourceOutbox schema revision 19
// (2026-12-13). attempt and transportItemId are optional receipt-only fields.
const PHYSICAL_REQUIRED_FIELDS = [
    "recordType",
    "contentChecksum",
    "occurredAt",
    "eventId",
    "createdAt",
    "environment",
    "status",
    "serialized",
    "fileName",
    "relativePath",
    "sourceDomain",
    "eventKey",
    "eventType",
    "idempotencyKey",
    "schemaVersion",
    "payload",
];

function assertPhysicalRequiredFields(item) {
    for (const field of PHYSICAL_REQUIRED_FIELDS) {
        assert.ok(Object.hasOwn(item, field), `missing physical CMS field: ${field}`);
        assert.notEqual(item[field], undefined, `undefined physical CMS field: ${field}`);
        assert.notEqual(item[field], null, `null physical CMS field: ${field}`);
    }
}

const sampleEnvelope = {
    schemaVersion: "1.0.0",
    eventId: "event-001",
    eventType: "ORDER_CREATED",
    sourceSystem: "WIX_V2",
    sourceDomain: "orders",
    occurredAt: "2026-12-13T10:00:00Z",
    rawPayload: {
        orderId: "order-001",
        total: 10,
        nullable: null,
    },
};

const sample = {
    eventKey: "6:WIX_V2|5:orders|8:event-001|0:",
    eventId: "event-001",
    eventType: "ORDER_CREATED",
    sourceDomain: "orders",
    environment: "synthetic-qa",
    occurredAt: "2026-12-13T10:00:00Z",
    relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
    fileName: "orders_CREATED_event-001.json",
    contentChecksum: "a".repeat(64),
    serialized: JSON.stringify(sampleEnvelope),
    status: "PENDING",
};

test("raw outbox reservation satisfies the live Wix CMS required field contract", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn: async () => "b".repeat(64),
    });
    const result = await adapter.reserveEvent(sample);
    assert.equal(result.created, true);
    assertPhysicalRequiredFields(result.item);
    assert.equal(result.item._id, "raw_" + "b".repeat(64));
    assert.equal(result.item.status, "PENDING");
    assert.equal(result.item.recordType, "RAW_SOURCE_EVENT");
    assert.equal(result.item.eventType, sampleEnvelope.eventType);
    assert.equal(result.item.schemaVersion, sampleEnvelope.schemaVersion);
    assert.equal(result.item.idempotencyKey, sample.eventKey);
    assert.deepEqual(result.item.payload, {
        storageField: "serialized",
        contentChecksum: sample.contentChecksum,
    });
    assert.equal(Object.hasOwn(result.item.payload, "orderId"), false);
    assert.equal(Object.hasOwn(result.item, "attempt"), false);
    assert.equal(Object.hasOwn(result.item, "transportItemId"), false);
    assert.equal(JSON.parse(result.item.serialized).rawPayload.orderId, "order-001");
    assert.equal(result.item.deliveryStatus, "PENDING");
    assert.equal(result.item.deliveryAttempts, 0);
    assert.ok(result.item.occurredAt instanceof Date);
});

test("reservation rejects envelopes missing the required raw payload object", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn: async () => "b".repeat(64),
    });
    await assert.rejects(
        adapter.reserveEvent({ ...sample, serialized: JSON.stringify({ ...sampleEnvelope, rawPayload: undefined }) }),
        { code: "RAW_OUTBOX_PHYSICAL_REQUIRED_FIELDS_MISSING" }
    );
});

test("concurrent reservations produce one owner and one duplicate", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn: async () => "c".repeat(64),
    });
    const results = await Promise.all([
        adapter.reserveEvent(sample),
        adapter.reserveEvent(sample),
    ]);
    assert.equal(results.filter((result) => result.created).length, 1);
    assert.equal(results.filter((result) => !result.created).length, 1);
    assert.equal(store.rows.size, 1);
});

test("same deterministic key with different bytes is rejected", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn: async () => "d".repeat(64),
    });
    await adapter.reserveEvent(sample);
    await assert.rejects(
        adapter.reserveEvent({ ...sample, contentChecksum: "e".repeat(64) }),
        (error) => error.code === "RAW_OUTBOX_IDEMPOTENCY_CONFLICT"
    );
});

test("delivery receipt is a separate immutable row with the physical required fields", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        queryItemsFn: async () => ({ items: [...store.rows.values()].filter((row) => row.recordType === "RAW_SOURCE_EVENT" && row.status === "PENDING") }),
        hashFn: async () => "f".repeat(64),
    });
    await adapter.reserveEvent(sample);
    const receipt = await adapter.markDelivered({
        ...sample,
        transport: { itemId: "graph-item-1", webUrl: "https://example.invalid/item" },
    });
    assertPhysicalRequiredFields(receipt);
    assert.equal(receipt._id, "raw_" + "f".repeat(64) + "_delivered_1");
    assert.equal(receipt.recordType, "RAW_SOURCE_DELIVERY_RECEIPT");
    assert.equal(receipt.transportItemId, "graph-item-1");
    assert.equal(receipt.eventType, sampleEnvelope.eventType);
    assert.equal(receipt.schemaVersion, sampleEnvelope.schemaVersion);
    assert.equal(receipt.idempotencyKey, sample.eventKey);
    assert.deepEqual(receipt.payload, {
        storageField: "serialized",
        contentChecksum: sample.contentChecksum,
    });
    assert.equal(Object.hasOwn(receipt.payload, "orderId"), false);
    assert.equal(receipt.attempt, 1);
    assert.equal(receipt.deliveryStatus, "DELIVERED");
    assert.equal(receipt.deliveryAttempts, 1);
    assert.equal(receipt.serialized, sample.serialized);
    assert.equal(store.rows.size, 2);
    assert.equal(store.rows.get("raw_" + "f".repeat(64)).status, "PENDING");
});

test("delivery receipt requires a real Graph item ID", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn: async () => "f".repeat(64),
    });
    await assert.rejects(
        adapter.markDelivered({ ...sample, transport: { itemId: "" } }),
        { code: "RAW_OUTBOX_TRANSPORT_ITEM_ID_REQUIRED" }
    );
});

test("lists only pending RAW reservations from the synthetic QA ledger", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        queryItemsFn: async (query) => {
            assert.equal(query.limit, 10);
            assert.equal(query.consistency.consistentRead, true);
            return { items: [...store.rows.values()].filter((row) => row.recordType === "RAW_SOURCE_EVENT" && row.status === "PENDING" && row.environment === "synthetic-qa") };
        },
        hashFn: async () => "a".repeat(64),
    });
    await adapter.reserveEvent(sample);
    const rows = await adapter.listPending({ limit: 10 });
    assert.equal(rows.items.length, 1);
    assert.equal(rows.items[0].eventId, sample.eventId);
    assert.equal(rows.scannedCount, 1);
    assert.equal(rows.nextOffset, 1);
});

test("listPending skips immutable reservations that already have matching delivery receipts", async () => {
    const store = memoryStore();
    const hashFn = async (value) => createHash("sha256").update(value, "utf8").digest("hex");
    const queryItemsFn = async ({ limit, offset }) => {
        const all = [...store.rows.values()]
            .filter((row) => row.recordType === "RAW_SOURCE_EVENT" &&
                row.status === "PENDING" && row.environment === "synthetic-qa");
        const items = all.slice(offset, offset + limit);
        return { items, totalCount: all.length, hasNext: offset + items.length < all.length };
    };
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        queryItemsFn,
        hashFn,
    });
    await adapter.reserveEvent(sample);
    await adapter.markDelivered({
        ...sample,
        transport: { itemId: "sp-delivered-1", webUrl: "https://example.invalid/1" },
    });
    const second = {
        ...sample,
        eventKey: "6:WIX_V2|5:orders|8:event-002|0:",
        eventId: "event-002",
        fileName: "orders_CREATED_event-002.json",
        serialized: JSON.stringify({ ...sampleEnvelope, eventId: "event-002", rawPayload: { orderId: "order-002" } }),
    };
    await adapter.reserveEvent(second);
    const page = await adapter.listPending({ limit: 10, offset: 0 });
    assert.equal(page.items.length, 1);
    assert.equal(page.items[0].eventId, "event-002");
    assert.equal(page.scannedCount, 2);
    assert.equal(page.nextOffset, 2);
    assert.equal(page.hasMore, false);
});


test("maps envelope metadata to the documented RawSourceOutbox business fields without exposing raw payload", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn: async (value) => createHash("sha256").update(String(value), "utf8").digest("hex"),
    });
    const envelope = {
        ...sampleEnvelope,
        sourceSystem: "WIX_STORES",
        sourceCollection: "Stores/Orders",
        sourceRecordId: "order-001",
        correlationId: "corr-001",
        traceId: "trace-001",
        testRunId: "run-001",
    };
    const record = {
        ...sample,
        serialized: JSON.stringify(envelope),
        status: "PENDING",
    };
    const result = await adapter.reserveEvent(record);
    const item = result.item;
    assert.equal(item.eventId, envelope.eventId);
    assert.equal(item.eventType, envelope.eventType);
    assert.equal(item.sourceModule, envelope.sourceSystem);
    assert.equal(item.sourceCollection, envelope.sourceCollection);
    assert.equal(item.sourceItemId, envelope.sourceRecordId);
    assert.equal(item.traceId, envelope.traceId);
    assert.equal(item.correlationId, envelope.correlationId);
    assert.equal(item.idempotencyKey, record.eventKey);
    assert.equal(item.schemaVersion, envelope.schemaVersion);
    assert.deepEqual(item.payload, { storageField: "serialized", contentChecksum: record.contentChecksum });
    assert.equal(item.payloadHash, createHash("sha256").update(serializeRawSourceEnvelope(envelope.rawPayload), "utf8").digest("hex"));
    assert.equal(item.contentChecksum, record.contentChecksum);
    assert.equal(item.deliveryStatus, "PENDING");
    assert.equal(item.deliveryAttempts, 0);
    assert.equal(item.environment, "synthetic-qa");
    assert.equal(item.testRunId, envelope.testRunId);
    assert.ok(item.createdAt instanceof Date);
    assert.equal(item.nextAttemptAt, null);
    assert.equal(item.deliveredAt, null);
    assert.equal(item.lastDeliveryError, "");
    for (const field of ["eventId", "eventType", "sourceModule", "sourceCollection", "sourceItemId", "occurredAt", "traceId", "correlationId", "idempotencyKey", "schemaVersion", "payload", "payloadHash", "contentChecksum", "deliveryStatus", "deliveryAttempts", "nextAttemptAt", "deliveredAt", "lastDeliveryError", "environment", "testRunId", "createdAt"]) {
        assert.ok(Object.hasOwn(item, field), `missing RawSourceOutbox business field: ${field}`);
    }
    assert.equal(item.payload.orderId, undefined);
});


test("recovery audit events are deterministic, append-only and contain no source payload", async () => {
    const store = memoryStore();
    const hashFn = async (value) => createHash("sha256").update(String(value), "utf8").digest("hex");
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn,
    });
    const first = await adapter.appendRecoveryEvent({
        record: sample,
        recoveryRunId: "recovery-run-001",
        phase: "ATTEMPT_STARTED",
    });
    const replay = await adapter.appendRecoveryEvent({
        record: sample,
        recoveryRunId: "recovery-run-001",
        phase: "ATTEMPT_STARTED",
    });
    assert.equal(first.created, true);
    assert.equal(replay.created, false);
    assert.equal(first.item._id, replay.item._id);
    assert.equal(first.item.recordType, "RAW_SOURCE_EVENT");
    assert.equal(first.item.status, "RECOVERY_EVENT");
    assert.equal(first.item.eventType, "RAW_SOURCE_RECOVERY_ATTEMPT_STARTED");
    assert.equal(first.item.deliveryStatus, "ATTEMPT_STARTED");
    assert.equal(first.item.idempotencyKey, first.item.eventKey);
    const auditEnvelope = JSON.parse(first.item.serialized);
    assert.equal(auditEnvelope.rawPayload.originalEventKey, sample.eventKey);
    assert.equal(auditEnvelope.rawPayload.originalContentChecksum, sample.contentChecksum);
    assert.equal(auditEnvelope.rawPayload.recoveryRunId, "recovery-run-001");
    assert.equal(Object.hasOwn(auditEnvelope.rawPayload, "orderId"), false);
    assert.equal(first.item.payload.contentChecksum, first.item.contentChecksum);
    assert.equal(store.rows.size, 1);
});



test("quarantine event suppresses the immutable invalid reservation from future recovery pages", async () => {
    const store = memoryStore();
    const hashFn = async (value) => createHash("sha256").update(String(value), "utf8").digest("hex");
    const queryItemsFn = async ({ limit, offset }) => {
        const all = [...store.rows.values()].filter((row) =>
            row.recordType === "RAW_SOURCE_EVENT" &&
            row.status === "PENDING" &&
            row.environment === "synthetic-qa"
        );
        const items = all.slice(offset, offset + limit);
        return { items, totalCount: all.length, hasNext: offset + items.length < all.length };
    };
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        queryItemsFn,
        hashFn,
    });
    await adapter.reserveEvent(sample);
    await adapter.appendRecoveryEvent({
        record: sample,
        recoveryRunId: "quarantine-run-001",
        phase: "QUARANTINED",
        errorCode: "RAW_RECOVERY_RECORD_INVALID",
    });
    const page = await adapter.listPending({ limit: 10, offset: 0 });
    assert.equal(page.items.length, 0);
    assert.equal(page.scannedCount, 1);
    assert.equal(page.nextOffset, 1);
    assert.equal(page.hasMore, false);
    assert.equal(store.rows.size, 2);
    assert.equal(store.rows.get("raw_" + await hashFn(sample.eventKey)).status, "PENDING");
});


test("quarantine audit identity and content remain stable across recovery run IDs", async () => {
    const store = memoryStore();
    const hashFn = async (value) => createHash("sha256").update(String(value), "utf8").digest("hex");
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn,
    });
    const first = await adapter.appendRecoveryEvent({
        record: sample,
        recoveryRunId: "quarantine-run-first",
        phase: "QUARANTINED",
        errorCode: "RAW_RECOVERY_RECORD_INVALID",
    });
    const replay = await adapter.appendRecoveryEvent({
        record: sample,
        recoveryRunId: "quarantine-run-replay",
        phase: "QUARANTINED",
        errorCode: "RAW_RECOVERY_RECORD_INVALID",
    });
    assert.equal(first.created, true);
    assert.equal(replay.created, false);
    assert.equal(replay.item._id, first.item._id);
    assert.equal(replay.item.contentChecksum, first.item.contentChecksum);
    const envelope = JSON.parse(replay.item.serialized);
    assert.equal(envelope.rawPayload.recoveryRunId, "QUARANTINE");
});

test("recovery audit records satisfy the CMS insert policy including their deterministic recovery identity", async () => {
    const store = memoryStore();
    const hashFn = async (value) => createHash("sha256").update(String(value), "utf8").digest("hex");
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn,
    });
    const recovery = await adapter.appendRecoveryEvent({
        record: sample,
        recoveryRunId: "policy-recovery-run",
        phase: "ATTEMPT_STARTED",
    });
    assert.doesNotThrow(() => assertInsertAllowed(BUSINESS_COLLECTIONS.RAW_SOURCE_OUTBOX, recovery.item));
    assert.match(recovery.item._id, /^raw_[a-f0-9]{64}_recovery$/);
    assert.equal(recovery.item.status, "RECOVERY_EVENT");
});

test("delivery receipt payloadHash uses the same canonical rawPayload bytes as the reservation", async () => {
    const store = memoryStore();
    const hashFn = async (value) => createHash("sha256").update(String(value), "utf8").digest("hex");
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn,
    });
    await adapter.reserveEvent(sample);
    const receipt = await adapter.markDelivered({
        ...sample,
        transport: { itemId: "sp-canonical-hash-001" },
    });
    const rawPayload = JSON.parse(sample.serialized).rawPayload;
    assert.equal(
        receipt.payloadHash,
        createHash("sha256").update(serializeRawSourceEnvelope(rawPayload), "utf8").digest("hex")
    );
});
