import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { formatAEATDate } from "backend/fiscalDateUtils";

test("FISCAL-DATE-01 preserves AEAT date formatting and trimmed fallback contract", () => {
    assert.equal(formatAEATDate("2026-12-13"), "13-12-2026");
    assert.equal(formatAEATDate(" 2026-01-09 "), "09-01-2026");
    assert.equal(formatAEATDate("13/12/2026"), "13/12/2026");
    assert.equal(formatAEATDate(null), "");
});

test("FISCAL-DATE-02 fiscal consumers share one formatter and eventLog has no dead copy", async () => {
    const eventLog = await readFile(new URL("../eventLog.js", import.meta.url), "utf8");
    assert.equal(eventLog.includes("function _formatAEATDate("), false);
    assert.equal(eventLog.includes('import { formatAEATDate }'), false);

    const cajas = await readFile(new URL("../cajas.web.js", import.meta.url), "utf8");
    const payload = await readFile(new URL("../fiscalHashPayload.js", import.meta.url), "utf8");
    assert.doesNotMatch(cajas, /function _formatAEATDate\s*\(|import \{ formatAEATDate \}/);
    assert.match(cajas, /buildEventLogFiscalChainPayload\(normalizedMovement, generatedAt\)/);
    assert.doesNotMatch(payload, /function _formatAEATDate\s*\(/);
    assert.match(payload, /import \{ formatAEATDate \} from "backend\/fiscalDateUtils"/);
    assert.match(payload, /formatAEATDate\(/);
});
