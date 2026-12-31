/*
MODULE: backend/security.js
RESPONSIBILITY: legacy site-role helpers, TPV identity attribution and
distributed GCRA rate limiting backed by atomic Wix Data conditional patches.
TPV WebMethods use Permissions.Anyone only as transport; every protected
operation enforces requireTpvStaffCollaboratorAccess() server-side. MEMBER
identities require an exact active-member/token subject match and an approved
server-side Wix role. USER collaborator identities require an exact CONNECTED
Bookings Staff mapping by wixUserId and an explicitly configured website role;
Site Member roles are not reused for USER tokens. Manager-only operations
require the MEMBER owner/Admin role or an explicitly configured ADMIN Bookings
Staff mapping. Legacy non-TPV staff methods retain
requireStaffCollaboratorAccess() and requireMarianManager().
getTpvIdentityContext() resolves active USER/MEMBER tokens for attribution and
is not an authorization substitute.
RATE LIMITING: persistent per-requester state in ControlOperativo (RATE_LIMIT);
storage failures fail closed.
*/

import { members } from "@wix/members";
import { currentMember } from "wix-members-backend";
import { resolveTpvMemberRole, isTpvMemberAuthorizedRole, isTpvMemberManagerRole } from "backend/tpv/tpvMemberRolesCore";
import { auth } from "@wix/essentials";

