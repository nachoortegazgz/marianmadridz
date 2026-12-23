import test from "node:test";
import assert from "node:assert/strict";
import {
    projectQaE2eAnnotation,
    validateEvidence,
    annotationId,
} from "../qaE2eAnnotationsCore.js";

const valid = {
    _id: "QA_1234567890_DUAL_BOOKING_E2E_PASS",
    testRunId: "123e4567-e89b-42d3-a456-426614174000",
    qaMarker: "QA-20261223-ABCDEFG",
    scenarioId: "DUAL_BOOKING_E2E",
    status: "PASS",
    recordNature: "SYNTHETIC_TEST",
    environment: "WIX_LIVE_CMS",
    commitSha: "a".repeat(40),
    traceId: "qa-e2e:123e4567-e89b-42d3-a456-426614174000:DUAL_BOOKING_E2E",
    schemaVersion: "1",
    createdAt: "2026-12-23T01:00:00.000Z",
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

test("QA annotation projection emits only the fixed synthetic allowlist", () => {
    const projected = projectQaE2eAnnotation({
        ...valid,
        email: "private@example.invalid",
        rawPayload: { contactId: "private" },
        unexpectedField: "not exported",
    });
    assert.ok(projected);
    assert.deepEqual(Object.keys(projected).sort(), [
        "commitSha", "createdAt", "environment", "evidenceJson", "qaMarker",
        "recordNature", "scenarioId", "schemaVersion", "status", "testRunId", "traceId",
    ]);
    assert.equal(JSON.stringify(projected).includes("private"), false);
});

test("legacy/noncanonical rows are not exportable", () => {
    assert.equal(projectQaE2eAnnotation({ ...valid, status: "passed" }), null);
    assert.equal(projectQaE2eAnnotation({ ...valid, recordNature: "qa-evidence" }), null);
    assert.equal(projectQaE2eAnnotation({ ...valid, environment: "synthetic" }), null);
    assert.equal(projectQaE2eAnnotation({ ...valid, evidenceJson: { description: "free text" } }), null);
});

test("QA evidence rejects nested objects, free text, and unknown fields", () => {
    assert.throws(() => validateEvidence({ description: "PII or free text" }), /QA_E2E_EVIDENCE_KEY_NOT_ALLOWED/);
    assert.throws(() => validateEvidence({ bookingPairReadBack: { ok: true } }), /QA_E2E_EVIDENCE_BOOLEAN_INVALID/);
    assert.throws(() => validateEvidence({ recordCount: -1 }), /QA_E2E_EVIDENCE_NUMBER_INVALID/);
});

test("annotation identity is deterministic and state-specific", () => {
    const start = annotationId(valid.testRunId, valid.scenarioId, "STARTED");
    const pass = annotationId(valid.testRunId, valid.scenarioId, "PASS");
    assert.notEqual(start, pass);
    assert.equal(start, annotationId(valid.testRunId, valid.scenarioId, "STARTED"));
});
