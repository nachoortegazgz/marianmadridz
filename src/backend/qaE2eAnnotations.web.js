import { Permissions, webMethod } from "wix-web-module";
import {
    adminDraftInsertItem,
    adminDraftRemoveItem,
    CONSISTENCY,
    getItem,
    queryItems,
} from "backend/dataAccess";
import { BUSINESS_COLLECTIONS } from "backend/internalConfig";
import {
    annotationId,
    QA_E2E_ENVIRONMENT,
    QA_E2E_RECORD_NATURE,
    QA_E2E_SCHEMA_VERSION,
    sameQaAnnotationIdentity,
    validateAnnotationStatus,
    validateCommitSha,
    validateEvidence,
    validateQaMarker,
    validateScenarioId,
    validateTestRunId,
    validateTraceId,
} from "backend/qaE2eAnnotationsCore";
import { requireTpvMarianManager, requireTpvStaffCollaboratorAccess } from "backend/security";
import { isQaMarker } from "backend/qaRecordMarker";

const COLLECTION = BUSINESS_COLLECTIONS.QA_E2E_ANNOTATIONS;

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

export const createQaE2eAnnotation = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const testRunId = validateTestRunId(input.testRunId);
        const scenarioId = validateScenarioId(input.scenarioId);
        const qaMarker = validateQaMarker(input.qaMarker);
        const status = validateAnnotationStatus(input.status);
        const commitSha = validateCommitSha(input.commitSha);
        const traceId = input.traceId == null || input.traceId === ""
            ? "qa-e2e:" + testRunId + ":" + scenarioId
            : validateTraceId(input.traceId);
        const evidenceJson = validateEvidence(input.evidenceJson || {});
        await requireTpvStaffCollaboratorAccess(traceId);

        const expected = {
            _id: annotationId(testRunId, scenarioId, status),
            testRunId,
            qaMarker,
            scenarioId,
            status,
            recordNature: QA_E2E_RECORD_NATURE,
            environment: QA_E2E_ENVIRONMENT,
            commitSha,
            traceId,
            schemaVersion: QA_E2E_SCHEMA_VERSION,
            createdAt: new Date(),
            evidenceJson,
        };

        const existing = await getItem(COLLECTION, expected._id, CONSISTENCY.STRONG);
        if (existing) {
            if (!sameQaAnnotationIdentity(existing, expected)) {
                fail("QA_E2E_IDEMPOTENCY_CONFLICT");
            }
            return { status: "OK", idempotent: true, annotation: existing };
        }

        try {
            const annotation = await adminDraftInsertItem(COLLECTION, expected, {
                traceId,
                authorizedBy: "WixTpvMemberRole",
            });
            return { status: "OK", idempotent: false, annotation };
        } catch (error) {
            const readback = await getItem(COLLECTION, expected._id, CONSISTENCY.STRONG);
            if (readback && sameQaAnnotationIdentity(readback, expected)) {
                return { status: "OK", idempotent: true, annotation: readback };
            }
            throw error;
        }
    }
);

export const readQaE2eAnnotations = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const testRunId = validateTestRunId(input.testRunId);
        await requireTpvMarianManager("qa-e2e-read:" + testRunId);
        const result = await queryItems({
            dataCollectionId: COLLECTION,
            filter: { testRunId: { $eq: testRunId } },
            sort: [{ fieldName: "scenarioId", order: "ASC" }],
            limit: 100,
            offset: 0,
            consistency: CONSISTENCY.STRONG,
        });
        if (result.hasNext) fail("QA_E2E_READ_PAGE_LIMIT_EXCEEDED");
        return {
            status: "OK",
            testRunId,
            count: result.items.length,
            annotations: result.items,
        };
    }
);

export const cleanupQaE2eAnnotations = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const testRunId = validateTestRunId(input.testRunId);
        const traceId = "qa-e2e-cleanup:" + testRunId;
        await requireTpvMarianManager(traceId);
        const result = await queryItems({
            dataCollectionId: COLLECTION,
            filter: { testRunId: { $eq: testRunId } },
            sort: [{ fieldName: "scenarioId", order: "ASC" }],
            limit: 100,
            offset: 0,
            consistency: CONSISTENCY.STRONG,
        });
        if (result.hasNext) fail("QA_E2E_CLEANUP_PAGE_LIMIT_EXCEEDED");
        const targets = result.items;
        if (targets.some(item => item.testRunId !== testRunId ||
            item.recordNature !== QA_E2E_RECORD_NATURE ||
            item.environment !== QA_E2E_ENVIRONMENT ||
            !isQaMarker(item.qaMarker))) {
            fail("QA_E2E_CLEANUP_SCOPE_MISMATCH");
        }
        const removed = [];
        for (const item of targets) {
            const resultItem = await adminDraftRemoveItem(COLLECTION, item._id, {
                expectedUpdatedDate: item._updatedDate,
                traceId,
                authorizedBy: "WixTpvOwnerRole",
            });
            removed.push(resultItem._id);
        }
        const verify = await queryItems({
            dataCollectionId: COLLECTION,
            filter: { testRunId: { $eq: testRunId } },
            limit: 100,
            offset: 0,
            consistency: CONSISTENCY.STRONG,
        });
        if (verify.items.length !== 0 || verify.hasNext) fail("QA_E2E_CLEANUP_READBACK_FAILED");
        return { status: "OK", testRunId, removedCount: removed.length, removedIds: removed };
    }
);
