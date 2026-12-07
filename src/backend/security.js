/*
MODULE: backend/security.js
RESPONSIBILITY: provide legacy site-role helpers and TPV audit/rate-limit attribution;
enforce a distributed GCRA rate limiter backed by atomic Wix Data conditional
bulk patches. TPV identity is best-effort attribution only; Wix native page visibility is the sole TPV page access filter.
RATE LIMITING: persistent per-requester state in ControlOperativo (RATE_LIMIT),
using atomic conditional bulkPatch compare-and-set. Fail closed on storage errors.
*/

/*
Legacy website-role helpers remain available to their non-TPV consumers.
TPV access is not checked here. Wix native page visibility controls access to
the page; token identity is read only when available for audit/rate-limit
attribution. No identity, siteId, role, MapaStaff or staff lookup may gate TPV.
*/

import { members } from "@wix/members";
import { auth } from "@wix/essentials";

import {
    BUSINESS_COLLECTIONS,
    CONTROL_STATUS,
    CONTROL_TYPE,
    OPERATIONAL_COLLECTIONS,
    RATE_LIMITS,
    RECORD_TYPE,
    ROL_WEBSITE,
    isValidGuid,
} from "backend/internalConfig";

import {
    findStaffByContactId,
    findStaffByResourceId,
    listStaff,
} from "backend/staff";

import { makeTraceId } from "public/mmUtils";
import {
    CONSISTENCY,
    getItem,
    insertItem,
    bulkPatchItems,
    queryItems,
    wql,
} from "backend/dataAccess";
import { hashSHA256 } from "backend/securityEngine";
import { logger } from "backend/logger";

const log = logger;

// =============================================================================
// BLOQUE 1 - CONSTANTES
// =============================================================================

// Estos roles pertenecen a los helpers legacy de personal/website; no autorizan TPV.

// Only canonical roles from internalConfig can reach these guards. No role is
// inferred from arbitrary fields returned by the Bookings Staff API.
const ALLOWED_STAFF_ROLES = Object.freeze([
    ROL_WEBSITE.ADMIN,
    ROL_WEBSITE.GESTION,
    ROL_WEBSITE.ESTILISTA,
]);

// Roles utilizados por el helper legacy isCajero(); no se consultan desde TPV.
const TPV_OPERATOR_ROLES = Object.freeze([
    ROL_WEBSITE.ADMIN,
    ROL_WEBSITE.GESTION,
    ROL_WEBSITE.ESTILISTA,
]);



const RATE_LIMIT_CAS_ATTEMPTS = 12;
const RATE_LIMIT_COLLECTION = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;

// =============================================================================
// BLOQUE 2 - HELPERS INTERNOS
// =============================================================================

function _safeString(value) {
    if (value === null || value === undefined) {
        return "";
    }
    return String(value).trim();
}

const TPV_ROLE_ALIASES = Object.freeze({
    ADMIN: Object.freeze(["ADMIN", "ROL ADMIN", "ADMIN ROL"]),
    GESTION: Object.freeze(["GESTION", "ROL GESTION", "GESTION ROL"]),
    ESTILISTA: Object.freeze(["ESTILISTA", "ROL ESTILISTA", "ESTILISTA ROL"]),
});

function _normalizeTpvOperatorRole(value) {
    const normalized = _safeString(value).toUpperCase().replace(/\s+/g, " ");
    for (const [canonicalRole, aliases] of Object.entries(TPV_ROLE_ALIASES)) {
        if (aliases.includes(normalized)) {
            return canonicalRole;
        }
    }
    return "";
}

function _normalizeRateLimitPart(value, fallback = "unknown") {
    const normalized = _safeString(value);

    if (!normalized) {
        return fallback;
    }

    return normalized.slice(0, 200);
}

function _isDuplicateRateLimitRecord(error) {
    return error?.code === "WDE0023" ||
        /WDE0023|already exists/i.test(_safeString(error?.message));
}

function _createRateLimitStorageError(cause) {
    const error = new Error("Rate limit storage is unavailable.");
    error.code = "RATE_LIMIT_STORAGE_UNAVAILABLE";
    error.cause = cause;
    return error;
}

