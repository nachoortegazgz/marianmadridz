import { Permissions, webMethod } from "wix-web-module";
import { requireTpvStaffCollaboratorAccess, requireTpvMarianManager } from "backend/security";
import {
    insertItem, CONSISTENCY, getItem, queryItems,
} from "backend/dataAccess";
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
    validateExecutionSourceMarker,
    validateExecutionStatus,
    validateExecutionTraceId,
    validateExecutionType,
    validateScenarioId,
} from "backend/executionTraceCore";

const COLLECTION = EXECUTION_TRACE_COLLECTION;

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

export const createExecutionTrace = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        await requireTpvStaffCollaboratorAccess();
        const executionId = validateExecutionId(input.executionId);
        const executionType = validateExecutionType(input.executionType || "TPV_E2E");
        const scenarioId = validateScenarioId(input.scenarioId);
        const sourceMarker = validateExecutionSourceMarker(input.sourceMarker);
        const status = validateExecutionStatus(input.status);
        const commitSha = validateExecutionCommitSha(input.commitSha);
        const environment = validateExecutionEnvironment(input.environment || "RUNTIME");
        const traceId = input.traceId == null || input.traceId === ""
            ? "execution:" + executionId + ":" + scenarioId
            : validateExecutionTraceId(input.traceId);
        const evidenceJson = validateExecutionEvidence(input.evidenceJson || {});
        const expected = {
            _id: executionTraceId(executionId, scenarioId, status),
            executionId,
            executionType,
            scenarioId,
            status,
            recordNature: "SYNTHETIC_TEST",
            environment,
            commitSha,
            traceId,
            sourceMarker,
            schemaVersion: EXECUTION_TRACE_SCHEMA_VERSION,
            occurredAt: new Date(),
            evidenceJson,
        };

        const existing = await getItem(COLLECTION, expected._id, CONSISTENCY.STRONG);
        if (existing) {
            if (!sameExecutionTraceIdentity(existing, expected)) fail("EXECUTION_TRACE_IDEMPOTENCY_CONFLICT");
            const trace = projectExecutionTrace(existing);
            if (!trace) fail("EXECUTION_TRACE_PROJECTION_INVALID");
            return { status: "OK", idempotent: true, trace };
        }

        try {
            await insertItem(COLLECTION, expected);
        } catch (error) {
            const readback = await getItem(COLLECTION, expected._id, CONSISTENCY.STRONG);
            if (!readback || !sameExecutionTraceIdentity(readback, expected)) throw error;
            const trace = projectExecutionTrace(readback);
            if (!trace) fail("EXECUTION_TRACE_PROJECTION_INVALID");
            return { status: "OK", idempotent: true, trace };
        }

        const readback = await getItem(COLLECTION, expected._id, CONSISTENCY.STRONG);
        if (!readback || !sameExecutionTraceIdentity(readback, expected)) fail("EXECUTION_TRACE_READBACK_MISMATCH");
        const trace = projectExecutionTrace(readback);
        if (!trace) fail("EXECUTION_TRACE_PROJECTION_INVALID");
        return { status: "OK", idempotent: false, trace };
    }
);

export const readExecutionTraces = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        await requireTpvMarianManager();
        const executionId = String(input.executionId || "").trim();
        if (!/^[A-Za-z0-9._:-]{1,80}$/.test(executionId)) fail("EXECUTION_TRACE_LOOKUP_ID_INVALID");
        const result = await queryItems({
            dataCollectionId: COLLECTION,
            filter: { executionId: { $eq: executionId } },
            sort: [{ fieldName: "scenarioId", order: "ASC" }],
            limit: 100,
            offset: 0,
            consistency: CONSISTENCY.STRONG,
        });
        if (result.hasNext) fail("EXECUTION_TRACE_READ_PAGE_LIMIT_EXCEEDED");
        const traces = result.items.map(projectExecutionTrace).filter(Boolean);
        const unverifiedCount = result.items.filter((item) => item?.recordNature === "LEGACY_UNVERIFIED").length;
        return { status: "OK", executionId, count: traces.length, unverifiedCount, traces };
    }
);