import {
    ADMIN_PORTAL_ACCESS,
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
    findMarianStaff,
    findStaffByContactId,
    findStaffByResourceId,
    findStaffByWixUserId,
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
import { resolveAdminPortalPrincipal } from "backend/adminPortalAccessCore";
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

// Legacy cashier-role indicator for the ZONA MARIAN compatibility DTO; never a TPV v3 guard.
const LEGACY_CASHIER_ROLES = ALLOWED_STAFF_ROLES;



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

const WEBSITE_ROLE_ALIASES = Object.freeze({
    ADMIN: Object.freeze(["ADMIN", "ROL ADMIN", "ADMIN ROL"]),
    GESTION: Object.freeze(["GESTION", "ROL GESTION", "GESTION ROL"]),
    ESTILISTA: Object.freeze(["ESTILISTA", "ROL ESTILISTA", "ESTILISTA ROL"]),
});

function _normalizeWebsiteRole(value) {
    const normalized = _safeString(value).toUpperCase().replace(/\s+/g, " ");
    for (const [canonicalRole, aliases] of Object.entries(WEBSITE_ROLE_ALIASES)) {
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

function _createAccessDeniedError(requiredRole, reason = null, traceId = null) {
    const error = new Error(`ACCESS_DENIED: ${requiredRole} role required`);
    error.code = "ACCESS_DENIED";
    error.requiredRole = requiredRole;
    if (reason) error.reason = reason;
    if (traceId) { error.traceId = traceId; error.meta = { traceId }; }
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
    const role = _normalizeWebsiteRole(staff.roleWebsite);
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
    return LEGACY_CASHIER_ROLES.includes(role);
}

export async function isEstilista(traceId = null) {
    const memberInfo = await _getCurrentMemberInfo(traceId);

    if (!memberInfo?.contactId) {
        return false;
    }

    const staff = await _resolveStaffByIdentity(memberInfo, traceId);

    return _readStaffRole(staff) === ROL_WEBSITE.ESTILISTA;
}


async function _resolveStaffCollaboratorContext(traceId = null) {
    const memberInfo = await _getCurrentMemberInfo(traceId);
    if (!memberInfo?.memberId) {
        return { memberInfo: null, staff: null };
    }

    const contactId = _safeString(memberInfo.contactId);
    if (!isValidGuid(contactId)) {
        return { memberInfo, staff: null };
    }

    // Authorization is bound to the current memberId + connected Bookings
    // contactId. Email and CMS MapaStaff data are never identity authorities.
    const staff = await _resolveStaffByIdentity(memberInfo, traceId);
    return { memberInfo, staff };
}

export async function getStaffCollaboratorAccessContext(traceId = null) {
    const { memberInfo, staff } = await _resolveStaffCollaboratorContext(traceId);
    const authenticated = Boolean(memberInfo?.memberId);
    const authorized = Boolean(
        authenticated &&
        staff &&
        ALLOWED_STAFF_ROLES.includes(_readStaffRole(staff))
    );
    const roleWebsite = authorized ? _readStaffRole(staff) : null;
    return Object.freeze({
        authenticated,
        authorized,
        memberId: memberInfo?.memberId || null,
        contactId: memberInfo?.contactId || null,
        resourceId: authorized ? staff.resourceId : null,
        staffMemberId: authorized ? staff.staffMemberId : null,
        displayName: authorized ? staff.displayName : null,
        roleWebsite,
        isAdmin: roleWebsite === ROL_WEBSITE.ADMIN,
        isCajero: LEGACY_CASHIER_ROLES.includes(roleWebsite),
    });
}

export async function isStaffCollaborator(traceId = null) {
    const context = await getStaffCollaboratorAccessContext(traceId);
    return context.authorized === true;
}

function _createStaffCollaboratorAccessError(code, traceId) {
    const message = code === "UNAUTHORIZED"
        ? "Se requiere una identidad de miembro autenticada."
        : "Se requiere una identidad de colaborador conectada de Bookings Staff.";
    const error = new Error(message);
    error.code = code;
    error.traceId = traceId || null;
    error.meta = { traceId: traceId || null };
    return error;
}

/**
 * Shared authorization boundary for staff-only WebMethods.
 * The current Wix member must match a CONNECTED Bookings Staff identity by
 * both memberId and contactId. Email and MapaStaff are not authorization keys.
 */
export async function requireStaffCollaboratorAccess(traceId = null) {
    const context = await getStaffCollaboratorAccessContext(traceId);
    if (!context.authenticated) {
        throw _createStaffCollaboratorAccessError("UNAUTHORIZED", traceId);
    }
    if (!context.authorized) {
        throw _createStaffCollaboratorAccessError("FORBIDDEN", traceId);
    }
    return context;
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
 * Resolves the active Wix subject for TPV attribution and rate limiting.
 * This is not the TPV authorization boundary: WebMethods additionally use
 * Permissions.Anyone as transport and requireTpvStaffCollaboratorAccess(); manager-only
 * TPV operations also require requireTpvMarianManager(). Do not use this helper
 * alone to authorize an economic or administrative operation.
 */
function _createTpvAuthenticationRequiredError(traceId, cause = null) {
    const error = new Error("TPV_AUTHENTICATION_REQUIRED");
    error.code = "TPV_AUTHENTICATION_REQUIRED";
    error.traceId = traceId || null;
    if (cause) error.causeCode = String(cause?.code || "TOKEN_INFO_UNAVAILABLE");
    return error;
}

/**
 * Returns attribution identity only. The WebMethod transport permission and
 * the operation-specific backend authorization guard remain independently
 * mandatory; a valid USER/MEMBER token alone does not grant TPV access.
 */
export async function getTpvIdentityContext(traceId = null) {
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
        wixUserId: subjectType === "USER" ? subjectId : null,
        staffRecordId: null,
        isCollaborator: null,
        identityKind: subjectType,
        subjectType,
        subjectId,
        siteId: _safeString(tokenInfo.siteId) || null,
        identityResolved: true,
    });
}

/**
 * TPV-only authorization context. This is intentionally separate from the
 * legacy member-only staff guard used by non-TPV WebMethods.
 *
 * MEMBER: the active Site Member identity and approved Wix role are required.
 * USER: the exact site allowlisted developer identity is authorized directly;
 * other USER collaborators require a CONNECTED Bookings Staff record matching
 * wixUserId and an explicitly configured website role. Site Member roles are
 * not reused for USER tokens because they are not bound to that subject.
 * Manager-only operations require MEMBER OWNER/ADMIN, the allowlisted developer,
 * or a USER collaborator with an explicitly configured ADMIN website role.
 */
export async function getTpvStaffCollaboratorAccessContext(traceId = null) {
    const identity = await getTpvIdentityContext(traceId);
    if (!identity?.identityResolved) {
        return Object.freeze({
            authenticated: false, authorized: false, identityType: null,
            subjectId: null, memberId: null, wixUserId: null, contactId: null,
            resourceId: null, staffMemberId: null, displayName: null,
            roleWebsite: null, memberRole: null,
        });
    }

    if (identity.subjectType === "MEMBER") {
        const memberInfo = await _getCurrentMemberInfo(traceId);
        if (!memberInfo?.memberId || memberInfo.memberId !== identity.subjectId) {
            return Object.freeze({
                authenticated: true, authorized: false, identityType: "MEMBER",
                subjectId: identity.subjectId, memberId: null, wixUserId: null,
                contactId: null, resourceId: null, staffMemberId: null,
                displayName: null, roleWebsite: null, memberRole: null,
            });
        }

        let roles;
        try {
            roles = await currentMember.getRoles();
        } catch (cause) {
            const error = new Error("TPV_MEMBER_ROLE_LOOKUP_FAILED");
            error.code = "TPV_MEMBER_ROLE_LOOKUP_FAILED";
            error.traceId = traceId || null;
            error.causeCode = String(cause?.code || "WIX_MEMBER_ROLES_UNAVAILABLE");
            log.warn("TPV Wix member role lookup failed closed", {
                traceId: traceId || null,
                errorCode: error.causeCode,
            });
            throw error;
        }
        const memberRole = resolveTpvMemberRole(roles);
        const authorized = isTpvMemberAuthorizedRole(memberRole);
        return Object.freeze({
            authenticated: true,
            authorized,
            identityType: "MEMBER",
            subjectId: identity.subjectId,
            memberId: memberInfo.memberId,
            wixUserId: null,
            contactId: authorized ? memberInfo.contactId || null : null,
            resourceId: null,
            staffMemberId: null,
            displayName: null,
            roleWebsite: null,
            memberRole,
        });
    }

    if (
        identity.subjectType === "USER" &&
        identity.siteId === ADMIN_PORTAL_ACCESS.SITE_ID &&
        ADMIN_PORTAL_ACCESS.DEVELOPER_WIX_USER_IDS.includes(identity.subjectId)
    ) {
        return Object.freeze({
            authenticated: true,
            authorized: true,
            identityType: "USER",
            subjectId: identity.subjectId,
            wixUserId: identity.subjectId,
            memberId: null,
            contactId: null,
            memberRole: null,
            roleWebsite: ROL_WEBSITE.ADMIN,
            staffMemberId: null,
            resourceId: null,
            displayName: "DESARROLLADOR",
            isDeveloper: true,
        });
    }

    if (identity.subjectType === "USER") {
        // USER collaborator authorization is bound to the exact Wix user ID
        // recorded by Bookings Staff. Site Member roles are not a safe fallback:
        // currentMember.getRoles() is not bound to this USER token subject.
        let staff = null;
        try {
            staff = await findStaffByWixUserId(identity.subjectId, traceId);
        } catch (cause) {
            // Bookings is the authorization source for USER collaborators.
            // Provider failures and ambiguous mappings therefore fail closed.
            log.warn("TPV USER connected Bookings Staff authorization lookup failed closed", {
                traceId: traceId || null,
                errorCode: String(cause?.code || "STAFF_IDENTITY_LOOKUP_UNAVAILABLE"),
            });
        }

        // _normalizeStaffMember projects roleWebsite only from the canonical
        // STAFF.WEBSITE_ROLE_BY_RESOURCE_ID map; no default role is inferred.
        const roleWebsite = _readStaffRole(staff);
        const authorized = Boolean(
            staff &&
            staff.identityStatus === "CONNECTED" &&
            staff.wixUserId === identity.subjectId &&
            staff.resourceId &&
            ALLOWED_STAFF_ROLES.includes(roleWebsite)
        );
        return Object.freeze({
            authenticated: true,
            authorized,
            identityType: "USER",
            subjectId: identity.subjectId,
            wixUserId: identity.subjectId,
            memberId: null,
            contactId: authorized ? staff.contactId || null : null,
            memberRole: null,
            roleWebsite: authorized ? roleWebsite : null,
            staffMemberId: authorized ? staff.staffMemberId || null : null,
            resourceId: authorized ? staff.resourceId : null,
            displayName: authorized ? staff.displayName || null : null,
        });
    }

    return Object.freeze({
        authenticated: false, authorized: false, identityType: null,
        subjectId: null, memberId: null, wixUserId: null, contactId: null,
        resourceId: null, staffMemberId: null, displayName: null,
        roleWebsite: null, memberRole: null,
    });
}

function _createTpvStaffAccessError(code, traceId) {
    const message = code === "UNAUTHORIZED"
        ? "Se requiere una identidad Wix autenticada."
        : "Se requiere MEMBER con rol Wix STAFF/PROPIETARIO o una identidad USER de colaborador Wix autenticada.";
    const error = new Error(message);
    error.code = code;
    error.traceId = traceId || null;
    error.meta = { traceId: traceId || null };
    return error;
}

export async function requireTpvStaffCollaboratorAccess(traceId = null) {
    const context = await getTpvStaffCollaboratorAccessContext(traceId);
    if (!context.authenticated) {
        throw _createTpvStaffAccessError("UNAUTHORIZED", traceId);
    }
    if (!context.authorized) {
        throw _createTpvStaffAccessError("FORBIDDEN", traceId);
    }
    return context;
}

export async function requireTpvMarianManager(traceId = null) {
    const context = await getTpvStaffCollaboratorAccessContext(traceId);
    if (context.authorized !== true || !(context.roleWebsite === ROL_WEBSITE.ADMIN || isTpvMemberManagerRole(context.memberRole))) {
        throw _createAccessDeniedError("MARIAN_MANAGER", null, traceId);
    }
    return true;
}

/**
 * Returns the minimum TPV capability flags needed for presentational UI gating.
 * Authorization remains enforced independently by each protected WebMethod.
 * No subject identifiers or staff directory data are exposed to the browser.
 */
export async function getTpvAccessCapabilities(traceId = null) {
    const context = await getTpvStaffCollaboratorAccessContext(traceId);
    const authorized = context.authorized === true;
    const isManager = authorized && (
        context.isDeveloper === true ||
        context.roleWebsite === ROL_WEBSITE.ADMIN ||
        isTpvMemberManagerRole(context.memberRole)
    );
    return Object.freeze({
        authorized,
        isManager,
        isStaff: authorized && !isManager,
        // Presentation capabilities are server-derived from the canonical Wix identity/role.
        // Every operation still re-runs its own backend authorization guard.
        canOperateTpv: authorized,
        canOpenCash: authorized,
        canRegisterSales: authorized,
        canRegisterCashMovements: authorized,
        canRefund: isManager,
        canViewAudit: isManager,
        canExport: isManager,
        canCloseCash: isManager,
    });
}

export async function requireMarianManager(traceId = null) {
    const authorized = await isAdmin(traceId);
    if (!authorized) {
        throw _createAccessDeniedError("MARIAN_MANAGER");
    }
    return true;
}

/**
 * Authorizes the Marian owner identity for the administration portal.
 * Requires an authenticated, connected staff collaborator and an exact
 * memberId + contactId match against Marian's canonical Bookings Staff record.
 */
export function isMarianManagerIdentity(access, marian) {
    const memberId = String(access?.memberId || "").trim();
    const contactId = String(access?.contactId || "").trim();
    return Boolean(
        access?.authorized === true &&
        memberId &&
        contactId &&
        marian?.memberId === memberId &&
        marian?.contactId === contactId
    );
}

export async function requireMarianManagerIdentity(traceId = null) {
    const access = await getStaffCollaboratorAccessContext(traceId);
    if (access?.authorized !== true) {
        throw _createAccessDeniedError("MARIAN_MANAGER");
    }
    const marian = await findMarianStaff(traceId);
    if (!isMarianManagerIdentity(access, marian)) {
        throw _createAccessDeniedError("MARIAN_MANAGER");
    }
    return true;
}

/**
 * Authorizes exactly Marian's canonical MEMBER identity or the allowlisted
 * Wix developer USER identity for this site. Never trusts browser-supplied roles.
 */
export async function requireAdminPortalAccess(traceId = null) {
    let tokenInfo;
    try {
        tokenInfo = await auth.getTokenInfo();
    } catch (_) {
        throw _createAccessDeniedError("ADMIN_PORTAL", "TOKEN_INFO_UNAVAILABLE", traceId);
    }

    const principal = resolveAdminPortalPrincipal(tokenInfo, ADMIN_PORTAL_ACCESS);
    if (!principal) {
        throw _createAccessDeniedError("ADMIN_PORTAL", "IDENTITY_NOT_ALLOWLISTED", traceId);
    }

    if (principal.kind === "DEVELOPER") {
        return Object.freeze({
            authorized: true,
            role: "DEVELOPER",
            roleLabel: "DESARROLLADOR",
        });
    }

    const access = await getStaffCollaboratorAccessContext(traceId);
    if (access?.authorized !== true || access.memberId !== principal.memberId) {
        throw _createAccessDeniedError("ADMIN_PORTAL", "MEMBER_IDENTITY_MISMATCH", traceId);
    }

    const marian = await findMarianStaff(traceId);
    if (!isMarianManagerIdentity(access, marian)) {
        throw _createAccessDeniedError("ADMIN_PORTAL", "OWNER_IDENTITY_MISMATCH", traceId);
    }

    return Object.freeze({
        authorized: true,
        role: "OWNER",
        roleLabel: "PROPIETARIA",
    });
}
