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

    assert.match(controller, /bootstrap: \{[\s\S]*cashierState: cashierStateResult,[\s\S]*services: servicesResult,[\s\S]*products: productsResult/);
    assert.doesNotMatch(controller, /accessOnly|refreshScope/);
    assert.match(permissions, /webMethod\(\s*Permissions\.Anyone/);
    assert.match(permissions, /access: "ALLOWED"/);
    assert.match(permissions, /canOperate: true/);
    assert.match(permissions, /roles: \[\]/);
    assert.match(permissions, /identityKind: identity\.identityResolved \? \(isWixUser \? "WIX_USER" : "WIX_SITE_MEMBER"\) : "WIX_CONTEXT_UNRESOLVED"/);
    assert.match(permissions, /isCollaborator: null/);
    assert.match(permissions, /accessControlSource: "WIX_NATIVE_PAGE_VISIBILITY"/);
    assert.doesNotMatch(permissions, /getTpvOperatorContext/);

    assert.match(widget, /async function loadCatalog\(kind\)/);
    assert.match(widget, /function applyCatalogBootstrap\(bootstrap\)/);
    assert.match(widget, /state\.catalogKind === "PRODUCTS"/);
    assert.match(widget, /applyCatalogBootstrap\(bootstrap\)/);


    assert.match(widget, /refreshCashState\(\)\.catch/);
});

test("TPV bootstrap dependency failures remain local and do not recreate a custom authorization state", async () => {
    const controller = await readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8");
    assert.match(controller, /readContextSource\(obtenerConfiguracionTPV, "TPV_CONFIGURATION_UNAVAILABLE"\)/);
    assert.match(controller, /const contextStatus = "SUCCESS"/);
    assert.match(controller, /configurationStatus: config\.status/);
    assert.match(controller, /configurationError: config\.error \|\| null/);
    assert.doesNotMatch(controller, /authorizationBoundary|WIX_AUTH_TOKEN_SUBJECT_TYPE_USER_OR_MEMBER/);
    assert.doesNotMatch(controller, /effectiveAccess|permissionsReady|permissionsAccess|permissionsStatus|accessState|canOperate/);
    assert.match(controller, /readContextSource\(\(\) => obtenerServicios/);
    assert.match(controller, /readContextSource\(\(\) => obtenerProductos/);
    assert.match(controller, /readContextSource\(obtenerEstadoCaja/);

    assert.match(controller, /bootstrap: \{[\s\S]*cashierState: cashierStateResult,[\s\S]*services: servicesResult,[\s\S]*products: productsResult/);
});

test("TPV backend requires an active Wix USER or MEMBER identity without adding role filters", async () => {
    const permissions = await source("tpv/tpvPermisos.web.js");
    const security = await source("security.js");
    const start = security.indexOf("export async function getMyCajeroContext");
    const end = security.indexOf("\nexport async function requireTpvOperator", start);
    assert.ok(start >= 0 && end > start);
    const identity = security.slice(start, end);

    assert.match(permissions, /Permissions\.Anyone/);
    assert.match(permissions, /getMyCajeroContext\(traceId\)/);
    assert.match(permissions, /access: "ALLOWED"/);
    assert.match(permissions, /canOperate: true/);
    assert.match(permissions, /accessControlSource: "WIX_NATIVE_PAGE_VISIBILITY"/);
    assert.match(identity, /auth\.getTokenInfo\(\)/);
    assert.match(identity, /identityResolved = tokenInfo\?\.active === true/);
    assert.match(identity, /throw _createTpvAuthenticationRequiredError/);
    assert.doesNotMatch(identity, /WIX_UNRESOLVED|tokenSiteId|expectedSiteId|findStaffByContactId|dalQuery/);
    assert.doesNotMatch(identity, /members\.getCurrentMember|findStaffByContactId|dalQuery/);
});




test("TPV error catalog exposes the active-identity authentication error", async () => {
    const errors = await source("tpv/tpvError.js");
    assert.match(errors, /TPV_AUTHENTICATION_REQUIRED/);
    assert.match(errors, /technicalDetail: code/);
    assert.match(errors, /TPV_PAYMENT_BATCH_UNSUPPORTED/);
    assert.doesNotMatch(errors, /TPV_SPLIT_TENDER_UNSUPPORTED/);
});


test("all TPV v3 WebMethods leave role filtering to Wix-native page permissions and contain no user/role-specific authorization guard", async () => {
    const modules = [
        "tpvAuditoria.web.js",
        "tpvCaja.web.js",
        "tpvCatalogo.web.js",
        "tpvCierres.web.js",
        "tpvExport.web.js",
        "tpvMovimientos.web.js",
        "tpvPermisos.web.js",
        "tpvRefunds.web.js",
        "tpvUtils.web.js",
        "tpvVentas.web.js",
    ];

    for (const filename of modules) {
        const moduleSource = await source("tpv/" + filename);
        assert.match(moduleSource, /Permissions\.Anyone/, filename + " must not add a page-access gate");
        assert.doesNotMatch(
            moduleSource,
            /Permissions\.(?:SiteMember|Admin)/,
            filename + " must not duplicate native page visibility",
        );
        assert.doesNotMatch(
            moduleSource,
            /\b(?:requireAdmin|requireCajero|requireTpvOperator|isAdmin|isCajero|isStaffCollaborator)\s*\(/,
            filename + " must not authorize TPV operations by user or role",
        );
    }

    const widget = await readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8");
    assert.match(widget, /PROPIETARIO MIEMBROS ROL/);
    assert.match(widget, /STAFF MIEMBROS ROL/);
    assert.doesNotMatch(widget, /ACC-2.*Banner de acceso/);
});
