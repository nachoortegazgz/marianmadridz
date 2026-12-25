import test from "node:test";
import assert from "node:assert/strict";
import {
    projectExecutionTrace,
    validateExecutionEvidence,
    executionTraceId,
} from "../executionTraceCore.js";

const valid = {
    _id: "TRACE_1234567890_DUAL_BOOKING_E2E_PASS",
    executionId: "123e4567-e89b-42d3-a456-426614174000",
    executionType: "BOOKING_E2E",
    scenarioId: "DUAL_BOOKING_E2E",
    status: "PASS",
    recordNature: "SYNTHETIC_TEST",
    environment: "WIX_LIVE_CMS",
    commitSha: "a".repeat(40),
    traceId: "execution:123e4567-e89b-42d3-a456-426614174000:DUAL_BOOKING_E2E",
    schemaVersion: "1",
    occurredAt: "2026-12-23T01:00:00.000Z",
    evidenceJson: {
        bookingPairReadBack: true,
        pairIntegrityVerified: true,
        tpvSaleReadBack: true,
        cashSessionReadBack: true,
        ledgerReadBack: true,
        graphReadBack: true,
        runtimeLayer: "E2E",
        recordCount: 2,
    },
};

test("execution trace projection emits only the fixed operational trace allowlist", () => {
    const projected = projectExecutionTrace({
        ...valid,
        email: "private@example.invalid",
        rawPayload: { contactId: "private" },
        unexpectedField: "not exported",
    });
    assert.ok(projected);
    assert.deepEqual(Object.keys(projected).sort(), [
        "commitSha", "environment", "evidenceJson", "executionId", "executionType",
        "occurredAt", "recordNature", "scenarioId", "schemaVersion", "status", "traceId",
    ]);
    assert.equal(JSON.stringify(projected).includes("private"), false);
});

test("legacy unverified and malformed records are never exported", () => {
    assert.equal(projectExecutionTrace({ ...valid, recordNature: "LEGACY_UNVERIFIED" }), null);
    assert.equal(projectExecutionTrace({ ...valid, status: "passed" }), null);
    assert.equal(projectExecutionTrace({ ...valid, environment: "synthetic" }), null);
    assert.equal(projectExecutionTrace({ ...valid, evidenceJson: { description: "free text" } }), null);
});

test("execution evidence rejects nested objects, free text, and unknown fields", () => {
    assert.throws(() => validateExecutionEvidence({ description: "PII or free text" }), /EXECUTION_TRACE_EVIDENCE_KEY_NOT_ALLOWED/);
    assert.throws(() => validateExecutionEvidence({ bookingPairReadBack: { ok: true } }), /EXECUTION_TRACE_EVIDENCE_BOOLEAN_INVALID/);
    assert.throws(() => validateExecutionEvidence({ recordCount: -1 }), /EXECUTION_TRACE_EVIDENCE_NUMBER_INVALID/);
});

test("execution trace identity is deterministic and state-specific", () => {
    const start = executionTraceId(valid.executionId, valid.scenarioId, "STARTED");
    const pass = executionTraceId(valid.executionId, valid.scenarioId, "PASS");
    assert.notEqual(start, pass);
    assert.equal(start, executionTraceId(valid.executionId, valid.scenarioId, "STARTED"));
});
