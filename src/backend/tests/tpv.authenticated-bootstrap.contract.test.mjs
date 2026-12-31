import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const backendRoot = new URL("../", import.meta.url);
const repoRoot = new URL("../../../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, backendRoot), "utf8");
}

test("TPV authenticated bootstrap delivers operational context after server identity checks", async () => {
    const [controller, widget] = await Promise.all([
        readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
    ]);

    assert.match(controller, /readContextSource\(obtenerEstadoCaja, "TPV_CASHIER_STATE_UNAVAILABLE"\)/);
    assert.match(controller, /obtenerServicios\(\{ limit: 100, offset: 0 \}\)/);
    assert.match(controller, /obtenerProductos\(\{ limit: 100 \}\)/);

    assert.match(controller, /bootstrap: \{[\s\S]*cashierState: cashierStateResult,[\s\S]*services: servicesResult,[\s\S]*products: productsResult/);
    assert.doesNotMatch(controller, /accessOnly|refreshScope/);
    assert.doesNotMatch(controller, /obtenerPermisosTPV|TPV_PERMISSION_READ_FAILED/);
    assert.doesNotMatch(widget, /obtenerPermisosTPV|TPV_PERMISSION_READ_FAILED|accessState/);
    assert.doesNotMatch(widget, /state\.access|canOperateTpv|canRegisterSales|CONTROL_CAPABILITY_BY_ID/);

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
    assert.doesNotMatch(controller, /effectiveAccess|permissionsReady|permissionsAccess|permissionsStatus|accessState/);
    assert.match(controller, /readContextSource\(\(\) => obtenerServicios/);
    assert.match(controller, /readContextSource\(\(\) => obtenerProductos/);
    assert.match(controller, /readContextSource\(obtenerEstadoCaja/);

    assert.match(controller, /bootstrap: \{[\s\S]*cashierState: cashierStateResult,[\s\S]*services: servicesResult,[\s\S]*products: productsResult/);
});

test("TPV server identity authentication is independent of page-role authorization", async () => {
    const security = await source("security.js");
    const start = security.indexOf("export async function getTpvIdentityContext");
    const end = security.indexOf("\nexport async function getTpvStaffCollaboratorAccessContext", start);
    assert.ok(start >= 0 && end > start);
    const identity = security.slice(start, end);

    assert.match(identity, /auth\.getTokenInfo\(\)/);
    assert.match(identity, /identityResolved = tokenInfo\?\.active === true/);
    assert.match(identity, /throw _createTpvAuthenticationRequiredError/);
    assert.match(identity, /\["USER", "MEMBER"\]\.includes\(subjectType\)/);
    assert.doesNotMatch(identity, /getMyStaffContext|TPV_OPERATOR_ROLES|TPV_STAFF_ROLE_REQUIRED|TPV_STAFF_AUTHORIZATION_UNAVAILABLE/);
    assert.match(security, /identity\.siteId === ADMIN_PORTAL_ACCESS\.SITE_ID/);
    assert.match(security, /ADMIN_PORTAL_ACCESS\.DEVELOPER_WIX_USER_IDS\.includes\(identity\.subjectId\)/);
    assert.doesNotMatch(security, /TPV_STAFF_ROLE_REQUIRED|TPV_STAFF_AUTHORIZATION_UNAVAILABLE/);
    assert.doesNotMatch(identity, /tokenSiteId|expectedSiteId/);
});

test("TPV error catalog exposes the active-identity authentication error", async () => {
    const errors = await source("tpv/tpvError.js");
    assert.match(errors, /TPV_AUTHENTICATION_REQUIRED/);
    assert.doesNotMatch(errors, /TPV_STAFF_ROLE_REQUIRED|TPV_STAFF_AUTHORIZATION_UNAVAILABLE/);
    assert.match(errors, /technicalDetail: code/);
    assert.match(errors, /TPV_PAYMENT_BATCH_UNSUPPORTED/);
    assert.doesNotMatch(errors, /TPV_SPLIT_TENDER_UNSUPPORTED/);
});


test("all active TPV WebMethods admit USER and MEMBER transport and enforce staff authorization in backend", async () => {
    const modules = [
        "tpvAuditoria.web.js",
        "tpvCaja.web.js",
        "tpvCatalogo.web.js",
        "tpvCierres.web.js",
        "tpvExport.web.js",
        "tpvMovimientos.web.js",
        "tpvRefunds.web.js",
        "tpvReservas.web.js",
        "tpvAdminMigrations.web.js",
        "tpvUtils.web.js",
        "tpvVentas.web.js",
    ];

    for (const filename of modules) {
        const moduleSource = await source("tpv/" + filename);
        const methodCount = (moduleSource.match(/webMethod\(/g) || []).length;
        const anyoneCount = (moduleSource.match(/Permissions\.Anyone/g) || []).length;
        assert.ok(methodCount > 0, filename + " must export WebMethods");
        assert.equal(anyoneCount, methodCount, filename + " must admit USER and MEMBER at transport");
        assert.doesNotMatch(moduleSource, /Permissions\.(?:SiteMember|Admin)/, filename + " must not block USER identities at transport");

        const methodMatches = [...moduleSource.matchAll(/export const\s+(\w+)\s*=\s*webMethod\(/g)];
        for (let index = 0; index < methodMatches.length; index += 1) {
            const method = methodMatches[index][1];
            const start = methodMatches[index].index;
            const end = index + 1 < methodMatches.length ? methodMatches[index + 1].index : moduleSource.length;
            const block = moduleSource.slice(start, end);
            assert.match(block, /Permissions\.Anyone/, filename + ":" + method + " transport must admit USER/MEMBER");
            const directGuardIndexes = [
                block.indexOf("await requireTpvStaffCollaboratorAccess(traceId)"),
                block.indexOf("await requireTpvMarianManager(traceId)"),
                block.indexOf("await requireTpvZCloseManagerAccess(traceId)"),
                block.indexOf("await requireAdminPortalAccess(traceId)"),
                block.indexOf("await resolveTpvContext(traceId)"),
            ].filter((value) => value >= 0);
            const guardIndex = directGuardIndexes.length ? Math.min(...directGuardIndexes) : -1;
            const firstAwaitIndex = block.indexOf("await ");
            if (filename === "tpvVentas.web.js" && method === "registrarVenta") {
                const coreStart = moduleSource.indexOf("async function registrarVentaCore");
                const core = moduleSource.slice(coreStart);
                const coreGuardIndex = core.indexOf("await requireTpvStaffCollaboratorAccess(traceId)");
                assert.ok(coreGuardIndex >= 0, "registrarVentaCore must enforce staff authorization");
                assert.equal(coreGuardIndex, core.indexOf("await "),
                    "registrarVentaCore must authorize before any awaited read or economic write");
            } else {
                assert.ok(guardIndex >= 0, filename + ":" + method + " must authorize staff or manager in its execution path");
                assert.equal(guardIndex, firstAwaitIndex,
                    filename + ":" + method + " must authorize before any awaited read or mutation");
            }
        }
        if (filename === "tpvAdminMigrations.web.js") {
            assert.equal((moduleSource.match(/requireTpvMarianManager\(traceId\)/g) || []).length, methodCount,
                "every administrative migration method must require manager authorization");
        }
        if (filename === "tpvCierres.web.js") {
            const closeStart = moduleSource.indexOf("export const generarCierreZ = webMethod(");
            const closeEnd = moduleSource.indexOf("\n);", closeStart);
            const closeMethod = moduleSource.slice(closeStart, closeEnd);
            const managerIndex = closeMethod.indexOf("requireTpvZCloseManagerAccess(traceId)");
            const operatorIndex = closeMethod.indexOf("resolveTpvContext(traceId)");
            assert.ok(managerIndex >= 0 && operatorIndex > managerIndex,
                "Z close must require manager authorization before resolving the operator");
        }
    }

    const managerOnlyMethods = [
        ["tpvAuditoria.web.js", ["obtenerAuditoriaTPV"]],
        ["tpvRefunds.web.js", ["obtenerOpcionesDevolucionTPV", "calcularDevolucionTPV", "solicitarDevolucionTPV"]],
        ["tpvExport.web.js", ["exportarMovimientosCaja", "exportarAuditoriaTPV"]],
        ["tpvCierres.web.js", ["generarCierreZ"]],
    ];
    for (const [filename, names] of managerOnlyMethods) {
        const moduleSource = await source("tpv/" + filename);
        const methods = [...moduleSource.matchAll(/export const\s+(\w+)\s*=\s*webMethod\(/g)];
        for (const name of names) {
            const match = methods.find((entry) => entry[1] === name);
            assert.ok(match, filename + ":" + name + " must exist");
            const start = match.index;
            const index = methods.indexOf(match);
            const end = index + 1 < methods.length ? methods[index + 1].index : moduleSource.length;
            const block = moduleSource.slice(start, end);
            assert.match(block, /requireTpvMarianManager\(traceId\)|requireTpvZCloseManagerAccess\(traceId\)/,
                filename + ":" + name + " must require manager authorization server-side");
        }
    }

    const adminPortalMethods = [
        ["tpvExport.web.js", ["exportarCierresZCsv", "getMonthlyZClosuresCsv"]],
    ];
    for (const [filename, names] of adminPortalMethods) {
        const moduleSource = await source("tpv/" + filename);
        const methods = [...moduleSource.matchAll(/export const\\s+(\\w+)\\s*=\\s*webMethod\\(/g)];
        for (const name of names) {
            const match = methods.find((entry) => entry[1] === name);
            assert.ok(match, filename + ":" + name + " must exist");
            const start = match.index;
            const index = methods.indexOf(match);
            const end = index + 1 < methods.length ? methods[index + 1].index : moduleSource.length;
            const block = moduleSource.slice(start, end);
            const guardIndex = block.indexOf("await requireAdminPortalAccess(traceId)");
            assert.ok(guardIndex >= 0, filename + ":" + name + " must use the exact admin portal gate");
            assert.equal(guardIndex, block.indexOf("await "), filename + ":" + name + " must authorize before any awaited read");
        }
    }

    const context = await source("tpv/tpvContext.js");
    assert.match(context, /requireTpvStaffCollaboratorAccess\(traceId\)/,
        "shared TPV context must enforce staff access for methods using resolveTpvContext");



    const widget = await readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8");
    assert.match(widget, /Acceso y visibilidad: exclusivamente ACL nativa de Wix Members/);
    assert.doesNotMatch(widget, /CONTROL_CAPABILITY_BY_ID|state\.access|accessResult|canOperateTpv|canRegisterSales/);
    assert.doesNotMatch(widget, /Permissions\.SiteMember/);
    assert.doesNotMatch(widget, /ACC-2.*Banner de acceso/);
});

test("TPV MEMBER authorization uses Wix roles independently of Bookings Staff mapping", async () => {
    const security = await source("security.js");
    const context = await source("tpv/tpvContext.js");
    assert.match(security, /if \(identity\.subjectType === "MEMBER"\)[\s\S]*currentMember\.getRoles\(\)[\s\S]*resolveTpvMemberRole\(roles\)/);
    assert.match(security, /DEVELOPER_WIX_USER_IDS\.includes\(identity\.subjectId\)/);
    assert.match(context, /MEMBER identities are authorized by Wix member roles/);
    assert.doesNotMatch(context, /only after the connected Bookings Staff identity/);
});

test("TPV access denial is data-free and never requests transaction reconciliation", async () => {
    const securityWeb = await source("security.web.js");
    const start = securityWeb.indexOf("function _handleSecurityError(");
    const end = securityWeb.indexOf("\n}", start);
    const handler = securityWeb.slice(start, end);
    assert.match(handler, /data: null/);
    assert.match(handler, /requiresReconciliation: false/);
    assert.match(handler, /error: \{[\s\S]*?requiresReconciliation: false/);
});

test("TPV frontend error guidance does not implement a second page-role filter", async () => {
    const controller = await readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8");
    assert.match(controller, /Wix no ha podido validar la identidad necesaria para esta operación/);
    assert.match(controller, /Wix ha rechazado esta operación en el servidor/);
    assert.doesNotMatch(controller, /Tu cuenta no tiene un rol TPV autorizado|Solicita el rol Wix TPV Staff|miembro TPV Staff\/Propietaria/);
    assert.match(controller, /MEMBER TPV roles/);
});

test("TPV initial cashier bootstrap preserves traceId and customer picker anchors to the selector", async () => {
    const [controller, widget] = await Promise.all([
        readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
    ]);

    assert.match(controller, /traceId: error\?\.traceId \|\| error\?\.details\?\.traceId \|\| null/);
    assert.match(controller, /cashierState: cashierStateResult/);
    assert.match(widget, /cashier\?\.traceId \|\| cashier\?\.error\?\.traceId/);
    assert.match(widget, /renderCashSyncError\(state\.cashStateSyncError\)/);
    assert.match(widget, /\$\("cashSyncBanner"\)\.hidden = false/);
    assert.doesNotMatch(widget, /perfil activo de Bookings Staff autorizado/);
    assert.match(widget, /\$\("retryCashState"\)\.onclick/);
    assert.match(widget, /const selectorRect = \$\("selectClient"\)\.getBoundingClientRect\(\)/);
    assert.match(widget, /--customer-picker-top/);
    assert.match(widget, /align-items: flex-start/);
    assert.match(widget, /max-height: calc\(100dvh - var\(--customer-picker-top, 12px\) - 24px\)/);
    assert.match(widget, /overflow-y: auto/);
});

test("administrative event, timeclock and fiscal-config methods enforce layered backend authorization", async () => {
    const [eventLog, timeclock, fiscalSecrets, security, securityWeb, caja, exportService] = await Promise.all([
        source("eventLog.js"),
        source("horario.web.js"),
        source("secretAccess.js"),
        source("security.js"),
        source("security.web.js"),
        source("cajas.web.js"),
        source("exports/exportService.web.js"),
    ]);

    const eventLookup = eventLog.slice(
        eventLog.indexOf("export const getEventoPorId = webMethod("),
        eventLog.indexOf("\n// SECCION 8", eventLog.indexOf("export const getEventoPorId = webMethod(")),
    );
    assert.match(eventLookup, /Permissions\.Anyone/);
    assert.match(eventLookup, /requireTpvMarianManager\(traceId\)/);
    assert.match(eventLookup, /LOOKUP_FAILED/);
    const economicWriter = eventLog.slice(
        eventLog.indexOf("export async function registrarEventoEconomico"),
        eventLog.indexOf("export const getEventoPorId = webMethod("),
    );
    assert.doesNotMatch(economicWriter, /requireStaffCollaboratorAccess/);

    const timeclockAdjustment = timeclock.slice(
        timeclock.indexOf("export const registrarAjusteHorario = webMethod("),
        timeclock.indexOf("\nexport const getResumenHoras", timeclock.indexOf("export const registrarAjusteHorario = webMethod(")),
    );
    assert.match(timeclockAdjustment, /Permissions\.SiteMember/);
    assert.match(timeclockAdjustment, /requireStaffCollaboratorAccess\(traceId\)[\s\S]*requireAdmin\(traceId\)/);

    assert.match(fiscalSecrets, /getFiscalIssuerConfig/);
    assert.match(fiscalSecrets, /WIX_SECRETS_MANAGER/);
    assert.doesNotMatch(fiscalSecrets, /CONFIG_SISTEMA_FISCAL/);

    // isCajero remains a legacy informational helper consumed by security.web.js;
    // it is not an authorization guard for TPV v3.
    assert.match(security, /export async function isCajero\(/);
    assert.match(securityWeb, /isCajero/);
    assert.doesNotMatch(caja, /requireStaffCollaboratorAccess|registerManualTransaction|getMovimientoByBooking/);
    assert.match(caja, /export async function queueFiscalRecovery/);
    assert.match(caja, /export async function verifyFiscalHashChainIntegrity/);

    for (const method of [
        "prepareExternalRegistryPackage",
        "getExternalIntegrationEvents",
        "deliverExternalRegistryPackage",
    ]) {
        const methodStart = exportService.indexOf("export const " + method + " = webMethod(");
        const methodEnd = exportService.indexOf("\n);", methodStart);
        assert.ok(methodStart >= 0 && methodEnd > methodStart, method + " WebMethod exists");
        const methodSource = exportService.slice(methodStart, methodEnd);
        assert.match(methodSource, /Permissions\.Anyone/);
        assert.match(methodSource, /requireTpvMarianManager\(traceId\)/);
    }
});
