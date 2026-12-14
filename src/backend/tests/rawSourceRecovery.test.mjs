import test from "node:test";
import assert from "node:assert/strict";
import { recoverPendingRawSourceEvents } from "../exports/rawSourceRecovery.js";

const pending = {
    recordType: "RAW_SOURCE_EVENT",
    status: "PENDING",
    environment: "synthetic-qa",
    eventId: "evt-recovery-1",
    eventKey: "event-key-recovery-1",
    sourceDomain: "orders",
    occurredAt: "2026-12-14T00:00:00.000Z",
    relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
    fileName: "orders_CREATED_evt-recovery-1.json",
    serialized: "{\"schemaVersion\":\"1.0.0\"}",
    contentChecksum: "a".repeat(64),
};

function outboxWith({ items = [pending], appendRecoveryEvent = async () => ({ created: true }), markDelivered = async () => {} } = {}) {
    return {
        async appendRecoveryEvent(event) { return appendRecoveryEvent(event); },
        async listPending() {
            return { items, scannedCount: items.length, nextOffset: items.length, hasMore: false };
        },
        async markDelivered(record) { return markDelivered(record); },
    };
}

test("records attempt and verified outcome before appending delivery receipt", async () => {
    const calls = [];
    const result = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-test-001",
        outbox: outboxWith({
            appendRecoveryEvent: async ({ phase }) => { calls.push("audit:" + phase); return { created: true }; },
            markDelivered: async (record) => {
                calls.push("receipt");
                assert.equal(record.status, "DELIVERED");
                assert.equal(record.transport.itemId, "sp-item-1");
            },
        }),
        transport: async (artifact) => {
            calls.push("transport");
            assert.equal(artifact.serialized, pending.serialized);
            return { itemId: "sp-item-1", readBackVerified: true };
        },
    });
    assert.deepEqual(calls, [
        "audit:ATTEMPT_STARTED",
        "transport",
        "audit:DELIVERY_VERIFIED",
        "receipt",
    ]);
    assert.deepEqual(result, {
        status: "COMPLETED",
        attempted: 1,
        delivered: 1,
        pending: 0,
        failures: [],
        nextOffset: 1,
        hasMore: false,
    });
});

test("records delivery failure and keeps the original reservation pending", async () => {
    const phases = [];
    const result = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-failed-001",
        outbox: outboxWith({
            appendRecoveryEvent: async ({ phase }) => { phases.push(phase); return { created: true }; },
        }),
        transport: async () => {
            throw Object.assign(new Error("checksum"), { code: "RAW_GRAPH_READBACK_CHECKSUM_MISMATCH" });
        },
    });
    assert.deepEqual(phases, ["ATTEMPT_STARTED", "DELIVERY_FAILED"]);
    assert.equal(result.status, "PARTIAL");
    assert.equal(result.pending, 1);
    assert.equal(result.failures[0].errorCode, "RAW_GRAPH_READBACK_CHECKSUM_MISMATCH");
    assert.equal(result.failures[0].outcome, "FAILED");
});

test("records uncertain Graph outcome without appending a delivery receipt", async () => {
    const phases = [];
    let receipts = 0;
    const result = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-uncertain-001",
        outbox: outboxWith({
            appendRecoveryEvent: async ({ phase, errorCode }) => {
                phases.push({ phase, errorCode });
                return { created: true };
            },
            markDelivered: async () => { receipts++; },
        }),
        transport: async () => {
            throw Object.assign(new Error("network exhausted"), {
                code: "RAW_GRAPH_DELIVERY_OUTCOME_UNCERTAIN",
            });
        },
    });
    assert.deepEqual(phases.map((event) => event.phase), ["ATTEMPT_STARTED", "DELIVERY_UNCERTAIN"]);
    assert.equal(phases[1].errorCode, "RAW_GRAPH_DELIVERY_OUTCOME_UNCERTAIN");
    assert.equal(receipts, 0);
    assert.equal(result.status, "PARTIAL");
    assert.equal(result.pending, 1);
    assert.equal(result.failures[0].outcome, "UNCERTAIN");
});

test("records verified delivery but reports an unconfirmed immutable receipt", async () => {
    const phases = [];
    const result = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-receipt-001",
        outbox: outboxWith({
            appendRecoveryEvent: async ({ phase }) => { phases.push(phase); return { created: true }; },
            markDelivered: async () => {
                throw Object.assign(new Error("receipt timeout"), { code: "CMS_TIMEOUT" });
            },
        }),
        transport: async () => ({ itemId: "sp-item-receipt-pending", readBackVerified: true }),
    });
    assert.deepEqual(phases, ["ATTEMPT_STARTED", "DELIVERY_VERIFIED", "RECEIPT_UNCONFIRMED"]);
    assert.equal(result.status, "PARTIAL");
    assert.equal(result.pending, 1);
    assert.equal(result.failures[0].deliveryVerified, true);
    assert.equal(result.failures[0].errorCode, "RAW_OUTBOX_DELIVERY_RECEIPT_UNCONFIRMED");
    assert.equal(result.failures[0].causeCode, "CMS_TIMEOUT");
});