function _createAccessDeniedError(requiredRole, reason = null) {
    const error = new Error(`ACCESS_DENIED: ${requiredRole} role required`);
    error.code = "ACCESS_DENIED";
    error.requiredRole = requiredRole;
    if (reason) error.reason = reason;
    return error;
}

function _createStaffIdentityNotConnectedError(traceId) {
    const error = new Error("STAFF_IDENTITY_NOT_CONNECTED");
    error.code = "STAFF_IDENTITY_NOT_CONNECTED";
    error.traceId = traceId || null;
    return error;
}

async function _throwIfAllStaffIdentitiesDisconnected(traceId) {
    const directory = await listStaff(traceId);
    if (directory.length > 0 &&
        directory.every((staff) => staff.identityStatus === "DISCONNECTED")) {
        throw _createStaffIdentityNotConnectedError(traceId);
    }
}

// Site-member ownership uses the Contact ID shared by the current member
// and the connected Bookings staff identity. Email alone never grants access.
async function _resolveStaffByIdentity(memberInfo, traceId) {
    const contactId = _safeString(memberInfo?.contactId);
    if (!isValidGuid(contactId)) return null;

    const currentMemberId = _safeString(memberInfo?.memberId);
    if (!currentMemberId) return null;

    const candidate = await findStaffByContactId(contactId, traceId);
    if (!candidate) await _throwIfAllStaffIdentitiesDisconnected(traceId);
    if (!candidate?.resourceId || candidate.memberId !== currentMemberId) {
        log.warn("Staff identity does not match current Wix member", {
            traceId,
            resourceId: candidate?.resourceId || null,
        });
        return null;
    }

    const staff = await findStaffByResourceId(candidate.resourceId, traceId, { fresh: true });
    if (!staff ||
        staff.resourceId !== candidate.resourceId ||
        staff.memberId !== currentMemberId) {
        log.warn("Bookings resource identity mismatch", {
            traceId,
            resourceId: candidate.resourceId,
        });
        return null;
    }
    return staff;
}

function _readStaffRole(staff) {
    if (!staff || typeof staff !== "object") return "";
    const role = _normalizeTpvOperatorRole(staff.roleWebsite);
    return Object.values(ROL_WEBSITE).includes(role) ? role : "";
}

/**
 * SEC-R3-03: contexto de staff del miembro actual (antes exclusivo de
 * horario.web). Fuente unica para webMethods de roles/fichajes.
 * Retorna null si el miembro no tiene ficha staff valida.
 */
export async function getMyStaffContext(traceId = null) {
    const safeTraceId = traceId || makeTraceId("staff-ctx");
    const memberInfo = await _getCurrentMemberInfo(safeTraceId);

    if (!memberInfo?.contactId) {
        return null;
    }

    const staff = await _resolveStaffByIdentity(memberInfo, safeTraceId);

    if (!staff) {
        return null;
    }

    return {
        memberId: memberInfo.memberId || "",
        contactId: staff.contactId || memberInfo.contactId || "",
        email: memberInfo.email || "",
        resourceId: staff.resourceId || "",
        displayName: staff.displayName || "",
        rolWebsite: _readStaffRole(staff),
    };
}

// =============================================================================
// BLOQUE 3 - RATE LIMITER DISTRIBUIDO (GCRA + CMS ATOMICO)
// =============================================================================

/**
 * GCRA (Generic Cell Rate Algorithm) persisted in ControlOperativo.
 *
 * Each requester/surface has one row. A conditional bulkPatch compares the
 * current version and atomically advances the theoretical arrival time (TAT).
 * Concurrent requests that read the same version race on the server-side
 * condition: only one update wins; losers reread and retry.
 *
 * This is a burst-capable token/leaky-bucket policy: maxRequests requests can
 * pass immediately, then capacity refills at windowMs / maxRequests.
 * Storage failures are fail-closed; no per-instance Map fallback is allowed.
 */
