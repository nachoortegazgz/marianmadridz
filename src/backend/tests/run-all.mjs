// Runner canónico OFFLINE: ejecuta exclusivamente suites *.test.mjs con adaptadores Wix simulados.
// Los runners de navegador/Runtime viven fuera de este directorio y se invocan desde workflows propios.
import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runSuites } from "./suiteRunner.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
// Do not include *.runner.mjs: the loader replaces Wix modules with mocks and cannot certify Runtime.
const suites = readdirSync(here)
  .filter((f) => f.endsWith('.test.mjs') && !f.startsWith('_dbg'))
  .sort();

runSuites({
  here,
  root,
  suites,
  mode: "all",
  summaryLabel: "RESUMEN SUITES (run-all)",
});
