import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { generateZClosuresCsv, selectMonthlyZClosures } from "../exports/csvGenerators.js";

test("monthly Z export is manager-only, read-only and uses complete logical TICKET_Z pagination", async () => {
  const source = await readFile(new URL("../tpv/tpvExport.web.js", import.meta.url), "utf8");
  const start = source.indexOf("export const getMonthlyZClosuresCsv = webMethod(");
  assert.notEqual(start, -1);
  const block = source.slice(start);
  assert.ok(block.indexOf("await requireTpvMarianManager(traceId)") < block.indexOf("await getTpvIdentityContext(traceId)"));
  assert.match(block, /TPV_COLLECTIONS\.TICKET_Z/);
  assert.match(block, /queryTpvRecords\(/);
  assert.match(block, /wql\.gte\("operationDate", periodStart\)/);
  assert.match(block, /wql\.lt\("operationDate", periodEnd\)/);
  assert.match(block, /maxRecords: 1000/);
  assert.match(block, /selectMonthlyZClosures\(closures, year, month\)/);
  assert.match(block, /generateZClosuresCsv\(closedRecords\)/);
  assert.doesNotMatch(block, /insertItem|updateItem|removeItem|insertTpvEvent|appendTpvAudit/);
});

test("monthly Z CSV includes every closure in chronological input order without double-counting", () => {
  const rows = [
    { closed: true, operationDate: "2026-12-02", generatedAt: "2026-12-02T18:00:00.000Z", reportId: "Z-02", sessionId: "S-02", cajaId: "S-02", totals: { grossSalesMinor: 20000, discountsMinor: 0, taxMinor: 3471, totalRefundsMinor: 0, netSalesMinor: 20000, totalCollectedMinor: 20000, countedByPaymentMethodMinor: { EFECTIVO: 10000, TARJETA: 8000, BIZUM: 2000 }, differenceMinor: 0 }, estado: "CERRADO" },
    { closed: true, operationDate: "2026-12-18", generatedAt: "2026-12-18T18:00:00.000Z", reportId: "Z-18", sessionId: "S-18", cajaId: "S-18", totals: { grossSalesMinor: 35000, discountsMinor: 1000, taxMinor: 5900, totalRefundsMinor: 0, netSalesMinor: 34000, totalCollectedMinor: 34000, countedByPaymentMethodMinor: { EFECTIVO: 12000, TARJETA: 17000, BIZUM: 5000 }, differenceMinor: -100 }, estado: "CERRADO" },
  ];
  const csv = generateZClosuresCsv(rows);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines.length, 3);
  assert.ok(lines[1].includes("2026-12-02T18:00:00.000Z") && lines[1].includes("Z-02"));
  assert.ok(lines[2].includes("2026-12-18T18:00:00.000Z") && lines[2].includes("Z-18"));
  assert.equal((csv.match(/Z-02/g) || []).length, 1);
  assert.equal((csv.match(/Z-18/g) || []).length, 1);
});

test("monthly Z selector excludes open and out-of-period rows, sorts and rejects duplicate sessions", () => {
  const rows = [
    { closed: true, operationDate: "2027-01-01", generatedAt: "2027-01-01T10:00:00Z", sessionId: "S-JAN" },
    { closed: false, operationDate: "2026-12-10", generatedAt: "2026-12-10T10:00:00Z", sessionId: "S-OPEN" },
    { closed: true, operationDate: "2026-12-18", generatedAt: "2026-12-18T10:00:00Z", sessionId: "S-LATE" },
    { closed: true, operationDate: "2026-12-02", generatedAt: "2026-12-02T10:00:00Z", sessionId: "S-EARLY" },
  ];
  assert.deepEqual(selectMonthlyZClosures(rows, 2026, 12).map(row => row.sessionId), ["S-EARLY", "S-LATE"]);
  assert.throws(() => selectMonthlyZClosures([
    { closed: true, operationDate: "2026-12-02", sessionId: "S-DUP" },
    { closed: true, operationDate: "2026-12-03", sessionId: "S-DUP" },
  ], 2026, 12), /TPV_Z_EXPORT_DUPLICATE_CLOSURE/);
});
