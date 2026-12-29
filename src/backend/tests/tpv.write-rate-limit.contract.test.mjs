import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

const methodBlock = async (path, method) => {
    const source = await read(path);
    const start = source.indexOf(`export const ${method}`);
    const end = source.indexOf("\n);", start);
    assert.notEqual(start, -1, `${method} must exist`);
    assert.notEqual(end, -1, `${method} must close`);
    const wrapper = source.slice(start, end);
    if (method === "registrarVenta") {
        const coreStart = source.indexOf("export async function registrarVentaCore(");
        const coreEnd = source.indexOf("\nexport const registrarVenta =", coreStart);
        assert.notEqual(coreStart, -1, "registrarVentaCore must exist");
        assert.ok(coreEnd > coreStart, "registrarVentaCore must close before its WebMethod wrapper");
        return source.slice(coreStart, coreEnd) + "\n" + wrapper;
    }
    if (method === "registrarCobroVentaPendiente") {
        const coreStart = source.indexOf("async function registrarCobroVentaPendienteCore(");
        const coreEnd = source.indexOf("\nexport async function reconcilePendingTpvSaleInternal", coreStart);
        assert.notEqual(coreStart, -1, "pending-payment core must exist");
        assert.ok(coreEnd > coreStart, "pending-payment core must close before the internal recovery entry point");
        return wrapper + "\n" + source.slice(coreStart, coreEnd);
    }
    return wrapper;
};

const assertRateLimited = async ({ path, method, identity, limiter }) => {
    const block = await methodBlock(path, method);
    const identityIndex = identity === "staffAccess"
        ? block.indexOf("await requireTpvStaffCollaboratorAccess(traceId)")
        : block.indexOf(`await ${identity}(traceId)`);
    const limiterIndex = block.indexOf(limiter);
    assert.notEqual(identityIndex, -1, `${method} must resolve best-effort operator attribution`);
    assert.notEqual(limiterIndex, -1, `${method} must enforce its rate budget`);
    assert.ok(limiterIndex > identityIndex, `${method} must rate-limit after resolving operator identity`);
};

test("TPV GCRA policies and helper fail closed for unknown surfaces", async () => {
    const [config, security] = await Promise.all([
        read("../internalConfig.js"),
        read("../security.js"),
    ]);
    assert.match(config, /TPV_WRITE:\s*Object\.freeze\(\{\s*MAX_REQUESTS:\s*20,\s*WINDOW_MS:\s*5000\s*\}\)/);
    assert.match(config, /TPV_READ:\s*Object\.freeze\(\{\s*MAX_REQUESTS:\s*60,\s*WINDOW_MS:\s*5000\s*\}\)/);
    assert.match(security, /export async function enforceTpvRateLimit\(operatorId, traceId = null, surface = "TPV_WRITE"\)/);
    assert.match(security, /const normalizedOperatorId = _safeString\(operatorId\) \|\| "WIX_UNRESOLVED"/);
    assert.doesNotMatch(security, /TPV_OPERATOR_CONTEXT_UNAVAILABLE/);
    assert.match(security, /rateLimiter\(\{\s*surface:\s*normalizedSurface,\s*key:\s*normalizedOperatorId\s*\}\)/);
    assert.match(security, /\["TPV_WRITE", "TPV_READ"\]\.includes\(normalizedSurface\)/);
    assert.match(security, /result\?\.allowed !== true/);
    assert.match(security, /error\.code = "RATE_LIMITED"/);
});

test("TPV financial write methods apply the distributed per-operator write limiter", async () => {
    const contracts = [
        ["../tpv/tpvCaja.web.js", "abrirSesionCaja", "resolveTpvContext"],
        ["../tpv/tpvVentas.web.js", "registrarVenta", "staffAccess", 'await enforceTpvRateLimit(operatorId, traceId)'],
        ["../tpv/tpvMovimientos.web.js", "registrarMovimientoCaja", "resolveTpvContext"],
        ["../tpv/tpvCierres.web.js", "generarCierreZ", "resolveTpvContext"],
        ["../tpv/tpvRefunds.web.js", "solicitarDevolucionTPV", "getTpvIdentityContext"],
    ];
    for (const [path, method, identity, limiter = 'await enforceTpvRateLimit(operator.operatorId, traceId)'] of contracts) {
        await assertRateLimited({ path, method, identity, limiter });
    }
});

test("TPV reads, catalog, audit and exports apply the distributed per-operator read limiter", async () => {
    const contracts = [
        ["../tpv/tpvCaja.web.js", "obtenerEstadoCaja", "resolveTpvContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvVentas.web.js", "validarVentaBorrador", "staffAccess", 'await enforceTpvRateLimit(operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvVentas.web.js", "registrarCobroVentaPendiente", "staffAccess", "await enforceTpvRateLimit(operatorId, traceId)"],
        ["../tpv/tpvVentas.web.js", "cancelarVentaPendienteTPV", "staffAccess", "await enforceTpvRateLimit(operatorId, traceId)"],
        ["../tpv/tpvVentas.web.js", "obtenerEstadoVentaTPV", "staffAccess", 'await enforceTpvRateLimit(operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvMovimientos.web.js", "obtenerMovimientosCaja", "getTpvIdentityContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvExport.web.js", "exportarMovimientosCaja", "getTpvIdentityContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvExport.web.js", "exportarAuditoriaTPV", "getTpvIdentityContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCierres.web.js", "obtenerResumenCaja", "staffAccess", 'await enforceTpvRateLimit(operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCierres.web.js", "generarTicketX", "resolveTpvContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCatalogo.web.js", "buscarClientesTPV", "staffAccess", 'await enforceTpvRateLimit(operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCatalogo.web.js", "obtenerServicios", "staffAccess", 'await enforceTpvRateLimit(operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCatalogo.web.js", "obtenerProductos", "staffAccess", 'await enforceTpvRateLimit(operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCatalogo.web.js", "obtenerVariantesProducto", "staffAccess", 'await enforceTpvRateLimit(operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvRefunds.web.js", "obtenerOpcionesDevolucionTPV", "getTpvIdentityContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvRefunds.web.js", "calcularDevolucionTPV", "getTpvIdentityContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvAuditoria.web.js", "obtenerAuditoriaTPV", "getTpvIdentityContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvUtils.web.js", "obtenerConfiguracionTPV", "getTpvIdentityContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
    ];
    for (const [path, method, identity, limiter] of contracts) {
        await assertRateLimited({ path, method, identity, limiter });
    }

});


test("registrarVentaCore reuses staff authorization identity and persists its resource attribution", async () => {
    const source = await read("../tpv/tpvVentas.web.js");
    const start = source.indexOf("export async function registrarVentaCore(");
    const end = source.indexOf("\nexport const registrarVenta =", start);
    assert.ok(start >= 0 && end > start);
    const core = source.slice(start, end);
    assert.match(core, /const staffAccess = await requireTpvStaffCollaboratorAccess\(traceId\)/);
    assert.match(core, /const operatorId = "WIX_" \+ staffAccess\.identityType \+ ":" \+ staffAccess\.subjectId/);
    assert.match(core, /const operator = \{ \.\.\.staffAccess, operatorId \}/);
    assert.match(core, /operatorResourceId = staffAccess\?\.operatorResourceId \|\| null/);
    assert.match(core, /operatorId:\s*operator(?:\?\.|\.)operatorId/);
    assert.match(core, /operatorResourceId,/);
    assert.doesNotMatch(core, /getTpvIdentityContext\(/);
});