export async function rateLimiter(
    { surface, key } = {},
    maxRequests = null,
    windowMs = null
) {
    const normalizedSurface = _normalizeRateLimitPart(surface);
    const normalizedKey = _normalizeRateLimitPart(key, "anonymous");
    const policyKey = normalizedSurface.toUpperCase().replace(/-/g, "_");
    const policy = RATE_LIMITS[policyKey] || RATE_LIMITS.DEFAULT;
    const max = Math.max(1, Math.floor(Number(maxRequests) || policy.MAX_REQUESTS));
    const window = Math.max(1, Math.floor(Number(windowMs) || policy.WINDOW_MS));
    const intervalMicros = Math.floor((window * 1000) / max);
    const burstToleranceMicros = Math.max(0, window * 1000 - intervalMicros);
    const traceId = makeTraceId("rate-limit");

    let storageStage = "HASH_POLICY_KEY";
    try {
        const policyHash = await hashSHA256(
            `${normalizedSurface}|${normalizedKey}|${max}|${window}`
        );
        storageStage = "HASH_REQUESTER_KEY";
        const requesterHash = await hashSHA256(
            `${normalizedSurface}|${normalizedKey}`
        );
        const idHex = policyHash.slice(0, 32).split("");
        idHex[12] = "5";
        idHex[16] = "a";
        const recordId = [
            idHex.slice(0, 8).join(""),
            idHex.slice(8, 12).join(""),
            idHex.slice(12, 16).join(""),
            idHex.slice(16, 20).join(""),
            idHex.slice(20, 32).join(""),
        ].join("-");
        // Read first: existing requester state must not trigger a duplicate CMS insert.
        const createRecord = (createdAt) => ({
            _id: recordId,
            controlType: CONTROL_TYPE.RATE_LIMIT,
            dedupeKey: `RATE_LIMIT:${policyHash}`,
            traceId,
            status: CONTROL_STATUS.ACTIVE,
            surface: normalizedSurface,
            requesterKey: requesterHash,
            requestCount: 0,
            windowStart: new Date(createdAt),
            expiresAt: new Date(createdAt + window * 2),
            version: 0,
            payload: {
                algorithm: "GCRA_V1",
                tat: createdAt * 1000,
            },
        });

        storageStage = "READ_RECORD";
        let record = await getItem(
            RATE_LIMIT_COLLECTION,
            recordId,
            CONSISTENCY.STRONG
        );

        if (!record) {
            const createdAt = Date.now();
            const initialRecord = createRecord(createdAt);
            storageStage = "INSERT_BOOTSTRAP";
            try {
                await insertItem(RATE_LIMIT_COLLECTION, initialRecord);
                record = initialRecord;
            } catch (insertError) {
                if (!_isDuplicateRateLimitRecord(insertError)) throw insertError;
                // Another request created the deterministic row concurrently.
                storageStage = "READ_RECORD";
                record = await getItem(
                    RATE_LIMIT_COLLECTION,
                    recordId,
                    CONSISTENCY.STRONG
                );
            }
        }

        for (let attempt = 0; attempt < RATE_LIMIT_CAS_ATTEMPTS; attempt += 1) {
            if (!record) {
                // Cleanup can remove an expired row between the initial read and CAS.
                const createdAt = Date.now();
                const replacementRecord = createRecord(createdAt);
                storageStage = "INSERT_RECREATE";
                try {
                    await insertItem(RATE_LIMIT_COLLECTION, replacementRecord);
                    record = replacementRecord;
                } catch (insertError) {
                    if (!_isDuplicateRateLimitRecord(insertError)) throw insertError;
                    storageStage = "READ_RECORD";
                    record = await getItem(
                        RATE_LIMIT_COLLECTION,
                        recordId,
                        CONSISTENCY.STRONG
                    );
                }
                if (!record) continue;
            }

            const version = Number(record.version);
            const tatMicros = Number(record.payload?.tat);
            if (!Number.isInteger(version) || version < 0 || !Number.isFinite(tatMicros)) {
                throw new Error("RATE_LIMIT_RECORD_INVALID");
            }

            const requestNowMicros = Date.now() * 1000;
            const allowAtMicros = tatMicros - burstToleranceMicros;
            if (requestNowMicros < allowAtMicros) {
                return {
                    allowed: false,
                    retryAfter: Math.max(1, Math.ceil((allowAtMicros - requestNowMicros) / 1000000)),
                };
            }

            const nextTatMicros = Math.max(requestNowMicros, tatMicros) + intervalMicros;
            const nextPayload = {
                ...(record.payload && typeof record.payload === "object"
                    ? record.payload
                    : {}),
                algorithm: "GCRA_V1",
                tat: nextTatMicros,
            };

            storageStage = "ATOMIC_BULK_PATCH";
            const result = await bulkPatchItems(
                RATE_LIMIT_COLLECTION,
                [recordId],
                [[
                    {
                        fieldPath: "payload",
                        action: "SET_FIELD",
                        value: nextPayload,
                    },
                    {
                        fieldPath: "requestCount",
                        action: "INCREMENT_FIELD",
                        value: 1,
                    },
                    {
                        fieldPath: "version",
                        action: "INCREMENT_FIELD",
                        value: 1,
                    },
                    {
                        fieldPath: "expiresAt",
                        action: "SET_FIELD",
                        value: new Date(Math.ceil(nextTatMicros / 1000 + window)),
                    },
                ]],
                {
                    condition: {
                        filter: {
                            controlType: { $eq: CONTROL_TYPE.RATE_LIMIT },
                            version: { $eq: version },
                        },
                    },
                }
            );

            if (Array.isArray(result?.errors) && result.errors.length > 0) {
                const missingDuringCleanup = result.errors.every(
                    (entry) => entry?.code === "WDE0073"
                );
                if (missingDuringCleanup) {
                    record = null;
                    continue;
                }
                throw new Error(
                    result.errors[0]?.message ||
                    result.errors[0]?.code ||
                    "RATE_LIMIT_PATCH_FAILED"
                );
            }

            if (Array.isArray(result?.updatedItemIds) &&
                result.updatedItemIds.includes(recordId)) {
                return { allowed: true, retryAfter: 0 };
            }

            // Conditional update lost a concurrent race; reread the new version.
            storageStage = "READ_RECORD";
            record = await getItem(
                RATE_LIMIT_COLLECTION,
                recordId,
                CONSISTENCY.STRONG
            );
        }

        // Excessive contention is denied rather than bypassing the limiter.
        return { allowed: false, retryAfter: 1 };
    } catch (error) {
        const storageErrorCode = error?.code ||
            error?.details?.applicationError?.code ||
            "";
        const isDataQuotaExceeded = storageErrorCode === "WDE0014" ||
            /WDE0014/.test(_safeString(error?.message));

        if (isDataQuotaExceeded) {
            log.warn("Wix Data request quota reached; rate limit denied", {
                surface: normalizedSurface,
                traceId,
                stage: storageStage,
                errorCode: "WDE0014",
            });
            return {
                allowed: false,
                retryAfter: 60,
                reason: "DATA_QUOTA_EXCEEDED",
            };
        }

        log.error("Distributed rate limiter storage failure", {
            surface: normalizedSurface,
            traceId,
            stage: storageStage,
            errorName: error?.name || "Error",
            errorCode: error?.code || null,
            errorMessage: error?.message || String(error),
            errorStack: error?.stack || null,
            details: error?.details || error?.details?.applicationError || null,
        });
        const wrapped = _createRateLimitStorageError(error);
        wrapped.stage = storageStage;
        throw wrapped;
    }
}

