/**
 * Draft-only CMS maintenance authorization.
 *
 * The hook and the elevated writer can execute on different Wix backend
 * instances. Authorization therefore lives in the shared ControlOperativo
 * claim ledger, never in process-local memory.
 */
import {
  AEAT_ENVIRONMENT_CONFIG,
  CMS_DRAFT_MAINTENANCE_ENABLED,
  CMS_DRAFT_OWN_COLLECTIONS,
} from "backend/internalConfig";

export const CMS_MAINTENANCE_MODE = Object.freeze({
  DRAFT: "DRAFT_MAINTENANCE",
  LOCKED: "PRODUCTION_LOCKED",
});

const SCOPE_EVENT_TYPE = "CMS_DRAFT_MAINTENANCE_SCOPE";
const SCOPE_PREFIX = "CMS_DRAFT_SCOPE:";
const MAX_SCOPE_LENGTH = 512;

export function getCmsMaintenanceMode(config = {}) {
  const approved = Object.prototype.hasOwnProperty.call(config, "productionApproved")
    ? config.productionApproved : AEAT_ENVIRONMENT_CONFIG?.PRODUCTION_APPROVED;
  const enabled = Object.prototype.hasOwnProperty.call(config, "maintenanceEnabled")
    ? config.maintenanceEnabled : CMS_DRAFT_MAINTENANCE_ENABLED;
  return approved === false && enabled === true
    ? CMS_MAINTENANCE_MODE.DRAFT
    : CMS_MAINTENANCE_MODE.LOCKED;
}

function normalizeScope({ collectionName, operation, itemId } = {}) {
  const collection = String(collectionName || "").trim();
  const normalizedOperation = String(operation || "").trim().toUpperCase();
  const id = itemId == null || itemId === "" ? "NEW" : String(itemId).trim();
  if (!collection || collection.length > 128) {
    throw new Error("CMS_DRAFT_SERVER_SCOPE_COLLECTION_INVALID");
  }
  if (!["INSERT", "UPDATE", "REMOVE"].includes(normalizedOperation)) {
    throw new Error("CMS_DRAFT_SERVER_SCOPE_OPERATION_INVALID");
  }
  if (!id || id.length > 256) {
    throw new Error("CMS_DRAFT_SERVER_SCOPE_ITEM_INVALID");
  }
  return {
    collection,
    operation: normalizedOperation,
    itemId: id,
    eventId: SCOPE_PREFIX + collection + ":" + normalizedOperation + ":" + id,
  };
}

async function readActiveScope(scope) {
  const [{ getWebhookEventClaimId }, { getItem, CONSISTENCY }, { CONTROL_TYPE, OPERATIONAL_COLLECTIONS }] =
    await Promise.all([
      import("backend/webhookEventClaims"),
      import("backend/dataAccess"),
      import("backend/internalConfig"),
    ]);
  const claimId = await getWebhookEventClaimId(scope.eventId, SCOPE_EVENT_TYPE);
  const claim = await getItem(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, claimId, CONSISTENCY.STRONG);
  if (!claim || claim.controlType !== CONTROL_TYPE.WEBHOOK_CLAIM ||
      claim.eventId !== scope.eventId || claim.eventType !== SCOPE_EVENT_TYPE ||
      claim.status !== "IN_PROGRESS" || !claim.traceId) return null;
  const expiry = claim.expiresAt instanceof Date ? claim.expiresAt : new Date(claim.expiresAt || 0);
  if (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now()) return null;
  return claim;
}

/**
 * Called by Classic Editor data hooks. Must remain async because the durable
 * scope is read from Wix CMS and can be created on another backend instance.
 */
export async function authorizeCmsDraftHook({
  collectionName, context, operation, itemId, config,
} = {}) {
  const mode = getCmsMaintenanceMode(config);
  if (mode !== CMS_MAINTENANCE_MODE.DRAFT) {
    return Object.freeze({ allowed: false, mode: CMS_MAINTENANCE_MODE.LOCKED, reason: "PRODUCTION_LOCKED" });
  }
  if (!CMS_DRAFT_OWN_COLLECTIONS.includes(collectionName)) {
    return Object.freeze({ allowed: false, mode, reason: "COLLECTION_NOT_OWNED" });
  }
  let scope;
  try {
    scope = normalizeScope({ collectionName, operation, itemId });
    const claim = await readActiveScope(scope);
    if (!claim) {
      return Object.freeze({ allowed: false, mode, reason: "DURABLE_SERVER_SCOPE_REQUIRED" });
    }
    return Object.freeze({
      allowed: true, mode, operation, scopeId: claim._id,
      scopeTraceId: claim.traceId,
    });
  } catch (error) {
    return Object.freeze({
      allowed: false, mode,
      reason: String(error?.code || error?.message || "DURABLE_SERVER_SCOPE_READ_FAILED"),
    });
  }
}

