import { Permissions, webMethod } from "wix-web-module";
import wixFetch from "wix-fetch";
import { elevate } from "wix-auth";
import { secrets } from "wix-secrets-backend.v2";
import { logger } from "backend/logger";
import { runSharePointPreflight } from "backend/exports/sharePointPreflightCore";
import { requireMarianManager, requireTpvMarianManager } from "backend/security";
import { runSharePointSync } from "backend/exports/sharePointSync";
import { runSharePointLibraryCanary } from "backend/exports/sharePointCanaryCore";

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
        await requireMarianManager();
        const result = await runSharePointPreflight({
            getSecret: readSecret,
            fetchFn: wixFetch.fetch,
        });

        const checkedAt = result?.data?.checkedAt || null;
        const configured =
            result?.data?.secrets?.allPresent === true &&
            result?.data?.target?.canonicalMatch !== false;
        const claims = result?.data?.oauth?.claims;
        const identityValid =
            claims?.clientIdMatches === true &&
            Array.isArray(claims?.roles) &&
            claims.roles.length === 1 &&
            claims.roles[0] === "Sites.Selected" &&
            Array.isArray(claims?.scopes) &&
            claims.scopes.length === 0;
        const reachable = identityValid && result?.data?.graph?.root?.accessible === true;
        const diagnostic = {
            ok: result?.status === "OK",
            status: result?.status || "UNKNOWN",
            errorCode: result?.error?.code || null,
            checkedAt,
            configured,
            identityValid,
            reachable,
        };
        const logContext = {
            status: diagnostic.status,
            errorCode: diagnostic.errorCode,
            httpStatus: Number.isFinite(result?.data?.graph?.root?.httpStatus)
                ? result.data.graph.root.httpStatus
                : null,
            checkedAt,
            hasConfiguration: configured,
            identityValid,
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
 * It does not dispatch the business-domain sync or its scheduled cron.
 */
export const syncExecutionTracesToSharePoint = webMethod(
    Permissions.Anyone,
    async () => runExecutionTraceSharePointSync(false)
);

/**
 * One-file, owner-authorized canary for the canonical SharePoint library.
 * Fixed to the synthetic 2027/01 audit partition; it never invokes sync/outbox.
 */
export const runSharePointLibraryCanaryE2E = webMethod(
    Permissions.Anyone,
    async (request = {}) => {
        await requireMarianManager();
        const result = await runSharePointLibraryCanary({
            canaryId: request?.canaryId,
        });
        logger.info("MM SHAREPOINT LIBRARY CANARY", {
            status: result.status,
            folderPath: result.folderPath,
            contentChecksum: result.contentChecksum,
            alreadyExisted: result.alreadyExisted,
        });
        return result;
    }
);
