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
    return source.slice(start, end);
};

const assertRateLimited = async ({ path, method, identity, limiter }) => {
    const block = await methodBlock(path, method);
    const identityIndex = block.indexOf(`await ${identity}(traceId)`);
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
        ["../tpv/tpvVentas.web.js", "registrarVenta", "getMyCajeroContext"],
        ["../tpv/tpvMovimientos.web.js", "registrarMovimientoCaja", "resolveTpvContext"],
        ["../tpv/tpvCierres.web.js", "generarCierreZ", "resolveTpvContext"],
        ["../tpv/tpvRefunds.web.js", "solicitarDevolucionTPV", "getMyCajeroContext"],
    ];
    for (const [path, method, identity] of contracts) {
        await assertRateLimited({
            path, method, identity,
            limiter: 'await enforceTpvRateLimit(operator.operatorId, traceId)',
        });
    }
});

test("TPV reads, catalog, audit and exports apply the distributed per-operator read limiter", async () => {
    const contracts = [
        ["../tpv/tpvCaja.web.js", "obtenerEstadoCaja", "resolveTpvContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvVentas.web.js", "validarVentaBorrador", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvVentas.web.js", "obtenerEstadoVentaTPV", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvMovimientos.web.js", "obtenerMovimientosCaja", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvExport.web.js", "exportarMovimientosCaja", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvExport.web.js", "exportarAuditoriaTPV", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCierres.web.js", "obtenerResumenCaja", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCierres.web.js", "generarTicketX", "resolveTpvContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCatalogo.web.js", "buscarClientesTPV", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCatalogo.web.js", "obtenerReservasClienteTPV", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCatalogo.web.js", "obtenerServicios", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCatalogo.web.js", "obtenerStaff", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCatalogo.web.js", "obtenerProductos", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvCatalogo.web.js", "obtenerVariantesProducto", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvRefunds.web.js", "obtenerOpcionesDevolucionTPV", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvRefunds.web.js", "calcularDevolucionTPV", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvAuditoria.web.js", "obtenerAuditoriaTPV", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
        ["../tpv/tpvUtils.web.js", "obtenerConfiguracionTPV", "getMyCajeroContext", 'await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")'],
    ];
    for (const [path, method, identity, limiter] of contracts) {
        await assertRateLimited({ path, method, identity, limiter });
    }

    const permissions = await methodBlock("../tpv/tpvPermisos.web.js", "obtenerPermisosTPV");
    assert.match(permissions, /webMethod\(\s*Permissions\.Anyone/);
    assert.match(permissions, /canOperate: true/);
    assert.match(permissions, /accessControlSource: "WIX_NATIVE_PAGE_VISIBILITY"/);
    assert.match(permissions, /getMyCajeroContext/);
    assert.match(permissions, /enforceTpvRateLimit/);
});
