import { insertItem, getItem, CONSISTENCY } from "backend/dataAccess";
import {
    EXECUTION_TRACE_COLLECTION,
    EXECUTION_TRACE_SCHEMA_VERSION,
    executionTraceId,
    projectExecutionTrace,
    sameExecutionTraceIdentity,
    validateExecutionCommitSha,
    validateExecutionEnvironment,
    validateExecutionEvidence,
    validateExecutionId,
    validateExecutionStatus,
    validateExecutionSourceMarker,
    validateExecutionTraceId,
    validateExecutionType,
    validateScenarioId,
} from "backend/executionTraceCore";

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

/**
 * Backend-only append path for trusted operational producers.
 * Never expose this function through a WebMethod or accept caller-controlled nature.
 */
export async function appendOperationalExecutionTrace(input = {}) {
    const executionId = validateExecutionId(input.executionId);
    const executionType = validateExecutionType(input.executionType);
    const scenarioId = validateScenarioId(input.scenarioId);
    const status = validateExecutionStatus(input.status);
    const environment = validateExecutionEnvironment(input.environment || "PRODUCTION");
    const traceId = validateExecutionTraceId(input.traceId);
    const sourceMarker = validateExecutionSourceMarker(input.sourceMarker);
    const evidenceJson = validateExecutionEvidence(input.evidenceJson || {});
    const commitSha = input.commitSha ? validateExecutionCommitSha(input.commitSha) : undefined;
    const occurredAt = input.occurredAt == null ? new Date() : new Date(input.occurredAt);
    if (!Number.isFinite(occurredAt.getTime())) fail("EXECUTION_TRACE_OCCURRED_AT_INVALID");

    const expected = {
        _id: executionTraceId(executionId, scenarioId, status),
        executionId,
        executionType,
        scenarioId,
        status,
        recordNature: "OPERATIONAL_TRACE",
        environment,
        traceId,
        sourceMarker,
        schemaVersion: EXECUTION_TRACE_SCHEMA_VERSION,
        occurredAt,
        evidenceJson,
    };
    if (commitSha) expected.commitSha = commitSha;

    const existing = await getItem(EXECUTION_TRACE_COLLECTION, expected._id, CONSISTENCY.STRONG);
    if (existing) {
        if (!sameExecutionTraceIdentity(existing, expected)) fail("EXECUTION_TRACE_IDEMPOTENCY_CONFLICT");
        const trace = projectExecutionTrace(existing);
        if (!trace) fail("EXECUTION_TRACE_PROJECTION_INVALID");
        return { status: "OK", idempotent: true, trace };
    }

    try {
        await insertItem(EXECUTION_TRACE_COLLECTION, expected);
    } catch (error) {
        const readback = await getItem(EXECUTION_TRACE_COLLECTION, expected._id, CONSISTENCY.STRONG);
        if (!readback || !sameExecutionTraceIdentity(readback, expected)) throw error;
        const trace = projectExecutionTrace(readback);
        if (!trace) fail("EXECUTION_TRACE_PROJECTION_INVALID");
        return { status: "OK", idempotent: true, trace };
    }

    const readback = await getItem(EXECUTION_TRACE_COLLECTION, expected._id, CONSISTENCY.STRONG);
    if (!readback || !sameExecutionTraceIdentity(readback, expected)) fail("EXECUTION_TRACE_READBACK_MISMATCH");
    const trace = projectExecutionTrace(readback);
    if (!trace) fail("EXECUTION_TRACE_PROJECTION_INVALID");
    return { status: "OK", idempotent: false, trace };
}
