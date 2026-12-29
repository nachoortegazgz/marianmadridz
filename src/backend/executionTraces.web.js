import { Permissions, webMethod } from "wix-web-module";
import { assertSyntheticExecutionTraceRemovalAllowed } from "backend/dataAccessPolicy";
import { requireTpvStaffCollaboratorAccess, requireTpvMarianManager } from "backend/security";
import {
    insertItem, CONSISTENCY, getItem, queryItems, removeSyntheticExecutionTrace,
} from "backend/dataAccess";
import {
    EXECUTION_TRACE_COLLECTION,
    EXECUTION_TRACE_SCHEMA_VERSION,
    executionTraceId,
    projectExecutionTrace,
    sameExecutionTraceIdentity,
    validateExecutionCommitSha,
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
        const environment = "RUNTIME";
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
        const executionId = validateExecutionId(input.executionId);
        const pageLimit = 100;
        const maxPages = 100;
        const items = [];
        let page = await queryItems({
            dataCollectionId: COLLECTION,
            filter: { executionId: { $eq: executionId } },
            sort: [{ fieldName: "scenarioId", order: "ASC" }],
            limit: pageLimit,
            offset: 0,
            consistency: CONSISTENCY.STRONG,
        });
        let pageCount = 1;
        if (!Array.isArray(page?.items)) fail("EXECUTION_TRACE_READ_RESPONSE_INVALID");
        items.push(...page.items);
        while (page.hasNext) {
            if (pageCount >= maxPages || typeof page.next !== "function") {
                fail("EXECUTION_TRACE_READ_PAGE_LIMIT_EXCEEDED");
            }
            page = await page.next();
            pageCount++;
            if (!Array.isArray(page?.items)) fail("EXECUTION_TRACE_READ_RESPONSE_INVALID");
            items.push(...page.items);
        }
        const traces = items.map(projectExecutionTrace).filter(Boolean);
        const unverifiedCount = items.filter((item) => item?.recordNature === "LEGACY_UNVERIFIED").length;
        return { status: "OK", executionId, count: traces.length, unverifiedCount, traces };
    }
);


/**
 * Manager-only reset of one controlled synthetic Runtime execution.
 * No operational or legacy record can pass the DAL scope checks.
 */
export const cleanupSyntheticExecutionTraces = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        await requireTpvMarianManager();
        const executionId = validateExecutionId(input.executionId);
        const sourceMarker = validateExecutionSourceMarker(input.sourceMarker);
        const pageLimit = 100;
        const maxPages = 20;
        const items = [];
        let page = await queryItems({
            dataCollectionId: COLLECTION,
            filter: { executionId: { $eq: executionId } },
            sort: [{ fieldName: "scenarioId", order: "ASC" }],
            limit: pageLimit,
            offset: 0,
            consistency: CONSISTENCY.STRONG,
        });
        let pageCount = 1;
        items.push(...page.items);
        while (page.hasNext) {
            if (pageCount >= maxPages || typeof page.next !== "function") {
                fail("EXECUTION_TRACE_CLEANUP_PAGE_LIMIT_EXCEEDED");
            }
            page = await page.next();
            pageCount++;
            items.push(...page.items);
        }
        for (const item of items) {
            assertSyntheticExecutionTraceRemovalAllowed(COLLECTION, item._id, item, {
                executionId,
                sourceMarker,
            });
        }
        const removed = [];
        for (const item of items) {
            const row = await removeSyntheticExecutionTrace(item._id, { executionId, sourceMarker });
            removed.push(row._id);
        }
        return { status: "OK", executionId, deleted: removed.length, ids: removed };
    }
);