test("does not deliver or quarantine records outside synthetic QA", async () => {
    let appendCalls = 0;
    let transportCalls = 0;
    const result = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-nonqa-001",
        outbox: outboxWith({
            items: [{ ...pending, environment: "production" }],
            appendRecoveryEvent: async () => { appendCalls++; return { created: true }; },
        }),
        transport: async () => { transportCalls++; return {}; },
    });
    assert.equal(result.status, "PARTIAL");
    assert.equal(result.attempted, 0);
    assert.equal(result.failures[0].errorCode, "RAW_RECOVERY_RECORD_INVALID");
    assert.equal(appendCalls, 0);
    assert.equal(transportCalls, 0);
});

test("fails closed when the attempt audit cannot be appended", async () => {
    let transportCalls = 0;
    const result = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-audit-fail-001",
        outbox: outboxWith({
            appendRecoveryEvent: async () => {
                throw Object.assign(new Error("CMS offline"), { code: "CMS_OFFLINE" });
            },
        }),
        transport: async () => { transportCalls++; return { itemId: "must-not-run", readBackVerified: true }; },
    });
    assert.equal(transportCalls, 0);
    assert.equal(result.attempted, 0);
    assert.equal(result.failures[0].errorCode, "RAW_RECOVERY_ATTEMPT_AUDIT_FAILED");
    assert.equal(result.failures[0].auditErrorCode, "CMS_OFFLINE");
});

test("quarantines malformed but addressable synthetic QA reservations", async () => {
    const phases = [];
    const result = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-quarantine-001",
        outbox: outboxWith({
            items: [{ ...pending, serialized: null }],
            appendRecoveryEvent: async ({ phase }) => { phases.push(phase); return { created: true }; },
        }),
        transport: async () => { throw new Error("must not run"); },
    });
    assert.deepEqual(phases, ["QUARANTINED"]);
    assert.equal(result.attempted, 0);
    assert.equal(result.failures[0].errorCode, "RAW_RECOVERY_RECORD_INVALID");
});

test("reports outbox read failure without attempting delivery", async () => {
    const result = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-read-fail-001",
        outbox: {
            async appendRecoveryEvent() { return { created: true }; },
            async listPending() { throw Object.assign(new Error("offline"), { code: "CMS_OFFLINE" }); },
            async markDelivered() {},
        },
        transport: async () => { throw new Error("must not run"); },
    });
    assert.equal(result.status, "OUTBOX_READ_FAILED");
    assert.equal(result.failures[0].errorCode, "CMS_OFFLINE");
});

test("rejects malformed query responses and counts malformed reservations as pending", async () => {
    const malformed = { ...pending, environment: "production" };
    const result = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-invalid-001",
        outbox: outboxWith({ items: [malformed] }),
        transport: async () => { throw new Error("must not run"); },
    });
    assert.equal(result.pending, 1);
    const invalidResponse = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-invalid-response-001",
        outbox: {
            async appendRecoveryEvent() { return { created: true }; },
            async listPending() { return null; },
            async markDelivered() {},
        },
        transport: async () => { throw new Error("must not run"); },
    });
    assert.equal(invalidResponse.status, "OUTBOX_READ_FAILED");
    assert.equal(invalidResponse.failures[0].errorCode, "RAW_OUTBOX_RESPONSE_INVALID");
});

test("recovery advances past pages containing only already-delivered reservations", async () => {
    const offsets = [];
    let transportCalls = 0;
    const result = await recoverPendingRawSourceEvents({
        recoveryRunId: "run-paging-001",
        outbox: {
            async appendRecoveryEvent() { return { created: true }; },
            async listPending({ offset }) {
                offsets.push(offset);
                if (offset === 0) return { items: [], scannedCount: 25, nextOffset: 25, hasMore: true };
                return { items: [pending], scannedCount: 1, nextOffset: 26, hasMore: false };
            },
            async markDelivered() {},
        },
        transport: async () => {
            transportCalls++;
            return { itemId: "sp-item-page-2", readBackVerified: true };
        },
    });
    assert.deepEqual(offsets, [0, 25]);
    assert.equal(transportCalls, 1);
    assert.equal(result.delivered, 1);
    assert.equal(result.nextOffset, 26);
    assert.equal(result.hasMore, false);
});
