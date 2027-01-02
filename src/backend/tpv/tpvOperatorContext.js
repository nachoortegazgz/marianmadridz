import { getTpvIdentityContext } from "backend/security";
import { listStaff } from "backend/staff";
import { logger } from "backend/logger";

function cleanText(value, maxLength = 120) {
    return String(value ?? "").trim().slice(0, maxLength);
}

function sameIdentityId(left, right) {
    const a = cleanText(left, 128).toLowerCase();
    const b = cleanText(right, 128).toLowerCase();
    return Boolean(a && b && a === b);
}

async function resolveOperatorDisplayMapping(identity, traceId) {
    const identityType = identity?.identityKind || identity?.subjectType;
    const subjectId = cleanText(identity?.subjectId, 128);
    if (!subjectId || !["USER", "MEMBER"].includes(identityType)) {
        return {
            memberId: null,
            staffMemberId: null,
            operatorDisplayName: null,
            attributionStatus: "UNMAPPED",
        };
    }

    try {
        const directory = await listStaff(traceId);
        const matches = directory.filter((staff) => (
            identityType === "MEMBER"
                ? sameIdentityId(staff.memberId, subjectId)
                : sameIdentityId(staff.wixUserId, subjectId)
        ));
        if (matches.length !== 1) {
            const status = matches.length > 1 ? "AMBIGUOUS" : "UNMAPPED";
            if (status === "AMBIGUOUS") {
                logger.warn("TPV native Bookings staff attribution is ambiguous", {
                    traceId: traceId || null,
                    operatorId: identity.operatorId,
                    matches: matches.length,
                });
            }
            return {
                // MEMBER token subjectId remains authoritative. Never correlate by
                // displayName: Bookings names may differ or memberId may be absent.
                memberId: identityType === "MEMBER" ? subjectId : null,
                staffMemberId: null,
                operatorDisplayName: null,
                attributionStatus: status,
            };
        }

        const staff = matches[0];
        const displayName = cleanText(staff.displayName);
        return {
            // Identity ID, not Bookings displayName, is the source of truth.
            memberId: identityType === "MEMBER" ? subjectId : null,
            staffMemberId: cleanText(staff.staffMemberId, 128) || null,
            operatorDisplayName: displayName || null,
            attributionStatus: displayName ? "MAPPED" : "UNMAPPED",
        };
    } catch (error) {
        logger.warn("TPV native Bookings staff attribution unavailable; token identity remains authoritative", {
            traceId: traceId || null,
            operatorId: identity.operatorId,
            errorCode: cleanText(error?.code || error?.message || "BOOKINGS_STAFF_LOOKUP_FAILED", 100),
        });
        return {
            memberId: identityType === "MEMBER" ? subjectId : null,
            staffMemberId: null,
            operatorDisplayName: null,
            attributionStatus: "UNAVAILABLE",
        };
    }
}

/**
 * Resolves audit/rate-limit attribution and optional display metadata after
 * the backend Wix-role guard has authorized the USER/MEMBER identity.
 * Wix Bookings supplies optional attribution only; it never grants access here.
 */
export async function getTpvOperatorContext(traceId = null) {
    const identity = await getTpvIdentityContext(traceId);
    const actorId = cleanText(identity?.actorId, 180) || "WIX_UNRESOLVED";
    const operatorId = cleanText(identity?.operatorId, 180) || actorId;
    const display = await resolveOperatorDisplayMapping(identity, traceId);
    return Object.freeze({
        actorId,
        operatorId,
        operatorResourceId: null,
        profesionalId: null,
        operatorDisplayName: display.operatorDisplayName,
        rolWebsite: null,
        contactId: null,
        memberId: display.memberId,
        staffRecordId: null,
        staffMemberId: display.staffMemberId,
        attributionStatus: display.attributionStatus,
        isCollaborator: identity?.isCollaborator ?? null,
        identityKind: identity?.identityKind || null,
        identityResolved: identity?.identityResolved === true,
    });
}
