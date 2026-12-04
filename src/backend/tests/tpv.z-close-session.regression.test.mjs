import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { assertNoPendingTpvSales } from "backend/tpv/tpvCierresCore";

const repoRoot = new URL("../../../", import.meta.url);
const source = (path) => readFile(new URL(path, repoRoot), "utf8");

test("Ticket Z blocks pending sales and fails closed if the summary count is invalid", () => {
    assert.doesNotThrow(() => assertNoPendingTpvSales({ pendingSalesCount: 0 }));
    assert.throws(
        () => assertNoPendingTpvSales({ pendingSalesCount: 1 }),
        { message: "TPV_PENDING_SALES_PREVENT_CLOSE" },
    );
    for (const totals of [{}, { pendingSalesCount: -1 }, { pendingSalesCount: 0.5 }]) {
        assert.throws(
            () => assertNoPendingTpvSales(totals),
            { message: "TPV_PENDING_SALES_COUNT_INVALID" },
        );
    }
});

test("Ticket Z closes the physical cash projection and writes one CIERRE movement", async () => {
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");
    assert.match(cierres, /closeTpvCajaSessionProjection/);
    assert.match(cierres, /async function persistTpvSessionClose\(/);
    assert.match(cierres, /wql\.and\(wql\.eq\("sessionId", sessionId\), wql\.eq\("movementType", "CIERRE"\)\)/);
    assert.match(cierres, /sessionId \+ "-CIERRE"/);
    assert.match(cierres, /movementType: "CIERRE"/);
    assert.match(cierres, /await closeTpvCajaSessionProjection\(/);
    assert.match(cierres, /await persistTpvSessionClose\(\{[\s\S]*?sessionId: session\.sessionId/);
    const summaryCore = await source("src/backend/tpv/tpvCierresCore.js");
    const html = await source("%23htmlTPV.txt");
    assert.match(summaryCore, /getPendingTpvSales\(session\.sessionId\)/);
    assert.match(summaryCore, /pendingSalesCount: pendingSales\.length/);
    assert.match(summaryCore, /pendingSalesGrossMinor/);
    assert.match(cierres, /pendingSalesCount: Number\(totals\.pendingSalesCount \|\| 0\)/);
    assert.match(cierres, /pendingSalesGross: fromMinorUnits\(Number\(totals\.pendingSalesGrossMinor \|\| 0\)\)/);
    assert.match(cierres, /if \(existing\.length\)[\s\S]*?assertNoPendingTpvSales\(totals\)/);
    assert.match(html, /Efectivo, tarjeta con datáfono externo o Bizum\. Los pagos externos solo se registran después de confirmarlos fuera del TPV/);
});

test("Ticket Z retry repairs a missing physical closure without duplicating it", async () => {
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");
    const noSessionBranch = cierres.slice(
        cierres.indexOf("if (!session && requestedSessionId)"),
        cierres.indexOf("if (!session) throw new Error")
    );
    assert.match(noSessionBranch, /priorClosedAt/);
    assert.match(noSessionBranch, /withTpvSessionLock\(priorClose\[0\]\.sessionId, traceId/);
    assert.match(noSessionBranch, /lockedClose/);
    assert.doesNotMatch(noSessionBranch, /prior\.clientIdempotencyKey/);
    assert.match(noSessionBranch, /await persistTpvSessionClose\(\{/);
    assert.match(noSessionBranch, /prior\.totals\?\.operatorId/);
    assert.match(cierres, /if \(priorMovements\.length > 1\) throw new Error\("TPV_CLOSE_MOVEMENT_DUPLICATE"\)/);
    assert.match(cierres, /TPV_IDEMPOTENCY_CONFLICT/);
});

test("authorized TPV roles can bootstrap the singleton and open a session", async () => {
    const caja = await source("src/backend/tpv/tpvCaja.web.js");
    const permissions = await source("src/backend/tpv/tpvPermisos.web.js");
    const openStart = caja.indexOf("export const abrirSesionCaja = webMethod(");
    const openEnd = caja.length;
    const openBlock = caja.slice(openStart, openEnd);
    assert.doesNotMatch(caja, /export const inicializarCaja = webMethod/);
    assert.match(openBlock, /await resolveTpvContext\(traceId\)/);
    assert.doesNotMatch(openBlock, /await requireAdmin\(traceId\)/);
    assert.match(openBlock, /await initializeTpvCaja\(traceId\)[\s\S]*?withTpvSessionLock/);
    assert.match(permissions, /openSession: true/);
});
