import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeRawSourceEventCore } from "../exports/rawSourceWriterCore.js";
import { recoverPendingRawSourceEvents } from "../exports/rawSourceRecovery.js";
import { runRawSourceRecoveryWithLock } from "../exports/rawSourceRecoveryLock.js";
import { wixDataMock } from "./loader.mjs";

const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex");

function makeOutbox(initial = []) {
    const records = [...initial];
    const audit = [];
    const receipts = [];
    return {
        records, audit, receipts,
        async reserveEvent(record) {
            records.push({ ...record, recordType: "RAW_SOURCE_EVENT", status: "PENDING" });
            return { created: true, item: records[records.length - 1] };
        },
        async listPending({ limit = 25, offset = 0 } = {}) {
            const items = records.filter((row) => row.status === "PENDING").slice(offset, offset + limit);
            return { items, scannedCount: items.length, nextOffset: offset + items.length, hasMore: false };
        },
        async appendRecoveryEvent(event) { audit.push(event); return { created: true }; },
        async markDelivered(record) {
            const receipt = Object.freeze({ eventKey: record.eventKey, status: "DELIVERED", itemId: record.transport.itemId });
            receipts.push(receipt);
            return receipt;
        },
    };
}

test.beforeEach(() => wixDataMock._reset());

test("integrated synthetic producer -> append-only reservation -> CAS lock -> Graph mock read-back -> receipt", async () => {
    const outbox = makeOutbox();
    const producer = await writeRawSourceEventCore({
        schemaVersion: "1.0.0",
        eventId: "booking-e2e-001",
        eventType: "BOOKING_CONFIRMED",
        sourceSystem: "WIX_BOOKINGS",
        sourceDomain: "bookings",
        sourceRecordId: "booking-e2e-001",
        occurredAt: "2026-12-14T10:00:00.000Z",
        environment: "synthetic-qa",
        rawPayload: { bookingId: "booking-e2e-001", status: "CONFIRMED", synthetic: true },
    }, { outbox }, { captureOnly: true });

    assert.equal(producer.status, "CAPTURED_LOCAL");
    assert.equal(outbox.records.length, 1);
    const original = outbox.records[0];
    const phases = [];
    const result = await runRawSourceRecoveryWithLock({
        ownerToken: ["raw-e2e", "worker-001"].join("-"),
        outbox,
        limit: 25,
        recover: (args) => recoverPendingRawSourceEvents({
            ...args,
            outbox,
            transport: async ({ serialized, contentChecksum }) => {
                const readBackChecksum = sha256(serialized);
                assert.equal(readBackChecksum, contentChecksum);
                return { itemId: "graph-mock-item-001", readBackVerified: true, readBackChecksum };
            },
        }),
    });

    assert.equal(result.status, "COMPLETED");
    assert.equal(result.attempted, 1);
    assert.equal(result.delivered, 1);
    assert.equal(result.lockReleased, true);
    assert.deepEqual(outbox.audit.map((entry) => entry.phase), ["ATTEMPT_STARTED", "DELIVERY_VERIFIED"]);
    assert.equal(outbox.receipts.length, 1);
    assert.equal(outbox.records[0], original);
    assert.equal(outbox.records[0].status, "PENDING", "original reservation remains immutable");
});

test("integrated persistent failure creates an immutable quarantine event and never calls Graph", async () => {
    const malformed = {
        recordType: "RAW_SOURCE_EVENT",
        status: "PENDING",
        environment: "synthetic-qa",
        eventId: "booking-e2e-quarantine-001",
        eventKey: "a".repeat(64),
        contentChecksum: "b".repeat(64),
        serialized: null,
        occurredAt: new Date("2026-12-14T10:00:00.000Z"),
    };
    const outbox = makeOutbox([malformed]);
    let graphCalls = 0;
    const result = await runRawSourceRecoveryWithLock({
        ownerToken: ["raw-e2e", "quarantine-001"].join("-"),
        outbox,
        recover: (args) => recoverPendingRawSourceEvents({
            ...args,
            outbox,
            transport: async () => { graphCalls++; throw new Error("must not be called"); },
        }),
    });
    assert.equal(result.lockReleased, true);
    assert.equal(result.attempted, 0);
    assert.equal(graphCalls, 0);
    assert.deepEqual(outbox.audit.map((entry) => entry.phase), ["QUARANTINED"]);
    assert.equal(outbox.records[0], malformed, "quarantine is an event; source row is untouched");
});
