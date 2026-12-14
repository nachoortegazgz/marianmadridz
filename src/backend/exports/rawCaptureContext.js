import {
    BUSINESS_COLLECTIONS, RAW_SOURCE_CAPTURE_MODE,
    EXTERNAL_INTEGRATION_READ_ONLY, AEAT_ENVIRONMENT_CONFIG,
} from "backend/internalConfig";
import { getSecretValue } from "backend/secretAccess";
import { getItem, CONSISTENCY } from "backend/dataAccess";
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
        getWindow: () => getItem(
            BUSINESS_COLLECTIONS.CONTROL_OPERATIVO,
            RAW_CAPTURE_WINDOW_ID,
            CONSISTENCY.STRONG
        ),
        verifySecretHash: async (secret, expectedHash) =>
            (await hashSHA256(secret)) === expectedHash,
    });
}
