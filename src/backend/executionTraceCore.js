export const EXECUTION_TRACE_COLLECTION = "TrazabilidadEjecuciones";
export const EXECUTION_TRACE_SCHEMA_VERSION = "1";
export const EXECUTION_TRACE_STATUSES = Object.freeze(["STARTED", "PASS", "FAIL", "BLOCKED", "COMPLETED", "ERROR"]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA_PATTERN = /^[0-9a-f]{40}$/i;
const TRACE_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const SCENARIO_PATTERN = /^[A-Z0-9][A-Z0-9._-]{2,79}$/;
const EXECUTION_TYPE_PATTERN = /^[A-Z][A-Z0-9_]{2,39}$/;
const ENVIRONMENTS = new Set(["CI", "PREVIEW", "RUNTIME", "TENANT", "PRODUCTION", "WIX_TEST_SITE", "WIX_EDITOR_PREVIEW", "PUBLISHED_SITE", "WIX_LIVE_CMS"]);

const BOOLEAN_EVIDENCE_KEYS = new Set([
    "bookingCreated", "bookingConfirmed", "projectionReadBack", "libraryReadBack",
    "notificationRequested", "slotReleased", "bookingPairReadBack",
    "pairIntegrityVerified", "tpvSaleReadBack", "cashSessionReadBack",
    "ledgerReadBack", "graphReadBack",
]);
const NUMBER_EVIDENCE_KEYS = new Set(["recordCount", "durationMs"]);
export const EXECUTION_TRACE_EVIDENCE_KEYS = Object.freeze([
    ...BOOLEAN_EVIDENCE_KEYS, ...NUMBER_EVIDENCE_KEYS, "errorCode", "runtimeLayer",
]);

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

export function validateExecutionId(value) {
    const normalized = String(value || "").trim().toLowerCase();
    if (!UUID_PATTERN.test(normalized)) fail("EXECUTION_TRACE_ID_INVALID");
    return normalized;
}

export function validateScenarioId(value) {
    const normalized = String(value || "").trim().toUpperCase();
    if (!SCENARIO_PATTERN.test(normalized)) fail("EXECUTION_TRACE_SCENARIO_INVALID");
    return normalized;
}

export function validateExecutionType(value) {
    const normalized = String(value || "").trim().toUpperCase();
    if (!EXECUTION_TYPE_PATTERN.test(normalized)) fail("EXECUTION_TRACE_TYPE_INVALID");
    return normalized;
}

export function validateExecutionStatus(value) {
    const normalized = String(value || "").trim().toUpperCase();
    if (!EXECUTION_TRACE_STATUSES.includes(normalized)) fail("EXECUTION_TRACE_STATUS_INVALID");
    return normalized;
}

export function validateExecutionEnvironment(value) {
    const normalized = String(value || "").trim().toUpperCase();
    if (!ENVIRONMENTS.has(normalized)) fail("EXECUTION_TRACE_ENVIRONMENT_INVALID");
    return normalized;
}

export function validateExecutionSourceMarker(value) {
    const normalized = String(value || "").trim();
    if (!normalized || normalized.length > 64 || /[\r\n]/.test(normalized)) {
        fail("EXECUTION_TRACE_SOURCE_MARKER_INVALID");
    }
    return normalized;
}

export function validateExecutionCommitSha(value) {
    const normalized = String(value || "").trim().toLowerCase();
    if (!SHA_PATTERN.test(normalized)) fail("EXECUTION_TRACE_COMMIT_SHA_INVALID");
    return normalized;
}

export function validateExecutionTraceId(value) {
    const normalized = String(value || "").trim();
    if (!TRACE_PATTERN.test(normalized)) fail("EXECUTION_TRACE_TRACE_ID_INVALID");
    return normalized;
}

export function validateExecutionEvidence(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        fail("EXECUTION_TRACE_EVIDENCE_OBJECT_REQUIRED");
    }
    const entries = Object.entries(value);
    const allowed = new Set(EXECUTION_TRACE_EVIDENCE_KEYS);
    if (entries.length > allowed.size || entries.some(([key]) => !allowed.has(key))) {
        fail("EXECUTION_TRACE_EVIDENCE_KEY_NOT_ALLOWED");
    }
    for (const [key, entry] of entries) {
        if (BOOLEAN_EVIDENCE_KEYS.has(key)) {
            if (typeof entry !== "boolean") fail("EXECUTION_TRACE_EVIDENCE_BOOLEAN_INVALID");
        } else if (NUMBER_EVIDENCE_KEYS.has(key)) {
            if (!Number.isSafeInteger(entry) || entry < 0) fail("EXECUTION_TRACE_EVIDENCE_NUMBER_INVALID");
        } else if (key === "errorCode") {
            if (typeof entry !== "string" || !/^[A-Z0-9_]{2,80}$/.test(entry)) {
                fail("EXECUTION_TRACE_EVIDENCE_ERROR_CODE_INVALID");
            }
        } else if (key === "runtimeLayer") {
            if (!["OFFLINE", "CI", "PREVIEW", "RUNTIME", "TENANT", "E2E"].includes(entry)) {
                fail("EXECUTION_TRACE_EVIDENCE_RUNTIME_LAYER_INVALID");
            }
        }
    }
    return Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)));
}

export function executionTraceId(executionId, scenarioId, status) {
    return "TRACE_" + validateExecutionId(executionId).replace(/-/g, "") +
        "_" + validateScenarioId(scenarioId) + "_" + validateExecutionStatus(status);
}

function stableEvidence(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
}

export function sameExecutionTraceIdentity(existing, expected) {
    return existing?.executionId === expected.executionId &&
        existing?.executionType === expected.executionType &&
        existing?.scenarioId === expected.scenarioId &&
        existing?.status === expected.status &&
        existing?.recordNature === expected.recordNature &&
        existing?.environment === expected.environment &&
        existing?.commitSha === expected.commitSha &&
        existing?.traceId === expected.traceId &&
        existing?.sourceMarker === expected.sourceMarker &&
        existing?.schemaVersion === expected.schemaVersion &&
        JSON.stringify(stableEvidence(existing?.evidenceJson)) === JSON.stringify(expected.evidenceJson);
}

/** PII-free export projection. Unverified legacy rows are deliberately excluded. */
export function projectExecutionTrace(record) {
    try {
        if (!["SYNTHETIC_TEST", "OPERATIONAL_TRACE"].includes(record?.recordNature) ||
            String(record?.schemaVersion || "") !== EXECUTION_TRACE_SCHEMA_VERSION) return null;
        const occurredAt = new Date(record.occurredAt || record._createdDate || record._updatedDate);
        if (!Number.isFinite(occurredAt.getTime())) return null;
        const projection = {
            executionId: validateExecutionId(record.executionId),
            executionType: validateExecutionType(record.executionType),
            scenarioId: validateScenarioId(record.scenarioId),
            status: validateExecutionStatus(record.status),
            recordNature: record.recordNature,
            environment: validateExecutionEnvironment(record.environment),
            traceId: validateExecutionTraceId(record.traceId),
            sourceMarker: validateExecutionSourceMarker(record.sourceMarker),
            schemaVersion: EXECUTION_TRACE_SCHEMA_VERSION,
            occurredAt: occurredAt.toISOString(),
            evidenceJson: validateExecutionEvidence(record.evidenceJson || {}),
        };
        if (record.commitSha) projection.commitSha = validateExecutionCommitSha(record.commitSha);
        return projection;
    } catch {
        return null;
    }
}
