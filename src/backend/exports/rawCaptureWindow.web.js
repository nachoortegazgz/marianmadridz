import { Permissions, webMethod } from "wix-web-module";
import { BUSINESS_COLLECTIONS, RAW_SOURCE_CAPTURE_MODE, EXTERNAL_INTEGRATION_READ_ONLY, AEAT_ENVIRONMENT_CONFIG } from "backend/internalConfig";
import { requireStaffCollaboratorAccess, requireMarianManager, getTpvIdentityContext } from "backend/security";
import { getSecretValue } from "backend/secretAccess";
import { SECRETS } from "backend/mmSecrets";
import { insertItem } from "backend/dataAccess";
import { hashSHA256 } from "backend/securityEngine";
import { makeTraceId } from "public/mmUtils";
import { RAW_CAPTURE_WINDOW_ID, RAW_CAPTURE_WINDOW_TTL_MS } from "backend/exports/rawCaptureContextCore";

/** Opens a short synthetic-only RAW capture window after both existing backend guards. */
export const openRawSyntheticCaptureWindow = webMethod(
    Permissions.SiteMember,
    async (input = {}) => {
        const traceId = makeTraceId("raw-synthetic-capture-window");
        try {
            if (RAW_SOURCE_CAPTURE_MODE !== "qa_synthetic_local" ||
                EXTERNAL_INTEGRATION_READ_ONLY !== true ||
                AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED === true) {
                throw Object.assign(new Error("RAW_CAPTURE_WINDOW_SERVER_GATE_CLOSED"), {
                    code: "RAW_CAPTURE_WINDOW_SERVER_GATE_CLOSED",
                });
            }
            if (input?.confirmSyntheticQaWindow !== true ||
                ["environment", "viewMode", "isPreview"].some((key) =>
                    Object.prototype.hasOwnProperty.call(input, key))) {
                throw Object.assign(new Error("RAW_CAPTURE_WINDOW_CONFIRMATION_REQUIRED"), {
                    code: "RAW_CAPTURE_WINDOW_CONFIRMATION_REQUIRED",
                });
            }
            await requireStaffCollaboratorAccess(traceId);
            await requireMarianManager(traceId);
            const operator = await getTpvIdentityContext(traceId);
            if (typeof operator?.actorId !== "string" || !operator.actorId.trim()) {
                throw Object.assign(new Error("RAW_CAPTURE_WINDOW_ACTOR_UNVERIFIED"), {
                    code: "RAW_CAPTURE_WINDOW_ACTOR_UNVERIFIED",
                });
            }
            const secret = await getSecretValue(SECRETS.RAW_SYNTHETIC_CAPTURE_WINDOW);
            const now = new Date();
            const expiresAt = new Date(now.getTime() + RAW_CAPTURE_WINDOW_TTL_MS);
            await insertItem(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO, {
                _id: "raw_capture_" + traceId,
                controlType: "SYSTEM_FLAG",
                dedupeKey: RAW_CAPTURE_WINDOW_ID,
                traceId,
                eventType: "RAW_SOURCE_CAPTURE_WINDOW",
                status: "ACTIVE",
                recordTimestamp: now,
                expiresAt,
                payload: {
                    purpose: "synthetic-qa",
                    authorizationMethod: "STAFF_COLLABORATOR_AND_MARIAN_MANAGER",
                    authorizedActorId: operator.actorId,
                    secretHash: await hashSHA256(secret),
                },
            });
            return {
                status: "SUCCESS",
                data: { expiresAt: expiresAt.toISOString(), ttlMs: RAW_CAPTURE_WINDOW_TTL_MS },
                errorCode: null,
                traceId,
                persisted: true,
            };
        } catch (error) {
            return {
                status: "NOT_OPENED",
                data: null,
                errorCode: /^[A-Z0-9_]{1,100}$/.test(String(error?.code || ""))
                    ? error.code
                    : "RAW_CAPTURE_WINDOW_OPEN_FAILED",
                traceId,
                persisted: false,
            };
        }
    }
);
