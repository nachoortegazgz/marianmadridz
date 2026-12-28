import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = resolve(fileURLToPath(new URL(".", import.meta.url)));
const html = readFileSync(resolve(here, "../../../#htmlTPV.txt"), "utf8");

test("TPV cash bootstrap failures expose a safe code, traceId and retry action", () => {
    assert.match(html, /id="cashSyncBanner"/);
    assert.match(html, /id="cashSyncMessage"/);
    assert.match(html, /id="retryCashState"/);
    assert.match(html, /renderCashSyncError\(state\.cashStateSyncError\)/);
    assert.match(html, /traceId: response\.traceId/);
    assert.match(html, /Caja no consultada\. Código:/);
    assert.match(html, /No se habilitan cobros ni operaciones de sesión/);
});

test("TPV cash state is synchronized automatically without a manual reconciliation control", () => {
    assert.doesNotMatch(html, /reconcileCash|SESSION_RECONCILE|Regularizar caja inicial|Actualizar caja/);
    assert.match(html, /function refreshCashState\\(/);
    assert.match(html, /refreshCashState\\(\\)/);
    assert.match(html, /STATE_SYNCHRONIZED_OPERATIONS/);
});
