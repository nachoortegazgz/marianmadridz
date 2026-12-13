import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRawSourceOutboxAdapter } from "../exports/rawSourceOutbox.js";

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

const sample = {
    eventKey: "6:WIX_V2|5:orders|8:event-001|0:",
    eventId: "event-001",
    sourceDomain: "orders",
    environment: "synthetic-qa",
    occurredAt: "2026-12-13T10:00:00Z",
    relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
    fileName: "orders_CREATED_event-001.json",
    contentChecksum: "a".repeat(64),
    eventType: "ORDER_CREATED",
    serialized: JSON.stringify({ schemaVersion: "1.0.0", eventType: "ORDER_CREATED", rawPayload: { orderId: "synthetic-order-001" } }),
    status: "PENDING",
};

test("raw outbox reserves event with deterministic ID and append-only pending record", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn: async () => "b".repeat(64),
    });
    const result = await adapter.reserveEvent(sample);
    assert.equal(result.created, true);
    assert.equal(result.item._id, "raw_" + "b".repeat(64));
    assert.equal(result.item.status, "PENDING");
    assert.equal(result.item.recordType, "RAW_SOURCE_EVENT");
    assert.ok(result.item.occurredAt instanceof Date);
    assert.equal(result.item.idempotencyKey, sample.eventKey);
    assert.equal(result.item.schemaVersion, "1.0.0");
    assert.deepEqual(result.item.payload, { orderId: "synthetic-order-001" });
    assert.equal(result.item.eventType, "ORDER_CREATED");
    assert.equal(result.item.transportItemId, undefined);
    assert.equal(result.item.attempt, undefined);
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

test("delivery receipt is a separate immutable row", async () => {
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
    assert.equal(receipt._id, "raw_" + "f".repeat(64) + "_delivered_1");
    assert.equal(receipt.recordType, "RAW_SOURCE_DELIVERY_RECEIPT");
    assert.equal(receipt.transportItemId, "graph-item-1");
    assert.equal(receipt.idempotencyKey, sample.eventKey);
    assert.equal(receipt.schemaVersion, "1.0.0");
    assert.deepEqual(receipt.payload, { orderId: "synthetic-order-001" });
    assert.equal(receipt.serialized, sample.serialized);
    assert.equal(receipt.attempt, 1);
    assert.equal(store.rows.size, 2);
    assert.equal(store.rows.get("raw_" + "f".repeat(64)).status, "PENDING");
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
    };
    await adapter.reserveEvent(second);
    const page = await adapter.listPending({ limit: 10, offset: 0 });
    assert.equal(page.items.length, 1);
    assert.equal(page.items[0].eventId, "event-002");
    assert.equal(page.scannedCount, 2);
    assert.equal(page.nextOffset, 2);
    assert.equal(page.hasMore, false);
});


test("delivery receipt rejects a missing Graph item ID", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn: async () => "9".repeat(64),
    });
    await assert.rejects(
        adapter.markDelivered(sample),
        (error) => error.code === "RAW_OUTBOX_TRANSPORT_ITEM_ID_REQUIRED"
    );
    assert.equal(store.rows.size, 0);
});

test("reservation rejects an envelope without the required physical payload contract", async () => {
    const store = memoryStore();
    const adapter = createRawSourceOutboxAdapter({
        getItemFn: store.getItem,
        insertItemFn: store.insertItem,
        hashFn: async () => "8".repeat(64),
    });
    await assert.rejects(
        adapter.reserveEvent({ ...sample, serialized: "{\\"schemaVersion\\":\\"1.0.0\\"}" }),
        (error) => error.code === "RAW_OUTBOX_ENVELOPE_FIELDS_INVALID"
    );
    assert.equal(store.rows.size, 0);
});
