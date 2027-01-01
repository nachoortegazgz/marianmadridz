import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
    new URL("../exports/sharePointPreflight.web.js", import.meta.url),
    "utf8"
);

function blockBetween(startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start);
    assert.ok(start >= 0 && end > start, "expected source block boundaries");
    return source.slice(start, end);
}

test("SharePoint preflight returns only the approved diagnostic DTO", () => {
    const method = blockBetween(
        "export const runSharePointAppOnlyPreflight",
        "/** Admin-only source/route/SHA preflight"
    );
    const diagnostic = method.slice(
        method.indexOf("const diagnostic = {"),
        method.indexOf("};", method.indexOf("const diagnostic = {")) + 2
    );
    for (const field of ["ok", "status", "errorCode", "checkedAt", "configured", "identityValid", "reachable"]) {
        assert.match(diagnostic, new RegExp("\\b" + field + "\\b"));
    }
    for (const forbidden of [
        "tenantId", "oauthClaims", "oauthRoles", "oauthAud", "oauthAppId",
        "oauthAzp", "appid", "azp", "aud", "roles", "graph:", "oauth:",
        "secrets:", "token", "secret",
    ]) {
        assert.doesNotMatch(diagnostic, new RegExp(forbidden, "i"));
    }
});

test("SharePoint preflight logs contain only status, code, HTTP status, timestamp and configuration presence", () => {
    const method = blockBetween(
        "export const runSharePointAppOnlyPreflight",
        "/** Admin-only source/route/SHA preflight"
    );
    const logContext = method.slice(
        method.indexOf("const logContext = {"),
        method.indexOf("};", method.indexOf("const logContext = {")) + 2
    );
    for (const field of ["status", "errorCode", "httpStatus", "checkedAt", "hasConfiguration", "identityValid"]) {
        assert.match(logContext, new RegExp("\\b" + field + "\\b"));
    }
    for (const forbidden of [
        "tenantId", "oauth", "appid", "azp", "aud", "roles",
        "graph:", "secrets:", "token", "secret",
    ]) {
        assert.doesNotMatch(logContext, new RegExp(forbidden, "i"));
    }
});

test("SharePoint preflight remains admin-only and read-only", () => {
    const method = blockBetween(
        "export const runSharePointAppOnlyPreflight",
        "/** Admin-only source/route/SHA preflight"
    );
    assert.match(method, /webMethod\(\s*Permissions\.Admin/);
    assert.match(method, /runSharePointPreflight\(/);
    assert.doesNotMatch(method, /runSharePointSync\(/);
});

test("SharePoint app-only preflight requires Marian manager authorization without CONNECTED state", () => {
    const method = blockBetween(
        "export const runSharePointAppOnlyPreflight",
        "/** Admin-only source/route/SHA preflight"
    );
    assert.match(method, /await requireMarianManager\(\)/);
    assert.doesNotMatch(method, /requireTpvMarianManager|CONNECTED/);
});

test("SharePoint canary is manager-only, single-artifact and does not invoke general sync", () => {
    const start = source.indexOf("export const runSharePointLibraryCanaryE2E");
    assert.ok(start >= 0);
    const method = source.slice(start);
    assert.match(method, /webMethod\(\s*Permissions\.Anyone/);
    assert.match(method, /await requireMarianManager\(\)/);
    assert.match(method, /runSharePointLibraryCanary\(/);
    assert.doesNotMatch(method, /runSharePointSync|dispatchPendingRawSourceExports/);
});
