import { getMyCajeroContext } from "backend/security";
import { BUSINESS_COLLECTIONS } from "backend/internalConfig";
import { CONSISTENCY, queryItems, wql } from "backend/dataAccess";
import { logger } from "backend/logger";

function cleanText(value, maxLength = 120) {
    return String(value ?? "").trim().slice(0, maxLength);
}

async function resolveOperatorDisplayMapping(identity, traceId) {
    const memberId = identity?.identityKind === "MEMBER"
        ? cleanText(identity?.subjectId, 128)
        : "";
    if (!memberId) {
        return {
            memberId: null,
            staffRecordId: null,
            operatorDisplayName: null,
            attributionStatus: "UNMAPPED",
        };
    }

    try {
        const result = await queryItems({
            dataCollectionId: BUSINESS_COLLECTIONS.MAPA_STAFF,
            filter: wql.and(
                wql.eq("recordType", "STAFF"),
                wql.eq("identityStatus", "VERIFICADO"),
                wql.eq("memberId", memberId),
            ),
            limit: 2,
            consistency: CONSISTENCY.STRONG,
        });
        if (result.items.length !== 1) {
            const status = result.items.length > 1 ? "AMBIGUOUS" : "UNMAPPED";
            if (status === "AMBIGUOUS") {
                logger.warn("TPV operator display mapping is ambiguous", {
                    traceId: traceId || null,
                    operatorId: identity.operatorId,
                    matches: result.items.length,
                });
            }
            return {
                memberId,
                staffRecordId: null,
                operatorDisplayName: null,
                attributionStatus: status,
            };
        }

        const record = result.items[0];
        const displayName = cleanText(record.displayName);
        return {
            memberId,
            staffRecordId: cleanText(record._id, 128) || null,
            operatorDisplayName: displayName || null,
            attributionStatus: displayName ? "MAPPED" : "UNMAPPED",
        };
    } catch (error) {
        logger.warn("TPV operator display mapping unavailable; token identity remains authoritative", {
            traceId: traceId || null,
            operatorId: identity.operatorId,
            errorCode: cleanText(error?.code || error?.message || "MAPA_STAFF_LOOKUP_FAILED", 100),
        });
        return {
            memberId,
            staffRecordId: null,
            operatorDisplayName: null,
            attributionStatus: "UNAVAILABLE",
        };
    }
}

/**
 * Resolves audit/rate-limit attribution and optional display name.
 * Permissions.Anyone lets the backend accept Wix USER and MEMBER identities;
 * the active token and site binding are verified by security.js. Native page
 * role visibility remains in Wix. MapaStaff only supplies an optional display
 * name and never grants/denies access, supplies a role, or assigns a resource.
 */
export async function getTpvOperatorContext(traceId = null) {
    const identity = await getMyCajeroContext(traceId);
    const actorId = cleanText(identity?.actorId, 180);
    const operatorId = cleanText(identity?.operatorId, 180);
    if (!actorId || !operatorId) {
        const error = new Error("TPV_OPERATOR_CONTEXT_UNAVAILABLE");
        error.code = "TPV_OPERATOR_CONTEXT_UNAVAILABLE";
        throw error;
    }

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
        staffRecordId: display.staffRecordId,
        attributionStatus: display.attributionStatus,
        isCollaborator: identity?.isCollaborator ?? null,
        identityKind: identity?.identityKind || null,
        identityResolved: identity?.identityResolved === true,
    });
}