/**
 * Applies the shared distributed write budget to TPV requests.
 * The best-effort operator identifier is hashed by rateLimiter before persistence.
 * This is abuse/rate protection, not role or page-access authorization.
 */
export async function enforceTpvRateLimit(operatorId, traceId = null, surface = "TPV_WRITE") {
    const normalizedOperatorId = _safeString(operatorId) || "WIX_UNRESOLVED";
    const normalizedSurface = String(surface || "").trim().toUpperCase();
    if (!["TPV_WRITE", "TPV_READ"].includes(normalizedSurface)) {
        const error = new Error("TPV_RATE_LIMIT_SURFACE_INVALID");
        error.code = "TPV_RATE_LIMIT_SURFACE_INVALID";
        error.traceId = traceId;
        throw error;
    }
    const result = await rateLimiter({ surface: normalizedSurface, key: normalizedOperatorId });
    if (result?.allowed !== true) {
        const error = new Error("RATE_LIMITED");
        error.code = "RATE_LIMITED";
        error.retryAfter = Number.isSafeInteger(result?.retryAfter) ? result.retryAfter : 1;
        error.traceId = traceId;
        throw error;
    }
    return true;
}

// =============================================================================
// BLOQUE 4 - IDENTIDAD DEL MIEMBRO (ALN-05: @wix/members, sin suppressAuth)
// =============================================================================

