// Canonical OFFLINE runner: executes only *.test.mjs suites with simulated Wix adapters.
// Browser/Runtime runners live outside this directory and are invoked by their dedicated workflows.
import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runSuites } from "./suiteRunner.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
// Do not include *.runner.mjs: the loader replaces Wix modules with mocks and cannot certify Runtime.
const suites = readdirSync(here)
  .filter((file) => file.endsWith(".test.mjs") && !file.startsWith("_dbg"))
  .sort();

runSuites({
  here,
  root,
  suites,
  mode: "all",
  summaryLabel: "RESUMEN SUITES (run-all)",
});
