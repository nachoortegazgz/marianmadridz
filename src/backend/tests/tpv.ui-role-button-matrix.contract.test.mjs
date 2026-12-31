import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const source = (path) => readFile(resolve(root, path), "utf8");

test("TPV static controls are inventoried and manager-only controls match server capabilities", async () => {
    const html = await source("#htmlTPV.txt");
    const buttonAttributes = [...html.matchAll(/<button\\b([^>]*)>/gi)].map((match) => match[1]);
    const buttonIds = [...new Set(buttonAttributes
        .map((attributes) => attributes.match(/\\bid=["']([^"']+)["']/i)?.[1])
        .filter(Boolean))];

    assert.equal(buttonAttributes.length, 56);
    assert.equal(buttonIds.length, 33);
    assert.ok(buttonIds.includes("tabPersonalizada"));
    assert.match(html, /id="tabPersonalizada"[^>]*disabled/);

    const policyMatch = html.match(/const CONTROL_CAPABILITY_BY_ID = Object\\.freeze\\(\\{([\\s\\S]*?)\\}\\);/);
    assert.ok(policyMatch, "TPV capability-to-control map must exist");
    const policy = Object.fromEntries([...policyMatch[1].matchAll(/(\\w+):\\s*"([^"]+)"/g)]
        .map((match) => [match[1], match[2]]));

    for (const [id, capability] of [
        ["cashIn", "canRegisterCashMovements"],
        ["cashOut", "canRegisterCashMovements"],
        ["refund", "canRefund"],
        ["audit", "canViewAudit"],
        ["exportMovements", "canExport"],
        ["exportAudit", "canExport"],
        ["exportZCurrent", "canExport"],
        ["exportZMonthly", "canExport"],
        ["ticketZ", "canCloseCash"],
    ]) assert.equal(policy[id], capability, id);

    assert.match(html, /element\\.hidden = !hasAccess \\|\\| !capabilityGranted/);
    assert.match(html, /\\$\\("openCash"\\)\\.hidden = !hasAccess/);
    assert.match(html, /\\$\\("saveSale"\\)\\.hidden = !hasAccess/);
    assert.match(html, /printTicketZ\\.hidden = state\\.access\\?\\.canCloseCash !== true/);
    assert.match(html, /refreshBookingBalances\\.hidden = !hasAccess/);
    assert.match(html, /button\\.disabled = !hasAccess \\|\\| state\\.busy \\|\\| !isOpen/);
});

test("TPV payment amount, quick-cash and numeric keypad require an authorized sales capability", async () => {
    const html = await source("#htmlTPV.txt");
    const start = html.indexOf("function renderPaymentSummary()");
    const end = html.indexOf("\\n  function ", start + 1);
    assert.ok(start >= 0 && end > start);
    const block = html.slice(start, end);

    assert.match(block, /state\\.access\\?\\.authorized === true/);
    assert.match(block, /state\\.access\\?\\.canRegisterSales === true/);
    assert.match(block, /button\\.disabled = !canPreparePayment/);
    assert.match(block, /\\$\\("numericPadPanel"\\)\\.hidden = !canPreparePayment/);
    assert.match(block, /\\$\\("addPayment"\\)\\.disabled = !canPreparePayment/);
});

test("TPV read, cash movement and booking balance controls remain staff-visible while manager-only actions are server guarded", async () => {
    const [security, audit, refunds, exports, closes] = await Promise.all([
        source("src/backend/security.js"),
        source("src/backend/tpv/tpvAuditoria.web.js"),
        source("src/backend/tpv/tpvRefunds.web.js"),
        source("src/backend/tpv/tpvExport.web.js"),
        source("src/backend/tpv/tpvCierres.web.js"),
    ]);

    const capabilityStart = security.indexOf("export async function getTpvAccessCapabilities(");
    const capabilityBlock = security.slice(capabilityStart);
    assert.match(capabilityBlock, /canRefund: isManager/);
    assert.match(capabilityBlock, /canViewAudit: isManager/);
    assert.match(capabilityBlock, /canExport: isManager/);
    assert.match(capabilityBlock, /canCloseCash: isManager/);
    assert.match(capabilityBlock, /canRegisterSales: authorized/);
    assert.match(capabilityBlock, /canRegisterCashMovements: authorized/);

    for (const [moduleSource, methodNames] of [
        [audit, ["obtenerAuditoriaTPV"]],
        [refunds, ["obtenerOpcionesDevolucionTPV", "calcularDevolucionTPV", "solicitarDevolucionTPV"]],
        [exports, ["exportarMovimientosCaja", "exportarAuditoriaTPV", "exportarCierresZCsv", "getMonthlyZClosuresCsv"]],
        [closes, ["generarCierreZ"]],
    ]) {
        for (const methodName of methodNames) {
            const start = moduleSource.indexOf("export const " + methodName + " = webMethod(");
            assert.ok(start >= 0, methodName + " exists");
            const block = moduleSource.slice(start, moduleSource.indexOf("\\n);", start) + 3);
            assert.match(block, /requireTpv(?:ZCloseManagerAccess|MarianManager)\\(traceId\\)/, methodName + " has manager guard");
        }
    }

    assert.match(closes, /export const generarTicketX = webMethod\\([\\s\\S]*?requireTpvStaffCollaboratorAccess\\(traceId\\)/);
    assert.match(closes, /export const generarCierreZ = webMethod\\([\\s\\S]*?requireTpvZCloseManagerAccess\\(traceId\\)/);
});
