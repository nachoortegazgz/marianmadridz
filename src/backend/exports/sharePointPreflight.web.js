import { Permissions, webMethod } from "wix-web-module";
import wixFetch from "wix-fetch";
import { auth } from "@wix/essentials";
import { secrets } from "wix-secrets-backend.v2";
import { SECRETS } from "backend/mmSecrets";
import { runSharePointPreflight } from "backend/exports/sharePointPreflightCore";

const elevatedGetSecretValue = auth.elevate(secrets.getSecretValue);
const SECRET_NAMES = Object.freeze([
    SECRETS.GRAPH_TENANT_ID,
    SECRETS.GRAPH_CLIENT_ID,
    SECRETS.GRAPH_CLIENT_SECRET,
    SECRETS.GRAPH_SITE_ID,
    SECRETS.GRAPH_DRIVE_ID,
]);

async function readSecret(name) {
    try {
        const response = await elevatedGetSecretValue(name);
        if (typeof response?.value !== "string" || !response.value.trim()) {
            const error = new Error("SECRET_VALUE_EMPTY");
            error.code = "SECRET_VALUE_EMPTY";
            throw error;
        }
        return response.value;
    } catch (cause) {
        const error = new Error("SECRET_PROVIDER_ERROR");
        error.code = "SECRET_PROVIDER_ERROR";
        error.providerCode = typeof cause?.code === "string" ? cause.code : null;
        throw error;
    }
}

/**
 * Administrative, read-only diagnostic. OAuth token exchange is POST as
 * required by Entra; all Microsoft Graph resource requests are GET only.
 * Never returns credentials, token material, response bodies from Entra errors,
 * or raw provider messages.
 */
export const runSharePointAppOnlyPreflight = webMethod(
    Permissions.Admin,
    async () => {
        return runSharePointPreflight({
            getSecret: readSecret,
            fetchFn: wixFetch.fetch,
        });
    }
);
