const GRAPH_ROOT = "https://graph.microsoft.com/v1.0";
const TOKEN_ROOT = "https://login.microsoftonline.com";
export const CANONICAL_SITE_ID = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba";
export const CANONICAL_DRIVE_ID = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B";
export const CANONICAL_CLIENT_ID = "7f2fe5bf-b5b2-483a-bafd-d3479e11ffef";
export const REQUIRED_GRAPH_SECRETS = Object.freeze([
    "MM_GRAPH_TENANT_ID",
    "MM_GRAPH_CLIENT_ID",
    "MM_GRAPH_CLIENT_SECRET",
    "MM_GRAPH_SITE_ID",
    "MM_GRAPH_DRIVE_ID",
]);

function errorCode(error) {
    const code = error?.providerCode || error?.code;
    if (typeof code !== "string" || !/^[A-Z0-9_]{2,80}$/.test(code)) return "SECRET_READ_FAILED";
    return code;
}

async function responseJson(response) {
    if (typeof response?.json === "function") return response.json();
    if (typeof response?.text === "function") {
        const text = await response.text();
        return text ? JSON.parse(text) : {};
    }
    return {};
}

function decodeJwtClaims(token) {
    try {
        const part = String(token).split(".")[1];
        if (!part || typeof atob !== "function") return null;
        const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
        const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
        const decoded = decodeURIComponent(Array.from(binary, (char) =>
            "%" + char.charCodeAt(0).toString(16).padStart(2, "0")
        ).join(""));
        const claims = JSON.parse(decoded);
        return {
            roles: Array.isArray(claims.roles) ? claims.roles.filter((value) => typeof value === "string") : [],
            scopes: typeof claims.scp === "string" ? claims.scp.split(/\s+/).filter(Boolean) : [],
            aud: typeof claims.aud === "string" ? claims.aud : null,
            appid: typeof claims.appid === "string" ? claims.appid : null,
            azp: typeof claims.azp === "string" ? claims.azp : null,
        };
    } catch (_) {
        return null;
    }
}

function result(status, data, error = null) {
    return Object.freeze({ status, data, error });
}

/**
 * Read-only app-only preflight. The only POST is the OAuth token exchange;
 * every Microsoft Graph resource request is GET. No SharePoint mutation occurs.
 */
