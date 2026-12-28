import { Permissions, webMethod } from "wix-web-module";
import wixFetch from "wix-fetch";
import { elevate } from "wix-auth";
import { secrets } from "wix-secrets-backend.v2";
import { logger } from "backend/logger";
import { runSharePointPreflight } from "backend/exports/sharePointPreflightCore";
import { requireMarianManager, requireTpvMarianManager } from "backend/security";
import { runSharePointSync } from "backend/exports/sharePointSync";
import { auth } from "@wix/essentials";
import { inventoryItemsV3 } from "@wix/stores";
import { uploadAndVerifyCanonicalArtifact } from "backend/exports/sharePointGraph";
import { runSharePointInventoryE2E as runSharePointInventoryE2ECore } from "backend/exports/sharePointInventoryE2E";

const elevatedGetSecretValue = elevate(secrets.getSecretValue);
const elevatedSearchInventoryItems = auth.elevate(inventoryItemsV3.searchInventoryItems);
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

        const checkedAt = result?.data?.checkedAt || null;
        const configured =
            result?.data?.secrets?.allPresent === true &&
            result?.data?.target?.canonicalMatch !== false;
        const reachable = result?.data?.graph?.root?.accessible === true;
        const diagnostic = {
            ok: result?.status === "OK",
            status: result?.status || "UNKNOWN",
            errorCode: result?.error?.code || null,
            checkedAt,
            configured,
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

/**
 * Admin-only synthetic E2E: validates app-only auth, reads one Catalog V3
 * inventory page without exporting business records, then writes a QA-only
 * annotation through the canonical Graph writer and verifies its SHA-256.
 * It never advances source cursors or enables the scheduled synchronizer.
 */
export const runSharePointInventoryE2E = webMethod(
    Permissions.Admin,
    async () => {
        await requireMarianManager();
        return runSharePointInventoryE2ECore({
            getSecret: readSecret,
            fetchFn: wixFetch.fetch,
            searchInventoryItems: elevatedSearchInventoryItems,
            uploadArtifact: (artifact) => uploadAndVerifyCanonicalArtifact(artifact, {
                getSecretValue: readSecret,
                fetchFn: wixFetch.fetch,
            }),
        });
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
