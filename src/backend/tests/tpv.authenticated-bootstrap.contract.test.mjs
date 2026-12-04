import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const backendRoot = new URL("../", import.meta.url);
const repoRoot = new URL("../../../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, backendRoot), "utf8");
}

test("TPV authenticated bootstrap delivers CajaActual session, services, products, staff and role context", async () => {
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
    assert.match(controller, /bootstrap: \{[\s\S]*cashierState: cashierStateResult,[\s\S]*services: accessOnly \? null : servicesResult,[\s\S]*products: accessOnly \? null : productsResult,[\s\S]*staff: accessOnly \? null : staffResult/);
    assert.match(security, /TPV_OPERATOR_ROLES = Object\.freeze\([\s\S]*ROL_WEBSITE\.ADMIN,[\s\S]*ROL_WEBSITE\.GESTION,[\s\S]*ROL_WEBSITE\.ESTILISTA/);
    assert.match(permissions, /role: staff\.rolWebsite/);
    assert.match(permissions, /createSale: true/);
    assert.match(permissions, /acceptPayment: true/);
    assert.match(permissions, /operationalWritesAvailable: true/);

    assert.match(widget, /async function loadCatalog\(kind\)/);
    assert.match(widget, /function applyCatalogBootstrap\(bootstrap\)/);
    assert.match(widget, /state\.catalogKind === "PRODUCTS"/);
    assert.match(widget, /applyCatalogBootstrap\(bootstrap\)/);
    assert.match(widget, /call\("CATALOG_STAFF", \{\}, "CATALOG_STAFF_RES", \{ skipAccessRefresh: true \}\)/);
    assert.match(widget, /state\.staff = data\.items \|\| \[\]/);
    assert.match(widget, /refreshCashState\(\{ skipAccessRefresh: true \}\)\.catch/);
});

test("TPV bootstrap dependency failures remain local and do not suppress a valid permission context", async () => {
    const controller = await readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8");
    assert.match(controller, /readContextSource\(obtenerConfiguracionTPV, "TPV_CONFIGURATION_UNAVAILABLE"\)/);
    assert.match(controller, /const contextStatus = "SUCCESS"/);
    assert.match(controller, /configurationStatus: config\.status/);
    assert.match(controller, /configurationError: config\.error \|\| null/);
    assert.match(controller, /const effectiveAccess = permissionsReady \? permissionsAccess : "DENIED"/);
    assert.match(controller, /permissionsStatus: permissions\.status/);
    assert.match(controller, /readContextSource\(\(\) => obtenerServicios/);
    assert.match(controller, /readContextSource\(\(\) => obtenerProductos/);
    assert.match(controller, /readContextSource\(obtenerEstadoCaja/);
    assert.match(controller, /readContextSource\(obtenerStaff/);
    assert.match(controller, /bootstrap: \{/);
});


test("TPV permissions preserve the USER collaborator versus MEMBER identity kind", async () => {
    const permissions = await source("tpv/tpvPermisos.web.js");
    const security = await source("security.js");
    assert.match(security, /isCollaborator: subjectType === "USER"/);
    assert.match(permissions, /identityKind: staff\.isCollaborator === true \? "USER" : "MEMBER"/);
    assert.doesNotMatch(permissions, /identityKind: staff\.memberId \?/);
});
