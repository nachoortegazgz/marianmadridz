import test from "node:test";
import assert from "node:assert/strict";
import { runSharePointPreflight, REQUIRED_GRAPH_SECRETS, CANONICAL_SITE_ID, CANONICAL_DRIVE_ID, CANONICAL_CLIENT_ID } from "backend/exports/sharePointPreflightCore";

const CLIENT_SECRET_NAME = ["MM_GRAPH_CLIENT_", "SECRET"].join("");

const config = Object.freeze({
    MM_GRAPH_TENANT_ID: "tenant-id",
    MM_GRAPH_CLIENT_ID: CANONICAL_CLIENT_ID,
    [CLIENT_SECRET_NAME]: "synthetic-fixture-value",
    MM_GRAPH_SITE_ID: CANONICAL_SITE_ID,
    MM_GRAPH_DRIVE_ID: CANONICAL_DRIVE_ID,
});

function response(status, body) {
    return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => body,
    };
}

function jwt(claims) {
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
    return "header." + encode(claims) + ".signature";
}

function configuredSecrets(overrides = {}) {
    const values = { ...config, ...overrides };
    return async (name) => {
        if (!Object.prototype.hasOwnProperty.call(values, name) || values[name] === undefined || values[name] === null) {
            const error = new Error("missing");
            error.code = "SECRET_NOT_FOUND";
            throw error;
        }
        return values[name];
    };
}

function oauthToken(claims = { roles: ["Sites.Selected"], appid: CANONICAL_CLIENT_ID, azp: CANONICAL_CLIENT_ID }) {
    return response(200, {
        token_type: "Bearer",
        access_token: jwt(claims),
        expires_in: 3600,
    });
}

test("preflight blocks before OAuth when one or more required secrets are missing and never returns values", async () => {
    const calls = [];
    const result = await runSharePointPreflight({
        getSecret: configuredSecrets({ [CLIENT_SECRET_NAME]: undefined }),
        fetchFn: async (url, init) => { calls.push({ url, method: init.method }); return oauthToken(); },
        now: () => "2026-12-22T00:00:00.000Z",
    });
    assert.equal(result.status, "BLOCKED");
    assert.equal(result.error.code, "GRAPH_SECRET_CONFIGURATION_INCOMPLETE");
    assert.equal(result.data.secrets.allPresent, false);
    assert.equal(result.data.secrets.checks.length, 5);
    assert.equal(result.data.secrets.checks.find((entry) => entry.name === CLIENT_SECRET_NAME).errorCode, "SECRET_NOT_FOUND");
    assert.equal(calls.length, 0);
    assert.equal(JSON.stringify(result).includes("synthetic-fixture-value"), false);
    assert.equal(REQUIRED_GRAPH_SECRETS.length, 5);
});

test("preflight identifies 401 and 403 from the direct drive root as app-only authorization failures", async (t) => {
    for (const status of [401, 403]) {
        await t.test("Graph root HTTP " + status, async () => {
            const calls = [];
            const result = await runSharePointPreflight({
                getSecret: configuredSecrets(),
                fetchFn: async (url, init) => {
                    calls.push({ url, method: init.method });
                    if (url.includes("/oauth2/v2.0/token")) return oauthToken();
                    if (url.includes("/drives/")) return response(status, {});
                    return response(403, {});
                },
            });
            assert.equal(result.status, "BLOCKED");
            assert.equal(result.error.code, status === 401 ? "GRAPH_UNAUTHORIZED" : "GRAPH_DRIVE_ROOT_FORBIDDEN_SITES_SELECTED_REQUIRED");
            assert.equal(calls.filter((call) => call.url.includes("graph.microsoft.com")).every((call) => call.method === "GET"), true);
            assert.equal(result.data.graph.writesPerformed, 0);
        });
    }
});

test("preflight blocks when JWT role claims cannot be decoded", async () => {
    const unreadableToken = ["header", "invalid", "signature"].join(".");
    let graphCalls = 0;
    const result = await runSharePointPreflight({
        getSecret: configuredSecrets(),
        fetchFn: async (url) => {
            if (url.includes("/oauth2/v2.0/token")) return response(200, { token_type: "Bearer", access_token: unreadableToken });
            graphCalls += 1;
            return response(200, { id: "drive-root-item" });
        },
    });
    assert.equal(result.status, "BLOCKED");
    assert.equal(result.error.code, "GRAPH_APP_ROLE_CLAIMS_UNAVAILABLE");
    assert.deepEqual(result.data.oauth.claims, {
        claimsAvailable: false,
        roles: [],
        scopes: [],
        sitesSelectedPresent: false,
        clientIdMatches: false,
        delegatedScopePresent: false,
        aud: null,
        appid: null,
        azp: null,
    });
    assert.equal(graphCalls, 0);
});

