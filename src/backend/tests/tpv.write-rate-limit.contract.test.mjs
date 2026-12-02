import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("TPV financial write methods apply the distributed per-operator limiter", async () => {
    const [config, security] = await Promise.all([
        read("../internalConfig.js"),
        read("../security.js"),
    ]);
    assert.match(config, /TPV_WRITE:\s*Object\.freeze\(\{\s*MAX_REQUESTS:\s*20,\s*WINDOW_MS:\s*5000\s*\}\)/);
    assert.match(security, /export async function enforceTpvRateLimit\(operatorId, traceId = null\)/);
    assert.match(security, /rateLimiter\(\{\s*surface:\s*"TPV_WRITE",\s*key:\s*normalizedOperatorId\s*\}\)/);
    assert.match(security, /result\?\.allowed !== true/);
    assert.match(security, /error\.code = "RATE_LIMITED"/);

    const contracts = [
        ["../tpv/tpvCaja.web.js", "abrirSesionCaja", "resolveTpvContext"],
        ["../tpv/tpvVentas.web.js", "registrarVenta", "getMyCajeroContext"],
        ["../tpv/tpvMovimientos.web.js", "registrarMovimientoCaja", "resolveTpvContext"],
        ["../tpv/tpvCierres.web.js", "generarCierreZ", "resolveTpvContext"],
        ["../tpv/tpvRefunds.web.js", "solicitarDevolucionTPV", "getMyCajeroContext"],
    ];

    for (const [path, method, identityResolver] of contracts) {
        const source = await read(path);
        const start = source.indexOf(`export const ${method}`);
        const end = source.indexOf("\n);", start);
        assert.notEqual(start, -1, `${method} must exist`);
        assert.notEqual(end, -1, `${method} must close`);
        const block = source.slice(start, end);
        const identityIndex = block.indexOf(`await ${identityResolver}(traceId)`);
        const limiterIndex = block.indexOf("await enforceTpvRateLimit(operator.operatorId, traceId)");
        assert.notEqual(identityIndex, -1, `${method} must resolve authenticated operator`);
        assert.notEqual(limiterIndex, -1, `${method} must enforce the TPV write budget`);
        assert.ok(limiterIndex > identityIndex, `${method} must rate-limit after resolving operator identity`);
    }
});
