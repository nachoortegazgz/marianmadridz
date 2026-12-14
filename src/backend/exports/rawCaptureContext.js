import {
    BUSINESS_COLLECTIONS, RAW_SOURCE_CAPTURE_MODE,
    EXTERNAL_INTEGRATION_READ_ONLY, AEAT_ENVIRONMENT_CONFIG,
} from "backend/internalConfig";
import { getSecretValue } from "backend/secretAccess";
import { queryItems, CONSISTENCY, wql } from "backend/dataAccess";
import { hashSHA256 } from "backend/securityEngine";
import { SECRETS } from "backend/mmSecrets";
import { RAW_CAPTURE_WINDOW_ID, resolveRawCaptureContext as resolveCore } from "backend/exports/rawCaptureContextCore";

export async function resolveRawSourceCaptureContext(callerInput) {
    return resolveCore({
        callerInput,
        mode: RAW_SOURCE_CAPTURE_MODE,
        externalReadOnly: EXTERNAL_INTEGRATION_READ_ONLY,
        productionApproved: AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED,
        getSecret: () => getSecretValue(SECRETS.RAW_SYNTHETIC_CAPTURE_WINDOW),
        getWindow: async () => {
            const result = await queryItems({
                dataCollectionId: BUSINESS_COLLECTIONS.CONTROL_OPERATIVO,
                filter: wql.and(
                    wql.eq("controlType", "SYSTEM_FLAG"),
                    wql.eq("dedupeKey", RAW_CAPTURE_WINDOW_ID),
                    wql.eq("status", "ACTIVE")
                ),
                sort: [{ fieldName: "recordTimestamp", order: "DESC" }],
                limit: 25,
                offset: 0,
                consistency: CONSISTENCY.STRONG,
            });
            return (result.items || []).find((item) => {
                const expiry = item?.expiresAt instanceof Date
                    ? item.expiresAt.getTime()
                    : Date.parse(item?.expiresAt || "");
                return Number.isFinite(expiry) && expiry > Date.now();
            }) || null;
        },
        verifySecretHash: async (secret, expectedHash) =>
            (await hashSHA256(secret)) === expectedHash,
    });
}
