import test from "node:test";
import assert from "node:assert/strict";
import {
    EXECUTION_TRACE_COLLECTION,
    EXECUTION_TRACE_SCHEMA_VERSION,
    executionTraceId,
    projectExecutionTrace,
    sameExecutionTraceIdentity,
    validateExecutionEvidence,
    validateExecutionId,
    validateExecutionStatus,
} from "../executionTraceCore.js";

const executionId = "123e4567-e89b-42d3-a456-426614174000";
const valid = {
    _id: "TRACE_123e4567e89b42d3a456426614174000_TPV-E2E-RUN_PASS",
    executionId,
    executionType: "TPV_E2E",
    scenarioId: "TPV-E2E-RUN",
    status: "PASS",
    recordNature: "SYNTHETIC_TEST",
    environment: "WIX_TEST_SITE",
    commitSha: "a".repeat(40),
    traceId: "execution-trace:" + executionId,
    sourceMarker: "QA-20261225-ABCDEFG",
    schemaVersion: EXECUTION_TRACE_SCHEMA_VERSION,
    occurredAt: "2026-12-25T00:00:00.000Z",
    evidenceJson: { runtimeLayer: "E2E", cashSessionReadBack: true, recordCount: 2 },
    customerEmail: "must-not-be-exported@example.invalid",
};

test("execution traces use the permanent CMS collection", () => {
    assert.equal(EXECUTION_TRACE_COLLECTION, "TrazabilidadEjecuciones");
});

test("execution trace projection is PII-free and preserves the marker for readback", () => {
    const projected = projectExecutionTrace(valid);
    assert.ok(projected);
    assert.equal(projected.sourceMarker, valid.sourceMarker);
    assert.equal(projected.executionId, executionId);
    assert.equal(projected.occurredAt, valid.occurredAt);
    assert.equal(Object.hasOwn(projected, "customerEmail"), false);
});

test("unverified legacy and malformed execution rows are not projected", () => {
    assert.equal(projectExecutionTrace({ ...valid, recordNature: "LEGACY_UNVERIFIED" }), null);
    assert.equal(projectExecutionTrace({ ...valid, environment: "UNKNOWN" }), null);
    assert.equal(projectExecutionTrace({ ...valid, sourceMarker: "" }), null);
    assert.equal(projectExecutionTrace({ ...valid, schemaVersion: "99" }), null);
});

test("execution identifiers and statuses are validated and normalized", () => {
    assert.equal(validateExecutionId(executionId.toUpperCase()), executionId);
    assert.equal(validateExecutionStatus("pass"), "PASS");
    assert.throws(() => validateExecutionId("not-a-uuid"), { code: "EXECUTION_TRACE_ID_INVALID" });
    assert.throws(() => validateExecutionStatus("UNKNOWN"), { code: "EXECUTION_TRACE_STATUS_INVALID" });
    assert.equal(
        executionTraceId(executionId, "TPV-E2E-RUN", "PASS"),
        valid._id,
    );
});

test("evidence allowlist rejects PII and invalid types", () => {
    assert.deepEqual(validateExecutionEvidence({ recordCount: 3, cashSessionReadBack: true }), {
        cashSessionReadBack: true,
        recordCount: 3,
    });
    assert.throws(() => validateExecutionEvidence({ customerEmail: "x" }), {
        code: "EXECUTION_TRACE_EVIDENCE_KEY_NOT_ALLOWED",
    });
    assert.throws(() => validateExecutionEvidence({ recordCount: -1 }), {
        code: "EXECUTION_TRACE_EVIDENCE_NUMBER_INVALID",
    });
});

test("idempotency identity rejects different payloads for the same trace key", () => {
    const expected = {
        executionId,
        executionType: "TPV_E2E",
        scenarioId: "TPV-E2E-RUN",
        status: "PASS",
        recordNature: "SYNTHETIC_TEST",
        environment: "WIX_TEST_SITE",
        commitSha: "a".repeat(40),
        traceId: "execution-trace:" + executionId,
        sourceMarker: "QA-20261225-ABCDEFG",
        schemaVersion: "1",
        evidenceJson: { cashSessionReadBack: true },
    };
    assert.equal(sameExecutionTraceIdentity(expected, expected), true);
    assert.equal(sameExecutionTraceIdentity(expected, { ...expected, status: "FAIL" }), false);
});


test("execution trace readers keep pagination bounded above the first 100 rows", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(new URL("../executionTraces.web.js", import.meta.url), "utf8");
    assert.match(source, /const pageLimit = 100;/);
    assert.match(source, /const maxPages = 100;/);
    assert.match(source, /EXECUTION_TRACE_READ_PAGE_LIMIT_EXCEEDED/);
    assert.match(source, /EXECUTION_TRACE_CLEANUP_PAGE_LIMIT_EXCEEDED/);
});
