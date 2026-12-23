import { isQaMarker } from "backend/qaRecordMarker";

export const QA_E2E_COLLECTION = "QAE2ESimulaciones";
export const QA_E2E_ENVIRONMENT = "WIX_LIVE_CMS";
export const QA_E2E_RECORD_NATURE = "SYNTHETIC_TEST";
export const QA_E2E_SCHEMA_VERSION = "1";
export const QA_E2E_STATUSES = Object.freeze(["STARTED", "PASS", "FAIL", "BLOCKED"]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA_PATTERN = /^[0-9a-f]{40}$/i;
const TRACE_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const SCENARIO_PATTERN = /^[A-Z0-9][A-Z0-9._-]{2,79}$/;
const ERROR_CODE_PATTERN = /^[A-Z0-9_]{2,80}$/;
const BOOLEAN_EVIDENCE_KEYS = new Set([
    "bookingCreated", "bookingConfirmed", "projectionReadBack", "libraryReadBack",
    "notificationRequested", "slotReleased", "bookingPairReadBack",
    "pairIntegrityVerified", "tpvSaleReadBack", "cashSessionReadBack",
    "ledgerReadBack", "graphReadBack",
]);
const NUMBER_EVIDENCE_KEYS = new Set(["recordCount", "durationMs"]);
export const QA_E2E_ALLOWED_EVIDENCE_KEYS = Object.freeze([
    ...BOOLEAN_EVIDENCE_KEYS,
    ...NUMBER_EVIDENCE_KEYS,
    "errorCode",
    "runtimeLayer",
]);

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

export function validateTestRunId(value) {
    const normalized = String(value || "").trim().toLowerCase();
    if (!UUID_PATTERN.test(normalized)) fail("QA_E2E_TEST_RUN_ID_INVALID");
    return normalized;
}

export function validateScenarioId(value) {
    const normalized = String(value || "").trim().toUpperCase();
    if (!SCENARIO_PATTERN.test(normalized)) fail("QA_E2E_SCENARIO_ID_INVALID");
    return normalized;
}

export function validateQaMarker(value) {
    const normalized = String(value || "").trim().toUpperCase();
    if (!isQaMarker(normalized)) fail("QA_E2E_MARKER_INVALID");
    return normalized;
}

export function validateAnnotationStatus(value) {
    const normalized = String(value || "").trim().toUpperCase();
    if (!QA_E2E_STATUSES.includes(normalized)) fail("QA_E2E_STATUS_INVALID");
    return normalized;
}

export function validateCommitSha(value) {
    const normalized = String(value || "").trim().toLowerCase();
    if (!SHA_PATTERN.test(normalized)) fail("QA_E2E_COMMIT_SHA_INVALID");
    return normalized;
}

export function validateTraceId(value) {
    const normalized = String(value || "").trim();
    if (!TRACE_PATTERN.test(normalized)) fail("QA_E2E_TRACE_ID_INVALID");
    return normalized;
}

export function validateEvidence(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        fail("QA_E2E_EVIDENCE_OBJECT_REQUIRED");
    }
    const entries = Object.entries(value);
    const allowed = new Set(QA_E2E_ALLOWED_EVIDENCE_KEYS);
    if (entries.length > allowed.size || entries.some(([key]) => !allowed.has(key))) {
        fail("QA_E2E_EVIDENCE_KEY_NOT_ALLOWED");
    }
    for (const [key, entry] of entries) {
        if (BOOLEAN_EVIDENCE_KEYS.has(key)) {
            if (typeof entry !== "boolean") fail("QA_E2E_EVIDENCE_BOOLEAN_INVALID");
        } else if (NUMBER_EVIDENCE_KEYS.has(key)) {
            if (!Number.isSafeInteger(entry) || entry < 0) fail("QA_E2E_EVIDENCE_NUMBER_INVALID");
        } else if (key === "errorCode") {
            if (typeof entry !== "string" || !ERROR_CODE_PATTERN.test(entry)) {
                fail("QA_E2E_EVIDENCE_ERROR_CODE_INVALID");
            }
        } else if (key === "runtimeLayer") {
            if (!["OFFLINE", "CI", "PREVIEW", "RUNTIME", "TENANT", "E2E"].includes(entry)) {
                fail("QA_E2E_EVIDENCE_RUNTIME_LAYER_INVALID");
            }
        }
    }
    return Object.fromEntries(entries.sort(([left], [right]) => left.localeCompare(right)));
}

export function annotationId(testRunId, scenarioId, status) {
    return "QA_" + validateTestRunId(testRunId).replace(/-/g, "") +
        "_" + validateScenarioId(scenarioId) + "_" + validateAnnotationStatus(status);
}

function stableEvidence(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)));
}

export function sameQaAnnotationIdentity(existing, expected) {
    return existing?.testRunId === expected.testRunId &&
        existing?.qaMarker === expected.qaMarker &&
        existing?.scenarioId === expected.scenarioId &&
        existing?.status === expected.status &&
        existing?.recordNature === QA_E2E_RECORD_NATURE &&
        existing?.environment === QA_E2E_ENVIRONMENT &&
        existing?.commitSha === expected.commitSha &&
        existing?.schemaVersion === QA_E2E_SCHEMA_VERSION &&
        existing?.traceId === expected.traceId &&
        JSON.stringify(stableEvidence(existing?.evidenceJson)) === JSON.stringify(expected.evidenceJson);
}

/**
 * Produces a strictly allowlisted, PII-free projection for SharePoint.
 * Legacy or malformed rows are deliberately not exportable.
 */
export function projectQaE2eAnnotation(record) {
    try {
        if (record?.recordNature !== QA_E2E_RECORD_NATURE ||
            record?.environment !== QA_E2E_ENVIRONMENT ||
            String(record?.schemaVersion || "") !== QA_E2E_SCHEMA_VERSION) return null;
        const createdAt = new Date(record.createdAt || record._createdDate || record._updatedDate);
        if (!Number.isFinite(createdAt.getTime())) return null;
        return {
            testRunId: validateTestRunId(record.testRunId),
            qaMarker: validateQaMarker(record.qaMarker),
            scenarioId: validateScenarioId(record.scenarioId),
            status: validateAnnotationStatus(record.status),
            recordNature: QA_E2E_RECORD_NATURE,
            environment: QA_E2E_ENVIRONMENT,
            commitSha: validateCommitSha(record.commitSha),
            traceId: validateTraceId(record.traceId),
            schemaVersion: QA_E2E_SCHEMA_VERSION,
            createdAt: createdAt.toISOString(),
            evidenceJson: validateEvidence(record.evidenceJson || {}),
        };
    } catch {
        return null;
    }
}
