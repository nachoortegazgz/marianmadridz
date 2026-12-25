import { Permissions, webMethod } from "wix-web-module";
import wixFetch from "wix-fetch";
import { elevate } from "wix-auth";
import { secrets } from "wix-secrets-backend.v2";
import { logger } from "backend/logger";
import { runSharePointPreflight } from "backend/exports/sharePointPreflightCore";
import { requireMarianManager, requireTpvMarianManager } from "backend/security";
import { runSharePointSync } from "backend/exports/sharePointSync";

const elevatedGetSecretValue = elevate(secrets.getSecretValue);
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
 * or raw provider messages. Structured logs contain status and safe diagnostics.
 */
export const runSharePointAppOnlyPreflight = webMethod(
    Permissions.Admin,
    async () => {
        const result = await runSharePointPreflight({
            getSecret: readSecret,
            fetchFn: wixFetch.fetch,
        });
        let tenantId = null;
        try {
            tenantId = (await readSecret("MM_GRAPH_TENANT_ID")).trim();
        } catch (_) {
            // The preflight result already contains the sanitized secret-read failure.
        }

        const oauthClaims = result?.data?.oauth?.claims || {};
        const oauthRoles = Array.isArray(oauthClaims.roles) ? oauthClaims.roles : [];
        const oauthAud = typeof oauthClaims.aud === "string" ? oauthClaims.aud : null;
        const oauthAppId = typeof oauthClaims.appid === "string" ? oauthClaims.appid : null;
        const oauthAzp = typeof oauthClaims.azp === "string" ? oauthClaims.azp : null;
        const graphHttpStatus = Number.isFinite(result?.data?.graph?.root?.httpStatus)
            ? result.data.graph.root.httpStatus
            : null;
        const diagnostic = {
            ...result,
            tenantId,
            oauthRoles,
            oauthAud,
            oauthAppId,
            oauthAzp,
            graphHttpStatus,
        };
        const logContext = {
            tenantId,
            status: result?.status || "UNKNOWN",
            errorCode: result?.error?.code || null,
            secrets: result?.data?.secrets || null,
            oauth: result?.data?.oauth || null,
            oauthRoles,
            oauthAud,
            oauthAppId,
            oauthAzp,
            graph: result?.data?.graph || null,
            graphHttpStatus,
            checkedAt: result?.data?.checkedAt || null,
            writesPerformed: result?.data?.graph?.writesPerformed ?? 0,
        };

        if (result?.status === "OK") {
            logger.info("MM GRAPH PREFLIGHT", logContext);
        } else if (result?.status === "BLOCKED") {
            logger.warn("MM GRAPH PREFLIGHT", logContext);
        } else {
            logger.error("MM GRAPH PREFLIGHT", logContext);
        }

        return diagnostic;
    }
);


/** Admin-only source/route/SHA preflight; never uploads or advances cursors. */
export const runSharePointSyncDryRun = webMethod(
    Permissions.Admin,
    async (params = {}) => {
        await requireMarianManager();
        return runSharePointSync({ domains: Array.isArray(params?.domains) ? params.domains : undefined, dryRun: true });
    }
);


async function runExecutionTraceSharePointSync(dryRun) {
    await requireTpvMarianManager("sharepoint-execution-traces");
    return runSharePointSync({ domains: ["executionTraces"], dryRun });
}

/** Owner-only, read-only check of the execution trace folder and artifact hashes. */
export const preflightExecutionTracesToSharePoint = webMethod(
    Permissions.Anyone,
    async () => runExecutionTraceSharePointSync(true)
);

/**
 * Manual owner-only writer for the PII-free execution trace domain.
 * It cannot enable or run the business-domain sync or its cron.
 */
export const syncExecutionTracesToSharePoint = webMethod(
    Permissions.Anyone,
    async () => runExecutionTraceSharePointSync(false)
);
