import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const backendRoot = new URL("../", import.meta.url);
const repoRoot = new URL("../../../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, backendRoot), "utf8");
}

test("TPV authenticated bootstrap delivers operational context without a custom role gate", async () => {
    const [controller, widget, permissions, security] = await Promise.all([
        readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
        source("tpv/tpvPermisos.web.js"),
        source("security.js"),
    ]);

    assert.match(controller, /readContextSource\(obtenerEstadoCaja, "TPV_CASHIER_STATE_UNAVAILABLE"\)/);
    assert.match(controller, /obtenerServicios\(\{ limit: 100, offset: 0 \}\)/);
    assert.match(controller, /obtenerProductos\(\{ limit: 100 \}\)/);
    assert.match(controller, /readContextSource\(obtenerStaff, "TPV_STAFF_READ_FAILED"\)/);
    assert.match(controller, /bootstrap: \{[\s\S]*cashierState: cashierStateResult,[\s\S]*services: servicesResult,[\s\S]*products: productsResult,[\s\S]*staff: staffResult/);
    assert.doesNotMatch(controller, /accessOnly|refreshScope/);
    assert.match(permissions, /webMethod\(\s*Permissions\.SiteMember/);
    assert.match(permissions, /access: "ALLOWED"/);
    assert.match(permissions, /canOperate: true/);
    assert.match(permissions, /roles: \[\]/);
    assert.ok(permissions.includes('identityKind: isWixUser ? "WIX_USER" : "WIX_SITE_MEMBER"'));
    assert.match(permissions, /isCollaborator: null/);
    assert.match(permissions, /authorizationSource: "WIX_AUTH_TOKEN_SUBJECT_TYPE_USER_OR_MEMBER"/);
    assert.doesNotMatch(permissions, /getTpvOperatorContext/);

    assert.match(widget, /async function loadCatalog\(kind\)/);
    assert.match(widget, /function applyCatalogBootstrap\(bootstrap\)/);
    assert.match(widget, /state\.catalogKind === "PRODUCTS"/);
    assert.match(widget, /applyCatalogBootstrap\(bootstrap\)/);
    assert.match(widget, /call\("CATALOG_STAFF", \{\}, "CATALOG_STAFF_RES"\)/);
    assert.match(widget, /state\.staff = data\.items \|\| \[\]/);
    assert.match(widget, /refreshCashState\(\)\.catch/);
});

test("TPV bootstrap dependency failures remain local and do not recreate a custom authorization state", async () => {
    const controller = await readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8");
    assert.match(controller, /readContextSource\(obtenerConfiguracionTPV, "TPV_CONFIGURATION_UNAVAILABLE"\)/);
    assert.match(controller, /const contextStatus = "SUCCESS"/);
    assert.match(controller, /configurationStatus: config\.status/);
    assert.match(controller, /configurationError: config\.error \|\| null/);
    assert.match(controller, /authorizationBoundary: "WIX_AUTH_TOKEN_SUBJECT_TYPE_USER_OR_MEMBER"/);
    assert.doesNotMatch(controller, /effectiveAccess|permissionsReady|permissionsAccess|permissionsStatus|accessState|canOperate/);
    assert.match(controller, /readContextSource\(\(\) => obtenerServicios/);
    assert.match(controller, /readContextSource\(\(\) => obtenerProductos/);
    assert.match(controller, /readContextSource\(obtenerEstadoCaja/);
    assert.match(controller, /readContextSource\(obtenerStaff/);
    assert.match(controller, /bootstrap: \{[\s\S]*cashierState: cashierStateResult,[\s\S]*services: servicesResult,[\s\S]*products: productsResult,[\s\S]*staff: staffResult/);
});

test("TPV identity guard accepts active Wix USER and MEMBER tokens for the configured site", async () => {
    const permissions = await source("tpv/tpvPermisos.web.js");
    const security = await source("security.js");
    const start = security.indexOf("export async function getMyCajeroContext");
    const end = security.indexOf("\nexport async function requireTpvOperator", start);
    assert.ok(start >= 0 && end > start);
    const identity = security.slice(start, end);

    assert.match(permissions, /Permissions\.SiteMember/);
    assert.match(permissions, /getMyCajeroContext\(traceId\)/);
    assert.match(permissions, /access: "ALLOWED"/);
    assert.match(permissions, /canOperate: true/);
    assert.match(permissions, /authorizationSource: "WIX_AUTH_TOKEN_SUBJECT_TYPE_USER_OR_MEMBER"/);
    assert.match(identity, /auth\.getTokenInfo\(\)/);
    assert.match(identity, /\["USER", "MEMBER"\]\.includes\(subjectType\)/);
    assert.match(identity, /tokenInfo\?\.active !== true/);
    assert.match(identity, /!expectedSiteId/);
    assert.match(identity, /tokenSiteId !== expectedSiteId/);
    assert.match(identity, /TPV_ACCESS_DENIED/);
    assert.match(identity, /const operatorId = "WIX_" \+ subjectType \+ ":" \+ subjectId/);
    assert.match(identity, /isCollaborator: null/);
    assert.match(identity, /memberId: null/);
    assert.match(identity, /rolWebsite: null/);
    assert.doesNotMatch(identity, /members\.getCurrentMember|findStaffByContactId|dalQuery/);
});


test("TPV authentication failures expose actionable public guidance without token details", async () => {
    const errors = await source("tpv/tpvError.js");
    assert.match(errors, /TPV_AUTHENTICATION_REQUIRED:[\s\S]*?userMessage:/);
    assert.match(errors, /TPV_ACCESS_DENIED:[\s\S]*?userMessage:/);
    assert.match(errors, /technicalDetail: code/);
    assert.doesNotMatch(errors, /tokenInfo|subjectId|siteId/);
});
