import { Permissions, webMethod } from "wix-web-module";
import {
    adminDraftInsertItem,
    adminDraftRemoveItem,
    CONSISTENCY,
    getItem,
    queryItems,
} from "backend/dataAccess";
import {
    annotationId,
    QA_E2E_COLLECTION,
    projectQaE2eAnnotation,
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

const COLLECTION = QA_E2E_COLLECTION;

// Preserve the inherited QA batch as immutable evidence, including if legacy IDs
// are ever admitted by a future schema migration.
const PROTECTED_QA_EVIDENCE_RUN_IDS = new Set([
    "TPV-1797976047595",
]);

function assertQaEvidenceRunIsMutable(testRunId) {
    const normalized = String(testRunId || "").trim();
    if (PROTECTED_QA_EVIDENCE_RUN_IDS.has(normalized)) {
        fail("QA_E2E_CLEANUP_EVIDENCE_PROTECTED");
    }
}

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
            const safeAnnotation = projectQaE2eAnnotation(existing);
            if (!safeAnnotation) fail("QA_E2E_ANNOTATION_PROJECTION_INVALID");
            return { status: "OK", idempotent: true, annotation: safeAnnotation };
        }

        try {
            const annotation = await adminDraftInsertItem(COLLECTION, expected, {
                traceId,
                authorizedBy: "WixTpvMemberRole",
            });
            const safeAnnotation = projectQaE2eAnnotation(annotation);
            if (!safeAnnotation) fail("QA_E2E_ANNOTATION_PROJECTION_INVALID");
            return { status: "OK", idempotent: false, annotation: safeAnnotation };
        } catch (error) {
            const readback = await getItem(COLLECTION, expected._id, CONSISTENCY.STRONG);
            if (readback && sameQaAnnotationIdentity(readback, expected)) {
                const safeAnnotation = projectQaE2eAnnotation(readback);
                if (!safeAnnotation) fail("QA_E2E_ANNOTATION_PROJECTION_INVALID");
                return { status: "OK", idempotent: true, annotation: safeAnnotation };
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
            count: result.items.filter((item) => projectQaE2eAnnotation(item)).length,
            annotations: result.items.map(projectQaE2eAnnotation).filter(Boolean),
        };
    }
);

export const cleanupQaE2eAnnotations = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const authorizationTraceId = "qa-e2e-cleanup-auth";
        await requireTpvMarianManager(authorizationTraceId);
        assertQaEvidenceRunIsMutable(input.testRunId);
        const testRunId = validateTestRunId(input.testRunId);
        const traceId = "qa-e2e-cleanup:" + testRunId;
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
            !projectQaE2eAnnotation(item))) {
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
