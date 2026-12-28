import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const controller = await readFile(new URL("../../public/tpvPageController.js", import.meta.url), "utf8");

test("TPV controller routes current-session and monthly Z CSV exports to canonical WebMethods", () => {
    assert.match(controller, /"Z_CLOSURES_EXPORT"/);
    assert.match(controller, /"Z_MONTHLY_EXPORT"/);
    assert.match(controller, /case "Z_CLOSURES_EXPORT":[\s\S]*?exportarCierresZCsv/);
    assert.match(controller, /case "Z_MONTHLY_EXPORT":[\s\S]*?getMonthlyZClosuresCsv/);
    assert.match(controller, /boundedInteger\(payload\.year, "Z_EXPORT_YEAR", 2000, 2100\)/);
    assert.match(controller, /boundedInteger\(payload\.month, "Z_EXPORT_MONTH", 1, 12\)/);
    assert.match(controller, /import \{[\s\S]*?exportarCierresZCsv,[\s\S]*?getMonthlyZClosuresCsv[\s\S]*?\} from "backend\/tpv\/tpvExport\.web"/);
});
