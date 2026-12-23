import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseTapSummary } from "./tapSummary.mjs";

function summarizeFailure(output) {
  const failureLines = output.split(/\r?\n/)
    .filter((line) => /^(not ok |Error:|AssertionError|TypeError:|ReferenceError:|SyntaxError:|ERR_[A-Z_]+)/.test(line.trim()))
    .slice(0, 12);
  return (failureLines.length
    ? failureLines.join(" | ")
    : output.slice(-1800).replace(/\s+/g, " ")).slice(0, 3000);
}

function annotate(value) {
  return value
    .replace(/%/g, "%25")
    .replace(/\r/g, "%0D")
    .replace(/\n/g, "%0A");
}

/**
 * Shared offline suite executor for run-all, Layer 1 and Layer 2.
 * Keeps one subprocess/loader policy and one TAP acceptance rule across gates.
 */
export function runSuites({ here, root, suites, mode, summaryLabel }) {
  const loaderUrl = pathToFileURL(join(here, "loader.mjs")).href;
  const diagnosticsLimit = mode === "all" ? 4500 : 18000;
  let passTotal = 0;
  let failTotal = 0;
  let failedSuites = 0;
  const report = [];

  for (const suite of suites) {
    console.log(`START ${suite}`);
    let output = "";
    let exitCode = 0;

    try {
      output = execFileSync(
        process.execPath,
        ["--no-warnings", "--loader", loaderUrl, join(here, suite)],
        { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120_000 },
      );
    } catch (error) {
      exitCode = Number.isInteger(error.status) ? error.status : 1;
      output = String(error.stdout || "") + String(error.stderr || "") + `\n${error.code || "CHILD_PROCESS_ERROR"}: ${error.message || "Offline suite subprocess failed"}`;
    }

    const { pass, fail, tests } = parseTapSummary(output);
    const ok = exitCode === 0 && tests > 0 && fail === 0 && pass > 0;
    const result = {
      suite, pass, fail, tests, exitCode, status: ok ? "OK" : "FAIL",
      diagnostics: ok ? "" : output.slice(-diagnosticsLimit),
    };

    passTotal += pass;
    failTotal += fail;
    if (!ok) {
      failedSuites += 1;
      console.error(`::error title=Offline suite failure (${suite})::${annotate(summarizeFailure(output))}`);
    }

    report.push(result);
    if (mode !== "all") {
      console.log(`${ok ? "OK" : "FAIL"} ${suite.padEnd(42)} tests=${tests} pass=${pass} fail=${fail} exit=${exitCode}`);
      if (!ok && result.diagnostics) {
        console.error(`\n--- Diagnostics: ${suite} ---\n${result.diagnostics}\n--- End diagnostics ---`);
      }
    }
  }

  if (mode === "all") {
    console.log(`\n=== ${summaryLabel} ===`);
    for (const result of report) {
      console.log(`${result.status.padEnd(4)} ${result.suite.padEnd(42)} tests=${result.tests} pass=${result.pass} fail=${result.fail} exit=${result.exitCode}`);
      if (result.status !== "OK" && result.diagnostics) {
        console.error(`\n--- Diagnostics: ${result.suite} (last ${diagnosticsLimit} chars) ---\n${result.diagnostics}\n--- End diagnostics ---`);
      }
    }
    console.log(`TOTAL: suites=${report.length} pass=${passTotal} fail=${failTotal} failedSuites=${failedSuites}`);
    if (report.length === 0 || failedSuites > 0) {
      console.error("run-all: una o más suites no se ejecutaron correctamente o devolvieron fallos.");
      process.exit(1);
    }
    process.exit(0);
  }

  console.log(`${summaryLabel}: suites=${report.length} pass=${passTotal} fail=${failTotal} failedSuites=${failedSuites}`);
  if (failedSuites > 0) process.exit(1);
}
