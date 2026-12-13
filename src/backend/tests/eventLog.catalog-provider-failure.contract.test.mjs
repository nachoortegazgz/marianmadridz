import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("C0-CATALOG-01 does not collapse catalog provider failures into not-found", async () => {
    const source = await readFile(new URL("../eventLog.js", import.meta.url), "utf8");
    const start = source.indexOf("async function _getServicioCatalogo(");
    const end = source.indexOf("// ============================================================================\n// SECCION 4 - PAYLOAD FISCAL", start);
    assert.ok(start >= 0 && end > start);
    const body = source.slice(start, end);
    assert.match(body, /if \(!_looksLikeGuid\(id\)\) return null;/);
    assert.match(body, /error\.code = "CATALOG_LOOKUP_FAILED"/);
    assert.match(body, /throw error;/);
    assert.doesNotMatch(body, /catch\s*\([^)]*\)\s*\{[^}]*return null/s);
});