/**
 * Acquires a distributed single-operation lease in ControlOperativo, invokes
 * the elevated Wix Data call (whose hook reads this lease), then releases it.
 * The deterministic key serializes identical collection/operation/item work
 * across Wix instances. INSERT without a caller-supplied _id is serialized per
 * collection, because the beforeInsert hook has no generated item ID yet.
 */
export async function withDraftServerMaintenanceScope({
  collectionName, operation, itemId = null, traceId, authorizedBy,
} = {}, fn) {
  const managerScope = authorizedBy === "MarianManager";
  const qaAnnotationInsertScope = authorizedBy === "WixTpvMemberRole" &&
    collectionName === "QAE2ESimulaciones" && operation === "INSERT";
  const qaAnnotationOwnerCleanupScope = authorizedBy === "WixTpvOwnerRole" &&
    collectionName === "QAE2ESimulaciones" && operation === "REMOVE";
  if (typeof fn !== "function" || !traceId ||
      !(managerScope || qaAnnotationInsertScope || qaAnnotationOwnerCleanupScope)) {
    throw new Error("CMS_DRAFT_SERVER_SCOPE_DENIED");
  }
  if (getCmsMaintenanceMode() !== CMS_MAINTENANCE_MODE.DRAFT ||
      !CMS_DRAFT_OWN_COLLECTIONS.includes(collectionName)) {
    throw new Error("CMS_DRAFT_SERVER_SCOPE_LOCKED");
  }
  const scope = normalizeScope({ collectionName, operation, itemId });
  if (scope.eventId.length > MAX_SCOPE_LENGTH) {
    throw new Error("CMS_DRAFT_SERVER_SCOPE_ID_TOO_LONG");
  }
  const { acquireWebhookEventClaim, releaseWebhookEventClaim } =
    await import("backend/webhookEventClaims");
  const acquisition = await acquireWebhookEventClaim({
    eventId: scope.eventId,
    eventType: SCOPE_EVENT_TYPE,
    traceId,
  });
  if (acquisition?.status !== "ACQUIRED" || !acquisition.claim) {
    throw Object.assign(new Error("CMS_DRAFT_SERVER_SCOPE_BUSY"), {
      code: "CMS_DRAFT_SERVER_SCOPE_BUSY",
    });
  }

  let result;
  let operationError = null;
  try {
    result = await fn();
  } catch (error) {
    operationError = error;
  }

  let released = false;
  let releaseError = null;
  try {
    released = await releaseWebhookEventClaim(
      acquisition.claim,
      operationError || Object.assign(new Error("CMS_DRAFT_SCOPE_COMPLETED"), {
        code: "CMS_DRAFT_SCOPE_COMPLETED",
      })
    );
  } catch (error) {
    releaseError = error;
  }
  if (operationError) {
    if (!released || releaseError) {
      const combined = new Error("CMS_DRAFT_OPERATION_AND_SCOPE_RELEASE_FAILED");
      combined.code = "CMS_DRAFT_OPERATION_AND_SCOPE_RELEASE_FAILED";
      combined.cause = operationError;
      combined.releaseErrorCode = String(releaseError?.code || "CMS_DRAFT_SCOPE_RELEASE_UNCONFIRMED");
      throw combined;
    }
    throw operationError;
  }
  if (!released || releaseError) {
    throw Object.assign(new Error("CMS_DRAFT_SCOPE_RELEASE_UNCONFIRMED"), {
      code: "CMS_DRAFT_SCOPE_RELEASE_UNCONFIRMED",
      cause: releaseError || null,
    });
  }
  return result;
}

export function resolveCmsDraftMaintenanceMode(config) {
  return getCmsMaintenanceMode(config);
}
