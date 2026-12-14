import {
    AEAT_ENVIRONMENT_CONFIG,
    EXTERNAL_INTEGRATION_READ_ONLY,
    RAW_SOURCE_CAPTURE_MODE,
} from "backend/internalConfig";

export const RAW_CAPTURE_WINDOW_ID = "RAW_SYNTHETIC_CAPTURE_WINDOW";
export const RAW_CAPTURE_WINDOW_TTL_MS = 15 * 60 * 1000;

function denied(errorCode) {
    return Object.freeze({ authorized: false, environment: null, status: "NOT_QUEUED", errorCode });
}

/** Server-only decision core. Caller-supplied environment and Preview flags are never trusted. */
export async function resolveRawCaptureContext({
    callerInput,
    mode = RAW_SOURCE_CAPTURE_MODE,
    externalReadOnly = EXTERNAL_INTEGRATION_READ_ONLY,
    productionApproved = AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED,
    getSecret,
    getWindow,
    verifySecretHash,
    now = Date.now(),
    testAuthorization,
} = {}) {
    if (!callerInput || typeof callerInput !== "object" || Array.isArray(callerInput)) {
        return denied("RAW_ENVIRONMENT_UNVERIFIED");
    }
    if (["environment", "viewMode", "isPreview"].some((key) =>
        Object.prototype.hasOwnProperty.call(callerInput, key))) {
        return denied("RAW_CALLER_ENVIRONMENT_FORBIDDEN");
    }
    if (productionApproved === true) return denied("RAW_PRODUCTION_APPROVED");
    if (externalReadOnly !== true) return denied("RAW_EXTERNAL_DELIVERY_GATE_INVALID");
    if (testAuthorization === true) {
        return Object.freeze({ authorized: true, environment: "synthetic-qa", status: "AUTHORIZED_TEST_DI" });
    }
    if (mode !== "qa_synthetic_local" || typeof getSecret !== "function" ||
        typeof getWindow !== "function" || typeof verifySecretHash !== "function") {
        return denied("RAW_ENVIRONMENT_UNVERIFIED");
    }
    let secret;
    let windowRecord;
    try {
        [secret, windowRecord] = await Promise.all([getSecret(), getWindow()]);
    } catch {
        return denied("RAW_ENVIRONMENT_UNVERIFIED");
    }
    const expiresAt = windowRecord?.expiresAt instanceof Date
        ? windowRecord.expiresAt.getTime()
        : Date.parse(windowRecord?.expiresAt || "");
    const valid =
        windowRecord?.controlType === "SYSTEM_FLAG" &&
        windowRecord?.status === "ACTIVE" &&
        windowRecord?.eventType === "RAW_SOURCE_CAPTURE_WINDOW" &&
        windowRecord?.dedupeKey === RAW_CAPTURE_WINDOW_ID &&
        windowRecord?.payload?.purpose === "synthetic-qa" &&
        windowRecord?.payload?.authorizationMethod === "STAFF_COLLABORATOR_AND_MARIAN_MANAGER" &&
        typeof windowRecord?.payload?.authorizedActorId === "string" && windowRecord.payload.authorizedActorId.trim() &&
        typeof windowRecord?.payload?.secretHash === "string" &&
        /^[a-f0-9]{64}$/.test(windowRecord.payload.secretHash) &&
        Number.isFinite(expiresAt) &&
        expiresAt > now &&
        expiresAt - now <= RAW_CAPTURE_WINDOW_TTL_MS;
    if (typeof secret !== "string" || !secret.trim() || !valid) {
        return denied("RAW_ENVIRONMENT_UNVERIFIED");
    }
    let matches = false;
    try { matches = await verifySecretHash(secret, windowRecord.payload.secretHash); }
    catch { matches = false; }
    if (matches !== true) return denied("RAW_ENVIRONMENT_UNVERIFIED");
    return Object.freeze({ authorized: true, environment: "synthetic-qa", status: "AUTHORIZED_SERVER_WINDOW" });
}
