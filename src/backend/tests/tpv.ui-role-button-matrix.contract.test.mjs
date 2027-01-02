import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const source = (path) => readFile(resolve(root, path), "utf8");

test("TPV HTML exposes the full UI without role/capability-based visibility filters", async () => {
    const html = await source("#htmlTPV.txt");
    const buttonAttributes = [...html.matchAll(/<button\b([^>]*)>/gi)].map((match) => match[1]);
    const buttonIds = [...new Set(buttonAttributes
        .map((attributes) => attributes.match(/\bid=["']([^"']+)["']/i)?.[1])
        .filter(Boolean))];

    assert.equal(buttonAttributes.length, 57, "includes the new catalog category navigation control");
    assert.equal(buttonIds.length, 33);
    assert.ok(buttonIds.includes("tabPersonalizada"));
    assert.match(html, /id="tabPersonalizada"[^>]*disabled/);

    assert.doesNotMatch(html, /state\.access|CONTROL_CAPABILITY_BY_ID|canOperateTpv|canRegisterSales|canRegisterCashMovements|canRefund|canViewAudit|canExport|canCloseCash/);
    assert.doesNotMatch(html, /element\.hidden\s*=\s*!hasAccess|hidden\s*=\s*state\.access|disabled\s*=\s*!hasAccess/);
    assert.match(html, /function updateControlAvailability\(\)/);
    assert.match(html, /element\.hidden = false/);
    assert.match(html, /syncBookingBalanceControls\(isOpen\)/);
});

test("TPV payment keypad visibility depends on operational readiness, never role capabilities", async () => {
    const html = await source("#htmlTPV.txt");
    const start = html.indexOf("function renderPaymentSummary()");
    const end = html.indexOf("\n  function ", start + 1);
    assert.ok(start >= 0 && end > start);
    const block = html.slice(start, end);

    assert.doesNotMatch(block, /state\.access|authorized|canRegisterSales/);
    assert.match(block, /Boolean\(state\.session\?\.sessionId\)/);
    assert.match(block, /state\.session\?\.operationalStatus === "ABIERTA"/);
    assert.match(block, /button\.disabled = !canPreparePayment/);
    assert.match(block, /\$\("numericPadPanel"\)\.hidden = !canPreparePayment/);
    assert.match(block, /\$\("addPayment"\)\.disabled = !canPreparePayment/);
});

test("Wix backend guards remain authoritative for privileged operations, independent of HTML visibility", async () => {
    const [audit, refunds, exports, closes] = await Promise.all([
        source("src/backend/tpv/tpvAuditoria.web.js"),
        source("src/backend/tpv/tpvRefunds.web.js"),
        source("src/backend/tpv/tpvExport.web.js"),
        source("src/backend/tpv/tpvCierres.web.js"),
    ]);

    for (const [moduleSource, methodNames] of [
        [audit, ["obtenerAuditoriaTPV"]],
        [refunds, ["obtenerOpcionesDevolucionTPV", "calcularDevolucionTPV", "solicitarDevolucionTPV"]],
        [exports, ["exportarMovimientosCaja", "exportarAuditoriaTPV", "exportarCierresZCsv", "getMonthlyZClosuresCsv"]],
        [closes, ["generarCierreZ"]],
    ]) {
        for (const methodName of methodNames) {
            const start = moduleSource.indexOf("export const " + methodName + " = webMethod(");
            assert.ok(start >= 0, methodName + " exists");
            const block = moduleSource.slice(start, moduleSource.indexOf("\n);", start) + 3);
            assert.match(block, /requireTpv(?:ZCloseManagerAccess|MarianManager)\(traceId\)/, methodName + " has manager guard");
        }
    }

    assert.match(closes, /export const generarTicketX = webMethod\([\s\S]*?resolveTpvContext\(traceId\)/);
    assert.match(closes, /export const generarCierreZ = webMethod\([\s\S]*?requireTpvZCloseManagerAccess\(traceId\)/);
});
