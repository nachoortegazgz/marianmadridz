import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const backendRoot = new URL("../", import.meta.url);
const source = (path) => readFile(new URL(path, backendRoot), "utf8");

test("TPV manager UI context reuses the canonical server-side access capability", async () => {
    const [security, utils, controller, exports] = await Promise.all([
        source("security.js"),
        source("tpv/tpvUtils.web.js"),
        readFile(new URL("../../public/tpvPageController.js", import.meta.url), "utf8"),
        source("tpv/tpvExport.web.js"),
    ]);
    assert.match(security, /export function getTpvAccessCapabilitiesFromContext\(context\)/);
    assert.match(security, /getTpvAccessCapabilitiesFromContext\(context\)/);
    assert.match(utils, /const accessContext = await requireTpvStaffCollaboratorAccess\(traceId\)/);
    assert.match(utils, /const capabilities = getTpvAccessCapabilitiesFromContext\(accessContext\)/);
    assert.match(utils, /isMarianManager: capabilities\.isManager === true/);
    assert.match(controller, /isMarianManager: config\.status === "SUCCESS" && config\.data\?\.isMarianManager === true/);
    for (const method of ["exportarCierresZCsv", "getMonthlyZClosuresCsv"]) {
        assert.match(controller, new RegExp(method));
        assert.match(exports, new RegExp("export const " + method + " = webMethod"));
        const start = exports.indexOf("export const " + method + " = webMethod");
        assert.match(exports.slice(start), /await requireTpvMarianManager\(traceId\)/);
    }
});

test("TPV controller exposes both native Z CSV export routes with bounded month/year inputs", async () => {
    const controller = await readFile(new URL("../../public/tpvPageController.js", import.meta.url), "utf8");
    assert.match(controller, /"Z_CLOSURES_EXPORT"/);
    assert.match(controller, /"Z_MONTHLY_EXPORT"/);
    assert.match(controller, /case "Z_CLOSURES_EXPORT":[\s\S]*?exportarCierresZCsv/);
    assert.match(controller, /case "Z_MONTHLY_EXPORT":[\s\S]*?getMonthlyZClosuresCsv/);
    assert.match(controller, /boundedInteger\(payload\.year, "Z_EXPORT_YEAR", 2000, 2100\)/);
    assert.match(controller, /boundedInteger\(payload\.month, "Z_EXPORT_MONTH", 1, 12\)/);
});
