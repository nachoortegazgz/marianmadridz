import { Permissions, webMethod } from "wix-web-module";
import {
    enforceTpvRateLimit,
    getTpvIdentityContext,
    getTpvIdentityContext,
    requireTpvMarianManager,
    requireTpvStaffCollaboratorAccess,
} from "backend/security";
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
            await authorizeDraftMaintenance(traceId);
            const collection = validateCollection(input.collection);
            const data = await adminDraftRemoveItem(collection, input.itemId, {
                expectedUpdatedDate: input.expectedUpdatedDate,
                traceId,
                authorizedBy: "MarianManager",
            });
            return { status: "SUCCESS", data, error: null, traceId };
        } catch (error) {
            return failure(error, "CMS_DRAFT_REMOVE_FAILED", traceId);
        }
    }
);
