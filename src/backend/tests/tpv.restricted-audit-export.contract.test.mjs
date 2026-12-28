import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const source = (path) => readFile(resolve(root, path), "utf8");

test("TPV audit and CSV export WebMethods require manager authorization server-side", async () => {
    const [audit, exports] = await Promise.all([
        source("src/backend/tpv/tpvAuditoria.web.js"),
        source("src/backend/tpv/tpvExport.web.js"),
    ]);

    const methods = [
        [audit, "obtenerAuditoriaTPV", "src/backend/tpv/tpvAuditoria.web.js"],
        [exports, "exportarMovimientosCaja", "src/backend/tpv/tpvExport.web.js"],
        [exports, "exportarAuditoriaTPV", "src/backend/tpv/tpvExport.web.js"],
        [exports, "exportarCierresZCsv", "src/backend/tpv/tpvExport.web.js"],
        [exports, "getMonthlyZClosuresCsv", "src/backend/tpv/tpvExport.web.js"],
    ];

    for (const [moduleSource, method, path] of methods) {
        const start = moduleSource.indexOf("export const " + method + " = webMethod(");
        assert.ok(start >= 0, path + " must expose " + method);
        const next = moduleSource.indexOf("\n);", start);
        const block = moduleSource.slice(start, next < 0 ? moduleSource.length : next);
        assert.match(block, /Permissions\.Anyone/, method + " retains Wix transport compatibility");
        assert.match(block, /await requireTpvMarianManager\(traceId\)/,
            method + " must reject non-manager identities server-side");
        assert.doesNotMatch(block, /await requireTpvStaffCollaboratorAccess\(traceId\)/,
            method + " must not grant staff-only authorization");
    }
});
