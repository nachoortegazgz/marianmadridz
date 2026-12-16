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

export function authorizeCmsDraftHook({ collectionName, context, operation, config } = {}) {
  if (getCmsMaintenanceMode(config) !== CMS_MAINTENANCE_MODE.DRAFT) {
    return Object.freeze({ allowed: false, mode: CMS_MAINTENANCE_MODE.LOCKED, reason: "PRODUCTION_LOCKED" });
  }
  if (!CMS_DRAFT_OWN_COLLECTIONS.includes(collectionName)) {
    return Object.freeze({ allowed: false, mode: CMS_MAINTENANCE_MODE.DRAFT, reason: "COLLECTION_NOT_OWNED" });
  }
  if (context?.userRole !== "siteOwner") {
    return Object.freeze({ allowed: false, mode: CMS_MAINTENANCE_MODE.DRAFT, reason: "SITE_OWNER_REQUIRED" });
  }
  return Object.freeze({ allowed: true, mode: CMS_MAINTENANCE_MODE.DRAFT, operation });
}