async function _getCurrentMemberInfo(traceId = null) {
    let response;
    try {
        response = await members.getCurrentMember();
    } catch (cause) {
        const error = new Error("MEMBER_IDENTITY_PROVIDER_UNAVAILABLE");
        error.code = "MEMBER_IDENTITY_PROVIDER_UNAVAILABLE";
        error.traceId = traceId || null;
        error.cause = cause;
        log.error("Current member lookup failed", {
            traceId,
            errorCode: error.code,
        });
        throw error;
    }

    const member = response?.member || response;
    if (!member) return null;
    if (member.status === "ERROR") {
        const error = new Error("MEMBER_IDENTITY_RESPONSE_INVALID");
        error.code = "MEMBER_IDENTITY_RESPONSE_INVALID";
        error.traceId = traceId || null;
        throw error;
    }

    const memberId = _safeString(member._id || member.id || member.memberId);
    const contactId = _safeString(member.contactId);
    const email = _safeString(member.loginEmail || member.contactDetails?.email).toLowerCase();

    return { memberId, contactId, email };
}

// =============================================================================
// BLOQUE 5 - VERIFICACION DE ROLES (ALN-02/03: ROL_WEBSITE, rolWebsite)
// =============================================================================

export async function isAdmin(traceId = null) {
    const memberInfo = await _getCurrentMemberInfo(traceId);

    if (!memberInfo?.contactId) {
        return false;
    }

    const staff = await _resolveStaffByIdentity(memberInfo, traceId);

    return _readStaffRole(staff) === ROL_WEBSITE.ADMIN;
}

export async function isCajero(traceId = null) {
    const memberInfo = await _getCurrentMemberInfo(traceId);

    if (!memberInfo?.contactId) {
        return false;
    }

    const staff = await _resolveStaffByIdentity(memberInfo, traceId);

    const role = _readStaffRole(staff);
    return TPV_OPERATOR_ROLES.includes(role);
}

export async function isEstilista(traceId = null) {
    const memberInfo = await _getCurrentMemberInfo(traceId);

    if (!memberInfo?.contactId) {
        return false;
    }

    const staff = await _resolveStaffByIdentity(memberInfo, traceId);

    return _readStaffRole(staff) === ROL_WEBSITE.ESTILISTA;
}

export async function isStaffCollaborator(traceId = null) {
    const memberInfo = await _getCurrentMemberInfo(traceId);

    if (!memberInfo?.contactId) {
        return false;
    }

    const staff = await _resolveStaffByIdentity(memberInfo, traceId);

    if (!staff) {
        return false;
    }

    return ALLOWED_STAFF_ROLES.includes(_readStaffRole(staff));
}

// =============================================================================
// BLOQUE 6 - EXIGENCIA DE ROLES
// =============================================================================

export async function requireAdmin(traceId = null) {
    const authorized = await isAdmin(traceId);

    if (!authorized) {
        throw _createAccessDeniedError("ADMIN");
    }

    return true;
}

/**
 * TPV identity is attribution only. Access to the TPV page is configured in
 * Wix native page permissions. This helper must never deny a TPV operation
 * based on token presence, subject type, siteId, MapaStaff or website roles.
 *
 * When Wix exposes an active USER/MEMBER token, its subject is used for
 * attribution. Otherwise a neutral actor key is used; it does not authenticate
 * or authorize the caller.
 */
function _createTpvAuthenticationRequiredError(traceId, cause = null) {
    const error = new Error("TPV_AUTHENTICATION_REQUIRED");
    error.code = "TPV_AUTHENTICATION_REQUIRED";
    error.traceId = traceId || null;
    if (cause?.code) error.causeCode = String(cause.code);
    return error;
}

