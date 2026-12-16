/**
 * Draft-only CMS maintenance guard. Pure policy: no I/O, secrets, or PII.
 * Production always retains the original append-only/data validation guards.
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

export function getCmsMaintenanceMode(config = {}) {
  const approved = Object.prototype.hasOwnProperty.call(config, "productionApproved")
    ? config.productionApproved : AEAT_ENVIRONMENT_CONFIG?.PRODUCTION_APPROVED;
  const enabled = Object.prototype.hasOwnProperty.call(config, "maintenanceEnabled")
    ? config.maintenanceEnabled : CMS_DRAFT_MAINTENANCE_ENABLED;
  return approved === false && enabled === true
    ? CMS_MAINTENANCE_MODE.DRAFT
    : CMS_MAINTENANCE_MODE.LOCKED;
}

export function authorizeCmsDraftHook({ collectionName, context, operation, itemId, config } = {}) {
  if (getCmsMaintenanceMode(config) !== CMS_MAINTENANCE_MODE.DRAFT) {
    return Object.freeze({ allowed: false, mode: CMS_MAINTENANCE_MODE.LOCKED, reason: "PRODUCTION_LOCKED" });
  }
  if (!CMS_DRAFT_OWN_COLLECTIONS.includes(collectionName)) {
    return Object.freeze({ allowed: false, mode: CMS_MAINTENANCE_MODE.DRAFT, reason: "COLLECTION_NOT_OWNED" });
  }
  if (context?.userRole !== "siteOwner" &&
      !consumeDraftServerMaintenanceScope(collectionName, operation, itemId)) {
    return Object.freeze({ allowed: false, mode: CMS_MAINTENANCE_MODE.DRAFT, reason: "SITE_OWNER_OR_SERVER_SCOPE_REQUIRED" });
  }
  return Object.freeze({ allowed: true, mode: CMS_MAINTENANCE_MODE.DRAFT, operation });
}


/*
 * Server-only, single-use authorization bridge for elevated Wix Data calls.
 * The key is consumed by exactly one matching data hook and always cleared
 * by withDraftServerMaintenanceScope's finally block.
 */
const DRAFT_SCOPE_TTL_MS = 10000;
const draftServerScopes = new Map();

function draftScopeKey(collectionName, operation, itemId) {
  return String(collectionName) + ":" + String(operation).toUpperCase() + ":" + (itemId || "NEW");
}

export async function withDraftServerMaintenanceScope({
  collectionName, operation, itemId = null, traceId, authorizedBy,
} = {}, fn) {
  if (typeof fn !== "function" || !traceId || authorizedBy !== "MarianManager") {
    throw new Error("CMS_DRAFT_SERVER_SCOPE_DENIED");
  }
  if (getCmsMaintenanceMode() !== CMS_MAINTENANCE_MODE.DRAFT ||
      !CMS_DRAFT_OWN_COLLECTIONS.includes(collectionName)) {
    throw new Error("CMS_DRAFT_SERVER_SCOPE_LOCKED");
  }
  const normalizedOperation = String(operation || "").toUpperCase();
  if (!["INSERT", "UPDATE", "REMOVE"].includes(normalizedOperation)) {
    throw new Error("CMS_DRAFT_SERVER_SCOPE_OPERATION_INVALID");
  }
  const normalizedId = itemId ? String(itemId) : null;
  if (["UPDATE", "REMOVE"].includes(normalizedOperation) && !normalizedId) {
    throw new Error("CMS_DRAFT_SERVER_SCOPE_ITEM_REQUIRED");
  }
  const key = draftScopeKey(collectionName, normalizedOperation, normalizedId);
  if (draftServerScopes.has(key)) throw new Error("CMS_DRAFT_SERVER_SCOPE_BUSY");
  const scope = Object.freeze({ expiresAt: Date.now() + DRAFT_SCOPE_TTL_MS, traceId });
  draftServerScopes.set(key, scope);
  try {
    return await fn();
  } finally {
    if (draftServerScopes.get(key) === scope) draftServerScopes.delete(key);
  }
}

function consumeDraftServerMaintenanceScope(collectionName, operation, itemId) {
  const key = draftScopeKey(collectionName, operation, itemId || null);
  const scope = draftServerScopes.get(key);
  if (!scope) return false;
  // Single-use: remove before returning, including expired scopes.
  draftServerScopes.delete(key);
  return scope.expiresAt >= Date.now();
}

export function resolveCmsDraftMaintenanceMode(config) {
  return getCmsMaintenanceMode(config);
}