export async function runSharePointPreflight({ getSecret, fetchFn, now = () => new Date().toISOString() } = {}) {
    if (typeof getSecret !== "function" || typeof fetchFn !== "function") {
        return result("ERROR", null, { code: "PREFLIGHT_DEPENDENCY_INVALID" });
    }

    const secrets = {};
    const secretChecks = [];
    for (const name of REQUIRED_GRAPH_SECRETS) {
        try {
            const value = await getSecret(name);
            const normalized = typeof value === "string" ? value.trim() : "";
            secrets[name] = normalized;
            secretChecks.push({ name, present: Boolean(normalized), errorCode: normalized ? null : "SECRET_VALUE_EMPTY" });
        } catch (error) {
            secretChecks.push({ name, present: false, errorCode: errorCode(error) });
        }
    }

    const secretStatus = {
        provider: "wix-secrets-backend.v2",
        checks: secretChecks,
        allPresent: secretChecks.every((check) => check.present),
        diagnostic: "No se usa @wix/secrets: Wix documenta que puede devolver SECRET_NOT_FOUND para secretos creados en Secrets Manager. Un SECRET_NOT_FOUND aquí procede del proveedor wix-secrets-backend.v2 y significa que el nombre no existe o no es accesible.",
    };
    if (!secretStatus.allPresent) {
        return result("BLOCKED", {
            checkedAt: now(),
            secrets: secretStatus,
            graph: { attempted: false },
        }, { code: "GRAPH_SECRET_CONFIGURATION_INCOMPLETE" });
    }

    if (secrets.MM_GRAPH_SITE_ID !== CANONICAL_SITE_ID || secrets.MM_GRAPH_DRIVE_ID !== CANONICAL_DRIVE_ID) {
        return result("BLOCKED", {
            checkedAt: now(),
            secrets: secretStatus,
            target: { canonicalMatch: false },
            graph: { attempted: false },
        }, { code: "GRAPH_TARGET_NOT_CANONICAL" });
    }

    if (secrets.MM_GRAPH_CLIENT_ID !== CANONICAL_CLIENT_ID) {
        return result("BLOCKED", {
            checkedAt: now(),
            secrets: secretStatus,
            target: { canonicalMatch: true },
            graph: { attempted: false },
        }, { code: "GRAPH_CLIENT_ID_NOT_CANONICAL" });
    }

    let tokenResponse;
    try {
        tokenResponse = await fetchFn(
            TOKEN_ROOT + "/" + encodeURIComponent(secrets.MM_GRAPH_TENANT_ID) + "/oauth2/v2.0/token",
            {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                    client_id: secrets.MM_GRAPH_CLIENT_ID,
                    client_secret: secrets.MM_GRAPH_CLIENT_SECRET,
                    scope: "https://graph.microsoft.com/.default",
                    grant_type: "client_credentials",
                }).toString(),
            }
        );
    } catch (_) {
        return result("ERROR", {
            checkedAt: now(),
            secrets: secretStatus,
            graph: { attempted: false },
        }, { code: "OAUTH_TOKEN_ENDPOINT_UNAVAILABLE" });
    }

    let tokenBody = {};
    try {
        tokenBody = await responseJson(tokenResponse);
    } catch (_) {
        return result("ERROR", {
            checkedAt: now(),
            secrets: secretStatus,
            oauth: { httpStatus: Number(tokenResponse?.status) || null },
            graph: { attempted: false },
        }, { code: "OAUTH_TOKEN_RESPONSE_INVALID" });
    }

    const tokenType = typeof tokenBody.token_type === "string" ? tokenBody.token_type : "";
    const token = typeof tokenBody.access_token === "string" ? tokenBody.access_token : "";
    if (!tokenResponse?.ok || tokenType.toLowerCase() !== "bearer" || !token) {
        const code = tokenResponse?.status === 401 ? "OAUTH_CLIENT_AUTHENTICATION_FAILED" :
            tokenResponse?.status === 403 ? "OAUTH_APPLICATION_FORBIDDEN" : "OAUTH_TOKEN_INVALID";
        return result("BLOCKED", {
            checkedAt: now(),
            secrets: secretStatus,
            oauth: { httpStatus: Number(tokenResponse?.status) || null, tokenTypeValid: tokenType.toLowerCase() === "bearer" },
            graph: { attempted: false },
        }, { code });
    }

    const claims = decodeJwtClaims(token);
    const roles = claims?.roles || [];
    const scopes = claims?.scopes || [];
    const sitesSelectedPresent = roles.includes("Sites.Selected");
    const tokenClientIds = [claims?.appid, claims?.azp].filter((value) => typeof value === "string" && value);
    const clientIdMatches = tokenClientIds.length > 0 && tokenClientIds.every((value) => value === CANONICAL_CLIENT_ID);
    const claimsStatus = {
        claimsAvailable: Boolean(claims),
        roles,
        scopes,
        sitesSelectedPresent,
        clientIdMatches,
        delegatedScopePresent: scopes.length > 0,
        aud: claims?.aud ?? null,
        appid: claims?.appid ?? null,
        azp: claims?.azp ?? null,
    };
    if (!claims) {
        return result("BLOCKED", {
            checkedAt: now(),
            secrets: secretStatus,
            oauth: { authenticated: true, tokenType: "Bearer", claims: claimsStatus },
            graph: { attempted: false },
        }, { code: "GRAPH_APP_ROLE_CLAIMS_UNAVAILABLE" });
    }
    if (!clientIdMatches) {
        return result("BLOCKED", {
            checkedAt: now(),
            secrets: secretStatus,
            oauth: { authenticated: true, tokenType: "Bearer", claims: claimsStatus },
            graph: { attempted: false },
        }, { code: "GRAPH_TOKEN_CLIENT_ID_MISMATCH" });
    }
    if (scopes.length > 0) {
        return result("BLOCKED", {
            checkedAt: now(),
            secrets: secretStatus,
            oauth: { authenticated: true, tokenType: "Bearer", claims: claimsStatus },
            graph: { attempted: false },
        }, { code: "OAUTH_TOKEN_IS_DELEGATED_NOT_APP_ONLY" });
    }
    if (!sitesSelectedPresent) {
        return result("BLOCKED", {
            checkedAt: now(),
            secrets: secretStatus,
            oauth: { authenticated: true, tokenType: "Bearer", claims: claimsStatus },
            graph: { attempted: false },
        }, { code: "GRAPH_APP_ROLE_MISSING_SITES_SELECTED" });
    }
    if (roles.length !== 1 || roles[0] !== "Sites.Selected") {
        return result("BLOCKED", {
            checkedAt: now(),
            secrets: secretStatus,
            oauth: { authenticated: true, tokenType: "Bearer", claims: claimsStatus },
            graph: { attempted: false },
        }, { code: "GRAPH_APP_ROLES_OVERPRIVILEGED" });
    }

    const graphHeaders = { Authorization: "Bearer " + token, Accept: "application/json" };
    const rootUrl = GRAPH_ROOT + "/drives/" + encodeURIComponent(secrets.MM_GRAPH_DRIVE_ID) + "/root?$select=id,name,folder,parentReference";
    let rootResponse;
    let rootBody = {};
    try {
        rootResponse = await fetchFn(rootUrl, { method: "GET", headers: graphHeaders });
        rootBody = await responseJson(rootResponse);
    } catch (_) {
        return result("ERROR", {
            checkedAt: now(),
            secrets: secretStatus,
            oauth: { authenticated: true, tokenType: "Bearer", claims: claimsStatus },
            graph: { root: { attempted: true, httpStatus: Number(rootResponse?.status) || null } },
        }, { code: "GRAPH_DRIVE_ROOT_REQUEST_FAILED" });
    }

    let enumeration = { attempted: true, httpStatus: null, driveFound: false, diagnosticCode: null };
    try {
        const siteDrivesResponse = await fetchFn(
            GRAPH_ROOT + "/sites/" + encodeURIComponent(secrets.MM_GRAPH_SITE_ID) + "/drives?$select=id,name,webUrl",
            { method: "GET", headers: graphHeaders }
        );
        enumeration.httpStatus = Number(siteDrivesResponse?.status) || null;
        if (siteDrivesResponse?.ok) {
            const drivesBody = await responseJson(siteDrivesResponse);
            const drives = Array.isArray(drivesBody?.value) ? drivesBody.value : [];
            enumeration.driveFound = drives.some((drive) => drive?.id === secrets.MM_GRAPH_DRIVE_ID &&
                drive?.name === "MarianMadrid_RegistroFiscal");
            enumeration.diagnosticCode = enumeration.driveFound ? null :
                (drives.length === 0 ? "SITE_DRIVE_ENUMERATION_EMPTY" : "CANONICAL_DRIVE_NOT_IN_SITE_ENUMERATION");
        } else {
            enumeration.diagnosticCode = siteDrivesResponse?.status === 403 ? "SITE_DRIVE_ENUMERATION_FORBIDDEN" :
                siteDrivesResponse?.status === 401 ? "SITE_DRIVE_ENUMERATION_UNAUTHORIZED" : "SITE_DRIVE_ENUMERATION_FAILED";
        }
    } catch (_) {
        enumeration.diagnosticCode = "SITE_DRIVE_ENUMERATION_REQUEST_FAILED";
    }

    const graphStatus = {
        root: {
            attempted: true,
            httpStatus: Number(rootResponse?.status) || null,
            accessible: Boolean(rootResponse?.ok && rootBody?.id),
            itemIdPresent: Boolean(rootBody?.id),
        },
        siteDriveEnumeration: enumeration,
        accessPath: "GET /drives/{driveId}/root",
        writesPerformed: 0,
    };

    if (!rootResponse?.ok || !rootBody?.id) {
        const code = rootResponse?.status === 401 ? "GRAPH_UNAUTHORIZED" :
            rootResponse?.status === 403 ? "GRAPH_DRIVE_ROOT_FORBIDDEN_SITES_SELECTED_REQUIRED" :
                "GRAPH_DRIVE_ROOT_READ_FAILED";
        return result("BLOCKED", {
            checkedAt: now(),
            secrets: secretStatus,
            oauth: { authenticated: true, tokenType: "Bearer", claims: claimsStatus },
            graph: graphStatus,
        }, { code });
    }

    return result("OK", {
        checkedAt: now(),
        secrets: secretStatus,
        target: { canonicalMatch: true, libraryName: "MarianMadrid_RegistroFiscal" },
        oauth: { authenticated: true, tokenType: "Bearer", claims: claimsStatus },
        graph: graphStatus,
    });
}