function _createTpvStaffRoleRequiredError(traceId, cause = null) {
    const error = new Error("TPV_STAFF_ROLE_REQUIRED");
    error.code = "TPV_STAFF_ROLE_REQUIRED";
    error.traceId = traceId || null;
    if (cause?.code) error.causeCode = String(cause.code);
    return error;
}

/**
 * WebMethods are callable at the Wix transport boundary for both USER
 * collaborators and MEMBER identities. This mandatory server gate rejects
 * visitors and unresolved tokens without applying roles, MapaStaff or siteId
 * filters; native Wix page permissions remain the role/access configuration.
 */
export async function getMyCajeroContext(traceId = null) {
    let tokenInfo;
    try {
        tokenInfo = await auth.getTokenInfo();
    } catch (cause) {
        log.warn("TPV authentication token could not be resolved", {
            traceId: traceId || null,
            errorCode: String(cause?.code || "TOKEN_INFO_UNAVAILABLE"),
        });
        throw _createTpvAuthenticationRequiredError(traceId, cause);
    }

    const subjectType = String(tokenInfo?.subjectType || "").trim().toUpperCase();
    const subjectId = _safeString(tokenInfo?.subjectId);
    const identityResolved = tokenInfo?.active === true &&
        ["USER", "MEMBER"].includes(subjectType) &&
        Boolean(subjectId);
    if (!identityResolved) {
        log.warn("TPV request rejected without an active Wix USER or MEMBER identity", {
            traceId: traceId || null,
            subjectType: subjectType || null,
            active: tokenInfo?.active === true,
        });
        throw _createTpvAuthenticationRequiredError(traceId);
    }

    if (subjectType === "MEMBER") {
        let staffContext;
        try {
            staffContext = await getMyStaffContext(traceId);
        } catch (cause) {
            log.error("TPV member staff authorization could not be verified", {
                traceId: traceId || null,
                subjectId,
                errorCode: String(cause?.code || "STAFF_PROVIDER_UNAVAILABLE"),
            });
            const error = new Error("TPV_STAFF_AUTHORIZATION_UNAVAILABLE");
            error.code = "TPV_STAFF_AUTHORIZATION_UNAVAILABLE";
            error.traceId = traceId || null;
            error.cause = cause;
            throw error;
        }

        const staffIdentityMatches = staffContext?.memberId === subjectId &&
            Boolean(staffContext?.contactId) &&
            Boolean(staffContext?.resourceId);
        if (!staffIdentityMatches ||
            !TPV_OPERATOR_ROLES.includes(staffContext?.rolWebsite)) {
            log.warn("TPV member request rejected because no authorized staff identity is linked", {
                traceId: traceId || null,
                subjectId,
                staffIdentityResolved: staffIdentityMatches,
                role: staffContext?.rolWebsite || null,
            });
            throw _createTpvStaffRoleRequiredError(traceId);
        }
    }

    const operatorId = "WIX_" + subjectType + ":" + subjectId;
    return Object.freeze({
        actorId: operatorId,
        operatorId,
        operatorResourceId: null,
        profesionalId: null,
        operatorDisplayName: null,
        rolWebsite: null,
        contactId: null,
        memberId: subjectType === "MEMBER" ? subjectId : null,
        staffRecordId: null,
        isCollaborator: null,
        identityKind: subjectType,
        subjectType,
        subjectId,
        siteId: _safeString(tokenInfo.siteId) || null,
        identityResolved: true,
    });
}

/** Compatibility guard for legacy TPV callers; enforces active USER/MEMBER identity. */
export async function requireTpvOperator(traceId = null) {
    await getMyCajeroContext(traceId);
    return true;
}

export async function requireCajero(traceId = null) {
    const authorized = await isCajero(traceId);

    if (!authorized) {
        throw _createAccessDeniedError("CAJERO");
    }

    return true;
}

// Test harness resets the mocked ControlOperativo store directly.
export async function requireMarianManager(traceId = null) {
    const authorized = await isAdmin(traceId);

    if (!authorized) {
        throw _createAccessDeniedError("MARIAN_MANAGER");
    }

    return true;
}
