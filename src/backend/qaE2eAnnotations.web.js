import { Permissions, webMethod } from "wix-web-module";
import { requireMarianManager } from "backend/security";
import {
    adminDraftInsertItem,
    adminDraftRemoveItem,
    CONSISTENCY,
    getItem,
    queryItems,
} from "backend/dataAccess";
import { isQaMarker } from "backend/qaRecordMarker";

const COLLECTION = "QAE2ESimulaciones";
const ENVIRONMENT = "WIX_LIVE_CMS";
const RECORD_NATURE = "SYNTHETIC_TEST";
const SCHEMA_VERSION = "1";
const STATUSES = new Set(["STARTED", "PASS", "FAIL", "BLOCKED"]);
const SCENARIO_PATTERN = /^[A-Z0-9][A-Z0-9._-]{2,79}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA_PATTERN = /^[0-9a-f]{40}$/i;
const TRACE_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const ERROR_CODE_PATTERN = /^[A-Z0-9_]{2,80}$/;
const ALLOWED_EVIDENCE_KEYS = new Set([
    "bookingCreated",
    "bookingConfirmed",
    "projectionReadBack",
    "libraryReadBack",
    "notificationRequested",
    "slotReleased",
    "recordCount",
    "durationMs",
    "errorCode",
    "runtimeLayer",
]);

function fail(code) {
    const error = new Error(code);
    error.code = code;
    return error;
}

function validateTestRunId(value) {
    const normalized = String(value || "").trim().toLowerCase();
    if (!UUID_PATTERN.test(normalized)) throw fail("QA_E2E_TEST_RUN_ID_INVALID");
    return normalized;
}

function validateEvidence(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw fail("QA_E2E_EVIDENCE_OBJECT_REQUIRED");
    }
    const entries = Object.entries(value);
    if (entries.length > ALLOWED_EVIDENCE_KEYS.size ||
        entries.some(([key]) => !ALLOWED_EVIDENCE_KEYS.has(key))) {
        throw fail("QA_E2E_EVIDENCE_KEY_NOT_ALLOWED");
    }
    for (const [key, entry] of entries) {
        if (["bookingCreated", "bookingConfirmed", "projectionReadBack", "libraryReadBack",
            "notificationRequested", "slotReleased"].includes(key)) {
            if (typeof entry !== "boolean") throw fail("QA_E2E_EVIDENCE_BOOLEAN_INVALID");
        } else if (["recordCount", "durationMs"].includes(key)) {
            if (!Number.isSafeInteger(entry) || entry < 0) throw fail("QA_E2E_EVIDENCE_NUMBER_INVALID");
        } else if (key === "errorCode") {
            if (typeof entry !== "string" || !ERROR_CODE_PATTERN.test(entry)) {
                throw fail("QA_E2E_EVIDENCE_ERROR_CODE_INVALID");
            }
        } else if (key === "runtimeLayer") {
            if (!["OFFLINE", "CI", "PREVIEW", "RUNTIME", "TENANT", "E2E"].includes(entry)) {
                throw fail("QA_E2E_EVIDENCE_RUNTIME_LAYER_INVALID");
            }
        }
    }
    return Object.fromEntries(entries.sort(([left], [right]) => left.localeCompare(right)));
}

function annotationId(testRunId, scenarioId, status) {
    return "QA_" + testRunId.replace(/-/g, "") + "_" + scenarioId + "_" + status;
}

function stableEvidence(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)));
}

function sameIdentity(existing, expected) {
    return existing?.testRunId === expected.testRunId &&
        existing?.qaMarker === expected.qaMarker &&
        existing?.scenarioId === expected.scenarioId &&
        existing?.status === expected.status &&
        existing?.recordNature === RECORD_NATURE &&
        existing?.environment === ENVIRONMENT &&
        existing?.commitSha === expected.commitSha &&
        existing?.schemaVersion === expected.schemaVersion &&
        existing?.traceId === expected.traceId &&
        JSON.stringify(stableEvidence(existing?.evidenceJson)) === JSON.stringify(expected.evidenceJson);
}

