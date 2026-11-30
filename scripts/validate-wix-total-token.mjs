#!/usr/bin/env node
/**
 * Read-only validation of a Wix API key stored as TOTAL_TOKEN.
 *
 * Required environment:
 *   TOTAL_TOKEN   Wix API key (never printed or persisted)
 *   WIX_ACCOUNT_ID  Wix account UUID associated with the account-level probe
 *
 * Optional:
 *   WIX_SITE_ID   Defaults to Marian Madrid's metaSiteId.
 *
 * This verifies only SITE_LIST.READ and SITE_SETTINGS.VIEW.
 * It does not enumerate or prove every scope assigned to the key.
 */

const API_ORIGIN = "https://www.wixapis.com";
const DEFAULT_SITE_ID = "188bed94-177c-4bc9-a9f0-35080d874f3e";
const REQUEST_TIMEOUT_MS = 15_000;

function requiredEnv(name) {
    const value = process.env[name]?.trim();
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

function isUuid(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function probe({ label, url, method = "GET", headers, body }) {
    try {
        const response = await fetch(url, {
            method,
            headers,
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
            redirect: "error",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

        return {
            probe: label,
            ok: response.status >= 200 && response.status < 300,
            httpStatus: response.status,
            permissionConfirmed: response.status >= 200 && response.status < 300,
        };
    } catch (error) {
        const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
        return {
            probe: label,
            ok: false,
            httpStatus: null,
            permissionConfirmed: false,
            error: timedOut ? "REQUEST_TIMEOUT" : "NETWORK_OR_TLS_ERROR",
        };
    }
}

async function main() {
    const token = requiredEnv("TOTAL_TOKEN");
    const accountId = requiredEnv("WIX_ACCOUNT_ID");
    const siteId = (process.env.WIX_SITE_ID || DEFAULT_SITE_ID).trim();

    if (!isUuid(accountId)) throw new Error("WIX_ACCOUNT_ID must be a UUID");
    if (!isUuid(siteId)) throw new Error("WIX_SITE_ID must be a UUID");

    const commonHeaders = {
        Authorization: token,
        Accept: "application/json",
    };

    const [accountResult, siteResult] = await Promise.all([
        probe({
            label: "account_site_list",
            url: API_ORIGIN + "/site-list/v2/sites/query",
            method: "POST",
            headers: {
                ...commonHeaders,
                "Content-Type": "application/json",
                "wix-account-id": accountId,
            },
            body: { query: { cursorPaging: { limit: 100 } } },
        }),
        probe({
            label: "site_properties_read",
            url: API_ORIGIN + "/site-properties/v4/properties",
            headers: {
                ...commonHeaders,
                "wix-site-id": siteId,
            },
        }),
    ]);

    const results = [accountResult, siteResult];
    const summary = {
        tokenSource: "environment:TOTAL_TOKEN",
        tokenExposed: false,
        tokenPersisted: false,
        accountIdValidated: true,
        siteIdValidated: true,
        probes: results,
        allProbesPassed: results.every((result) => result.ok),
        verifiedPermissions: results
            .filter((result) => result.ok)
            .map((result) => result.probe === "account_site_list" ? "SITE_LIST.READ" : "SITE_SETTINGS.VIEW"),
        scopeClaim: "Only the listed permissions are verified; this is not a full-scope audit.",
    };

    process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
    if (!summary.allProbesPassed) process.exitCode = 1;
}

main().catch((error) => {
    // Deliberately report configuration errors only; never print environment values.
    process.stderr.write((error?.message || "VALIDATION_FAILED") + "\n");
    process.exitCode = 2;
});