test("preflight blocks delegated tokens and app tokens without least-privilege Sites.Selected", async (t) => {
    const cases = [
        { name: "delegated scopes", claims: { scp: "Sites.Read.All", appid: CANONICAL_CLIENT_ID, azp: CANONICAL_CLIENT_ID }, code: "OAUTH_TOKEN_IS_DELEGATED_NOT_APP_ONLY" },
        { name: "broad application role", claims: { roles: ["Sites.Read.All"], appid: CANONICAL_CLIENT_ID, azp: CANONICAL_CLIENT_ID }, code: "GRAPH_APP_ROLE_MISSING_SITES_SELECTED" },
        { name: "Sites.Selected plus broad role", claims: { roles: ["Sites.Selected", "Sites.Read.All"], appid: CANONICAL_CLIENT_ID, azp: CANONICAL_CLIENT_ID }, code: "GRAPH_APP_ROLES_OVERPRIVILEGED" },
    ];
    for (const item of cases) {
        await t.test(item.name, async () => {
            let graphCalls = 0;
            const result = await runSharePointPreflight({
                getSecret: configuredSecrets(),
                fetchFn: async (url) => {
                    if (url.includes("/oauth2/v2.0/token")) return oauthToken(item.claims);
                    graphCalls += 1;
                    return response(200, { id: "drive-root-item" });
                },
            });
            assert.equal(result.status, "BLOCKED");
            assert.equal(result.error.code, item.code);
            assert.equal(graphCalls, 0);
        });
    }
});

test("preflight succeeds with app-only token and direct canonical drive root even if site drive enumeration is forbidden", async () => {
    const calls = [];
    const tokenClaims = {
        roles: ["Sites.Selected"],
        aud: "https://graph.microsoft.com",
        appid: CANONICAL_CLIENT_ID,
        azp: CANONICAL_CLIENT_ID,
    };
    const result = await runSharePointPreflight({
        getSecret: configuredSecrets(),
        fetchFn: async (url, init) => {
            calls.push({ url, method: init.method });
            if (url.includes("/oauth2/v2.0/token")) return oauthToken(tokenClaims);
            if (url.includes("/drives/")) return response(200, { id: "drive-root-item" });
            return response(403, {});
        },
        now: () => "2026-12-22T00:00:00.000Z",
    });
    assert.equal(result.status, "OK");
    assert.equal(result.data.secrets.allPresent, true);
    assert.equal(result.data.oauth.tokenType, "Bearer");
    assert.equal(result.data.oauth.claims.sitesSelectedPresent, true);
    assert.deepEqual(result.data.oauth.claims.roles, ["Sites.Selected"]);
    assert.equal(result.data.oauth.claims.aud, tokenClaims.aud);
    assert.equal(result.data.oauth.claims.appid, tokenClaims.appid);
    assert.equal(result.data.oauth.claims.azp, tokenClaims.azp);
    assert.equal(result.data.oauth.claims.clientIdMatches, true);
    assert.equal(result.data.graph.root.accessible, true);
    assert.equal(result.data.graph.siteDriveEnumeration.diagnosticCode, "SITE_DRIVE_ENUMERATION_FORBIDDEN");
    assert.equal(result.data.graph.writesPerformed, 0);
    assert.equal(calls.filter((call) => call.url.includes("graph.microsoft.com")).every((call) => call.method === "GET"), true);
    assert.equal(JSON.stringify(result).includes("synthetic-fixture-value"), false);
});

test("preflight rejects non-canonical SharePoint target without making network calls", async () => {
    let calls = 0;
    const result = await runSharePointPreflight({
        getSecret: configuredSecrets({ MM_GRAPH_DRIVE_ID: "wrong-drive" }),
        fetchFn: async () => { calls += 1; return oauthToken(); },
    });
    assert.equal(result.status, "BLOCKED");
    assert.equal(result.error.code, "GRAPH_TARGET_NOT_CANONICAL");
    assert.equal(calls, 0);
});


test("preflight rejects non-canonical configured or token client IDs before Graph access", async (t) => {
    const scenarios = [
        { name: "configured client ID", overrides: { MM_GRAPH_CLIENT_ID: "other-client-id" }, claims: { roles: ["Sites.Selected"], appid: CANONICAL_CLIENT_ID } },
        { name: "token appid", overrides: {}, claims: { roles: ["Sites.Selected"], appid: "other-client-id", azp: "other-client-id" } },
        { name: "non-exact role casing", overrides: {}, claims: { roles: ["sites.selected"], appid: CANONICAL_CLIENT_ID } },
    ];
    for (const scenario of scenarios) {
        await t.test(scenario.name, async () => {
            let graphCalls = 0;
            const result = await runSharePointPreflight({
                getSecret: configuredSecrets(scenario.overrides),
                fetchFn: async (url) => {
                    if (url.includes("/oauth2/v2.0/token")) return oauthToken(scenario.claims);
                    graphCalls += 1;
                    return response(200, { id: "drive-root-item" });
                },
            });
            assert.equal(result.status, "BLOCKED");
            assert.equal(graphCalls, 0);
            assert.ok(["GRAPH_CLIENT_ID_NOT_CANONICAL", "GRAPH_TOKEN_CLIENT_ID_MISMATCH", "GRAPH_APP_ROLE_MISSING_SITES_SELECTED"].includes(result.error.code));
        });
    }
});