export const createQaE2eAnnotation = webMethod(
    Permissions.Admin,
    async (input = {}) => {
        const testRunId = validateTestRunId(input.testRunId);
        const scenarioId = String(input.scenarioId || "").trim().toUpperCase();
        if (!SCENARIO_PATTERN.test(scenarioId)) throw fail("QA_E2E_SCENARIO_ID_INVALID");
        const qaMarker = String(input.qaMarker || "").trim().toUpperCase();
        if (!isQaMarker(qaMarker)) throw fail("QA_E2E_MARKER_INVALID");
        const status = String(input.status || "").trim().toUpperCase();
        if (!STATUSES.has(status)) throw fail("QA_E2E_STATUS_INVALID");
        const commitSha = String(input.commitSha || "").trim().toLowerCase();
        if (!SHA_PATTERN.test(commitSha)) throw fail("QA_E2E_COMMIT_SHA_INVALID");
        const traceId = input.traceId == null || input.traceId === ""
            ? "qa-e2e:" + testRunId + ":" + scenarioId
            : String(input.traceId).trim();
        if (!TRACE_PATTERN.test(traceId)) throw fail("QA_E2E_TRACE_ID_INVALID");
        const evidenceJson = validateEvidence(input.evidenceJson || {});
        await requireMarianManager(traceId);

        const expected = {
            _id: annotationId(testRunId, scenarioId, status),
            testRunId,
            qaMarker,
            scenarioId,
            status,
            recordNature: RECORD_NATURE,
            environment: ENVIRONMENT,
            commitSha,
            traceId,
            schemaVersion: SCHEMA_VERSION,
            createdAt: new Date(),
            evidenceJson,
        };

        const existing = await getItem(COLLECTION, expected._id, CONSISTENCY.STRONG);
        if (existing) {
            if (!sameIdentity(existing, expected)) {
                throw fail("QA_E2E_IDEMPOTENCY_CONFLICT");
            }
            return { status: "OK", idempotent: true, annotation: existing };
        }

        try {
            const annotation = await adminDraftInsertItem(COLLECTION, expected, {
                traceId,
                authorizedBy: "MarianManager",
            });
            return { status: "OK", idempotent: false, annotation };
        } catch (error) {
            const readback = await getItem(COLLECTION, expected._id, CONSISTENCY.STRONG);
            if (readback && sameIdentity(readback, expected)) {
                return { status: "OK", idempotent: true, annotation: readback };
            }
            throw error;
        }
    }
);

export const readQaE2eAnnotations = webMethod(
    Permissions.Admin,
    async (input = {}) => {
        const testRunId = validateTestRunId(input.testRunId);
        await requireMarianManager("qa-e2e-read:" + testRunId);
        const result = await queryItems({
            dataCollectionId: COLLECTION,
            filter: { testRunId: { $eq: testRunId } },
            sort: [{ fieldName: "scenarioId", order: "ASC" }],
            limit: 100,
            offset: 0,
            consistency: CONSISTENCY.STRONG,
        });
        if (result.hasNext) throw fail("QA_E2E_READ_PAGE_LIMIT_EXCEEDED");
        return {
            status: "OK",
            testRunId,
            count: result.items.length,
            annotations: result.items,
        };
    }
);

export const cleanupQaE2eAnnotations = webMethod(
    Permissions.Admin,
    async (input = {}) => {
        const testRunId = validateTestRunId(input.testRunId);
        const traceId = "qa-e2e-cleanup:" + testRunId;
        await requireMarianManager(traceId);
        const result = await queryItems({
            dataCollectionId: COLLECTION,
            filter: { testRunId: { $eq: testRunId } },
            sort: [{ fieldName: "scenarioId", order: "ASC" }],
            limit: 100,
            offset: 0,
            consistency: CONSISTENCY.STRONG,
        });
        if (result.hasNext) throw fail("QA_E2E_CLEANUP_PAGE_LIMIT_EXCEEDED");
        const targets = result.items;
        if (targets.some(item => item.testRunId !== testRunId ||
            item.recordNature !== RECORD_NATURE ||
            !isQaMarker(item.qaMarker))) {
            throw fail("QA_E2E_CLEANUP_SCOPE_MISMATCH");
        }
        const removed = [];
        for (const item of targets) {
            const resultItem = await adminDraftRemoveItem(COLLECTION, item._id, {
                expectedUpdatedDate: item._updatedDate,
                traceId,
                authorizedBy: "MarianManager",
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
        if (verify.items.length !== 0 || verify.hasNext) {
            throw fail("QA_E2E_CLEANUP_READBACK_FAILED");
        }
        return { status: "OK", testRunId, removedCount: removed.length, removedIds: removed };
    }
);
