import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (path) => readFile(resolve(root, path), "utf8");

test("Admin cash panel uses TPV v3 state and the canonical Z writer", async () => {
    const [page, html, cash, closes, errors] = await Promise.all([
        read("src/pages/ZONA MARIAN.gn7mx.js"),
        read("#htmlAdmin.txt"),
        read("src/backend/tpv/tpvCaja.web.js"),
        read("src/backend/tpv/tpvCierres.web.js"),
        read("src/backend/tpv/tpvError.js"),
    ]);

    assert.match(page, /import \{ obtenerEstadoCaja \} from "backend\/tpv\/tpvCaja\.web"/);
    assert.match(page, /import \{ generarCierreZ \} from "backend\/tpv\/tpvCierres\.web"/);
    assert.match(page, /CASHIER_STATE: async \(\) => mapTpvCashierState\(await obtenerEstadoCaja\(\)\)/);
    assert.match(page, /openingCash: data\.openingCash \?\? data\.nextSessionPreview\?\.openingCash/);
    assert.match(page, /ticketCount: data\.paymentCountByMethod\?\.EFECTIVO/);
    assert.match(page, /ticketCount: data\.paymentCountByMethod\?\.TARJETA/);
    assert.match(page, /ticketCount: data\.paymentCountByMethod\?\.BIZUM/);
    assert.match(page, /Z_CLOSING: \(\{ payload \}\) => generarCierreZ\(/);
    assert.match(page, /reply\(`\$\{type\}_RES`, result, message\)/);
    assert.doesNotMatch(page, /reply\(`\$\{type\}_RES`, result, payload\)/);
    assert.doesNotMatch(page, /registerZClosing|getCashierState/);
    assert.match(cash, /export const obtenerEstadoCaja = webMethod\(\s*Permissions\.Anyone/);
    assert.match(cash, /export const obtenerEstadoCaja = webMethod[\s\S]*?resolveTpvContext\(traceId\)/);
    assert.match(closes, /export const generarCierreZ = webMethod\(\s*Permissions\.Anyone/);
    assert.match(closes, /export const generarCierreZ = webMethod[\s\S]*?resolveTpvContext\(traceId\)/);
    assert.match(closes, /normalizeClientIdempotencyKey\(input\.idempotencyKey\)/);
    assert.match(closes, /normalizeCountedByPaymentMethod\(input\.countedByPaymentMethod\)/);
    assert.match(closes, /countAttempt === 2 && !reconciliation\.matched && !reason/);
    assert.match(closes, /TPV_COUNT_DIFFERENCE_REASON_REQUIRED/);
    assert.match(errors, /TPV_COUNT_DIFFERENCE_REASON_REQUIRED/);
});

test("Admin HTML bridge never posts to wildcard and binds replies to the parent bridge", async () => {
    const [page, html] = await Promise.all([
        read("src/pages/ZONA MARIAN.gn7mx.js"),
        read("#htmlAdmin.txt"),
    ]);
    assert.match(html, /function resolveParentOrigin\(\)/);
    assert.match(html, /PARENT_ORIGIN_ALLOWLIST/);
    assert.match(html, /HANDSHAKE_NONCE/);
    assert.match(html, /context\.nonce !== HANDSHAKE_NONCE/);
    assert.match(html, /context\.component !== 'htmlAdmin'/);
    assert.match(html, /requestId: messageId/);
    assert.match(page, /nonce: handshakeNonce/);
    assert.match(html, /TRUSTED_WIX_PARENT_SUFFIXES/);
    assert.match(html, /window\.parent\.postMessage\([\s\S]*?PARENT_ORIGIN\)/);
    assert.doesNotMatch(html, /PARENT_ORIGIN\s*\|\|\s*['"]\*['"]/);
    assert.doesNotMatch(html, /postMessage\([\s\S]{0,500}['"]\*['"]\)/);
    assert.match(html, /e\.source !== window\.parent \|\| msg\.version !== 1/);
    assert.match(html, /String\(msg\.bridgeId \|\| ''\) !== bridgeId/);
    assert.match(html, /String\(msg\.bridgeId \|\| ''\)\.trim\(\)/);
});

test("Admin Z close requires a physical count, reason field and stable idempotency key", async () => {
    const html = await read("#htmlAdmin.txt");
    assert.match(html, /const cashierState = contextData\?\.cashierState \|\| \{\}/);
    assert.match(html, /String\(cashierState\.sessionId \|\|/);
    assert.match(html, /countedByPaymentMethod/);
    for (const method of ["EFECTIVO", "TARJETA", "BIZUM", "BONO", "TARJETA_REGALO", "OTROS"]) {
        assert.ok(html.includes(method), "Z count includes " + method);
    }
    assert.match(html, /differenceReason/);
    assert.match(html, /idempotencyKey/);
    assert.doesNotMatch(html, /Z_CLOSING,\s*\{\s*confirm:\s*true\s*\}/);
});

test("AEAT gateway public WebMethods require Wix Admin and the application admin guard", async () => {
    const source = await read("src/backend/aeatGatewayBridge.web.js");
    assert.match(source, /import \{ requireAdmin \} from "backend\/security"/);
    for (const name of [
        "submitAeatFiscalRecord",
        "refreshAeatFiscalDelivery",
        "requestAeatConsulta",
        "refreshAeatConsulta",
    ]) {
        const start = source.indexOf(`export const ${name} = webMethod(`);
        const end = source.indexOf("\\n);", start);
        assert.ok(start >= 0 && end > start, name + " WebMethod exists");
        const block = source.slice(start, end);
        assert.match(block, /Permissions\\.Admin/);
        assert.match(block, /await requireAdmin\\(options\\?\\.traceId \\|\\| null\\)/);
        assert.doesNotMatch(block, /Permissions\\.Anyone/);
    }
});
