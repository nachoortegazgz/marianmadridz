import { Permissions, webMethod } from "wix-web-module";
import {
    enforceTpvRateLimit,
    getTpvIdentityContext,
    requireTpvMarianManager,
    requireTpvStaffCollaboratorAccess,
} from "backend/security";
import { appendTpvAudit } from "backend/tpv/tpvRepository";
import { getItem, CONSISTENCY } from "backend/dataAccess";
import { hashSHA256 } from "backend/securityEngine";
import {
    adminDraftReadItems,
    adminDraftInsertItem,
    adminDraftUpdateItem,
    adminDraftRemoveItem,
} from "backend/dataAccess";
import { makeTraceId } from "public/mmUtils";
import { normalizeTpvError } from "backend/tpv/tpvError";

function failure(error, code, traceId) {
    return {
        status: "ERROR",
        data: null,
        error: normalizeTpvError(error, code),
        traceId,
    };
}

async function authorizeDraftMaintenance(traceId) {
    await requireTpvStaffCollaboratorAccess(traceId);
    await requireTpvMarianManager(traceId);
    const identity = await getTpvIdentityContext(traceId);
    await enforceTpvRateLimit(identity.operatorId, traceId, "CMS_DRAFT_MAINTENANCE");
    return identity;
}

function validateCollection(value) {
    if (typeof value !== "string" || !value.trim() || value.length > 128) {
        throw new Error("CMS_DRAFT_COLLECTION_INVALID");
    }
    return value.trim();
}

/** Manager-only, individual CMS maintenance while the server is in Draft mode. */
export const readDraftCmsItems = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("cms-draft-read");
        try {
            await authorizeDraftMaintenance(traceId);
            const collection = validateCollection(input.collection);
            const data = await adminDraftReadItems({
                collection,
                limit: input.limit,
                offset: input.offset,
            });
            return { status: "SUCCESS", data, error: null, traceId };
        } catch (error) {
            return failure(error, "CMS_DRAFT_READ_FAILED", traceId);
        }
    }
);

export const insertDraftCmsItem = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("cms-draft-insert");
        try {
            await authorizeDraftMaintenance(traceId);
            const collection = validateCollection(input.collection);
            const data = await adminDraftInsertItem(collection, input.item, {
                traceId,
                authorizedBy: "MarianManager",
            });
            return { status: "SUCCESS", data, error: null, traceId };
        } catch (error) {
            return failure(error, "CMS_DRAFT_INSERT_FAILED", traceId);
        }
    }
);

export const updateDraftCmsItem = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("cms-draft-update");
        try {
            await authorizeDraftMaintenance(traceId);
            const collection = validateCollection(input.collection);
            const data = await adminDraftUpdateItem(collection, input.item, {
                expectedUpdatedDate: input.expectedUpdatedDate,
                traceId,
                authorizedBy: "MarianManager",
            });
            return { status: "SUCCESS", data, error: null, traceId };
        } catch (error) {
            return failure(error, "CMS_DRAFT_UPDATE_FAILED", traceId);
        }
    }
);

export const removeDraftCmsItem = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("cms-draft-remove");
        try {
            const identity = await authorizeDraftMaintenance(traceId);
            const collection = validateCollection(input.collection);
            const itemId = String(input.itemId || "").trim();
            const existing = await getItem(collection, itemId, CONSISTENCY.STRONG);
            if (!existing) throw new Error("CMS_DRAFT_REMOVE_TARGET_NOT_FOUND");
            const recordFingerprint = await hashSHA256(JSON.stringify(existing));
            const auditBase = {
                actorId: identity.actorId || identity.operatorId,
                entityType: "CMS_DRAFT_ITEM",
                entityId: itemId,
                traceId,
                eventType: "CMS_DRAFT_MAINTENANCE",
            };
            await appendTpvAudit({
                ...auditBase,
                idempotencyKey: "CMS_DRAFT_REMOVE:" + collection + ":" + itemId + ":INTENT",
                action: "CMS_DRAFT_REMOVE_INTENT",
                payload: {
                    collection,
                    recordNature: existing.recordNature || null,
                    environment: existing.environment || null,
                    testRunId: existing.testRunId || null,
                    recordFingerprint,
                },
            });
            let data;
            try {
                data = await adminDraftRemoveItem(collection, itemId, {
                    expectedUpdatedDate: input.expectedUpdatedDate,
                    traceId,
                    authorizedBy: "MarianManager",
                });
            } catch (removeError) {
                await appendTpvAudit({
                    ...auditBase,
                    idempotencyKey: "CMS_DRAFT_REMOVE:" + collection + ":" + itemId + ":FAILED",
                    action: "CMS_DRAFT_REMOVE_FAILED",
                    payload: {
                        collection,
                        testRunId: existing.testRunId || null,
                        recordFingerprint,
                        errorCode: String(removeError?.code || removeError?.message || "UNKNOWN").slice(0, 100),
                    },
                });
                throw removeError;
            }
            await appendTpvAudit({
                ...auditBase,
                idempotencyKey: "CMS_DRAFT_REMOVE:" + collection + ":" + itemId + ":CONFIRMED",
                action: "CMS_DRAFT_REMOVE_CONFIRMED",
                payload: {
                    collection,
                    testRunId: existing.testRunId || null,
                    recordFingerprint,
                    readBackDeleted: data?.deleted === true,
                },
            });
            return { status: "SUCCESS", data, error: null, traceId };
        } catch (error) {
            return failure(error, "CMS_DRAFT_REMOVE_FAILED", traceId);
        }
    }
);
